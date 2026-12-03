import {defineConfig} from 'vitepress';
import {fileURLToPath} from 'node:url';
import {tabsMarkdownPlugin} from 'vitepress-plugin-tabs';
import {themeConfig, extLibs, pageSources, preparedLibs} from './theme-config';
import pkg from '../../../package.json';
import {renderComponentOverview} from './component-overview';
import {themeBootstrapScript} from './theme/theme-bootstrap';

const base = process.env.BASE_PATH ?? '/';
// Social crawlers require an absolute image URL.
const shareImage = `${process.env.SITE_ORIGIN ?? 'https://easysoft.github.io'}${base}og-image.png`;

/** Define vitepress config */
export default defineConfig({
    lang: 'zh-CN',
    title: 'ZUI 3' + (extLibs.length ? ` + ${extLibs.join(', ')}` : ''),
    base,
    description: 'Composable UI framework',
    cleanUrls: false,
    ignoreDeadLinks: false,
    // public/ holds the built ZUI bundle, including Markdown license files.
    // Those files must stay downloadable assets and must not become docs pages.
    srcExclude: ['public/**'],
    transformPageData(page) {
        const sourcePath = pageSources.get(page.filePath);
        if (sourcePath) {
            page.frontmatter.sourcePath = sourcePath;
        } else {
            page.frontmatter.editLink = false;
        }
    },
    head: [
        ['link', {rel: 'icon', type: 'image/svg+xml', href: `${base}favicon.svg`}],
        ['link', {id: 'zui-stylesheet', rel: 'stylesheet', href: `${base}zui/zui.css?v=${Date.now() % 10000}`}],
        ['script', {defer: '', src: `${base}zui/zui.js?v=${Date.now() % 10000}`}],
        ['script', {}, themeBootstrapScript],
        ['meta', {property: 'og:image', content: shareImage}],
        ['meta', {property: 'og:image:width', content: '1200'}],
        ['meta', {property: 'og:image:height', content: '630'}],
        ['meta', {property: 'og:image:alt', content: 'ZUI 3：用熟悉的代码，搭建完整的界面'}],
        ['meta', {name: 'twitter:image', content: shareImage}],
    ],
    lastUpdated: true,
    markdown: {
        theme: {light: 'github-light', dark: 'github-dark'},
        defaultHighlightLang: 'html',
        codeCopyButtonTitle: '复制代码',
        config(md) {
            md.use(tabsMarkdownPlugin);
            md.core.ruler.before('normalize', 'zui-optional-previews', (state) => {
                if (state.env.relativePath === 'lib/previews.md') {
                    state.src = state.src.replace(
                        /^<!-- zui-if-lib: ([\w-]+) -->\r?\n([\s\S]*?)^<!-- zui-endif -->\r?\n/gm,
                        (_, name, preview) => preparedLibs.has(name) ? preview : '',
                    );
                }
            });
            // Expand before parsing so the catalog also reaches the local search index.
            md.core.ruler.before('normalize', 'zui-component-overview', (state) => {
                if (state.src.includes('<!-- zui-component-overview -->')) {
                    state.src = state.src.replace('<!-- zui-component-overview -->', renderComponentOverview(themeConfig.sidebar['/lib/']));
                }
            });
        }
    },
    vite: {
        plugins: [{
            name: 'zui-docs-code-copy-feedback',
            enforce: 'pre',
            transform(code, id) {
                if (!id.split('?')[0].endsWith('/vitepress/dist/client/app/composables/copyCode.js')) return;
                // Keep VitePress's delegated listener, text extraction and legacy clipboard fallback.
                const feedback = /copyToClipboard\(text\)\.then\(\(\) => \{[\s\S]*?timeoutIdMap\.set\(el, timeoutId\);\s*}\);/;
                const fallback = "document.execCommand('copy');";
                const restoreFocus = 'previouslyFocusedElement.focus();\n        }';
                if (!feedback.test(code) || !code.includes(fallback) || !code.includes(restoreFocus)) {
                    this.error('Review the VitePress code-copy integration after upgrading.');
                }
                const adapter = fileURLToPath(new URL('./copy-code-block.ts', import.meta.url));
                return `import {copyCodeBlock} from ${JSON.stringify(adapter)};\n` + code
                    .replace(feedback, 'void copyCodeBlock(el, () => copyToClipboard(text), timeoutIdMap);')
                    .replace(fallback, "try { if (!document.execCommand('copy')) throw new Error('Clipboard unavailable'); } finally {")
                    .replace(restoreFocus, restoreFocus + '\n        }');
            },
        }, {
            name: 'zui-docs-navigation',
            enforce: 'pre',
            transform(code, id) {
                // VitePress 1.6 does not expose these navigation labels or overlay events as theme options.
                if (!id.includes('/vitepress/dist/client/theme-default/')) {
                    return;
                }
                const changes: Record<string, [string, string][]> = {
                    'VPNavBarHamburger.vue': [['aria-label="mobile navigation"', 'aria-label="主导航"']],
                    'VPNavBarExtra.vue': [['label="extra navigation"', 'label="更多导航选项"']],
                    'VPNavBarMenu.vue': [['Main Navigation', '主导航']],
                    'VPNav.vue': [[
                        '<header v-if="hasNavbar"',
                        `<header v-if="hasNavbar"
    @focusout="isScreenOpen && $event.relatedTarget && !$event.currentTarget.contains($event.relatedTarget) && closeScreen()"
    @keydown.esc="if (isScreenOpen) { closeScreen(); $event.currentTarget.querySelector('[aria-controls=VPNavScreen]')?.focus() }"`,
                    ]],
                    'VPSidebar.vue': [['Sidebar Navigation', '侧边导航']],
                    'VPSidebarItem.vue': [
                        ['<div\n      v-if="item.text"', `<component :is="textTag" v-if="item.text && collapsible && !isLink && hasChildren">
      <button type="button" class="item" :aria-expanded="!collapsed" @click="toggle">
        <span class="text" v-html="item.text" />
        <span class="caret" aria-hidden="true"><span class="vpi-chevron-right caret-icon" /></span>
      </button>
    </component>
    <div v-else-if="item.text"`],
                        [':href="item.link"', `:href="item.link" :aria-current="isActiveLink ? 'page' : undefined"`],
                        ['aria-label="toggle section"', 'aria-label="展开或收起分组"'],
                    ],
                    'Layout.vue': [[
                        '<VPSidebar :open="isSidebarOpen">',
                        '<VPSidebar :open="isSidebarOpen" @focusout="isSidebarOpen && $event.relatedTarget && !$event.currentTarget.contains($event.relatedTarget) && closeSidebar()">',
                    ]],
                    'VPLocalNavOutlineDropdown.vue': [
                        ['<button @click="toggle"', '<button :aria-expanded="open" @click="toggle"'],
                        ['ref="main"', `ref="main"
    @focusout="open && $event.relatedTarget && !main?.contains($event.relatedTarget) && (open = false)"
    @keydown.esc="open && main?.querySelector('button')?.focus()"`],
                    ],
                    // Allow the search focus trap to capture its opener before selecting the input.
                    'VPLocalSearchBox.vue': [
                        ['onMounted(() => {\n  focusSearchInput()\n})', 'onMounted(() => nextTick(() => focusSearchInput()))'],
                        ['import localSearchIndex from', `import {prioritizeExactPage} from ${JSON.stringify(fileURLToPath(new URL('./search-ranking.ts', import.meta.url)))}\nimport localSearchIndex from`],
                        ['index\n      .search(filterTextValue)', 'prioritizeExactPage(index.search(filterTextValue), filterTextValue)'],
                    ],
                };
                const replacements = changes[id.slice(id.lastIndexOf('/') + 1)];
                if (!replacements) return;
                for (const [before, after] of replacements) {
                    if (!code.includes(before)) {
                        this.error(`VitePress navigation changed; review the adaptation for ${id}`);
                    }
                    code = code.replace(before, after);
                }
                return code;
            },
        }],
        define: {
            __ZUI_VERSION__: JSON.stringify(pkg.version),
        },
        server: {
            watch: {
                ignored: [
                    '**/.vitepress/dist/**',
                    '**/.vitepress/cache/**',
                    '**/public/zui/**',
                ],
            },
        },
    },
    vue: {
        template: {
            compilerOptions: {
                isPreTag: (tagName) => tagName === 'Props' || tagName === 'pre',
            },
        },
    },
    themeConfig,
});
