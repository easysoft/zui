import {execFile} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import Path from 'node:path';
import {pathToFileURL} from 'node:url';
import {promisify} from 'node:util';
import {expect, test, vi} from 'vitest';
import {project} from '../../lib/mindmap/example-data';
import {withBrowserGlobals} from '../helpers/browser-globals';

import type {Mindmap} from '@zui/mindmap';

const output = Path.resolve(import.meta.dirname, '../../test-results/mindmap-standalone');
const bundle = Path.join(output, 'zui.mindmap');

test('standalone Mindmap builds include styles and a complete native editor in ESM and UMD', async ({onTestFinished}) => {
    await promisify(execFile)(process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm', [
        'build', '--lib', 'mindmap', '--name', 'mindmap', '--out-dir', output,
    ], {cwd: Path.resolve(import.meta.dirname, '../..'), env: {...process.env, CI: '1'}});
    const css = await readFile(`${bundle}.css`, 'utf8');
    for (const name of ['.mindmap-node', '.mindmap-task', '.mindmap-progress', '.mindmap-edge', '.mindmap-toolbar', '.mindmap-view-switch', '.segmented-input', '.segmented-thumb', '.mindmap-minimap', '.mindmap-search', '.mindmap-move-to', '.mindmap-focus', '.mindmap-menu', '.mindmap-outline-item', '.mindmap-outline-grip', '.mindmap-outline-drop', '--mindmap-accent', '--mindmap-line-dash', '--mindmap-node-border']) {
        expect(css).toContain(name);
    }
    await withBrowserGlobals(async (dom) => {
        class Observer {
            observe = vi.fn();
            unobserve = vi.fn();
            disconnect = vi.fn();
        }
        vi.stubGlobal('ResizeObserver', Observer);
        onTestFinished(() => {
            vi.unstubAllGlobals();
        });
        Object.assign(dom.window, {requestAnimationFrame, cancelAnimationFrame, ResizeObserver: Observer});
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(dom.window.navigator, 'clipboard', {value: {writeText}});
        vi.spyOn(dom.window.document, 'hasFocus').mockReturnValue(true);
        const esm = await import(pathToFileURL(`${bundle}.esm.js`).href);
        dom.window.eval(await readFile(`${bundle}.js`, 'utf8'));
        const umd = (dom.window as unknown as {zui: typeof esm}).zui;
        for (const api of [esm, umd]) {
            const MapClass = api.Mindmap as typeof Mindmap;
            const host = document.createElement('div');
            document.body.append(host);
            for (let i = 0; i < 2; i++) {
                const map = new MapClass(host, {data: project, toolbar: false, theme: 'midnight'});
                map.render();
                const canvas = host.querySelector<HTMLElement>('.mindmap')!;
                expect(canvas.dataset.mindmapTheme).toBe('midnight');
                map.render({theme: {base: 'ink', accent: '#123456'}});
                expect(canvas.dataset.mindmapTheme).toBe('ink');
                expect(canvas.style.getPropertyValue('--mindmap-accent')).toBe('#123456');
                expect(map.fit()).toBe(false);
                await expect(map.exportPng()).rejects.toThrow(/visible/);
                expect(typeof map.copyAsImage).toBe('function');
                expect(host.querySelectorAll('.mindmap-node')).toHaveLength(21);
                expect(map.setView('outline')).toBe(true);
                map.render();
                expect(map.getView()).toBe('outline');
                expect(host.querySelectorAll('.mindmap-outline-item')).toHaveLength(21);
                expect(host.querySelectorAll('.mindmap-outline-grip')).toHaveLength(20);
                expect(map.exportMarkdown({format: 'heading', rootId: 'backlog'})).toBe('# 后续迭代\n## 日历视图\n## 批量修改负责人');
                map.render({view: 'map', toolbar: true});
                expect(map.getView()).toBe('map');
                expect(host.querySelector<HTMLInputElement>('.mindmap-view-switch.segmented input:checked')?.value).toBe('map');
                map.render({toolbar: false});
                expect(host.querySelectorAll('.mindmap-node')).toHaveLength(21);
                expect(await map.copyTodoList('backlog')).toBe(false);
                expect(map.openSearch('日历')).toBe(true);
                expect(map.getData()!.children![4].collapsed).toBe(true);
                expect(map.closeSearch()).toBe(true);
                expect(map.setTaskState(['calendar', 'batch-assign'], 'todo')).toBe(true);
                expect(map.getData()!.children![4].children![0].taskState).toBe('todo');
                expect(map.getTaskProgress('backlog')).toEqual({done: 0, total: 2});
                expect(map.setTaskFilter('todo')).toBe(true);
                expect(map.getTaskFilter()).toBe('todo');
                expect(map.setTaskFilter('all')).toBe(true);
                expect(map.undo()).toBe(true);
                expect(map.replaceText('日历', '日程', {all: true, rootId: 'backlog'})).toBe(1);
                expect(map.getData()!.children![4].children![0].text).toBe('日程视图');
                expect(map.undo()).toBe(true);
                const original = map.getData();
                map.render({taskFilter: 'todo'});
                expect(map.importMarkdown('# Release\n- [X] Plan\n- [ ] Ship', {mode: 'replace'})).toBe(true);
                expect(map.getTaskFilter()).toBe('all');
                map.render({taskFilter: 'todo'});
                expect(map.getTaskFilter()).toBe('todo');
                expect(map.getTaskProgress()).toEqual({done: 1, total: 2});
                expect(await map.copyTodoList()).toBe(true);
                expect(writeText).toHaveBeenLastCalledWith('- Release\n  - [ ] Ship');
                expect(map.exportMarkdown()).toBe('- Release\n  - [x] Plan\n  - [ ] Ship');
                expect(map.exportMarkdown({format: 'heading'})).toBe('# Release\n- [x] Plan\n- [ ] Ship');
                expect(map.undo()).toBe(true);
                expect(map.getData()).toEqual(original);
                expect(map.focusBranch('backlog')).toBe(true);
                expect(map.canUndo()).toBe(false);
                expect(map.exitFocus()).toBe(true);
                const beforeLevels = map.getData();
                expect(map.balanceBranches()).toBe(true);
                expect(map.getData()!.children![4].side).toBe('left');
                expect(map.undo()).toBe(true);
                expect(map.getData()).toEqual(beforeLevels);
                expect(map.expandToLevel(1)).toBe(true);
                expect(map.collapseAll()).toBe(true);
                expect(map.expandAll()).toBe(true);
                expect(map.undo() && map.undo() && map.undo()).toBe(true);
                expect(map.getData()).toEqual(beforeLevels);
                const selected = beforeLevels!.children!.slice(0, 2).map(node => node.id);
                expect(map.updateNode(selected[0], {text: 'Design\nReview'})).toBe(true);
                expect(map.splitNode(selected[0], 'siblings')).toBe(true);
                expect(map.getData()!.children!.slice(0, 2).map(node => node.text)).toEqual(['Design', 'Review']);
                expect(map.mergeNodes(map.getData()!.children!.slice(0, 2).map(node => node.id))).toBe(true);
                expect(map.getData()!.children![0]).toMatchObject({id: selected[0], text: 'Design\nReview'});
                expect(map.undo()).toBe(true);
                expect(map.undo() && map.undo()).toBe(true);
                expect(map.getData()).toEqual(beforeLevels);
                expect(map.selectNodes(selected)).toBe(true);
                expect(map.getSelectedIds()).toEqual(selected);
                expect(map.openMoveTo()).toBe(true);
                expect(map.closeMoveTo()).toBe(true);
                expect(map.insertParent(selected, {id: 'group', text: 'Planning'})).toBe('group');
                expect(map.getData()!.children![0].children!.map(node => node.id)).toEqual(selected);
                expect(map.removeNode('group', {keepChildren: true})).toBe(true);
                expect(map.getData()).toEqual(beforeLevels);
                expect(map.undo()).toBe(true);
                expect(map.getData()!.children![0].id).toBe('group');
                expect(map.undo()).toBe(true);
                expect(map.getData()).toEqual(beforeLevels);
                expect(map.moveNodes(selected, {parentId: 'backlog'})).toBe(true);
                expect(map.removeNodes(selected)).toBe(true);
                expect(map.undo() && map.undo()).toBe(true);
                expect(map.getSelectedIds()).toEqual(selected);
                expect(map.getData()).toEqual(beforeLevels);
                expect(map.updateNode('backlog', {text: 'Release'})).toBe(true);
                const tree = map.getData()!;
                expect(tree.children?.[4]).toMatchObject({id: 'backlog', text: 'Release', collapsed: true});
                expect(map.toggleNode('backlog')).toBe(true);
                expect(tree.children![4].collapsed).toBe(true);
                expect(map.getData()!.children![4].collapsed).toBe(false);
                expect(map.canUndo() && map.undo()).toBe(true);
                expect(map.getData()).toEqual(tree);
                expect(map.canRedo() && map.redo()).toBe(true);
                expect(map.getData()!.children![4].collapsed).toBe(false);
                map.destroy();
                expect(host.childNodes.length).toBe(0);
                expect(MapClass.get(host)).toBeFalsy();
            }
            host.remove();
        }
        expect(Object.keys(umd).sort()).toEqual(Object.keys(esm).sort());
    });
});
