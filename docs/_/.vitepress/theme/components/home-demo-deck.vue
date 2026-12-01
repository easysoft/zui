<script setup lang="ts">
import {nextTick, onBeforeUnmount, onMounted, onUpdated, ref} from 'vue';
import HomeCode from './home-code.vue';
import message from '../home-demo-examples/message.html?raw';
import dtable from '../home-demo-examples/dtable.html?raw';
import form from '../home-demo-examples/form.html?raw';
import dropdown from '../home-demo-examples/dropdown.html?raw';

import type {Directive} from 'vue';

/** Server-rendered inline scripts would run while the page parses and again on init, so they run only here. */
function splitScripts(source: string) {
    const scripts: string[] = [];
    const html = source.replace(/<script>([\s\S]*?)<\/script>/g, (_, code: string) => {
        scripts.push(code);
        return '';
    }).trim();
    return {html, scripts};
}

const demos = [
    {id: 'message', title: '消息提示', icon: 'comment-line', attrs: ['zui-on-click'], source: message},
    {id: 'dtable', title: '数据表格', icon: 'table', attrs: ['<script>'], source: dtable},
    {id: 'form', title: '表单', icon: 'edit', attrs: ['zui-create', '<datalist>'], source: form},
    {id: 'dropdown', title: '下拉菜单', icon: 'list-ul', attrs: ['zui-create-dropdown', '<datalist>'], source: dropdown},
].map(demo => ({...demo, ...splitScripts(demo.source)}));
const deck = ref<HTMLElement>();
const active = ref(0);
const peeking = ref(-1);
let shuffle = 0;
let running: {card: HTMLElement; animation: Animation}[] = [];

type ZUIWindow = Window & {
    onZUIReady?: (callback: () => void) => void;
    zui?: {$: (node: HTMLElement) => {
        zui: () => unknown;
        zuiInit: (options: {beforeCreate: (element: HTMLElement) => boolean}) => void;
    }};
};

const vInitDemo: Directive<HTMLElement, string[]> = {
    mounted(host, {value: scripts}) {
        if (!scripts.length && !host.querySelector('[zui-create]')) return;
        const win = window as ZUIWindow;
        // ZUI's page pass creates these a zero timeout and a frame after zui.js runs and the DOM is ready;
        // popovers allow duplicate instances, so check for them after that frame.
        const init = () => win.onZUIReady?.(() => setTimeout(() => requestAnimationFrame(() => {
            const zui = win.zui;
            if (!zui || !host.isConnected) return;
            scripts.forEach((code) => {
                const script = document.createElement('script');
                script.textContent = code;
                host.append(script);
                script.remove();
            });
            zui.$(host).zuiInit({beforeCreate: element => !zui.$(element).zui()});
        })));
        if (document.readyState === 'complete') init();
        else addEventListener('load', init, {once: true});
    },
};

function depthOf(index: number) {
    return (index - active.value + demos.length) % demos.length;
}

function isPeeking(index: number) {
    return peeking.value >= 0 && depthOf(index) >= depthOf(peeking.value);
}

function peek(index: number, event?: PointerEvent) {
    if (event && event.pointerType !== 'mouse') return;
    if (depthOf(index)) peeking.value = index;
}

function unpeek(index: number) {
    if (peeking.value === index) peeking.value = -1;
}

function transformOf(card: HTMLElement) {
    return getComputedStyle(card).transform;
}

/**
 * Rotates the cyclic deck. Layers change at once, so the chosen card rises immediately;
 * cards sent to the back slide out from under it before tucking in behind the others.
 */
async function show(index: number, direction?: 1 | -1) {
    const cards = Array.from(deck.value?.children ?? []) as HTMLElement[];
    const count = demos.length;
    const steps = (index - active.value + count) % count;
    if (!steps || cards.length !== count) return;
    const forward = direction ? direction > 0 : steps * 2 <= count;
    const id = ++shuffle;
    const animate = typeof cards[0].animate === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = cards.map(transformOf);
    const leaving = forward ? cards.filter((_, i) => depthOf(i) < steps).sort((a, b) => depthOf(cards.indexOf(a)) - depthOf(cards.indexOf(b))) : [];
    const shuffled = new Set([...running.map(item => item.card), ...leaving]);
    running.forEach(({animation}) => animation.cancel());
    running = [];
    shuffled.forEach(card => card.classList.toggle('is-shuffling', animate));
    peeking.value = -1;
    active.value = index;
    await nextTick();
    if (id !== shuffle) return;
    cards[index].focus({preventScroll: true});
    if (!animate) return;

    const aside = getComputedStyle(deck.value!).getPropertyValue('--home-demo-aside').trim();
    running = [...shuffled].map((card) => {
        const i = cards.indexOf(card);
        const to = transformOf(card);
        const order = leaving.indexOf(card);
        if (order < 0) {
            return {card, animation: card.animate({transform: [from[i], to]}, {duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)'})};
        }
        return {card, animation: card.animate([
            {transform: from[i], easing: 'cubic-bezier(.25, .8, .4, 1)'},
            {offset: .42, transform: from[i] === 'none' ? aside : `${from[i]} ${aside}`, easing: 'cubic-bezier(.5, 0, .2, 1)'},
            {transform: to},
        ], {duration: 620, delay: order * 80, fill: 'backwards'})};
    });
    await Promise.allSettled(running.map(({animation}) => animation.finished));
    if (id !== shuffle) return;
    running = [];
    shuffled.forEach(card => card.classList.remove('is-shuffling'));
}

function onKeydown(event: KeyboardEvent) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step || !(event.target as HTMLElement).matches('.home-demo-card, .home-demo-select')) return;
    event.preventDefault();
    void show((active.value + step + demos.length) % demos.length, step);
}

/** Tints the zui-* attribute names that Shiki renders as separate tokens. */
function markDeclarations() {
    deck.value?.querySelectorAll<HTMLElement>('.home-code-body .line > span:not(.home-demo-attr-token)').forEach((token) => {
        const match = /^(\s*)(zui-[\w-]+)$/.exec(token.textContent ?? '');
        if (!match) return;
        const name = document.createElement('span');
        name.className = 'home-demo-attr';
        name.textContent = match[2];
        token.classList.add('home-demo-attr-token');
        token.replaceChildren(match[1], name);
    });
}

onMounted(markDeclarations);
onUpdated(markDeclarations);
onBeforeUnmount(() => {
    shuffle++;
    running.forEach(({animation}) => animation.cancel());
});
</script>

<template>
    <div ref="deck" class="home-demo-deck" role="group" aria-label="HTML 交互示例"
        :style="{'--count': demos.length}" @keydown="onKeydown">
        <article v-for="(demo, index) in demos" :key="demo.id" class="home-demo-card"
            :class="{'is-peeking': isPeeking(index), 'is-peeked': peeking === index}" :data-demo="demo.id"
            :data-depth="depthOf(index)" :style="{'--depth': depthOf(index)}"
            :aria-label="demo.title" tabindex="-1"
            @pointerenter="peek(index, $event)" @pointerleave="unpeek(index)">
            <button v-if="depthOf(index)" type="button" class="home-demo-select"
                :aria-label="`查看${demo.title}`" @click="show(index)"
                @focus="peek(index)" @blur="unpeek(index)"></button>
            <div :inert="depthOf(index) > 0" class="home-demo">
                <HomeCode label="HTML">
                    <template #label>
                        <span class="home-demo-title"><i :class="`icon icon-${demo.icon}`" aria-hidden="true"></i>{{ demo.title }}</span>
                        <span class="home-demo-attrs"><span v-for="attr in demo.attrs" :key="attr">{{ attr }}</span></span>
                    </template>
                    <slot :name="demo.id" />
                </HomeCode>
                <div class="home-demo-preview">
                    <span :id="`demo-result-${demo.id}`" class="home-demo-label">运行效果<span class="vpi-arrow-down" aria-hidden="true"></span></span>
                    <div v-init-demo="demo.scripts" class="home-demo-result scrollbar-hover vp-raw text-base" role="group" :aria-labelledby="`demo-result-${demo.id}`" v-html="demo.html"></div>
                </div>
            </div>
            <span class="home-demo-spine" aria-hidden="true">
                <i :class="`icon icon-${demo.icon}`"></i>
                <span class="home-demo-spine-title">{{ demo.title }}</span>
            </span>
        </article>
    </div>
</template>
