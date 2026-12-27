import '@zui/button';
import '@zui/label';
import '@zui/utilities';
import 'zui-dev';
import {createRef, h, render} from 'preact';
import {Mindmap, type MindmapDensity, type MindmapLayout, type MindmapNode, type MindmapTheme} from './src/main';
import {Mindmap as MindmapView} from './src/main-react';
import {largeProject, project, releasePlan} from './example-data';

let map: Mindmap | undefined;
let custom: HTMLElement | null;
let events: AbortController | undefined;
const demo = window as Window & {mindmapDemo?: Mindmap};

const warmTheme: MindmapTheme = {
    base: 'forest',
    background: '#fff8ee', color: '#512d20', accent: '#b64314', borderColor: '#ecd7bd',
    branchColors: ['#ce5729', '#b78524', '#aa5268', '#ca7335', '#987345'],
    root: {borderRadius: 8},
    branch: {borderRadius: 6, borderWidth: 0},
    node: {borderRadius: 4, borderWidth: 0, background: 'var(--mindmap-bg)'},
};

function dispose() {
    events?.abort();
    map?.destroy();
    delete demo.mindmapDemo;
    if (custom) {
        render(null, custom);
    }
    map = undefined;
    custom = null;
}

function setup() {
    dispose();
    const host = document.getElementById('mindmapHost');
    if (!host) {
        return;
    }
    events = new AbortController();
    const {signal} = events;
    const status = document.getElementById('mindmapStatus')!;
    const examples = document.querySelector<HTMLSelectElement>('#mindmapExample')!;
    const theme = document.querySelector<HTMLSelectElement>('#mindmapTheme')!;
    const layout = document.querySelector<HTMLSelectElement>('#mindmapLayout')!;
    const autoFit = document.querySelector<HTMLInputElement>('#mindmapAutoFit')!;
    const overview = document.querySelector<HTMLInputElement>('#mindmapOverview')!;
    const undo = document.querySelector<HTMLButtonElement>('#mindmapUndo')!;
    const redo = document.querySelector<HTMLButtonElement>('#mindmapRedo')!;
    const importButton = document.querySelector<HTMLButtonElement>('#mindmapImport')!;
    importButton.addEventListener('click', () => {
        if (!map!.openImportPreview()) {
            status.textContent = '无法打开导入预览';
        }
    }, {signal});
    const syncHistory = () => {
        undo.disabled = !map?.canUndo();
        redo.disabled = !map?.canRedo();
    };
    document.getElementById('mindmapSearch')!.addEventListener('click', () => map!.openSearch(), {signal});
    undo.addEventListener('click', () => map!.undo(), {signal});
    redo.addEventListener('click', () => map!.redo(), {signal});
    const load = document.querySelector<HTMLButtonElement>('#mindmapLoad')!;
    const details = document.querySelector<HTMLDetailsElement>('#mindmapDetails')!;
    const preview = document.getElementById('mindmapPreview')!;
    let saved: MindmapNode | null = null;
    let changes = 0;
    map = new Mindmap(host, {
        data: project, showToggleButton: true, minimap: true,
        onAutoFitChange(enabled) {
            autoFit.checked = enabled;
        },
        onMinimapChange(visible) {
            overview.checked = visible;
        },
        onLayoutChange(value) {
            layout.value = value;
        },
        onThemeChange(value) {
            theme.value = value;
        },
        onChange() {
            syncHistory();
            status.textContent = `已编辑 ${++changes} 次`;
        },
    });
    demo.mindmapDemo = map;
    const restore = () => {
        const example = examples.value;
        map!.setData(example === 'tasks' ? releasePlan : example === 'project' ? project : largeProject(example === 'folded'));
        syncHistory();
        changes = 0;
        status.textContent = '';
    };
    examples.addEventListener('change', restore, {signal});
    theme.addEventListener('change', () => {
        map!.render({theme: theme.value === 'custom' ? warmTheme : theme.value});
    }, {signal});
    layout.addEventListener('change', () => {
        map!.render({layout: layout.value as MindmapLayout});
    }, {signal});
    const density = document.querySelector<HTMLSelectElement>('#mindmapDensity')!;
    density.addEventListener('change', () => {
        map!.render({density: density.value as MindmapDensity});
    }, {signal});
    document.getElementById('mindmapRestore')!.addEventListener('click', restore, {signal});
    for (const type of ['png', 'markdown'] as const) {
        document.getElementById(type === 'png' ? 'mindmapPng' : 'mindmapMarkdown')!.addEventListener('click', () => {
            if (!map!.openExportPreview({type})) {
                status.textContent = '无法打开导出预览';
            }
        }, {signal});
    }
    document.getElementById('mindmapSave')!.addEventListener('click', () => {
        saved = map!.getData();
        preview.textContent = JSON.stringify(saved, null, 4);
        load.disabled = !saved;
        details.hidden = !saved;
        details.open = true;
        status.textContent = '已导出当前快照';
    }, {signal});
    load.addEventListener('click', () => {
        if (saved) {
            map!.setData(saved);
            syncHistory();
            changes = 0;
            status.textContent = '已载入快照';
        }
    }, {signal});
    for (const [selector, option] of [
        ['#mindmapReadonly', 'readonly'], ['#mindmapAnimation', 'animation'], ['#mindmapAutoFit', 'autoFit'],
        ['#mindmapOverview', 'minimap'], ['#mindmapToolbar', 'toolbar'],
    ]) {
        const checkbox = document.querySelector<HTMLInputElement>(selector)!;
        checkbox.addEventListener('change', () => {
            if (option === 'readonly') {
                importButton.disabled = checkbox.checked;
            }
            map!.render({[option]: checkbox.checked});
            syncHistory();
        }, {signal});
    }
    custom = document.getElementById('mindmapCustom');
    if (custom) {
        const ref = createRef<MindmapView>();
        render(h(MindmapView, {
            ref, toolbar: false,
            data: {text: '版本发布', children: [
                {text: '功能开发', side: 'left', data: {done: true}},
                {text: '回归测试', side: 'right', data: {done: false}},
            ]},
            nodeRender(node) {
                if (node.data) {
                    const done = !!node.data.done;
                    return [node.text, h('button', {
                        type: 'button', className: `label ml-1 ${done ? 'success-pale' : 'primary-pale'}`,
                        onClick: () => ref.current?.updateNode(node.id, {data: {done: !done}}),
                    }, done ? '已完成' : '进行中')];
                }
            },
        }), custom);
    }
}

onPageUpdate(setup);

if (import.meta.hot) {
    import.meta.hot.dispose(() => {
        dispose();
        document.removeEventListener('dev-page-load', setup);
        document.removeEventListener('dev-page-update', setup);
    });
}
