import 'zui-dev';
import {h, render} from 'preact';
import {Scrollbar} from './src/main';
import {AutoScrollContainer} from './src/main-react';

let demo: HTMLElement | null = null;

function setup() {
    if (demo) {
        render(null, demo);
    }
    demo = document.getElementById('autoScrollExample');
    if (demo) {
        const rows = Array.from({length: 12}, (_, row) => h('tr', {key: row},
            Array.from({length: 16}, (_, col) => h('td', {key: col, class: 'border-r border-b p-2'},
                `${String.fromCharCode(65 + col)}${row + 1}`)),
        ));
        render(h(AutoScrollContainer, {className: 'w-96 max-w-full h-32 rounded border', role: 'region', 'aria-label': '边缘悬停滚动示例'},
            h('table', {'aria-label': '单元格坐标'}, h('tbody', null, rows))), demo);
    }
    const element = document.querySelector('#scrollbarExample');
    if (!element) {
        return;
    }
    render(h(Scrollbar, {
        clientSize: 320,
        scrollSize: 960,
        defaultScrollPos: 160,
        onScroll: scrollPos => console.log('scroll position:', scrollPos),
    }), element);
}

onPageUpdate(setup);
import.meta.hot?.dispose(() => {
    if (demo) {
        render(null, demo);
    }
    document.removeEventListener('dev-page-load', setup);
    document.removeEventListener('dev-page-update', setup);
});
