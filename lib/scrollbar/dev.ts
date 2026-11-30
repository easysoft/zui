import '@zui/utilities';
import 'zui-dev';
import {Fragment, h, render} from 'preact';
import {Scrollbar} from './src/main';
import {AutoScrollContainer} from './src/main-react';

let demo: HTMLElement | null = null;
let disposeScrollbar: (() => void) | undefined;

function dispose() {
    if (demo) {
        render(null, demo);
    }
    disposeScrollbar?.();
    disposeScrollbar = undefined;
}

function setup() {
    dispose();
    demo = document.getElementById('autoScrollExample');
    if (demo) {
        const host = demo;
        const rows = Array.from({length: 12}, (_, row) => h('tr', {key: row},
            Array.from({length: 16}, (_, col) => h('td', {key: col, class: 'border-r border-b p-2'},
                `${String.fromCharCode(65 + col)}${row + 1}`)),
        ));
        const table = h('table', {'aria-label': '单元格坐标'}, h('tbody', null, rows));
        const renderExample = (alwaysShowHints: boolean) => {
            render(h(Fragment, null,
                h('label', null, h('input', {type: 'checkbox', checked: alwaysShowHints, onChange: e => renderExample(e.currentTarget.checked)}), ' 常显边缘渐变'),
                h(AutoScrollContainer, {className: 'w-96 max-w-full h-32 rounded border', role: 'region', 'aria-label': '边缘悬停滚动示例', alwaysShowHints}, table),
            ), host);
        };
        renderExample(false);
    }
    const list = document.getElementById('scrollbarContent');
    const track = document.getElementById('scrollbarTrack');
    if (!list || !track) {
        return;
    }
    const wheelContainer = {current: track};
    const scrollList = (position: number) => {
        list.scrollTop = position;
    };
    const update = () => render(h(Scrollbar, {
        style: {position: 'relative'},
        wheelContainer,
        clientSize: list.clientHeight,
        scrollSize: list.scrollHeight,
        scrollPos: list.scrollTop,
        onScroll: scrollList,
    }), track);
    list.scrollTop = 160;
    list.addEventListener('scroll', update);
    const resize = new ResizeObserver(update);
    resize.observe(list);
    update();
    disposeScrollbar = () => {
        list.removeEventListener('scroll', update);
        resize.disconnect();
        render(null, track);
    };
}

onPageUpdate(setup);
import.meta.hot?.dispose(() => {
    dispose();
    document.removeEventListener('dev-page-load', setup);
    document.removeEventListener('dev-page-update', setup);
});
