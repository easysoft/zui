<script setup lang="ts">
import {onMounted, onUnmounted, ref} from 'vue';
import {useData, withBase} from 'vitepress';
import HomeFeatureTile from './home-feature-tile.vue';
import HomeBrandBackdrop from './home-brand-backdrop.vue';
import HomeShowcase from './home-showcase.vue';
import {createTheme, presets} from '../theme-model';
import {theme, updateTheme} from '../theme-state';
import {changeTheme} from '../theme-transition';
import '../home-landing.css';
import '../home-showcase.css';

const repository = 'https://github.com/easysoft/zui';
const changelogHref = withBase('/guide/about/changelog.html');
const {isDark, page} = useData();
const resources = [
    {text: 'GitHub 源码', href: repository},
    {text: '发布日志', href: changelogHref},
    {text: '问题反馈', href: `${repository}/issues`},
    {text: 'MIT 许可', href: `${repository}/blob/main/LICENSE`},
];
const demoPresets = ['zui', 'forest', 'iris', 'sunset', 'ink', 'pop'].map(id => presets.find(preset => preset.id === id)!);

function applyPreset(id: string) {
    changeTheme(() => updateTheme(createTheme(id)));
}

function toggleAppearance() {
    changeTheme(() => {isDark.value = !isDark.value;});
}

const features = [
    {id: 'compose', title: 'CSS 工具类', description: '组合布局、间距和配色。', href: '/utilities/'},
    {id: 'interact', title: '交互组件', description: '添加菜单、弹窗和消息提示。', href: '/lib/components/'},
    {id: 'table', title: '数据表格', description: '支持排序、行选择和插件扩展。', href: '/lib/data/dtable/'},
    {id: 'theme', title: '主题定制', description: '统一调整配色、圆角和深浅模式。', href: '/guide/config/theme.html'},
    {id: 'build', title: '按需构建', description: '选取模块，生成项目所需的 CSS 和 JS。', href: '/guide/customize/build.html'},
];
const mounted = ref(false);
const tiles = ref<InstanceType<typeof HomeFeatureTile>[]>([]);
const reducedMotion = ref(false);
let media: MediaQueryList | undefined;
let tileObserver: IntersectionObserver | undefined;
let glowFrame = 0;
let glowX = 0;
let glowY = 0;
let glowLayers: HTMLElement[] = [];

function clearGlow() {
    cancelAnimationFrame(glowFrame);
    glowFrame = 0;
    glowLayers.forEach(layer => layer.style.removeProperty('--home-glow-visible'));
    glowLayers.length = 0;
}

function onGlowPointerMove(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || reducedMotion.value) return;
    glowX = event.clientX;
    glowY = event.clientY;
    if (!glowLayers.length) {
        glowLayers = Array.from((event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('.home-feature-glow'));
    }
    if (glowFrame) return;
    glowFrame = requestAnimationFrame(() => {
        glowFrame = 0;
        const positions = glowLayers.map(element => ({element, rect: element.getBoundingClientRect()}));
        for (const {element, rect} of positions) {
            element.style.setProperty('--home-glow-x', `${glowX - rect.left}px`);
            element.style.setProperty('--home-glow-y', `${glowY - rect.top}px`);
            element.style.setProperty('--home-glow-visible', '1');
        }
    });
}

function onPreferenceChange() {
    reducedMotion.value = media?.matches ?? true;
    if (reducedMotion.value) clearGlow();
}

function onVisibilityChange() {
    if (document.hidden) {
        tiles.value.forEach(tile => tile.settle());
        clearGlow();
    }
}

onMounted(() => {
    mounted.value = true;
    media = window.matchMedia('(prefers-reduced-motion: reduce)');
    onPreferenceChange();
    media.addEventListener('change', onPreferenceChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('scroll', clearGlow, {passive: true});
    if (!('IntersectionObserver' in window)) return;

    tileObserver = new IntersectionObserver((entries) => {
        let batchIndex = 0;
        for (const tile of tiles.value) {
            const entry = entries.find(item => item.target === tile.element);
            if (!entry) continue;
            if (entry.intersectionRatio >= 0.7) tile.enter(200 + batchIndex++ * 250);
            else if (!entry.isIntersecting) tile.settle();
        }
    }, {threshold: [0, 0.7]});
    tiles.value.forEach((tile) => {
        if (tile.element) tileObserver!.observe(tile.element);
    });
});

onUnmounted(() => {
    tileObserver?.disconnect();
    media?.removeEventListener('change', onPreferenceChange);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('scroll', clearGlow);
    clearGlow();
});
</script>

<template>
    <div class="home-landing">
        <HomeBrandBackdrop />
        <section class="home-hero" aria-labelledby="home-title">
            <div class="home-hero-copy">
                <a class="home-release" :href="changelogHref"><b>v3.1.0</b>新增 22 个组件，优化 16 个组件<span class="vpi-arrow-right"></span></a>
                <h1 id="home-title"><span class="home-title-line">回归 <code>&lt;HTML&gt;</code></span><span class="home-title-line">声明即界面</span></h1>
                <p class="home-intro">{{ page.description }}</p>
                <div class="home-actions">
                    <a class="btn primary size-lg home-primary" :href="withBase('/guide/start/')"><span class="home-primary-sheen" aria-hidden="true"></span>快速开始<span class="vpi-arrow-right"></span></a>
                    <a class="btn size-lg home-secondary" :href="withBase('/lib/components/')">
                        浏览组件
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" focusable="false">
                            <rect x="3" y="3" width="7" height="7" rx="1.5" />
                            <rect x="14" y="3" width="7" height="7" rx="1.5" />
                            <rect x="3" y="14" width="7" height="7" rx="1.5" />
                            <rect x="14" y="14" width="7" height="7" rx="1.5" />
                        </svg>
                    </a>
                </div>
            </div>
            <div class="home-demo-column">
                <slot name="demo" />
            </div>
            <div class="home-demo-themes backdrop-blur" role="group" aria-label="主题" @pointermove="onGlowPointerMove" @pointerleave="clearGlow" @pointercancel="clearGlow">
                <span class="home-feature-glow" aria-hidden="true"></span>
                <button v-for="preset in demoPresets" :key="preset.id" type="button" class="home-swatch" :disabled="!mounted" :style="{background: preset.settings.colors.primary}" :title="preset.name" :aria-label="`应用${preset.name}主题`" :aria-pressed="theme.preset === preset.id" @click="applyPreset(preset.id)">
                    <span v-if="theme.preset === preset.id" class="i-check" aria-hidden="true"></span>
                </button>
                <button type="button" class="home-swatch home-swatch-appearance" :disabled="!mounted" title="切换深浅模式" aria-label="深色模式" :aria-pressed="mounted ? isDark : undefined" @click="toggleAppearance">
                    <span class="vpi-sun" aria-hidden="true"></span>
                    <span class="vpi-moon" aria-hidden="true"></span>
                </button>
                <a class="home-swatch" :href="withBase('/guide/config/theme.html')" title="自定义主题" aria-label="自定义主题">
                    <svg width="12" height="12" viewBox="0 0 1024 1024" fill="currentColor" aria-hidden="true" focusable="false">
                        <path d="M922.857 0q40 0 70 26.571t30 66.571q0 36-25.714 86.286-189.714 359.429-265.714 429.714-55.429 52-124.571 52-72 0-123.714-52.857t-51.714-125.429q0-73.143 52.571-121.143l364.571-330.857q33.714-30.857 74.286-30.857zM403.429 590.857q22.286 43.429 60.857 74.286t86 43.429l0.571 40.571q2.286 121.714-74 198.286t-199.143 76.571q-70.286 0-124.571-26.571t-87.143-72.857-49.429-104.571-16.571-125.714q4 2.857 23.429 17.143t35.429 25.429 33.714 20.857 26.286 9.714q23.429 0 31.429-21.143 14.286-37.714 32.857-64.286t39.714-43.429 50.286-27.143 58.857-14.571 71.429-6z" />
                    </svg>
                </a>
            </div>
        </section>

        <section class="home-features" aria-labelledby="home-features-title" @pointermove="onGlowPointerMove" @pointerleave="clearGlow" @pointercancel="clearGlow">
            <h2 id="home-features-title" class="home-section-title">从布局到交互，按需组合</h2>
            <HomeFeatureTile v-for="feature in features" :key="feature.id" ref="tiles" v-bind="feature" :reduced-motion="reducedMotion">
                <div v-if="feature.id === 'compose'" class="home-compose">
                    <div class="home-wire-window compose-window">
                        <div class="home-window-top"><i></i><i></i><i></i></div>
                        <div class="compose-layout">
                            <div class="compose-sidebar"><b></b><i v-for="n in 4" :key="n"></i></div>
                            <div class="compose-content">
                                <span class="home-wire-bar compose-heading"></span>
                                <span class="home-wire-bar compose-subheading"></span>
                                <div class="compose-fields"><i></i><i></i></div>
                                <div class="compose-footer"><span class="home-wire-bar"></span><b></b></div>
                            </div>
                        </div>
                    </div>
                    <div class="compose-palette"><i></i><i></i><i></i></div>
                </div>

                <div v-else-if="feature.id === 'interact'" class="home-interact">
                    <div class="interact-trigger"><span class="home-wire-bar"></span><i></i></div>
                    <div class="home-wire-window interact-menu"><div v-for="n in 3" :key="n"><i></i><span class="home-wire-bar"></span></div></div>
                    <div class="home-wire-window interact-result"><i class="home-wire-check"></i><span class="home-wire-bar"></span></div>
                    <svg class="home-cursor" width="24" height="32" viewBox="0 0 24 32" fill="none"><path d="M3 2v24l6-6 5 10 4-2-5-9h9L3 2Z" /></svg>
                </div>

                <div v-else-if="feature.id === 'table'" class="home-wire-window home-table">
                    <div class="home-table-head"><i></i><span class="home-wire-bar"></span><b></b></div>
                    <div class="home-table-body"><div v-for="n in 4" :key="n" class="home-table-row" :class="`home-table-row-${n}`"><i></i><span class="home-wire-bar"></span><b></b></div></div>
                    <div class="home-table-foot"><i></i><i></i><i></i></div>
                </div>

                <div v-else-if="feature.id === 'theme'" class="home-theme-scene">
                    <div class="home-wire-window home-theme-preview home-theme-before"><div class="home-window-top"><i></i><i></i><i></i></div><div class="home-theme-preview-body"><span class="home-wire-bar"></span><span class="home-wire-bar"></span><i></i><b></b></div></div>
                    <div class="home-wire-window home-theme-preview home-theme-after"><div class="home-window-top"><i></i><i></i><i></i></div><div class="home-theme-preview-body"><span class="home-wire-bar"></span><span class="home-wire-bar"></span><i></i><b></b></div></div>
                    <div class="home-theme-palette"><i></i><i></i><i><span class="home-wire-check"></span></i></div>
                </div>

                <div v-else class="home-build">
                    <div class="build-modules"><div v-for="n in 3" :key="n" :class="`build-module-${n}`"><i></i><span class="home-wire-bar"></span><b class="home-wire-check"></b></div></div>
                    <svg class="build-connector" viewBox="0 0 48 112" width="48" height="112" aria-hidden="true" focusable="false">
                        <path class="build-route" d="M0 16H12Q24 16 24 28V44Q24 56 36 56H48" />
                        <path class="build-route" d="M0 96H12Q24 96 24 84V68Q24 56 36 56H48" />
                        <path class="build-beam build-beam-1" pathLength="100" d="M0 16H12Q24 16 24 28V44Q24 56 36 56H48" />
                        <path class="build-beam build-beam-3" pathLength="100" d="M0 96H12Q24 96 24 84V68Q24 56 36 56H48" />
                    </svg>
                    <div class="home-wire-window build-result"><span class="home-wire-bar"></span><span class="home-wire-bar"></span><span class="home-wire-bar"></span><i class="home-wire-check"></i></div>
                </div>
            </HomeFeatureTile>
        </section>

        <HomeShowcase :resources="resources">
            <template #install-download><slot name="install-download" /></template>
            <template #install-cdn><slot name="install-cdn" /></template>
            <template #install-npm><slot name="install-npm" /></template>
        </HomeShowcase>
    </div>
</template>
