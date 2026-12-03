import minimist from 'minimist';
import type {DefaultTheme} from 'vitepress';
import preparedPages from '../doc-pages.json';
import preparedLibraries from '../public/zui-libs.json';
import {docCategories} from '../../../scripts/docs/categories';
import type {DocPage} from '../../../scripts/docs/pages';
import type {LibInfo} from '../../../scripts/libs/lib-info';

const pages: readonly DocPage[] = preparedPages;
const libs = preparedLibraries as LibInfo[];
const libraries = new Map(libs.map(lib => [lib.name, lib]));
const argv = minimist(process.argv.slice(4).filter((x, i) => i || x !== '--'));
const includeNotReady = process.env.NODE_ENV === 'development' || argv.includeNotReady;

export const pageSources = new Map(pages.map(page => [page.target, page.sourcePath]));
export const preparedLibs = new Set(libs.map(lib => lib.zui.name));
export const extLibs = [...new Set(libs.flatMap(lib => lib.zui.extsName ? [lib.zui.extsName] : []))];

const orders: Record<string, number> = {
    介绍: 1,
    快速上手: 2,
    教程: 3,
    兼容性: 4,
    'CSS 组件': 1,
    便捷组件声明: 2,
    便捷事件绑定: 3,
    全局触发调用: 4,
    组件实例与生命周期: 5,
    'JSON UI': 1,
    'Web Component 使用与开发': 2,
    'Preact 组件与原生包装层': 3,
    开发: 4,
    打包: 5,
    组件库扩展: 6,
    'Cash（jQuery）扩展': 1,
    远程查询: 2,
};

export const themeConfig = {
    outline: [2, 3],
    search: {
        provider: 'local',
        options: {
            miniSearch: {
                options: {
                    extractField(doc, field) {
                        if (field === 'text' && !doc.titles.length) {
                            // Index the public component name on its main section, even if the introduction omits it.
                            const slug = doc.id.match(/\/lib\/[^/]+\/(?:@[^/]+\/)?([^/]+)\/#/)?.[1];
                            if (slug) return [doc.text, slug, slug.includes('-') && slug.replace(/-/g, '')].filter(Boolean).join(' ');
                        }
                        return doc[field];
                    },
                },
            },
            translations: {
                button: {
                    buttonText: '搜索文档',
                    buttonAriaLabel: '搜索文档'
                },
                modal: {
                    displayDetails: '显示详细列表',
                    noResultsText: '无法找到相关结果',
                    resetButtonTitle: '清除查询条件',
                    backButtonTitle: '关闭搜索',
                    footer: {
                        selectText: '选择',
                        navigateText: '切换',
                        closeText: '关闭'
                    }
                }
            }
        }
    },
    nav: [
        {text: '文档', link: '/guide/', activeMatch: '^/guide/'},
        {text: 'CSS 工具类', link: '/utilities/', activeMatch: '^/utilities/'},
        {text: '组件', link: '/lib/components/', activeMatch: '^/lib/'},
        {text: 'ZUI1', link: 'https://openzui.com/1/'},
        {text: 'ZIN', link: 'https://openzui.com/zin/'},
    ],
    socialLinks: [
        {icon: 'github', link: 'https://github.com/easysoft/zui'}
    ],
    editLink: {
        pattern: (payload) => {
            return `https://github.com/easysoft/zui/edit/main/${payload.frontmatter.sourcePath}`;
        },
        text: '在 GitHub 上编辑',
    },
    footer: {
        message: 'MIT License (MIT)',
        copyright: '©2026 <a class="text-inherit" href="https://www.chandao.com/" target="_blank">禅道软件</a> &nbsp; <a class="text-inherit" href="https://beian.miit.gov.cn/" target="_blank">鲁ICP备18054969号-42</a> &nbsp; <a class="text-inherit" href="http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=37021002001247" target="_blank"><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAARCAMAAADjcdz2AAACJVBMVEUAAADZnT6agFDjwmb4zkd5cVzcqkrFkUbQmT/VnD6sjlLZq0vUpkrToUTTmUDYqE20iEPhuFrcsVW9ij7itFE+SFhcTFXYrVN3YVPfr07FiT7XlzbloEPjmz6zmFg1PlaMa09cQkzQnETgqUDehznchDbHqmKyhEfcoEXZmkPMjzjDhTU5MlXVoUWDYkXRmDzZsliNbkjkskrVpE/kwWXgslOPbUfWnUPQl0GQbkfVm0DPoEuziD7guFG7jj7fsFTXpEq7kETbr1Dcq0/BlErYokbjuFrr2oXLlDvjv2C/fDLhwGDYpkbIkUHdxmzjvV7/71DtyFvRi0bgs2lpV1nrtFa7nFTbq1PjtFJjXFIAAFLquFDjr03oskvWnErTnkjdokXSnUXdjkErAEDdhD7IjT3doDvdgTjaYDeOVje/gDTZXTHVAAnVAAD82W730m3pv2rzyWHsxF/vwF/ht11WSVziqluThltNWlnyx1joulg1T1gAB1jkuVdfTFcVQFcrPVTfsVPWqFOMdFOihFKHc1IANFKwkFGih1FQVFFLOU/agk6be05dTE7qq03OpE0AAE3dr0zmn0vkm0vhrErhq0rhpErLnkfRiUbUjkW6h0XWoETZg0TXd0PNmULTlkLZdEHYbUCKTD/SlDnJjTiONjfVdTSIOzOKADHYTjCPPzCGMC2dAC2LMSrXRijWPyXUIh/XHR7WKh3XNBzUAAzbLADcIgAn27fQAAAAU3RSTlMABP44DP7+/v7+/f39/b2jmYJ+XBb+/v7+/v7+/f38/Pz8/Pz8/Pv7+/v7+/rx6efk5OLf2dfKycXDsKOhnZWRkY+MhYN8d0tKSEhFQjMtGxAOC2vplscAAAEUSURBVBjTYwCDAGEzS2EWBghgZBAR0GPqaekwdGQBckBAoLRdU1VFIyzEBcwVsenikt3SPXeDjFyvHUibR518+PqM7OyMzZKiIT4MDMwGOqxluZtWrsvJncYqZuTP4J6vGDklZ2Fw8IKNMZESlX4MTrEKUdMTZsTFzSzon8BUKMjAH6teszR9WVLSnJRFUWp5tgyeUzmr12xNnzQ5ZduKCrYibwbj+DSu5NXLMzNXrU0OU07gY3Ao5ljc2tnAVF7f1iwdH+rKwGAfwcHJLRVTMos9KzHCGegwL11x3olsqUvmzWZP1PcFCpiHNvHwcvMoaWlnpfZZAQUCBU1qo6ui0+aHN5q6BUECgFmI34LPWogZ5HkAzhlMC/EnxE0AAAAASUVORK5CYII=" class="inline">鲁公网安备37021002001247号</a>',
    },
    lastUpdatedText: '上次更新',
    outlineTitle: '本页目录',
    sidebarMenuLabel: '菜单',
    returnToTopLabel: '返回顶部',
    darkModeSwitchLabel: '外观',
    darkModeSwitchTitle: '切换到深色模式',
    lightModeSwitchTitle: '切换到浅色模式',
    langMenuLabel: '切换语言',
    skipToContentLabel: '跳转到正文',
    notFound: {
        title: '找不到这个页面',
        quote: '请检查地址，或使用顶部搜索查找文档。',
        linkText: '返回首页',
        linkLabel: '返回 ZUI 3 首页',
    },
    docFooter: {
        prev: '上一篇',
        next: '下一篇'
    },
    sidebar: createSidebar(),
} satisfies DefaultTheme.Config;

interface NavPage {
    category: string;
    text: string;
    link: string;
    lib?: LibInfo;
}

function comparePages(a: NavPage, b: NavPage): number {
    const orderA = orders[a.text];
    const orderB = orders[b.text];
    if (orderA !== undefined && orderB !== undefined) return orderA - orderB;
    if (!a.lib || !b.lib) return Number(!!a.lib) - Number(!!b.lib) || a.text.localeCompare(b.text);
    if (a.lib.name === b.lib.name) {
        return Number(b.link.endsWith('/index.md')) - Number(a.link.endsWith('/index.md')) || a.link.localeCompare(b.link);
    }
    return a.lib.zui.order - b.lib.zui.order || a.lib.zui.name.localeCompare(b.lib.zui.name);
}

function createSidebar(): Record<string, DefaultTheme.SidebarItem[]> {
    const entries = new Map<string, NavPage>();
    for (const page of pages) {
        if (!page.category || page.target === 'lib/components/index.md') continue;
        const lib = page.libName ? libraries.get(page.libName) : undefined;
        const wip = page.title.endsWith('[WIP]');
        if (!includeNotReady && (wip || lib?.zui.notReady)) continue;
        const label = page.sidebarTitle ?? page.title.replace(/\s*\[WIP\]$/, '');
        const badges = [lib?.zui.extsName, lib?.zui.notReady && 'DEV', wip && 'WIP'];
        const text = [label, ...badges.filter(Boolean).map(badge => '<code>' + badge + '</code>')].join(' ');
        entries.set(page.target, {category: page.category, text, link: '/' + page.target, lib});
    }

    // A scoped extension can supply its version of an existing built-in page.
    // Keep the built-in position in the sidebar when both versions are selected.
    for (const [target, entry] of entries) {
        const name = entry.lib?.zui.name;
        if (!name?.startsWith('@')) continue;
        const builtinTarget = [entry.category, name.split('/').at(-1), target.split('/').at(-1)].join('/');
        const builtin = entries.get(builtinTarget);
        if (builtin?.link === '/' + builtinTarget) {
            builtin.link = entry.link;
            builtin.text = entry.text;
            entries.delete(target);
        }
    }

    const groups = new Map<string, NavPage[]>();
    for (const entry of entries.values()) {
        const group = groups.get(entry.category);
        if (group) group.push(entry);
        else groups.set(entry.category, [entry]);
    }
    const sidebars: Record<string, DefaultTheme.SidebarItem[]> = {
        '/guide/': [{text: '文档指引', link: '/guide/'}],
        '/utilities/': [{text: '工具类总览', link: '/utilities/'}],
        '/lib/': [{text: '组件总览', link: '/lib/components/'}],
    };
    for (const {id, text, collapsed, hidden} of docCategories) {
        const section = '/' + id.split('/')[0] + '/';
        const sidebar = sidebars[section] ||= [];
        const group = groups.get(id);
        if (hidden || !group?.length) continue;
        sidebar.push({text, collapsed, items: group.sort(comparePages).map(({text, link}) => ({text, link}))});
    }
    return sidebars;
}
