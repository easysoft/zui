import {act, fireEvent, render} from '@testing-library/preact';
import {createRef} from 'preact';
import {beforeEach, describe, expect, it, onTestFinished, vi} from 'vitest';
import {getReactComponent} from '@zui/core';
import {Mindmap, type MindmapOptions} from '@zui/mindmap';
import {Mindmap as MindmapView} from '@zui/mindmap/react';
import {project} from '../../lib/mindmap/example-data';
import {flushAnimationFrame} from '../setup/dom';

const disconnect = vi.fn();
beforeEach(() => {
    disconnect.mockClear();
    vi.stubGlobal('ResizeObserver', class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = disconnect;
    });
});

async function mount(options: MindmapOptions = {}) {
    const host = document.createElement('div');
    document.body.append(host);
    const map = new Mindmap(host, {data: project, showToggleButton: true, ...options});
    await act(async () => {
        await flushAnimationFrame();
        await vi.advanceTimersByTimeAsync(2);
    });
    const tree = host.querySelector<HTMLElement>('[role=tree]')!;
    const item = (id: string) => host.querySelector<HTMLElement>(`.mindmap-node[data-id="${id}"]`)!;
    const input = () => host.querySelector<HTMLTextAreaElement>('.mindmap-editor')!;
    return {host, map, tree, outline: host.querySelector<HTMLElement>('.mindmap-outline')!, item, input};
}

function clipboard() {
    const entries = new Map<string, string>();
    const clipboardData = {
        getData: (type: string) => entries.get(type) ?? '',
        setData: (type: string, value: string) => entries.set(type, value),
    };
    return {clipboardData, cancelable: true};
}

describe('Mindmap outline', () => {
    const data: MindmapOptions['data'] = {id: 'r', text: 'Root', children: [
        {id: 'a', text: 'First', side: 'left', children: [{id: 'a1', text: 'Child'}]},
        {id: 'b', text: 'Second', side: 'right', collapsed: true, children: [{id: 'b1', text: 'Hidden'}]},
        {id: 'c', text: 'Third', side: 'left'},
    ]};

    it('extends across visible levels in either direction without opening folded rows', async () => {
        const onSelect = vi.fn();
        const {tree: canvas, outline: tree, map} = await mount({data, view: 'outline', readonly: true, onSelect});
        const row = (id: string) => tree.querySelector<HTMLElement>(`[role=treeitem][data-id="${id}"]`)!;
        const step = (key: string) => fireEvent.keyDown(tree, {key, shiftKey: true});
        fireEvent.click(row('b'));
        fireEvent.click(row('a'), {shiftKey: true});
        expect(map.getSelectedIds()).toEqual(['b', 'a1', 'a']);
        expect(tree).toHaveAttribute('aria-activedescendant', row('a').id);
        step('ArrowDown');
        expect(map.getSelectedIds()).toEqual(['b', 'a1']);
        step('ArrowDown');
        step('ArrowDown');
        expect(onSelect).toHaveBeenLastCalledWith('c', ['b', 'c']);
        step('ArrowDown');
        expect(map.getSelectedIds()).toEqual(['b', 'c']);
        expect(row('b1')).toBeNull();
        fireEvent.keyDown(tree, {key: 'Delete'});
        expect(map.getData()!.children).toHaveLength(3);
        expect(map.canUndo()).toBe(false);
        fireEvent.click(row('a1'));
        step('ArrowUp');
        step('ArrowUp');
        expect(map.getSelectedIds()).toEqual(['a1', 'a', 'r']);
        step('ArrowUp');
        expect(map.getSelectedIds()).toEqual(['a1', 'a', 'r']);
        act(() => {
            map.setView('map');
        });
        fireEvent.click(canvas.querySelector('.mindmap-node[data-id=b]')!, {shiftKey: true});
        expect(map.getSelectedIds()).toEqual(['b']);
    });

    it('copies and deletes each outer branch once and restores the visible range on undo', async () => {
        const onChange = vi.fn();
        const {outline: tree, map} = await mount({data, view: 'outline', onChange});
        const initial = map.getData();
        fireEvent.click(tree.querySelector('[data-id=b]')!);
        fireEvent.click(tree.querySelector('[data-id=a]')!, {shiftKey: true});
        const transfer = clipboard();
        fireEvent.copy(tree, transfer);
        expect(transfer.clipboardData.getData('text/plain')).toBe('First\n\tChild\nSecond\n\tHidden');
        fireEvent.keyDown(tree, {key: 'Delete'});
        expect(map.getData()!.children?.map(node => node.id)).toEqual(['c']);
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'batch', changes: [
            expect.objectContaining({type: 'remove', id: 'a'}), expect.objectContaining({type: 'remove', id: 'b'}),
        ]}));
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(map.getData()).toEqual(initial);
        expect(map.getSelectedIds()).toEqual(['b', 'a1', 'a']);
    });

    it('moves a mixed range relative to its outer branches and preserves nested children', async () => {
        const {tree: canvas, outline: tree, map} = await mount({view: 'outline', data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'A', children: [{id: 'a1', text: 'A1'}, {id: 'a2', text: 'A2'}]},
            {id: 'b', text: 'B', children: [{id: 'b1', text: 'B1'}]},
            {id: 'c', text: 'C'},
        ]}});
        const before = map.getData();
        fireEvent.click(tree.querySelector('[data-id=a2]')!);
        fireEvent.click(tree.querySelector('[data-id=b1]')!, {shiftKey: true});
        const move = (key: string) => fireEvent.keyDown(tree, {key, altKey: true});
        const undo = () => {
            act(() => {
                expect(map.undo()).toBe(true);
            });
            expect(map.getData()).toEqual(before);
            expect(map.getSelectedIds()).toEqual(['a2', 'b', 'b1']);
        };
        move('ArrowRight');
        const nested = map.getData()!.children![0].children![0].children!;
        expect(nested.map(node => node.id)).toEqual(['a2', 'b']);
        expect(nested[1].children![0].id).toBe('b1');
        undo();
        move('ArrowLeft');
        expect(map.getData()!.children!.map(n => n.id)).toEqual(['a', 'a2', 'b', 'c']);
        expect(map.getData()!.children![2].side).toBe(before!.children![1].side);
        undo();
        move('ArrowUp');
        expect(map.getData()!.children![0].children!.map(n => n.id)).toEqual(['a2', 'b', 'a1']);
        undo();
        move('ArrowDown');
        expect(map.getData()!.children!.map(n => n.id)).toEqual(['a', 'c', 'a2', 'b']);
        undo();
        act(() => {
            map.setView('map');
        });
        fireEvent.keyDown(canvas, {key: 'ArrowDown', altKey: true});
        expect(map.getData()).toEqual(before);
    });

    it('only exposes grips for movable outline branches and never on the focused root', async () => {
        const {outline: tree, map} = await mount({data, view: 'outline', lang: 'en'});
        const grips = () => [...tree.querySelectorAll<HTMLElement>('.mindmap-outline-grip')].map(el => el.parentElement!.dataset.id);
        expect(grips()).toEqual(['a', 'a1', 'b', 'c']);
        expect(tree.querySelector('.mindmap-outline-grip')?.getAttribute('title')).toContain('Drag');
        act(() => {
            map.focusBranch('a');
        });
        expect(grips()).toEqual(['a1']);
        act(() => {
            map.exitFocus();
            map.updateNode('a', {readonly: true});
        });
        expect(grips()).toEqual(['b', 'c']);
        act(() => {
            map.render({draggable: false});
        });
        expect(grips()).toEqual([]);
        expect(tree.querySelector('.mindmap-outline-add')).not.toBeNull();
    });

    async function crossDrag() {
        const beforeChange = vi.fn();
        const view = await mount({data, view: 'outline', beforeChange, animation: false});
        const {tree, outline, item} = view;
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1000, 600));
        vi.spyOn(outline, 'getBoundingClientRect').mockReturnValue(new DOMRect(700, 50, 290, 500));
        vi.spyOn(outline, 'clientHeight', 'get').mockReturnValue(500);
        // Newly revealed descendants need the same geometry as the initial rows.
        vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
            return this.parentElement === outline ? 20 + Array.from(outline.children).indexOf(this) * 40 : 0;
        });
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
            return this.parentElement === outline ? 40 : 0;
        });
        const grip = outline.querySelector<HTMLElement>('[data-id="c"] .mindmap-outline-grip')!;
        grip.setPointerCapture = vi.fn();
        grip.hasPointerCapture = vi.fn().mockReturnValue(true);
        grip.releasePointerCapture = vi.fn();
        const pointer = (type: string, clientX: number, clientY: number) => {
            const event = new MouseEvent(type, {bubbles: true, cancelable: true, clientX, clientY});
            fireEvent(grip, Object.assign(event, {isPrimary: true, pointerId: 1}));
        };
        const marker = outline.querySelector<HTMLElement>('.mindmap-outline-drop')!;
        const target = {x: 500 + parseFloat(item('a').style.left), y: 300 + parseFloat(item('a').style.top)};
        return {...view, beforeChange, pointer, marker, target};
    }

    it('previews a map branch as a child or a sibling in the outline and commits only the release', async () => {
        const {map, tree, outline, item, marker, beforeChange} = await crossDrag();
        const before = map.getData();
        fireEvent.mouseDown(item('c'), {buttons: 1, clientX: 630, clientY: 320});
        fireEvent.mouseMove(document, {buttons: 1, clientX: 800, clientY: 130});
        await flushAnimationFrame();
        expect(marker.hidden).toBe(false);
        expect(marker).toHaveClass('is-child');
        expect(outline.querySelector('.is-outline-parent')).toHaveAttribute('data-id', 'a');
        const hint = tree.parentElement!.querySelector('.mindmap-drop-hint')!;
        expect(hint.querySelector('strong')).toHaveTextContent('移入');
        expect(hint.querySelector('bdi')).toHaveTextContent('First');
        expect(tree.querySelector('.is-dragging')).toBeNull();
        fireEvent.mouseMove(document, {buttons: 1, clientX: 800, clientY: 147});
        await flushAnimationFrame();
        expect(marker).not.toHaveClass('is-child');
        expect(marker.style.top).toBe('140px');
        expect(hint).toHaveTextContent('插入到下方');
        expect(beforeChange).not.toHaveBeenCalled();
        expect(map.getData()).toEqual(before);
        fireEvent.mouseUp(document, {clientX: 800, clientY: 147});
        expect(beforeChange).toHaveBeenCalledOnce();
        expect(map.getData()!.children!.map(child => child.id)).toEqual(['a', 'c', 'b']);
        expect(map.getSelectedIds()).toEqual(['c']);
        expect(outline).toHaveFocus();
        expect(marker.hidden).toBe(true);
        expect(hint).not.toBeInTheDocument();
        act(() => {
            map.undo();
        });
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        map.destroy();
    });

    it('copies selected map branches into an outline row when Alt is pressed mid-drag', async () => {
        const {map, item, marker, beforeChange} = await crossDrag();
        act(() => {
            map.selectNodes(['b', 'c']);
        });
        const before = map.getData()!;
        fireEvent.mouseDown(item('c'), {buttons: 1, clientX: 630, clientY: 320});
        fireEvent.mouseMove(document, {buttons: 1, clientX: 800, clientY: 130});
        await flushAnimationFrame();
        fireEvent.keyDown(document, {key: 'Alt', altKey: true});
        expect(marker).toHaveTextContent('+ Second +1');
        expect(marker.closest('.mindmap')!.querySelector('.mindmap-drop-hint strong')).toHaveTextContent('复制到');
        expect(marker.hidden).toBe(false);
        expect(beforeChange).not.toHaveBeenCalled();
        fireEvent.mouseUp(document, {clientX: 800, clientY: 130, altKey: true});
        expect(beforeChange).toHaveBeenCalledOnce();
        const children = map.getData()!.children!;
        expect(children.slice(1)).toEqual(before.children!.slice(1));
        const copies = children[0].children!.slice(1);
        expect(copies.map(node => node.text)).toEqual(['Second', 'Third']);
        expect(copies.map(node => node.id)).toEqual(map.getSelectedIds());
        act(() => {
            map.undo();
        });
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        map.destroy();
    });

    it('switches preview panes during a grip drag, restores scroll on Escape and moves to a map parent', async () => {
        const {map, tree, outline, item, marker, pointer, target, beforeChange} = await crossDrag();
        const before = map.getData();
        pointer('pointerdown', 750, 250);
        pointer('pointermove', target.x, target.y);
        expect(item('a')).toHaveClass('is-target');
        expect(marker.hidden).toBe(true);
        pointer('pointermove', 750, 114);
        expect(item('a')).not.toHaveClass('is-target');
        expect(marker.hidden).toBe(false);
        // The first event back on the map can land exactly at the dragged node's original center.
        pointer('pointermove', 500 + parseFloat(item('c').style.left), 300 + parseFloat(item('c').style.top));
        expect(marker.hidden).toBe(true);
        expect(tree.parentElement!.querySelector('.mindmap-drop-hint')).toHaveTextContent('不能放入自身或子节点');
        pointer('pointermove', 750, 114);
        expect(marker.hidden).toBe(false);
        outline.scrollTop = 30;
        fireEvent.keyDown(document, {key: 'Escape'});
        pointer('pointerup', 750, 114);
        expect(outline.scrollTop).toBe(0);
        expect(marker.hidden).toBe(true);
        expect(beforeChange).not.toHaveBeenCalled();
        expect(map.getData()).toEqual(before);
        pointer('pointerdown', 750, 250);
        pointer('pointermove', target.x, target.y);
        pointer('pointerup', target.x, target.y);
        expect(map.getData()!.children![0].children!.map(child => child.id)).toEqual(['a1', 'c']);
        expect(map.getSelectedIds()).toEqual(['c']);
        expect(tree).toHaveFocus();
        expect(tree.querySelector('.is-target, .is-dragging')).toBeNull();
        act(() => {
            map.undo();
        });
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        map.destroy();
    });

    it('explains an invalid outline destination without leaving a hint or changing data on cancellation', async () => {
        const {host, map, item, marker, beforeChange} = await crossDrag();
        const original = map.getData();
        fireEvent.mouseDown(item('a'), {buttons: 1, clientX: 365, clientY: 300});
        fireEvent.mouseMove(document, {buttons: 1, clientX: 800, clientY: 170});
        await flushAnimationFrame();
        const hint = host.querySelector('.mindmap-drop-hint')!;
        expect(hint).toHaveClass('is-invalid');
        expect(hint).toHaveTextContent('不能放入自身或子节点');
        expect(marker.hidden).toBe(true);
        fireEvent.mouseMove(document, {buttons: 1, clientX: 800, clientY: 210});
        await flushAnimationFrame();
        expect(hint).not.toHaveClass('is-invalid');
        expect(hint).toHaveTextContent('Second');
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(hint).not.toBeInTheDocument();
        expect(beforeChange).not.toHaveBeenCalled();
        expect(map.getData()).toEqual(original);
        map.destroy();
    });

    it('opens only after hovering a folded outline row for 500 ms and restores it on exit or Escape', async () => {
        const {map, outline, beforeChange, pointer, marker} = await crossDrag();
        const original = map.getData();
        const child = () => outline.querySelector('[data-id=b1]');
        const wait = (time: number) => act(async () => {
            await vi.advanceTimersByTimeAsync(time);
        });
        pointer('pointerdown', 750, 250);
        pointer('pointermove', 750, 194);
        await wait(510);
        expect(child()).toBeNull();
        pointer('pointermove', 750, 210);
        await wait(499);
        expect(child()).toBeNull();
        await wait(1);
        expect(child()).toBeInTheDocument();
        expect(marker.hidden).toBe(false);
        pointer('pointermove', 750, 250);
        expect(child()).toBeInTheDocument();
        pointer('pointermove', 750, 170);
        expect(child()).toBeNull();
        pointer('pointermove', 750, 210);
        await wait(500);
        expect(child()).toBeInTheDocument();
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(child()).toBeNull();
        expect(marker.hidden).toBe(true);
        expect(beforeChange).not.toHaveBeenCalled();
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
        map.destroy();
    });

    it('commits temporary outline expansion and a drop from the map as one undo step', async () => {
        const {map, item, outline, beforeChange} = await crossDrag();
        const original = map.getData();
        fireEvent.mouseDown(item('c'), {buttons: 1, clientX: 630, clientY: 320});
        fireEvent.mouseMove(document, {buttons: 1, clientX: 800, clientY: 210});
        await act(async () => {
            await vi.advanceTimersByTimeAsync(501);
        });
        expect(outline.querySelector('[data-id=b1]')).toBeInTheDocument();
        expect(map.getData()).toEqual(original);
        fireEvent.mouseMove(document, {buttons: 1, clientX: 800, clientY: 250});
        await flushAnimationFrame();
        expect(outline.querySelector('.is-outline-parent')).toHaveAttribute('data-id', 'b1');
        fireEvent.mouseUp(document, {clientX: 800, clientY: 250});
        expect(beforeChange).toHaveBeenCalledOnce();
        const parent = map.getData()!.children![1];
        expect(parent.collapsed).toBeFalsy();
        expect(parent.children![0].children![0].id).toBe('c');
        act(() => {
            map.undo();
        });
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
        map.destroy();
    });

    it('filters outline titles and notes locally and reveals a folded hit only on confirmation', async () => {
        const {host, map, tree, outline} = await mount({view: 'outline', readonly: true, data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'Release checklist'},
            {id: 'b', text: 'Planning', collapsed: true, children: [{id: 'c', text: 'Review', note: 'Before release'}]},
        ]}});
        const input = host.querySelector<HTMLInputElement>('.mindmap-outline-filter input')!;
        const rows = () => [...host.querySelectorAll('.mindmap-outline-filter [role=option]')];
        const original = map.getData();
        const stage = tree.querySelector<HTMLElement>('.mindmap-stage')!;
        const transform = stage.style.transform;
        outline.scrollTop = 48;
        input.focus();
        fireEvent.input(input, {target: {value: 'release'}});
        expect(rows()).toHaveLength(2);
        expect(rows()[1]).toHaveTextContent('Planning');
        expect(rows()[1].querySelector('mark')).toHaveTextContent('release');
        fireEvent.keyDown(input, {key: 'ArrowDown'});
        expect(input).toHaveAttribute('aria-activedescendant', rows()[1].id);
        fireEvent.keyDown(input, {key: 'Enter', isComposing: true});
        expect(tree.querySelector('.mindmap-node[data-id=c]')).toBeNull();
        expect(stage.style.transform).toBe(transform);
        expect(map.getSelectedIds()).toEqual([]);
        fireEvent.keyDown(input, {key: 'Escape'});
        expect(rows()).toHaveLength(0);
        expect(outline.scrollTop).toBe(48);
        fireEvent.input(input, {target: {value: 'absent'}});
        expect(host.querySelector('.mindmap-outline-empty')).toHaveTextContent('无匹配节点');
        fireEvent.input(input, {target: {value: 'Review'}});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(input).toHaveValue('');
        expect(outline).toHaveFocus();
        expect(map.getSelectedIds()).toEqual(['c']);
        expect(tree.querySelector('.mindmap-node[data-id=c]')).toHaveAttribute('aria-selected', 'true');
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
        map.destroy();
    });

    it('returns to an offscreen selection in either direction without disturbing the map or multiselect', async () => {
        const {host, map, tree, outline} = await mount({data, view: 'outline', readonly: true});
        vi.spyOn(outline, 'clientHeight', 'get').mockReturnValue(120);
        outline.querySelectorAll<HTMLElement>('.mindmap-outline-item').forEach((row, index) => {
            vi.spyOn(row, 'offsetTop', 'get').mockReturnValue(10 + index * 40);
            vi.spyOn(row, 'offsetHeight', 'get').mockReturnValue(40);
        });
        const back = () => host.querySelector<HTMLButtonElement>('.mindmap-outline-return');
        const scroll = (top: number) => {
            outline.scrollTop = top;
            fireEvent.scroll(outline);
        };
        scroll(70);
        expect(back()).toBeNull();
        act(() => {
            map.selectNodes(['c', 'a']);
        });
        const stage = tree.querySelector<HTMLElement>('.mindmap-stage')!;
        const transform = stage.style.transform;
        scroll(60);
        expect(back()).toHaveAttribute('data-direction', 'up');
        fireEvent.click(back()!);
        expect(outline.scrollTop).toBe(18);
        expect(outline).toHaveFocus();
        expect(back()).toBeNull();
        expect(map.getSelectedIds()).toEqual(['c', 'a']);
        expect(stage.style.transform).toBe(transform);
        act(() => {
            map.selectNode('c');
        });
        scroll(0);
        expect(back()).toHaveAttribute('data-direction', 'down');
        fireEvent.click(back()!);
        expect(outline.scrollTop).toBe(90);
        expect(back()).toBeNull();
        expect(map.getSelectedIds()).toEqual(['c']);
        expect(map.canUndo()).toBe(false);
        map.destroy();
    });

    it('shows the ancestors of the first visible outline row and jumps back without editing', async () => {
        const {host, map, outline} = await mount({data, view: 'outline', readonly: true});
        vi.spyOn(outline, 'clientHeight', 'get').mockReturnValue(120);
        outline.querySelectorAll<HTMLElement>('.mindmap-outline-item').forEach((row, index) => {
            vi.spyOn(row, 'offsetTop', 'get').mockReturnValue(10 + index * 40);
            vi.spyOn(row, 'offsetHeight', 'get').mockReturnValue(40);
        });
        const path = () => [...host.querySelectorAll<HTMLButtonElement>('.mindmap-outline-path button')];
        expect(path()).toHaveLength(0);
        outline.scrollTop = 60;
        fireEvent.scroll(outline);
        expect(path().map(button => button.textContent)).toEqual(['Root', 'First']);
        expect(map.getSelectedIds()).toEqual([]);
        fireEvent.click(path()[1]);
        expect(outline.scrollTop).toBe(18);
        expect(outline).toHaveFocus();
        expect(map.getSelectedIds()).toEqual(['a']);
        fireEvent.scroll(outline);
        expect(path().map(button => button.textContent)).toEqual(['Root']);
        fireEvent.click(path()[0]);
        expect(outline.scrollTop).toBe(0);
        expect(map.getSelectedIds()).toEqual(['r']);
        expect(path()).toHaveLength(0);
        expect(map.canUndo()).toBe(false);
        map.destroy();
    });

    it('highlights the other tree on hover without changing the view, selection or history', async () => {
        const {host, map, item, outline} = await mount({data, view: 'outline', readonly: true});
        const row = outline.querySelector<HTMLElement>('[data-id="a"]')!;
        const peer = item('a');
        const stage = host.querySelector<HTMLElement>('.mindmap-stage')!;
        const transform = stage.style.transform;
        outline.scrollTop = 32;
        fireEvent.pointerOver(row.querySelector('.mindmap-content')!);
        expect(peer).toHaveAttribute('data-peer-hover');
        fireEvent.pointerLeave(outline);
        expect(peer).not.toHaveAttribute('data-peer-hover');
        fireEvent.pointerOver(peer);
        expect(row).toHaveAttribute('data-peer-hover');
        expect(outline.scrollTop).toBe(32);
        expect(stage.style.transform).toBe(transform);
        fireEvent.pointerOver(item('b'));
        expect(row).not.toHaveAttribute('data-peer-hover');
        fireEvent.scroll(outline);
        expect(host.querySelector('[data-peer-hover]')).toBeNull();
        expect(map.getSelectedIds()).toEqual([]);
        expect(map.canUndo()).toBe(false);
        fireEvent.pointerOver(row);
        fireEvent.click(host.querySelector('.mindmap-list-toggle')!);
        expect(peer).not.toHaveAttribute('data-peer-hover');
        map.destroy();
    });

    it('resizes the outline with the keyboard and restores the preferred width until reset', async () => {
        const {host, map} = await mount({data, readonly: true});
        host.id = 'outline-width-test';
        const toggle = host.querySelector<HTMLButtonElement>('.mindmap-list-toggle')!;
        const handle = () => host.querySelector<HTMLElement>('[role="separator"]')!;
        const panel = () => handle().parentElement!;
        fireEvent.click(toggle);
        expect(handle()).toHaveAccessibleName('调整列表宽度');
        expect(handle()).toHaveAttribute('aria-controls', host.querySelector('.mindmap-outline')!.id);
        vi.spyOn(panel().parentElement!, 'clientWidth', 'get').mockReturnValue(900);
        vi.spyOn(panel(), 'offsetWidth', 'get').mockReturnValue(320);
        fireEvent.keyDown(handle(), {key: 'ArrowLeft'});
        expect(panel().style.width).toBe('336px');
        fireEvent.click(toggle);
        fireEvent.click(toggle);
        expect(panel().style.width).toBe('336px');
        fireEvent.keyDown(handle(), {key: 'Enter'});
        fireEvent.click(toggle);
        fireEvent.click(toggle);
        expect(panel().style.width).toBe('');
        expect(map.canUndo()).toBe(false);
        map.destroy();
    });

    it('toggles a separate outline without replacing the canvas or changing its zoom and history', async () => {
        const onViewChange = vi.fn();
        const {host, map, tree} = await mount({data, readonly: true, onViewChange, zoom: 1.2, minimap: true});
        const stage = tree.querySelector<HTMLElement>('.mindmap-stage')!;
        const transform = stage.style.transform;
        const toggle = host.querySelector<HTMLButtonElement>('.mindmap-list-toggle')!;
        expect(toggle).toHaveAccessibleName('列表');
        expect(toggle.type).toBe('button');
        expect(toggle.nextElementSibling).toHaveClass('mindmap-actions');
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
        expect(host.querySelector('.mindmap-outline, .mindmap-view-switch, .mindmap-divider')).toBeNull();
        fireEvent.click(toggle);
        const list = host.querySelector<HTMLElement>('.mindmap-outline')!;
        expect(list).toHaveFocus();
        expect(toggle).toHaveAttribute('aria-controls', list.id);
        expect(toggle).toHaveAttribute('aria-expanded', 'true');
        expect(map.getView()).toBe('outline');
        expect(host.querySelector('.mindmap-minimap')).not.toBeNull();
        expect(host.querySelector('.mindmap-stage')).toBe(stage);
        expect(stage.style.transform).toBe(transform);
        expect(onViewChange).toHaveBeenCalledExactlyOnceWith('outline');
        list.scrollTop = 46;
        fireEvent.click(toggle);
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
        expect(host.querySelector('.mindmap-outline')).toBeNull();
        expect(tree).toHaveFocus();
        expect(stage.style.transform).toBe(transform);
        fireEvent.click(toggle);
        const reopened = host.querySelector<HTMLElement>('.mindmap-outline')!;
        expect(reopened.scrollTop).toBe(46);
        fireEvent.keyDown(reopened, {key: 'Escape'});
        expect(map.getView()).toBe('map');
        expect(tree).toHaveFocus();
        expect(map.canUndo()).toBe(false);
        act(() => {
            map.render({toolbar: false, view: 'outline'});
        });
        expect(host.querySelector('.mindmap-list-toggle')).toBeNull();
        expect(host.querySelector('.mindmap-outline')).not.toBeNull();
        act(() => {
            map.render({toolbar: true, lang: 'en'});
        });
        expect(host.querySelector('.mindmap-list-toggle[aria-expanded=true]')).toHaveAccessibleName('List');
        expect(map.getView()).toBe('outline');
        expect(onViewChange.mock.calls).toEqual([['outline'], ['map'], ['outline'], ['map']]);
        map.destroy();
    });

    it('keeps the toolbar history buttons in sync with edits and read-only mode', async () => {
        const {host, map, tree, item, input} = await mount({data, hotkeys: {undo: 'F6', redo: false}});
        const [search, undo, redo, fullscreen] = host.querySelectorAll<HTMLButtonElement>('.mindmap-actions button');
        expect(search).toHaveAccessibleName('搜索节点');
        expect(undo).toHaveAttribute('title', '撤销 · F6');
        expect(redo).toHaveAttribute('title', '重做');
        expect(fullscreen).toHaveAccessibleName('进入全屏');
        expect(undo).toBeDisabled();
        expect(redo).toBeDisabled();
        fireEvent.click(item('a').querySelector('.mindmap-toggle')!);
        expect(undo).toBeEnabled();
        fireEvent.click(undo);
        expect(tree).toHaveFocus();
        expect(item('a1')).not.toBeNull();
        expect(undo).toBeDisabled();
        expect(redo).toBeEnabled();
        fireEvent.click(redo);
        expect(item('a1')).toBeNull();
        expect(redo).toBeDisabled();
        act(() => {
            map.editNode('a');
        });
        expect(undo).toBeDisabled();
        fireEvent.keyDown(input(), {key: 'Escape'});
        expect(undo).toBeEnabled();
        act(() => map.render({readonly: true}));
        expect(undo).toBeDisabled();
        fireEvent.click(search);
        const query = host.querySelector<HTMLInputElement>('[type=search]')!;
        expect(query).toHaveFocus();
        expect(search).toHaveAttribute('aria-expanded', 'true');
        fireEvent.keyDown(query, {key: 'Escape'});
        expect(search).toHaveAttribute('aria-expanded', 'false');
        expect(tree).toHaveFocus();
        map.destroy();
    });

    it('shares selection, edits, undo and folds between the floating outline and the canvas', async () => {
        const onChange = vi.fn();
        const {host, map, item, input} = await mount({data, view: 'outline', onChange});
        const panes = [...host.querySelectorAll<HTMLElement>('[role=tree]')];
        expect(panes).toHaveLength(2);
        const row = host.querySelector<HTMLElement>('.mindmap-outline-item[data-id="a1"]')!;
        fireEvent.click(row);
        for (const pane of panes) {
            const selected = pane.querySelector<HTMLElement>('[aria-selected=true]')!;
            expect(selected.dataset.id).toBe('a1');
            expect(document.getElementById(pane.getAttribute('aria-activedescendant')!)).toBe(selected);
        }
        fireEvent.click(row);
        expect(host.querySelectorAll('.mindmap-editor')).toHaveLength(1);
        expect(row).toContainElement(input());
        fireEvent.input(input(), {target: {value: 'Updated'}});
        fireEvent.keyDown(input(), {key: 'Enter'});
        expect(item('a1')).toHaveTextContent('Updated');
        expect(onChange).toHaveBeenCalledTimes(1);
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(row).toHaveTextContent('Child');
        fireEvent.click(item('a').querySelector('.mindmap-toggle')!);
        expect(host.querySelectorAll('[role=treeitem][data-id="a1"]')).toHaveLength(0);
        act(() => {
            expect(map.setView('map')).toBe(true);
        });
        expect(host.querySelectorAll('[role=tree]')).toHaveLength(1);
        expect(host.querySelector('.mindmap-outline')).toBeNull();
        map.destroy();
    });

    it('preserves selection, view callbacks and edit history when toggling the outline', async () => {
        const onViewChange = vi.fn();
        const onChange = vi.fn();
        const {host, map, tree, input} = await mount({data, onViewChange, onChange});
        const initial = map.getData();
        expect(map.getView()).toBe('map');
        act(() => {
            map.selectNodes(['a', 'c']);
            expect(map.setView('outline')).toBe(true);
            expect(map.setView('outline')).toBe(false);
        });
        expect(onViewChange).toHaveBeenCalledExactlyOnceWith('outline');
        expect(host.querySelectorAll('[role="tree"]')).toHaveLength(2);
        expect(tree.querySelector('.mindmap-stage')).not.toBeNull();
        const list = host.querySelector<HTMLElement>('.mindmap-outline')!;
        expect([...list.querySelectorAll<HTMLElement>('[role="treeitem"]')].map(el => el.dataset.id)).toEqual(['r', 'a', 'a1', 'b', 'c']);
        expect(map.getSelectedIds()).toEqual(['a', 'c']);
        expect(list.querySelectorAll('[aria-selected=true]')).toHaveLength(2);
        expect(map.canUndo()).toBe(false);
        expect(onChange).not.toHaveBeenCalled();
        act(() => {
            map.editNode('a1');
        });
        fireEvent.input(input(), {target: {value: 'Changed'}});
        act(() => {
            expect(map.setView('map')).toBe(true);
        });
        expect(map.getSelectedIds()).toEqual(['a1']);
        expect(host.querySelector('.mindmap-node.is-selected .mindmap-title')?.textContent).toBe('Changed');
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onViewChange.mock.calls).toEqual([['outline'], ['map']]);
        act(() => {
            expect(map.undo()).toBe(true);
            map.setView('outline');
        });
        expect(map.getData()).toEqual(initial);
        expect(map.canRedo()).toBe(true);
        act(() => {
            expect(map.redo()).toBe(true);
        });
        expect(tree.querySelector('.is-selected .mindmap-title')?.textContent).toBe('Changed');
    });

    it('navigates visible rows and shares readonly folds, focus and search with the map', async () => {
        const {map, tree: canvas, outline: tree, host} = await mount({data, view: 'outline', readonly: true, toolbar: false, minimap: true});
        const before = map.getData();
        const press = (key: string) => fireEvent.keyDown(tree, {key});
        expect(host.querySelector('.mindmap-minimap')).not.toBeNull();
        expect(host.querySelector('.mindmap-action-bar')).toBeNull();
        expect(tree.querySelector('.mindmap-outline-add')).toBeNull();
        expect(map.getView()).toBe('outline');
        act(() => {
            map.selectNode('a1');
        });
        press('ArrowDown');
        expect(map.getSelectedIds()).toEqual(['b']);
        press('ArrowRight');
        expect(tree.querySelector('[data-id=b1]')).not.toBeNull();
        press('ArrowRight');
        expect(map.getSelectedIds()).toEqual(['b1']);
        press('ArrowLeft');
        press('ArrowLeft');
        expect(map.getSelectedIds()).toEqual(['b']);
        expect(tree.querySelector('[data-id=b1]')).toBeNull();
        press('ArrowUp');
        expect(map.getSelectedIds()).toEqual(['a1']);
        act(() => {
            map.openSearch('Hidden');
        });
        expect(tree.querySelector('[data-match=current]')?.getAttribute('data-id')).toBe('b1');
        act(() => {
            map.closeSearch();
            map.focusBranch('b');
            map.setView('map');
        });
        expect(canvas.querySelectorAll('[role=treeitem]')).toHaveLength(2);
        expect(map.exportMarkdown()).toBe('- Second\n  - Hidden');
        act(() => {
            map.exitFocus();
            map.toggleNode('b');
            map.render({view: 'outline'});
        });
        expect(map.getView()).toBe('outline');
        const reopened = host.querySelector<HTMLElement>('.mindmap-outline')!;
        expect(reopened.querySelector('[data-id=b1]')).not.toBeNull();
        expect(map.editNode('b1')).toBe(false);
        expect(map.getData()).toEqual(before);
        act(() => map.render({readonly: false}));
        expect(reopened.querySelector('[data-id=b1]')).toBeNull();
        expect(map.canUndo()).toBe(false);
    });

    it('accepts Preact view changes while preserving custom display and the current data', () => {
        const ref = createRef<MindmapView>();
        const props = {ref, data, nodeRender: (node: {text: string}) => <b>{node.text}</b>};
        const ui = render(<MindmapView {...props} view="outline" />);
        const map = ref.current!;
        expect(ui.container.querySelector('.mindmap-outline-toggle')).not.toBeNull();
        act(() => {
            map.updateNode('a', {text: 'Changed'});
            map.setView('map');
        });
        ui.rerender(<MindmapView {...props} view="outline" theme="forest" />);
        expect(map.getView()).toBe('map');
        expect(ui.container.querySelector('[data-id=a].mindmap-node b')?.textContent).toBe('Changed');
        ui.rerender(<MindmapView {...props} view="map" />);
        ui.rerender(<MindmapView {...props} view="outline" showToggleButton={false} />);
        expect(map.getView()).toBe('outline');
        expect(ui.container.querySelector('.mindmap-outline-toggle')).toBeNull();
        expect(ui.container.querySelector('[data-id=a].mindmap-outline-item b')?.textContent).toBe('Changed');
        ui.unmount();
        expect(disconnect).toHaveBeenCalled();
    });
});

describe('Mindmap priority controls', () => {
    const data = {id: 'r', text: 'Release', children: [
        {id: 'a', text: 'Build', taskState: 'todo', tags: ['Dev'], priority: 'high'},
        {id: 'b', text: 'Ship', taskState: 'done', tags: ['Dev'], priority: 'high'},
        {id: 'c', text: 'Docs', taskState: 'todo', tags: ['Dev']},
        {id: 'd', text: 'Test', taskState: 'todo', priority: 'high'},
        {id: 'e', text: 'Notes', tags: ['Dev']},
    ]} as const;

    it('combines task status, priority and tag and keeps a new matching todo visible', async () => {
        const {host, tree, item, input, map} = await mount({data, lang: 'en'});
        const ids = () => [...tree.querySelectorAll<HTMLElement>('[role=treeitem]')].map(el => el.dataset.id);
        fireEvent.click(item('a').querySelector('.mindmap-priority')!);
        expect(map.getPriorityFilter()).toBe('high');
        expect(ids()).toEqual(['r', 'a', 'b', 'd']);
        act(() => {
            map.setTaskFilter('todo');
            map.setTagFilter('Dev');
            map.selectNode('a');
        });
        expect(ids()).toEqual(['r', 'a']);
        expect([...host.querySelectorAll('.mindmap-task-filter .mindmap-focus')].map(el => el.textContent)).toEqual(['High priority', '#Dev', 'Incomplete (1)']);
        fireEvent.keyDown(tree, {key: 'Enter'});
        expect(input()).toHaveFocus();
        fireEvent.input(input(), {target: {value: 'Follow up'}});
        fireEvent.keyDown(input(), {key: 'Enter', ctrlKey: true});
        expect(map.getData()?.children?.[1]).toMatchObject({text: 'Follow up', taskState: 'todo', priority: 'high', tags: [{name: 'Dev'}]});
        expect(ids()).toHaveLength(3);
        act(() => {
            map.undo();
            map.setPriorityFilter('unset');
        });
        expect(ids()).toEqual(['r', 'c']);
        act(() => {
            map.setTaskFilter('all');
            map.setTagFilter(null);
        });
        expect(ids()).toEqual(['r', 'c']);
        act(() => {
            map.setPriorityFilter(null);
        });
        expect(ids()).toEqual(['r', 'a', 'b', 'c', 'd', 'e']);
        expect(map.canUndo()).toBe(false);
    });

    it('sets priorities from the toolbar in one undo step and uses the sidebar with the outline open', async () => {
        const beforeChange = vi.fn(() => true);
        const {host, map, item} = await mount({data, lang: 'en', beforeChange});
        act(() => {
            map.selectNodes(['b', 'c', 'e']);
        });
        fireEvent.click(host.querySelector('.mindmap-node-tools [aria-label="Task priority"]')!);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(10);
        });
        const choice = document.querySelector<HTMLElement>('[role="menuitemradio"][aria-label="Medium priority"]')!;
        fireEvent.click(choice);
        expect(beforeChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'batch'}));
        expect(map.getData()?.children?.map(n => n.priority)).toEqual(['high', 'medium', 'medium', 'high', undefined]);
        act(() => {
            map.undo();
            map.setView('outline');
            map.selectNode('b');
            map.setNodeSidebar(true);
        });
        const priority = () => host.querySelectorAll<HTMLSelectElement>('.mindmap-sidebar select')[1];
        expect(priority().value).toBe('high');
        beforeChange.mockReturnValueOnce(false);
        fireEvent.change(priority(), {target: {value: 'low'}});
        expect(priority().value).toBe('high');
        fireEvent.change(priority(), {target: {value: 'low'}});
        expect(item('b').querySelector('.mindmap-priority')).toHaveAttribute('data-priority', 'low');
        expect(host.querySelector('.mindmap-outline-item[data-id="b"] .mindmap-priority')).toHaveAttribute('data-priority', 'low');
        act(() => {
            map.render({readonly: true});
        });
        expect(priority()).toBeDisabled();
        expect(map.setTaskPriority('b', null)).toBe(false);
        expect(host.querySelector('.mindmap-node-tools [aria-label="Task priority"]')).toBeNull();
    });
});

describe('Mindmap tag controls', () => {
    const data = {id: 'root', text: 'Map', children: [
        {id: 'a', text: 'A', taskState: 'todo', children: [
            {id: 'b', text: 'B', tags: ['Review'], taskState: 'done'},
            {id: 'c', text: 'C', tags: ['Test'], taskState: 'todo'},
        ]},
        {id: 'd', text: 'D', collapsed: true, children: [{id: 'e', text: 'E', tags: ['Review'], taskState: 'todo'}]},
    ]} as const;

    it('combines a tag and status on the same nodes and restores folds, history and selection', async () => {
        const {host, map, item} = await mount({data});
        const initial = map.getData();
        fireEvent.click(item('b'));
        fireEvent.click(item('b').querySelector('.mindmap-tag')!);
        expect(map.getTagFilter()).toBe('Review');
        expect(host.querySelector('.mindmap-task-filter')).toHaveTextContent('#Review · 2');
        expect(item('c')).toBeNull();
        expect(item('e')).toBeTruthy();
        act(() => {
            map.setTaskFilter('todo');
        });
        expect(item('a')).toBeNull();
        expect(item('d')).toBeTruthy();
        expect(host.querySelector('.mindmap-task-filter')).toHaveTextContent(/^#Review$/);
        act(() => {
            map.updateTag('Review', 'Review 2');
        });
        expect(map.getTagFilter()).toBe('Review 2');
        act(() => {
            map.undo();
        });
        expect(map.getTagFilter()).toBe('Review');
        act(() => {
            map.setTaskFilter('all');
        });
        expect(item('b')).toBeTruthy();
        expect(item('c')).toBeNull();
        act(() => {
            map.setTagFilter(null);
        });
        expect(item('e')).toBeNull();
        expect(map.getData()).toEqual(initial);
        expect(map.getSelectedIds()).toEqual(['b']);
        expect(map.canUndo()).toBe(false);
    });

    it('reuses the catalog and updates a mixed selection in one change', async () => {
        const beforeChange = vi.fn(() => true);
        const {host, map, item} = await mount({data, lang: 'en', beforeChange});
        fireEvent.click(item('b'));
        fireEvent.click(item('c'), {ctrlKey: true});
        fireEvent.click(host.querySelector('.mindmap-node-tools [aria-label="Manage tags"]')!);
        const picker = () => host.querySelector('.mindmap-tag-picker')!;
        const review = () => picker().querySelector('[aria-label="Review"]')!;
        expect(review()).toHaveAttribute('aria-checked', 'mixed');
        fireEvent.click(review());
        expect(review()).toHaveAttribute('aria-checked', 'true');
        beforeChange.mockReturnValueOnce(false);
        fireEvent.click(review());
        expect(review()).toHaveAttribute('aria-checked', 'true');
        expect(picker().querySelector('[role=alert]')).toBeTruthy();
        fireEvent.click(review());
        expect(item('b').querySelector('.mindmap-tag')).toBeNull();
        expect(item('c').querySelectorAll('.mindmap-tag')).toHaveLength(1);
        act(() => {
            map.undo();
        });
        expect(item('c').querySelectorAll('.mindmap-tag')).toHaveLength(2);
        fireEvent.input(picker().querySelector('input')!, {target: {value: 'Launch'}});
        fireEvent.click(picker().querySelector('.mindmap-tag-create button')!);
        expect(picker().querySelector('[aria-label="Launch"]')).toHaveAttribute('aria-checked', 'true');
        expect(beforeChange).toHaveBeenLastCalledWith(expect.objectContaining({type: 'batch'}));
        act(() => {
            map.render({readonly: true, view: 'outline'});
        });
        expect(picker()).toBeNull();
        expect(map.setTag('a', 'Blocked')).toBe(false);
        fireEvent.click(host.querySelector('.mindmap-outline-item [data-tag="Launch"]')!);
        expect(map.getTagFilter()).toBe('Launch');
    });
});

describe('Mindmap node sidebar', () => {
    it('edits the active node, follows references and keeps pinned details across views', async () => {
        const {host, map, item} = await mount({lang: 'en', data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'A', references: ['b']}, {id: 'b', text: 'B', readonly: true},
        ]}});
        const panel = () => host.querySelector<HTMLElement>('.mindmap-sidebar')!;
        const title = () => panel().querySelector('textarea')!;
        fireEvent.click(item('a'));
        fireEvent.click(host.querySelector('.mindmap-node-tools [aria-label="Node details"]')!);
        fireEvent.input(title(), {target: {value: 'Updated'}});
        fireEvent.blur(title());
        expect(map.getData()!.children![0].text).toBe('Updated');
        act(() => {
            map.undo();
        });
        expect(title().value).toBe('A');
        fireEvent.change(panel().querySelector('select')!, {target: {value: 'todo'}});
        expect(map.getData()!.children![0].taskState).toBe('todo');
        fireEvent.click(panel().querySelector('[aria-label="Pin sidebar"]')!);
        fireEvent.click(panel().querySelector('.mindmap-sidebar-ref')!);
        expect(map.getSelectedIds()).toEqual(['b']);
        expect(title()).toHaveAttribute('readonly');
        expect(title().value).toBe('B');
        fireEvent.click(panel().querySelector('.mindmap-sidebar-ref')!);
        expect(map.getSelectedIds()).toEqual(['a']);
        act(() => {
            map.setView('outline');
            map.selectNode(null);
        });
        expect(panel()).toBeTruthy();
        expect(panel().querySelector('textarea')).toBeNull();
        act(() => {
            map.selectNode('a');
            map.setView('map');
        });
        expect(title().value).toBe('A');
        fireEvent.click(panel().querySelector('[aria-label="Unpin sidebar"]')!);
        act(() => {
            map.selectNode(null);
        });
        expect(panel()).toBeNull();
    });

    it('rejects unsafe and vetoed sidebar edits and cancels with Escape', async () => {
        const {host, map} = await mount({data: {id: 'root', text: 'Root', note: 'Note'}, beforeChange: () => false});
        act(() => {
            map.selectNode('root');
            map.setNodeSidebar(true);
        });
        const panel = host.querySelector('.mindmap-sidebar')!;
        const link = panel.querySelector('input')!;
        fireEvent.input(link, {target: {value: 'javascript:bad'}});
        fireEvent.blur(link);
        expect(link).toHaveAttribute('aria-invalid', 'true');
        expect(map.getData()?.link).toBeUndefined();
        const note = panel.querySelectorAll('textarea')[1];
        fireEvent.input(note, {target: {value: 'New'}});
        fireEvent.blur(note);
        expect(note).toHaveAttribute('aria-invalid', 'true');
        fireEvent.keyDown(note, {key: 'Escape'});
        expect(note.value).toBe('Note');
        expect(map.canUndo()).toBe(false);
        fireEvent.keyDown(panel, {key: 'Escape'});
        expect(host.querySelector('.mindmap-sidebar')).toBeNull();
    });
});

describe('Mindmap node shortcuts', () => {
    it('follows selection across views and reuses guarded single and batch edits', async () => {
        const {host, tree, map, item} = await mount({lang: 'en', data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'A'}, {id: 'b', text: 'B'}, {id: 'c', text: 'C', readonly: true},
        ]}});
        const tools = () => host.querySelector('.mindmap-node-tools');
        const button = (name: string) => tools()?.querySelector(`button[aria-label="${name}"]`);
        expect(tools()).toBeNull();
        fireEvent.click(item('a'));
        fireEvent.click(button('Add bookmark')!);
        expect(map.getData()!.children![0].bookmarked).toBe(true);
        fireEvent.click(item('b'), {ctrlKey: true});
        fireEvent.click(item('c'), {ctrlKey: true});
        expect(button('Add note')).toBeNull();
        fireEvent.click(button('Make task')!);
        expect(map.getData()!.children!.map(n => n.taskState)).toEqual(['todo', 'todo', undefined]);
        expect(document.activeElement).toBe(tree);
        act(() => {
            map.undo();
            map.setView('outline');
            map.selectNode('a');
        });
        expect(host.querySelector('.mindmap-outline-panel')).toContainElement(tools());
        expect(host.querySelector('.mindmap-outline-item.is-selected')).toHaveAttribute('data-id', 'a');
        expect(button('Make task')).toBeTruthy();
        act(() => {
            map.editNode('a');
        });
        expect(tools()).toBeNull();
        fireEvent.keyDown(host.querySelector('textarea')!, {key: 'Escape'});
        act(() => {
            map.render({view: 'outline', readonly: true});
        });
        expect(host.querySelectorAll('.mindmap-node-tools')).toHaveLength(1);
        expect(button('Make task')).toBeNull();
        expect(button('Node actions')).toBeTruthy();
        act(() => {
            map.render({nodeToolbar: false});
        });
        expect(tools()).toBeNull();
    });
});

describe('Mindmap multiple selection', () => {
    const data: MindmapOptions['data'] = {id: 'r', text: 'Root', children: [
        {id: 'a', text: 'A', side: 'right', data: {owner: 'private'}, children: [{id: 'a1', text: 'A1'}]},
        {id: 'b', text: 'B', side: 'left', collapsed: true, children: [{id: 'b1', text: 'B1'}]},
        {id: 'c', text: 'C', side: 'right'},
        {id: 'd', text: 'D', side: 'right'},
        {id: 'e', text: 'E', side: 'left', readonly: true},
    ]};

    it('copies disjoint roots to the indicated slot with fresh IDs, one guard and no clipboard writes', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onChange = vi.fn();
        const {map, tree, item} = await mount({data, beforeChange, onChange});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const before = map.getData()!;
        const clip = clipboard();
        fireEvent.click(item('b'));
        fireEvent.copy(tree, clip);
        const original = ['d', 'a1', 'a'];
        act(() => {
            map.selectNodes(original);
        });
        const copy = async () => {
            fireEvent.mouseDown(item('a'), {buttons: 1, altKey: true, clientX: 540, clientY: 260});
            fireEvent.mouseMove(document, {buttons: 1, altKey: true, clientX: 540, clientY: 313});
            await flushAnimationFrame();
            expect(tree).toHaveClass('is-copying');
            expect(tree.querySelectorAll('.mindmap-copy-preview .mindmap-node')).toHaveLength(3);
            expect(tree.querySelector('.mindmap-copy-preview [id], .mindmap-copy-preview [data-id], .mindmap-copy-preview [role=treeitem]')).toBeNull();
            expect(tree.querySelector('.mindmap-copy-badge')).toHaveTextContent('+');
            expect(item('a')).not.toHaveClass('is-dragging');
            expect(map.getData()).toEqual(before);
            fireEvent.mouseUp(document, {altKey: true, clientX: 540, clientY: 313});
            expect(tree.querySelector('.mindmap-copy-preview, .mindmap-copy-badge')).toBeNull();
            expect(tree).not.toHaveClass('is-copying');
        };
        await copy();
        expect(beforeChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'addMany', parentId: 'r', index: 3}));
        expect(map.getData()).toEqual(before);
        expect(map.getSelectedIds()).toEqual(original);
        expect(map.canUndo()).toBe(false);
        await copy();
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'addMany', parentId: 'r', index: 3}));
        const result = map.getData()!;
        expect(result.children!.map(node => node.text)).toEqual(['A', 'B', 'C', 'A', 'D', 'D', 'E']);
        const [one, two] = result.children!.slice(3, 5);
        expect(one).toMatchObject({side: 'right', data: {owner: 'private'}, children: [{text: 'A1'}]});
        expect(one.children![0].id).not.toBe('a1');
        expect(one.id).not.toBe('a');
        expect(two.id).not.toBe('d');
        expect(map.getSelectedIds()).toEqual([one.id, two.id]);
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(map.getSelectedIds()).toEqual(original);
        expect(map.getData()).toEqual(before);
        act(() => {
            expect(map.redo()).toBe(true);
        });
        expect(map.getData()).toEqual(result);
        expect(map.getSelectedIds()).toEqual([one.id, two.id]);
        expect(clip.clipboardData.getData('text/plain')).toBe('B\n\tB1');
        fireEvent.click(item('c'));
        fireEvent.paste(tree, clip);
        expect(map.getData()!.children![2].children![0]).toMatchObject({text: 'B', collapsed: true, children: [{text: 'B1'}]});
    });

    it('counts the original sibling in copy slots and keeps folded copies independent when switching sides', async () => {
        const {map, tree, item} = await mount({data});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const before = map.getData()!;
        for (const id of ['a', 'b']) {
            const left = id === 'b';
            fireEvent.mouseDown(item(id), {buttons: 1, altKey: true, clientX: left ? 260 : 540, clientY: left ? 280 : 260});
            fireEvent.mouseMove(document, {buttons: 1, altKey: true, clientX: 610, clientY: 333});
            await flushAnimationFrame();
            expect(tree.querySelector('.mindmap-drop')).toBeVisible();
            fireEvent.mouseUp(document, {altKey: true, clientX: 610, clientY: 333});
            const children = map.getData()!.children!;
            expect(children.map(child => child.text)).toEqual(['A', 'B', 'C', id.toUpperCase(), 'D', 'E']);
            const added = children[3];
            expect(added.side).toBe('right');
            expect(added.id).not.toBe(id);
            expect(added.children![0].id).not.toBe(`${id}1`);
            expect(!!added.collapsed).toBe(left);
            expect(map.getSelectedIds()).toEqual([added.id]);
            act(() => {
                expect(map.undo()).toBe(true);
            });
            expect(map.getData()).toEqual(before);
        }
    });

    it('refuses to copy a branch containing a protected descendant and keeps the existing undo step', async () => {
        const {map, tree, item} = await mount({data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'A', side: 'left', children: [{id: 'locked', text: 'Locked', readonly: true}]},
            {id: 'b', text: 'B', side: 'right'},
        ]}});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        act(() => {
            map.updateNode('b', {text: 'Edited'});
        });
        const before = map.getData();
        for (const altKey of [true, false]) {
            fireEvent.mouseDown(item('a'), {buttons: 1, altKey, clientX: 260, clientY: 300});
            fireEvent.mouseMove(document, {buttons: 1, altKey, clientX: 540, clientY: 300});
            await flushAnimationFrame();
            if (!altKey) {
                expect(item('a')).toHaveClass('is-dragging');
                fireEvent.keyDown(tree, {key: 'Alt', altKey: true});
            }
            expect(tree.querySelector('.mindmap-copy-preview, .is-dragging')).toBeNull();
            fireEvent.mouseUp(document, {altKey: true, clientX: 540, clientY: 300});
            expect(map.getData()).toEqual(before);
        }
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(item('b')).toHaveTextContent('B');
    });

    it('cancels copy previews on Escape, replacement and protected targets without moving the originals', async () => {
        const onChange = vi.fn();
        const {map, tree, item} = await mount({data, onChange});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const before = map.getData()!;
        const drag = async (y: number) => {
            await flushAnimationFrame();
            fireEvent.mouseDown(item('c'), {buttons: 1, altKey: true, clientX: 540, clientY: 300});
            fireEvent.mouseMove(document, {buttons: 1, altKey: true, clientX: 260, clientY: y});
            await flushAnimationFrame();
            expect(tree).toHaveClass('is-copying');
        };
        await drag(320);
        fireEvent.mouseUp(document, {altKey: true, clientX: 260, clientY: 320});
        expect(map.getData()).toEqual(before);
        await drag(280);
        fireEvent.keyDown(tree, {key: 'Escape'});
        fireEvent.mouseUp(document);
        expect(map.getData()).toEqual(before);
        await drag(280);
        act(() => {
            map.setData({id: 'new', text: 'New'});
        });
        fireEvent.mouseUp(document);
        expect(map.getData()).toEqual({id: 'new', text: 'New'});
        expect(tree.querySelector('.mindmap-copy-preview, .mindmap-copy-badge, .is-dragging')).toBeNull();
        expect(map.canUndo()).toBe(false);
        expect(onChange).not.toHaveBeenCalled();
    });

    it('previews intersecting nodes in a box without changing the selection or history until release', async () => {
        const onSelect = vi.fn();
        const onChange = vi.fn();
        const nodeRender = vi.fn(() => undefined);
        const {map, tree, item, host} = await mount({data, onSelect, onChange, nodeRender, lang: 'en'});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const box = tree.querySelector<HTMLElement>('.mindmap-selection-box')!;
        const stage = tree.querySelector<HTMLElement>('.mindmap-stage')!;
        const transform = stage.style.transform;
        const original = map.getData();
        fireEvent.click(item('b'));
        onSelect.mockClear();
        nodeRender.mockClear();
        const move = async (clientX: number, clientY: number) => {
            fireEvent.mouseMove(document, {buttons: 1, clientX, clientY, shiftKey: true});
            await act(flushAnimationFrame);
        };
        const start = () => fireEvent.mouseDown(tree, {buttons: 1, clientX: 490, clientY: 230, shiftKey: true});
        start();
        await move(492, 231);
        expect(box).not.toBeVisible();
        await move(590, 360);
        expect(box).toBeVisible();
        expect(box).toHaveStyle({left: '490px', top: '230px', width: '100px', height: '130px'});
        expect(host.querySelector('.mindmap-selection')).toHaveTextContent('3');
        expect(item('b')).toHaveAttribute('aria-selected', 'false');
        expect(item('a1')).toHaveAttribute('aria-selected', 'false');
        expect(item('d')).toHaveAttribute('aria-selected', 'true');
        await move(590, 319);
        expect(item('d')).toHaveAttribute('aria-selected', 'false');
        expect(map.getSelectedIds()).toEqual(['b']);
        expect(onSelect).not.toHaveBeenCalled();
        expect(nodeRender).not.toHaveBeenCalled();
        fireEvent.keyDown(tree, {key: 'Escape'});
        fireEvent.mouseUp(document);
        expect(box).not.toBeVisible();
        expect(tree.querySelectorAll('.is-selected')).toHaveLength(1);
        expect(item('b')).toHaveAttribute('aria-selected', 'true');
        expect(onSelect).not.toHaveBeenCalled();
        // Moveable rebinds mousedown on the first frame after cancellation.
        await flushAnimationFrame();
        start();
        await move(590, 319);
        fireEvent.mouseUp(document, {clientX: 590, clientY: 319});
        fireEvent.click(tree, {detail: 1});
        expect(onSelect).toHaveBeenCalledExactlyOnceWith('c', ['a', 'c']);
        expect(nodeRender).toHaveBeenCalled();
        expect(map.getSelectedIds()).toEqual(['a', 'c']);
        expect(tree).toHaveAttribute('aria-activedescendant', item('c').id);
        expect(stage.style.transform).toBe(transform);
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
        expect(onChange).not.toHaveBeenCalled();
    });

    it('adds partially enclosed nodes in reverse and cancels a readonly box on blur or document replacement', async () => {
        const onSelect = vi.fn();
        const {map, tree, item} = await mount({data, readonly: true, draggable: false, onSelect});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 50, 800, 600));
        const box = tree.querySelector<HTMLElement>('.mindmap-selection-box')!;
        fireEvent.click(item('b'));
        onSelect.mockClear();
        const draw = async (add: boolean) => {
            fireEvent.mouseDown(tree, {buttons: 1, clientX: 650, clientY: 415, shiftKey: true, metaKey: add});
            fireEvent.mouseMove(document, {buttons: 1, clientX: 616, clientY: 350});
            await act(flushAnimationFrame);
        };
        await draw(true);
        expect(box).toHaveStyle({left: '576px', top: '300px', width: '34px', height: '65px'});
        expect(tree.querySelectorAll('.is-selected')).toHaveLength(3);
        fireEvent.mouseUp(document, {clientX: 616, clientY: 350});
        expect(onSelect).toHaveBeenCalledExactlyOnceWith('d', ['b', 'c', 'd']);
        await draw(false);
        fireEvent.blur(window);
        expect(box).not.toBeVisible();
        expect(map.getSelectedIds()).toEqual(['b', 'c', 'd']);
        expect(onSelect).toHaveBeenCalledOnce();
        await flushAnimationFrame();
        await draw(false);
        expect(box).toBeVisible();
        act(() => {
            map.setData({id: 'new', text: 'New'});
        });
        fireEvent.mouseUp(document);
        expect(box).not.toBeVisible();
        expect(map.getSelectedIds()).toEqual([]);
        expect(item('new')).toHaveAttribute('aria-selected', 'false');
    });

    it('extends, shrinks and toggles the selection while retaining a single active item', async () => {
        const onSelect = vi.fn();
        const {map, item, tree, input} = await mount({data, onSelect});
        expect(tree).toHaveAttribute('aria-multiselectable', 'true');
        fireEvent.click(item('d'));
        fireEvent.click(item('a'), {shiftKey: true});
        expect(map.getSelectedIds()).toEqual(['d', 'c', 'a']);
        expect(tree).toHaveAttribute('aria-activedescendant', item('a').id);
        expect(onSelect).toHaveBeenLastCalledWith('a', ['d', 'c', 'a']);
        expect(item('b')).toHaveAttribute('aria-selected', 'false');
        expect(item('a1')).toHaveAttribute('aria-selected', 'false');
        fireEvent.keyDown(tree, {key: 'ArrowDown', shiftKey: true});
        expect(map.getSelectedIds()).toEqual(['d', 'c']);
        fireEvent.keyDown(tree, {key: 'ArrowUp', shiftKey: true});
        expect(map.getSelectedIds()).toEqual(['d', 'c', 'a']);
        fireEvent.click(item('b'), {ctrlKey: true});
        fireEvent.click(item('c'), {metaKey: true});
        expect(map.getSelectedIds()).toEqual(['d', 'a', 'b']);
        fireEvent.keyDown(tree, {key: 'x'});
        fireEvent.keyDown(tree, {key: 'Enter'});
        expect(input()).toBeNull();
        fireEvent.click(item('b'));
        expect(input()).toBeNull();
        expect(map.getSelectedIds()).toEqual(['b']);
        expect(map.selectNodes(['a', 'b1'])).toBe(false);
        expect(map.getSelectedIds()).toEqual(['b']);
        act(() => {
            expect(map.selectNodes(['a', 'a', 'd'])).toBe(true);
        });
        map.getSelectedIds().pop();
        onSelect.mock.lastCall![1].pop();
        expect(map.getSelectedIds()).toEqual(['a', 'd']);
        fireEvent.keyDown(tree, {key: 'Escape'});
        expect(map.getSelectedIds()).toEqual([]);
        expect(onSelect).toHaveBeenLastCalledWith(null, []);
        expect(map.canUndo()).toBe(false);
    });

    it('guards a batch once, deletes nested branches once and restores the selection on undo', async () => {
        const onChange = vi.fn();
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const {map, item, tree, host} = await mount({data, onChange, beforeChange, lang: 'en'});
        const before = map.getData();
        fireEvent.click(item('a'));
        fireEvent.click(item('a1'), {metaKey: true});
        fireEvent.click(item('c'), {metaKey: true});
        fireEvent.keyDown(tree, {key: 'Delete'});
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        expect(beforeChange).toHaveBeenCalledTimes(1);
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.keyDown(tree, {key: 'Backspace'});
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'batch', id: 'a', changes: [
            expect.objectContaining({id: 'a', type: 'remove'}), expect.objectContaining({id: 'c', type: 'remove'}),
        ]}));
        expect(host.querySelector('.mindmap-notice')).toHaveTextContent('3 deleted');
        expect(map.getSelectedIds()).toEqual(['b']);
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(map.getData()).toEqual(before);
        expect(map.getSelectedIds()).toEqual(['a', 'a1', 'c']);
        expect(map.canUndo()).toBe(false);
        expect(onChange.mock.lastCall![0]).toMatchObject({type: 'batch', history: 'undo', changes: [{type: 'add'}, {type: 'add'}]});
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true, shiftKey: true});
        expect(map.getSelectedIds()).toEqual(['b']);
        expect(item('a')).toBeNull();
        expect(item('c')).toBeNull();
    });

    it('prefers a Markdown clipboard representation, with the same edit guard and history as plain paste', async () => {
        const onChange = vi.fn();
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const {map, item, tree} = await mount({data, beforeChange, onChange});
        fireEvent.click(item('b'));
        const before = map.getData();
        const clip = clipboard();
        clip.clipboardData.setData('text/plain', 'Title\nItem');
        clip.clipboardData.setData('text/markdown', '## Title\n- Item');
        fireEvent.paste(tree, clip);
        expect(map.getData()).toEqual(before);
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.paste(tree, clip);
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(map.getData()!.children![1].children![1]).toMatchObject({text: 'Title', children: [{text: 'Item'}]});
        expect(map.undo()).toBe(true);
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
    });

    it('copies and cuts an ordered forest with hidden descendants and keeps a rejected cut pending', async () => {
        const beforeChange = vi.fn();
        const onChange = vi.fn();
        const {map, item, tree} = await mount({data, beforeChange, onChange});
        const before = map.getData();
        const clip = clipboard();
        const select = () => {
            fireEvent.click(item('b'));
            fireEvent.click(item('a1'), {ctrlKey: true});
            fireEvent.click(item('a'), {ctrlKey: true});
        };
        select();
        expect(fireEvent.copy(tree, clip)).toBe(false);
        expect(clip.clipboardData.getData('text/plain')).toBe('A\n\tA1\nB\n\tB1');
        expect(fireEvent.paste(tree, clip)).toBe(true);
        fireEvent.click(item('d'));
        expect(fireEvent.paste(tree, clip)).toBe(false);
        const copies = map.getData()!.children![3].children!;
        expect(copies).toMatchObject([{text: 'A', data: {owner: 'private'}, children: [{text: 'A1'}]}, {text: 'B', collapsed: true, children: [{text: 'B1'}]}]);
        expect(copies.every(node => !node.side && !['a', 'b'].includes(node.id))).toBe(true);
        expect(map.getSelectedIds()).toEqual(copies.map(node => node.id));
        expect(onChange.mock.lastCall![0].type).toBe('addMany');
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(map.getData()).toEqual(before);
        select();
        expect(fireEvent.cut(tree, clip)).toBe(false);
        expect(tree.querySelectorAll('.is-cut')).toHaveLength(3);
        fireEvent.click(item('a1'));
        fireEvent.paste(tree, clip);
        expect(map.getData()).toEqual(before);
        fireEvent.click(item('d'));
        beforeChange.mockReturnValueOnce(false);
        fireEvent.paste(tree, clip);
        expect(tree.querySelectorAll('.is-cut')).toHaveLength(3);
        fireEvent.paste(tree, clip);
        expect(map.getSelectedIds()).toEqual(['a', 'b']);
        expect(tree.querySelectorAll('.is-cut')).toHaveLength(0);
        expect(map.getData()!.children![1].children!.map(node => node.id)).toEqual(['a', 'b']);
        expect(onChange.mock.lastCall![0]).toMatchObject({type: 'batch', changes: [{type: 'move'}, {type: 'move'}]});
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
    });

    it('preserves visible selection through folds and focus and protects locked nodes and the current root', async () => {
        const {map, item, tree} = await mount({data});
        const before = map.getData();
        act(() => {
            map.selectNodes(['a1', 'c']);
            map.collapseAll();
        });
        expect(map.getSelectedIds()).toEqual(['a', 'c']);
        act(() => {
            map.undo();
        });
        expect(map.getSelectedIds()).toEqual(['a1', 'c']);
        expect(map.focusBranch()).toBe(false);
        act(() => {
            map.focusBranch('a');
        });
        fireEvent.click(item('a1'), {ctrlKey: true});
        fireEvent.keyDown(tree, {key: 'Delete'});
        expect(fireEvent.cut(tree, clipboard())).toBe(true);
        expect(map.getData()).toEqual(before);
        act(() => {
            map.exitFocus();
        });
        expect(map.getSelectedIds()).toEqual(['a1', 'c']);
        fireEvent.click(item('e'), {metaKey: true});
        fireEvent.keyDown(tree, {key: 'Delete'});
        expect(fireEvent.cut(tree, clipboard())).toBe(true);
        expect(fireEvent.copy(tree, clipboard())).toBe(false);
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
    });
});

describe('Mindmap tasks', () => {
    it('advances to the next editable filtered task without selecting a context node or changing history twice', async () => {
        const onSelect = vi.fn();
        const onChange = vi.fn();
        const {map, tree, item} = await mount({taskFilter: 'todo', onSelect, onChange, data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'First', taskState: 'todo', children: [{id: 'b', text: 'Child', taskState: 'todo'}]},
            {id: 'c', text: 'Read only', taskState: 'todo', readonly: true},
            {id: 'd', text: 'Group', collapsed: true, children: [{id: 'e', text: 'Last', taskState: 'todo'}]},
        ]}});
        const check = (id: string) => fireEvent.click(item(id).querySelector('[role=checkbox]')!);
        check('a');
        expect(item('a')).toBeVisible();
        expect(map.getSelectedIds()).toEqual(['b']);
        expect(onSelect.mock.calls).toEqual([['b', ['b']]]);
        fireEvent.keyDown(tree, {key: 'Enter', ctrlKey: true, repeat: true});
        expect(map.getSelectedIds()).toEqual(['b']);
        fireEvent.keyDown(tree, {key: 'Enter', ctrlKey: true});
        expect(map.getSelectedIds()).toEqual(['e']);
        expect(onSelect.mock.calls).toHaveLength(2);
        expect(onChange.mock.calls).toHaveLength(2);
        act(() => {
            map.undo();
        });
        expect(map.getSelectedIds()).toEqual(['b']);
        act(() => {
            map.redo();
        });
        expect(map.getSelectedIds()).toEqual(['e']);
        check('e');
        expect(map.getSelectedIds()).toEqual([]);
        expect(map.getTaskProgress()).toEqual({done: 3, total: 4});
        expect(item('c').querySelector('[role=checkbox]')).toBeDisabled();
        expect(tree).toHaveFocus();
        map.destroy();
    });

    it('wraps after the last todo and leaves rejected, programmatic and multi-selection changes alone', async () => {
        const {map, item, tree} = await mount({taskFilter: 'todo', data: {id: 'r', text: 'R', children: [
            {id: 'a', text: 'First', taskState: 'todo'},
            {id: 'b', text: 'Second', taskState: 'todo'},
            {id: 'c', text: 'Third', taskState: 'todo'},
            {id: 'd', text: 'Last', taskState: 'todo'},
        ]}, beforeChange: change => change.id !== 'a'});
        fireEvent.click(item('d').querySelector('[role=checkbox]')!);
        expect(map.getSelectedIds()).toEqual(['a']);
        fireEvent.keyDown(tree, {key: 'Enter', ctrlKey: true});
        expect(map.getSelectedIds()).toEqual(['a']);
        expect(map.getTaskProgress()).toEqual({done: 1, total: 4});
        act(() => {
            map.setTaskState('b', 'done');
        });
        expect(map.getSelectedIds()).toEqual(['a']);
        act(() => {
            map.setTaskState('d', 'todo');
            map.selectNodes(['c', 'd']);
        });
        fireEvent.keyDown(tree, {key: 'Enter', ctrlKey: true});
        expect(map.getSelectedIds()).toEqual([]);
        expect(map.getTaskProgress()).toEqual({done: 3, total: 4});
        map.destroy();
    });

    it('continues tasks on either side of a sibling without copying its completion or metadata', async () => {
        const onChange = vi.fn();
        const {map, tree, input, item} = await mount({onChange, data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Done', side: 'left', taskState: 'done', data: {owner: 12}},
            {id: 'b', text: 'Notes', side: 'right'},
        ]}});
        fireEvent.click(item('a'));
        fireEvent.keyDown(tree, {key: 'Enter', shiftKey: true});
        const draft = map.getData()!.children![0];
        expect(draft).toMatchObject({side: 'left', taskState: 'todo'});
        expect(draft.data).toBeUndefined();
        expect(onChange.mock.calls[0][0]).toMatchObject({type: 'add', node: draft});
        fireEvent.input(input(), {target: {value: 'Check'}});
        fireEvent.keyDown(input(), {key: 'Enter'});
        expect(map.getTaskProgress()).toEqual({done: 1, total: 3});
        expect(map.getData()!.children![1]).toMatchObject({side: 'left', taskState: 'todo'});
        fireEvent.keyDown(input(), {key: 'Escape'});
        expect(map.getTaskProgress()).toEqual({done: 1, total: 2});
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(map.getTaskProgress()).toEqual({done: 1, total: 1});
        act(() => {
            expect(map.redo()).toBe(true);
        });
        expect(map.getData()!.children![0]).toMatchObject({...draft, text: 'Check'});
        fireEvent.keyDown(tree, {key: 'Tab'});
        expect(map.getData()!.children![0].children![0].taskState).toBeUndefined();
        fireEvent.keyDown(input(), {key: 'Escape'});
        fireEvent.click(item('b'));
        fireEvent.keyDown(tree, {key: 'Enter'});
        expect(map.getData()!.children!.at(-1)!.taskState).toBeUndefined();
    });

    it('steps through visible todos relative to the selection without editing or leaving the scoped filter', async () => {
        const onChange = vi.fn();
        const {tree, item, map, host} = await mount({onChange, data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Group', taskState: 'todo', collapsed: true, children: [
                {id: 'b', text: 'First', taskState: 'todo'},
                {id: 'c', text: 'Title', children: [{id: 'd', text: 'Read only', taskState: 'todo', readonly: true}]},
                {id: 'e', text: 'Done', taskState: 'done'},
                {id: 'f', text: 'Last', taskState: 'todo'},
            ]},
            {id: 'g', text: 'Elsewhere', taskState: 'todo'},
        ]}});
        const before = map.getData();
        const next = () => fireEvent.keyDown(tree, {key: 'ArrowDown', ctrlKey: true});
        const prev = () => fireEvent.keyDown(tree, {key: 'ArrowUp', metaKey: true});
        expect(next()).toBe(true);
        fireEvent.click(item('a').querySelector('.mindmap-progress button')!);
        expect(map.getSelectedIds()).toEqual(['b']);
        expect(prev()).toBe(false);
        expect(map.getSelectedIds()).toEqual(['f']);
        expect(next()).toBe(false);
        expect(map.getSelectedIds()).toEqual(['b']);
        fireEvent.click(item('c'));
        next();
        expect(map.getSelectedIds()).toEqual(['d']);
        act(() => {
            map.selectNode(null);
            map.setView('outline');
        });
        const list = host.querySelector<HTMLElement>('.mindmap-outline')!;
        fireEvent.keyDown(list, {key: 'ArrowUp', metaKey: true});
        expect(map.getSelectedIds()).toEqual(['f']);
        fireEvent.click(host.querySelector('[aria-label="下一条待办"]')!);
        expect(map.getSelectedIds()).toEqual(['b']);
        expect(list).toHaveFocus();
        expect(map.getTaskFilter()).toBe('todo');
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        expect(onChange).not.toHaveBeenCalled();
        map.destroy();
    });

    it('supports keyboard-only todo navigation, custom bindings and empty readonly scopes', async () => {
        const {tree, host, map} = await mount({taskFilter: 'todo', toolbar: false, readonly: true, lang: 'en',
            hotkeys: {prevTask: false, nextTask: 'F6'}, data: {id: 'r', text: 'Root', children: [
                {id: 'b', text: 'First', taskState: 'todo', readonly: true},
                {id: 'c', text: 'Last', taskState: 'todo'},
            ]}});
        expect(host.querySelector('[aria-label="Next to-do"]')).toBeNull();
        expect(fireEvent.keyDown(tree, {key: 'ArrowDown', metaKey: true})).toBe(true);
        expect(fireEvent.keyDown(tree, {key: 'ArrowUp', ctrlKey: true})).toBe(true);
        fireEvent.keyDown(tree, {key: 'F6'});
        expect(map.getSelectedIds()).toEqual(['b']);
        act(() => {
            map.render({toolbar: true});
        });
        const button = () => host.querySelector<HTMLButtonElement>('[aria-label="Next to-do"]')!;
        expect(button().title).toContain('F6');
        fireEvent.click(button());
        expect(map.getSelectedIds()).toEqual(['c']);
        act(() => {
            map.setData({text: 'Empty'});
            map.setTaskFilter('todo');
        });
        expect(button()).toBeDisabled();
        fireEvent.keyDown(tree, {key: 'F6'});
        expect(map.getSelectedIds()).toEqual([]);
        act(() => {
            map.setTaskFilter('done');
        });
        expect(button()).toBeNull();
        map.destroy();
    });

    it('adds filtered todos in original order without persisting temporary expansion or losing the redo chain', async () => {
        const onToggle = vi.fn();
        const {tree, map, input} = await mount({onToggle, taskFilter: 'todo', data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Group', collapsed: true, children: [
                {id: 'b', text: 'First', taskState: 'todo'},
                {id: 'c', text: 'Hidden', taskState: 'done'},
                {id: 'd', text: 'Last', taskState: 'todo'},
            ]},
        ]}});
        const before = map.getData();
        const children = () => map.getData()!.children![0].children!;
        act(() => {
            map.selectNode('b');
        });
        fireEvent.keyDown(tree, {key: 'Enter'});
        expect(input()).toHaveFocus();
        fireEvent.input(input(), {target: {value: 'Second'}});
        fireEvent.keyDown(input(), {key: 'Enter'});
        expect(input()).toHaveFocus();
        fireEvent.keyDown(input(), {key: 'Escape'});
        expect(children().map(n => n.text)).toEqual(['First', 'Second', 'Hidden', 'Last']);
        expect(children()[1].taskState).toBe('todo');
        expect(map.getSelectedIds()).toEqual([children()[1].id]);
        expect(map.getTaskFilter()).toBe('todo');
        expect(map.getData()!.children![0].collapsed).toBe(true);
        expect(map.getTaskProgress()).toEqual({done: 1, total: 4});
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(map.getData()).toEqual(before);
        fireEvent.keyDown(tree, {key: 'Enter', shiftKey: true});
        expect(children()[0].taskState).toBe('todo');
        expect(children()[1].id).toBe('b');
        fireEvent.keyDown(input(), {key: 'Escape'});
        expect(map.getData()).toEqual(before);
        act(() => {
            expect(map.redo()).toBe(true);
            map.setTaskFilter('all');
        });
        expect(children()[1].text).toBe('Second');
        expect(tree.querySelector('[data-id=b]')).toBeNull();
        expect(onToggle).not.toHaveBeenCalled();
        map.destroy();
    });

    it('adds to an empty todo scope but respects readonly parents, filters, multi-selection and vetoes', async () => {
        const beforeChange = vi.fn();
        const {tree, map, item, input} = await mount({beforeChange, data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Group', children: [{id: 'b', text: 'One', taskState: 'todo'}]},
            {id: 'c', text: 'Locked', readonly: true, children: [{id: 'd', text: 'Two', taskState: 'todo'}]},
        ]}});
        const enter = () => fireEvent.keyDown(tree, {key: 'Enter'});
        act(() => {
            map.setTaskFilter('todo');
            map.selectNodes(['d', 'b']);
        });
        enter();
        act(() => {
            map.selectNode('d');
        });
        enter();
        expect(beforeChange).not.toHaveBeenCalled();
        fireEvent.click(item('a').querySelector('.mindmap-progress button')!);
        fireEvent.click(item('b').querySelector('[role=checkbox]')!);
        expect(map.getSelectedIds()).toEqual([]);
        const empty = map.getData();
        beforeChange.mockReturnValueOnce(false);
        enter();
        expect(input()).toBeNull();
        expect(map.getData()).toEqual(empty);
        enter();
        expect(input()).toHaveFocus();
        expect(map.getData()!.children![0].children![1].taskState).toBe('todo');
        fireEvent.keyDown(input(), {key: 'Escape'});
        expect(map.getData()).toEqual(empty);
        act(() => {
            map.setTaskFilter('done');
            map.selectNode('b');
        });
        enter();
        expect(input()).toBeNull();
        act(() => {
            map.render({readonly: true, taskFilter: 'todo'});
        });
        enter();
        expect(input()).toBeNull();
        expect(map.getData()).toEqual(empty);
        map.destroy();
    });

    it('filters through folds and restores the original selection without writing the view into history', async () => {
        const onChange = vi.fn();
        const onTaskFilterChange = vi.fn();
        const {tree, map} = await mount({onChange, onTaskFilterChange, data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'Group', collapsed: true, children: [
                {id: 'b', text: 'Item A', taskState: 'done', children: [{id: 'c', text: 'Item B', taskState: 'todo'}]},
                {id: 'd', text: 'Item C', taskState: 'done'},
            ]},
            {id: 'e', text: 'Notes'},
        ]}});
        const visible = () => [...tree.querySelectorAll<HTMLElement>('[role=treeitem]')].map(el => el.dataset.id);
        const data = map.getData();
        const markdown = map.exportMarkdown();
        expect(map.getTaskFilter()).toBe('all');
        expect(map.setTaskFilter('other' as never)).toBe(false);
        act(() => {
            map.selectNode('e');
            expect(map.setTaskFilter('todo')).toBe(true);
            expect(map.setTaskFilter('todo')).toBe(false);
        });
        expect(visible()).toEqual(['r', 'a', 'b', 'c']);
        expect(tree.querySelector('.mindmap-toggle, .mindmap-add')).toBeNull();
        expect(map.getSelectedIds()).toEqual([]);
        expect(map.getData()).toEqual(data);
        expect(map.exportMarkdown()).toBe(markdown);
        expect(map.getTaskProgress()).toEqual({done: 2, total: 3});
        expect(map.canUndo()).toBe(false);
        expect(map.collapseAll()).toBe(false);
        expect(map.toggleNode('a')).toBe(false);
        act(() => {
            map.selectNode('c');
        });
        fireEvent.keyDown(tree, {key: 'Delete'});
        fireEvent.keyDown(tree, {key: 'Tab', shiftKey: true});
        fireEvent.paste(tree, clipboard());
        expect(onChange).not.toHaveBeenCalled();
        act(() => {
            expect(map.replaceText('Item', 'Job', {all: true})).toBe(2);
        });
        expect(map.getData()!.children![0].children![1].text).toBe('Item C');
        act(() => {
            map.undo();
            map.setTaskState('c', 'done');
        });
        expect(visible()).toEqual(['r']);
        expect(map.getSelectedIds()).toEqual([]);
        act(() => {
            map.undo();
            map.setTaskFilter('done');
        });
        expect(visible()).toEqual(['r', 'a', 'b', 'd']);
        fireEvent.keyDown(tree, {key: 'Escape'});
        expect(visible()).toEqual(['r', 'a', 'e']);
        expect(map.getSelectedIds()).toEqual(['e']);
        expect(map.getData()).toEqual(data);
        expect(map.canUndo()).toBe(false);
        expect(onTaskFilterChange.mock.calls).toEqual([['todo'], ['done'], ['all']]);
        map.destroy();
    });

    it('supports initial, readonly and focused task filters without losing temporary folds', async () => {
        const {outline: tree, host, map} = await mount({view: 'outline', toolbar: false, readonly: true, taskFilter: 'todo', lang: 'en',
            data: {id: 'r', text: 'Root', taskState: 'todo', children: [
                {id: 'a', text: 'Group', children: [{id: 'b', text: 'Leaf', taskState: 'done'}]},
            ]},
        });
        expect(map.getTaskFilter()).toBe('todo');
        expect(tree.querySelectorAll('[role=treeitem]')).toHaveLength(1);
        const exit = host.querySelector('button[title="Clear task filter"]')!;
        expect(exit).toHaveTextContent('Incomplete (1)');
        fireEvent.click(exit);
        act(() => {
            map.toggleNode('a', true);
            map.render({taskFilter: 'done'});
        });
        expect(map.getTaskFilter()).toBe('done');
        expect(tree.querySelector('[data-id=b] .mindmap-task')).toBeDisabled();
        expect(tree.querySelector('.mindmap-outline-grip')).toBeNull();
        act(() => {
            map.setTaskFilter('all');
        });
        expect(tree.querySelector('[data-id=b]')).toBeNull();
        act(() => {
            map.focusBranch('a');
            map.setTaskFilter('todo');
        });
        expect(tree.querySelectorAll('[role=treeitem]')).toHaveLength(1);
        expect(tree.querySelector('[data-id=a]')).toBeTruthy();
        fireEvent.keyDown(tree, {key: 'Escape'});
        expect(map.getTaskFilter()).toBe('all');
        expect(tree.querySelector('[data-id=r]')).toBeNull();
        expect(tree.querySelector('[data-id=b]')).toBeTruthy();
        act(() => {
            map.setTaskFilter('done');
            map.setData({id: 'new', text: 'New'});
        });
        expect(map.getTaskFilter()).toBe('all');
        expect(tree.querySelector('[data-id=new]')).toBeTruthy();
        map.destroy();
    });

    it('uses branch progress to inspect just its incomplete descendants and restores the original view', async () => {
        const onChange = vi.fn();
        const onTaskFilterChange = vi.fn();
        const {map, tree, item, host} = await mount({toolbar: false, readonly: true, onChange, onTaskFilterChange, data: {
            id: 'r', text: 'Plan', children: [
                {id: 'a', text: 'Build', taskState: 'todo', collapsed: true, children: [
                    {id: 'b', text: 'Ready', taskState: 'done'},
                    {id: 'c', text: 'Write', taskState: 'todo'},
                    {id: 'd', text: 'Notes'},
                ]},
                {id: 'e', text: 'Later', taskState: 'todo'},
            ],
        }});
        const visible = () => [...tree.querySelectorAll<HTMLElement>('[role=treeitem]')].map(el => el.dataset.id);
        const data = map.getData();
        const markdown = map.exportMarkdown();
        fireEvent.click(item('e'));
        fireEvent.click(item('a').querySelector('.mindmap-progress button')!);
        expect(visible()).toEqual(['a', 'c']);
        expect(map.getTaskFilter()).toBe('todo');
        expect(map.getTaskProgress()).toEqual({done: 1, total: 4});
        expect(host.querySelector('button[title="清除任务筛选"]')).toHaveTextContent('未完成 1');
        expect(item('c').querySelector('[role=checkbox]')).toBeDisabled();
        expect(map.exportMarkdown()).toBe(markdown);
        expect(tree).toHaveFocus();
        fireEvent.keyDown(tree, {key: 'Escape'});
        expect(visible()).toEqual(['r', 'a', 'e']);
        expect(map.getSelectedIds()).toEqual(['e']);
        expect(map.getData()).toEqual(data);
        expect(onTaskFilterChange.mock.calls).toEqual([['todo'], ['all']]);
        expect(onChange).not.toHaveBeenCalled();
        map.destroy();
    });

    it('steps back from nested progress without losing a prior filter or including the branch task', async () => {
        const onTaskFilterChange = vi.fn();
        const {map, tree, item} = await mount({onTaskFilterChange, data: {id: 'r', text: 'R', children: [
            {id: 'a', text: 'Area', taskState: 'done', children: [
                {id: 'b', text: 'Build', taskState: 'todo', children: [{id: 'c', text: 'Ship', taskState: 'todo'}]},
                {id: 'd', text: 'Test', taskState: 'todo'},
            ]},
            {id: 'e', text: 'Done', taskState: 'done'},
        ]}});
        const visible = () => [...tree.querySelectorAll<HTMLElement>('[role=treeitem]')].map(el => el.dataset.id);
        const open = (id: string) => fireEvent.click(item(id).querySelector('.mindmap-progress button')!);
        const back = () => fireEvent.keyDown(tree, {key: 'Escape'});
        act(() => {
            map.setTaskFilter('done');
            map.selectNode('e');
        });
        open('a');
        expect(visible()).toEqual(['a', 'b', 'c', 'd']);
        expect(map.getSelectedIds()).toEqual(['b']);
        open('b');
        expect(visible()).toEqual(['b', 'c']);
        expect(map.getSelectedIds()).toEqual(['c']);
        back();
        expect(visible()).toEqual(['a', 'b', 'c', 'd']);
        expect(map.getSelectedIds()).toEqual(['b']);
        back();
        expect(visible()).toEqual(['r', 'a', 'e']);
        expect(map.getSelectedIds()).toEqual(['e']);
        expect(onTaskFilterChange.mock.calls).toEqual([['done'], ['todo'], ['done']]);
        open('a');
        open('b');
        act(() => {
            map.setTaskFilter('all');
        });
        expect(visible()).toEqual(['r', 'a', 'b', 'c', 'd', 'e']);
        expect(map.getTaskFilter()).toBe('all');
        expect(map.canUndo()).toBe(false);
        map.destroy();
    });

    it('leaves a discarded progress scope on undo and never targets the removed branch', async () => {
        const {map, tree, item} = await mount({data: {id: 'r', text: 'Plan'}});
        act(() => {
            map.addNode('r', {id: 'a', text: 'Work', children: [{id: 'b', text: 'Write', taskState: 'todo'}]});
        });
        fireEvent.click(item('a').querySelector('.mindmap-progress button')!);
        expect(map.getTaskFilter()).toBe('todo');
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(map.getTaskFilter()).toBe('all');
        expect(tree.querySelectorAll('[role=treeitem]')).toHaveLength(1);
        expect(item('r')).toBeVisible();
        expect(map.getTaskProgress('a')).toBeNull();
        map.destroy();
    });

    it('shows descendant progress separately from the parent task and the fold count', async () => {
        const {map, tree, item} = await mount({
            data: {id: 'r', text: 'Root', children: [
                {id: 'a', text: 'Work', taskState: 'done', collapsed: true, children: [
                    {id: 'b', text: 'Write', taskState: 'todo'}, {id: 'c', text: 'Notes'},
                ]},
            ]},
            lang: 'en',
        });
        expect(map.getTaskProgress()).toEqual({done: 1, total: 2});
        expect(map.getTaskProgress('b')).toEqual({done: 0, total: 0});
        expect(map.getTaskProgress('missing')).toBeNull();
        map.getTaskProgress('a')!.done = 99;
        expect(map.getTaskProgress('a')).toEqual({done: 0, total: 1});
        const progress = () => item('a').querySelector('[role=progressbar]');
        expect(progress()).toHaveAccessibleName('0/1 tasks completed');
        expect(item('a').querySelector('.mindmap-toggle')).toHaveTextContent('+2');
        act(() => {
            map.setTaskState('b', 'done');
        });
        expect(progress()).toHaveAttribute('aria-valuenow', '1');
        expect(map.getData()!.children![0].collapsed).toBe(true);
        act(() => {
            map.focusBranch('a');
        });
        expect(map.getTaskProgress()).toEqual({done: 1, total: 1});
        act(() => {
            map.render({showTaskProgress: false, readonly: true});
        });
        expect(tree.querySelector('[role=progressbar]')).toBeNull();
        expect(map.getTaskProgress('r')).toEqual({done: 2, total: 2});
        map.destroy();
    });

    it('shares tasks with custom renderers and honors veto, readonly and one-step undo', async () => {
        const onChange = vi.fn();
        const beforeChange = vi.fn(() => true);
        const {map, item, tree, input} = await mount({
            data: {id: 'r', text: 'Root', children: [
                {id: 'a', text: 'Work', data: {done: false}},
                {id: 'b', text: 'End', taskState: 'done', readonly: true},
            ]},
            nodeRender: node => node.id === 'a' ? node.text + (node.taskState ?? '') : undefined,
            beforeChange, onChange, lang: 'en',
        });
        const initial = map.getData();
        act(() => {
            map.selectNodes(['r', 'a', 'b']);
            expect(map.setTaskState(map.getSelectedIds(), 'todo')).toBe(true);
        });
        expect(beforeChange).toHaveBeenCalledOnce();
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'batch'}));
        expect(item('a')).toHaveTextContent('Worktodo');
        expect(item('b').querySelector('button.mindmap-task')).toBeDisabled();
        const task = () => item('a').querySelector<HTMLButtonElement>('.mindmap-task')!;
        expect(task()).toHaveAccessibleName('Mark complete · Work');
        beforeChange.mockReturnValueOnce(false);
        fireEvent.click(task());
        expect(task()).not.toBeChecked();
        expect(onChange).toHaveBeenCalledOnce();
        fireEvent.click(task());
        expect(task()).toBeChecked();
        expect(tree).toHaveFocus();
        expect(map.getSelectedIds()).toEqual(['r', 'a', 'b']);
        expect(input()).toBeNull();
        expect(map.getData()!.children![0]).toMatchObject({taskState: 'done', data: {done: false}});
        expect(map.undo() && map.undo()).toBe(true);
        expect(map.getData()).toEqual(initial);
        expect(map.redo()).toBe(true);
        map.render({readonly: true});
        expect(task()).toBeDisabled();
        expect(map.setTaskState('a', null)).toBe(false);
        expect(map.getData()!.children![0].taskState).toBe('todo');
        map.destroy();
        expect(map.setTaskState('r', 'todo')).toBe(false);
    });
});

describe('Mindmap Markdown import', () => {
    const data = {id: 'root', text: 'Root', children: [
        {id: 'plan', text: 'Plan', collapsed: true, children: [{id: 'start', text: 'Start'}]},
        {id: 'end', text: 'End'},
    ]};

    it('appends the whole forest in one command, reveals a hidden target and restores its path on undo', async () => {
        const onChange = vi.fn();
        const {map, outline: tree} = await mount({data, view: 'outline', onChange});
        const before = map.getData();
        act(() => {
            map.selectNode('end');
            expect(map.importMarkdown('# A\n- A1\n# B', {mode: 'append', parentId: 'start'})).toBe(true);
        });
        const [first] = map.getSelectedIds();
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'addMany', parentId: 'start', id: first}));
        expect(map.exportMarkdown({rootId: 'plan'})).toBe('- Plan\n  - Start\n    - A\n      - A1\n    - B');
        expect(tree.querySelector('[aria-selected=true]')).toHaveAttribute('data-id', first);
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(map.getData()).toEqual(before);
        expect(map.getSelectedIds()).toEqual(['end']);
        expect(map.canUndo()).toBe(false);
        act(() => {
            expect(map.redo()).toBe(true);
        });
        expect(map.getSelectedIds()).toEqual([first]);
    });

    it('replaces a whole map reversibly without breaking earlier history or leaking live nodes to callbacks', async () => {
        const onChange = vi.fn();
        const {map} = await mount({data, onChange, beforeChange(change) {
            if (change.type === 'replace') {
                change.node.text = change.previous.text = 'Not a live tree';
            }
        }});
        const initial = map.getData();
        map.selectNode('plan');
        expect(map.updateNode('end', {text: 'Finish'})).toBe(true);
        const before = map.getData();
        expect(map.importMarkdown('- Alpha\n- Beta', {mode: 'replace', title: 'Roadmap'})).toBe(true);
        const after = map.getData()!;
        expect(after).toMatchObject({text: 'Roadmap', children: [{text: 'Alpha'}, {text: 'Beta'}]});
        expect(onChange).toHaveBeenLastCalledWith({type: 'replace', id: after.id, node: after, previous: before});
        expect(map.getSelectedIds()).toEqual([after.id]);
        expect(map.updateNode(after.id, {text: 'Release'})).toBe(true);
        expect(map.undo()).toBe(true);
        expect(map.undo()).toBe(true);
        expect(onChange).toHaveBeenLastCalledWith({type: 'replace', id: 'root', node: before, previous: after, history: 'undo'});
        expect(map.getData()).toEqual(before);
        expect(map.getSelectedIds()).toEqual(['plan']);
        expect(map.undo()).toBe(true);
        expect(map.getData()).toEqual(initial);
        expect(map.redo() && map.redo()).toBe(true);
        expect(map.getData()).toEqual(after);
        expect(map.redo()).toBe(true);
        expect(map.getData()!.text).toBe('Release');
        expect(map.importMarkdown('# Single\n## Child', {mode: 'replace', title: 'Ignored'})).toBe(true);
        expect(map.exportMarkdown()).toBe('- Single\n  - Child');
    });

    it('keeps invalid imports, protected nodes and rejected replacements out of history', async () => {
        const beforeChange = vi.fn(() => false);
        const onChange = vi.fn();
        const {map} = await mount({data, beforeChange, onChange});
        const initial = map.getData();
        const replace = {mode: 'replace'} as const;
        expect(map.importMarkdown(' \n', replace)).toBe(false);
        expect(map.importMarkdown('A', {mode: 'append', parentId: 'missing'})).toBe(false);
        expect(map.focusBranch('plan')).toBe(true);
        expect(map.importMarkdown('B', replace)).toBe(false);
        expect(map.importMarkdown('B', {mode: 'append', parentId: 'end'})).toBe(false);
        expect(map.exitFocus()).toBe(true);
        expect(beforeChange).not.toHaveBeenCalled();
        expect(map.importMarkdown('A', replace)).toBe(false);
        expect(map.importMarkdown('A', {mode: 'append', parentId: 'plan'})).toBe(false);
        expect(beforeChange).toHaveBeenCalledTimes(2);
        expect(map.getData()).toEqual(initial);
        expect(map.canUndo()).toBe(false);
        map.setData({id: 'root', text: 'Root', children: [{id: 'private', text: 'Hidden', readonly: true}]});
        expect(map.importMarkdown('A', replace)).toBe(false);
        expect(map.importMarkdown('A', {mode: 'append', parentId: 'private'})).toBe(false);
        map.render({readonly: true});
        expect(map.importMarkdown('A', {mode: 'append', parentId: 'root'})).toBe(false);
        expect(map.openImportPreview()).toBe(false);
        expect(beforeChange).toHaveBeenCalledTimes(2);
        expect(onChange).not.toHaveBeenCalled();
        map.destroy();
        expect(map.importMarkdown('A', replace)).toBe(false);
        expect(map.closeImportPreview()).toBe(false);
    });
});

describe('Mindmap node menu', () => {
    const menu = () => document.querySelector<HTMLElement>('.mindmap-menu');
    const command = (text: string) => menu()!.querySelector<HTMLElement>(`[role="menuitem"][aria-label="${text}"]`)!;

    it('changes display settings independently of edits and honors explicit renders', async () => {
        const onDensityChange = vi.fn();
        const onAnimationChange = vi.fn();
        const {map, host} = await mount({density: 'medium', animation: true, onDensityChange, onAnimationChange});
        const canvas = host.querySelector('.mindmap')!;
        const settings = async () => {
            fireEvent.click(host.querySelector('[aria-label="功能菜单"]')!);
            await act(async () => {
                await vi.advanceTimersByTimeAsync(10);
            });
            command('显示设置').focus();
            fireEvent.keyDown(command('显示设置'), {key: 'ArrowRight'});
            await act(async () => {
                await vi.advanceTimersByTimeAsync(10);
            });
            return document.querySelector<HTMLElement>('[data-submenu-items]')!;
        };
        const before = map.getData();
        let panel = await settings();
        expect(panel.querySelector('[aria-label="中等"]')).toBeChecked();
        fireEvent.click(panel.querySelector('[aria-label="紧凑"]')!);
        expect(canvas).toHaveAttribute('data-mindmap-density', 'compact');
        expect(onDensityChange).toHaveBeenCalledWith('compact');
        panel = await settings();
        fireEvent.click(panel.querySelector('[aria-label="布局动画"]')!);
        expect(onAnimationChange).toHaveBeenCalledWith(false);
        act(() => map.render({readonly: true}));
        panel = await settings();
        expect(panel.querySelector('[aria-label="布局动画"]')).not.toBeChecked();
        expect(panel.querySelector('[aria-label="紧凑"]')).toBeChecked();
        fireEvent.click(panel.querySelector('[aria-label="持续适应画布"]')!);
        expect(map.isAutoFit()).toBe(true);
        act(() => map.render({density: 'medium', animation: true}));
        expect(canvas).toHaveAttribute('data-mindmap-density', 'medium');
        expect(onDensityChange).toHaveBeenCalledTimes(1);
        expect(onAnimationChange).toHaveBeenCalledTimes(1);
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        map.destroy();
    });

    async function open(node: HTMLElement) {
        expect(fireEvent.contextMenu(node)).toBe(false);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(10);
        });
        expect(menu()).not.toBeNull();
    }

    it('pastes the copied selection as references once without duplicating branches or links', async () => {
        const onChange = vi.fn();
        const {map, item, tree} = await mount({onChange, data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Group', children: [{id: 'b', text: 'Nested'}]},
            {id: 'c', text: 'Already linked'},
            {id: 'd', text: 'Removed'},
            {id: 't', text: 'Receiver', references: ['c']},
        ]}});
        act(() => {
            map.selectNodes(['c', 'a', 'b', 'd', 't']);
        });
        tree.focus();
        expect(fireEvent.copy(tree, clipboard())).toBe(false);
        act(() => {
            map.removeNode('d');
            map.selectNode('t');
        });
        const before = map.getData();
        onChange.mockClear();
        await open(item('t'));
        fireEvent.click(command('粘贴为引用'));
        expect(map.getData()!.children!.at(-1)).toEqual({...before!.children!.at(-1), references: ['c', 'a', 'b']});
        expect(map.getBacklinks('b')).toEqual(['t']);
        expect(onChange).toHaveBeenCalledTimes(1);
        await open(item('t'));
        expect(command('粘贴为引用')).toBeNull();
        fireEvent.keyDown(menu()!, {key: 'Escape'});
        act(() => {
            map.undo();
        });
        expect(map.getData()).toEqual(before);
        fireEvent.click(item('a'));
        tree.focus();
        expect(fireEvent.cut(tree, clipboard())).toBe(false);
        await open(item('t'));
        expect(command('粘贴为引用')).toBeNull();
    });

    function enableDialogs() {
        // jsdom has no native modal methods.
        const dialog = HTMLDialogElement.prototype;
        if (!dialog.showModal) {
            dialog.showModal = function () {
                this.open = true;
            };
            dialog.close = function () {
                this.open = false;
            };
            onTestFinished(() => {
                Reflect.deleteProperty(dialog, 'showModal');
                Reflect.deleteProperty(dialog, 'close');
            });
        }
    }

    it('confirms reference targets across searches as one ordered and undoable update', async () => {
        enableDialogs();
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onChange = vi.fn();
        const {map, host, item} = await mount({beforeChange, onChange, data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Source', references: ['b']},
            {id: 'b', text: 'Existing'},
            {id: 'c', text: 'Area', collapsed: true, children: [{id: 'd', text: 'Hidden'}]},
        ]}});
        const initial = map.getData();
        fireEvent.click(item('a'));
        const start = () => {
            fireEvent.click(item('a').querySelector('.mindmap-reference-handle')!);
            fireEvent.click(host.querySelector('dialog [aria-pressed]')!);
            return host.querySelector<HTMLInputElement>('dialog input')!;
        };
        const options = () => host.querySelectorAll('dialog [role=option]');
        const confirm = () => host.querySelector('dialog .mindmap-export-footer button:last-child')!;
        const first = start();
        expect(host.querySelector('dialog [role=listbox]')).toHaveAttribute('aria-multiselectable', 'true');
        expect(options()).toHaveLength(3);
        expect(confirm()).toBeDisabled();
        fireEvent.click(options()[0]);
        expect(options()[0]).toHaveAttribute('aria-selected', 'true');
        fireEvent.click(host.querySelector('dialog .mindmap-export-footer button:first-of-type')!);
        expect(confirm()).toBeDisabled();
        fireEvent.keyDown(first, {key: 'Enter'});
        fireEvent.click(host.querySelector('dialog [aria-label="关闭"]')!);
        expect(beforeChange).not.toHaveBeenCalled();
        const input = start();
        fireEvent.input(input, {target: {value: 'Hidden'}});
        fireEvent.keyDown(input, {key: 'Enter'});
        fireEvent.input(input, {target: {value: 'Area'}});
        fireEvent.click(options()[0]);
        fireEvent.input(input, {target: {value: ''}});
        expect(host.querySelectorAll('dialog [aria-selected=true]')).toHaveLength(2);
        expect(host.querySelector('dialog [role=status]')).toHaveTextContent('已选 2 项');
        expect(map.getData()).toEqual(initial);
        fireEvent.click(confirm());
        expect(host.querySelector('dialog [role=alert]')).toBeInTheDocument();
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.keyDown(input, {key: 'Enter', ctrlKey: true});
        expect(host.querySelector('dialog')).toBeNull();
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(map.getData()!.children![0].references).toEqual(['b', 'd', 'c']);
        expect(item('d')).toBeNull();
        act(() => {
            map.undo();
        });
        expect(map.getData()).toEqual(initial);
    });

    it('warns only for references from surviving nodes before keyboard deletion', async () => {
        enableDialogs();
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onChange = vi.fn();
        const {map, host, tree} = await mount({beforeChange, onChange, data: {id: 'r', text: 'Plan', children: [
            {id: 'p', text: 'Area', collapsed: true, children: [
                {id: 't', text: 'Task'}, {id: 'i', text: 'Internal', references: ['t']},
            ]},
            {id: 's', text: 'Other', references: ['t']},
            {id: 'q', text: 'Review', collapsed: true, children: [
                {id: 'link', text: 'Hidden', references: ['p', 't', 'missing'], readonly: true},
            ]},
        ]}});
        const initial = map.getData();
        const remove = (key: string) => {
            act(() => {
                map.selectNodes(['p', 's']);
            });
            fireEvent.keyDown(tree, {key});
            expect(host.querySelector('dialog')).toHaveAccessibleName('删除将使 2 条引用失效');
            const rows = host.querySelectorAll('dialog .mindmap-reference-row button');
            expect(rows).toHaveLength(2);
            expect(rows[0]).toHaveTextContent('Hidden → Area');
            expect(rows[1]).toHaveTextContent('Hidden → Task');
            return rows;
        };
        fireEvent.click(remove('Backspace')[1]);
        expect(map.getSelectedIds()).toEqual(['link']);
        expect(map.getData()).toEqual(initial);
        remove('Delete');
        const buttons = host.querySelectorAll('dialog .mindmap-export-footer button');
        expect(buttons[0]).toHaveFocus();
        expect(beforeChange).not.toHaveBeenCalled();
        fireEvent.click(buttons[1]);
        expect(host.querySelector('dialog [role=alert]')).toHaveTextContent('未能删除');
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.click(buttons[1]);
        expect(host.querySelector('dialog')).toBeNull();
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'batch'}));
        expect(map.getData()!.children!.map(node => node.id)).toEqual(['q']);
        act(() => {
            map.undo();
        });
        expect(map.getData()).toEqual(initial);
        expect(map.getBacklinks('t')).toEqual(['i', 's', 'link']);
    });

    it('excludes promoted children from removal impact and skips warnings for unreferenced nodes', async () => {
        enableDialogs();
        const {map, host, item} = await mount({data: {id: 'r', text: 'Plan', children: [
            {id: 'p', text: 'Parent', children: [{id: 't', text: 'Task', references: ['p']}]},
            {id: 'a', text: 'Other', references: ['t']},
        ]}});
        const initial = map.getData();
        await open(item('p'));
        fireEvent.click(command('删除并保留子节点'));
        expect(host.querySelector('dialog')).toHaveAccessibleName('删除将使 1 条引用失效');
        expect(host.querySelector('dialog .mindmap-reference-row')).toHaveTextContent('Task → Parent');
        fireEvent.click(host.querySelector('dialog .mindmap-export-footer button')!);
        expect(map.getData()).toEqual(initial);
        expect(map.canUndo()).toBe(false);
        await open(item('p'));
        fireEvent.click(command('删除并保留子节点'));
        fireEvent.click(host.querySelector('dialog .mindmap-export-footer button:last-child')!);
        expect(map.getBacklinks('t')).toEqual(['a']);
        expect(item('p')).toBeNull();
        await open(item('a'));
        fireEvent.click(command('删除'));
        expect(host.querySelector('dialog')).toBeNull();
        expect(item('a')).toBeNull();
    });

    it('repairs broken references in place across hidden branches and honors history and permissions', async () => {
        enableDialogs();
        const beforeChange = vi.fn();
        const {map, item, host} = await mount({view: 'outline', beforeChange, data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Source', references: ['b', 'r', 't']},
            {id: 'b', text: 'Area', collapsed: true, children: [{id: 'c', text: 'Hidden', readonly: true, references: ['t']}]},
            {id: 't', text: 'Target'}, {id: 'n', text: 'New target'},
        ]}});
        const current = () => map.getData()!.children![0].references;
        const broken = () => host.querySelectorAll('.mindmap-reference.is-broken');
        act(() => {
            map.removeNode('t');
        });
        expect(broken()).toHaveLength(2);
        fireEvent.mouseEnter(broken()[0]);
        expect(host.querySelector('[role=tooltip]')).toHaveTextContent('节点已失效（t）');
        fireEvent.mouseLeave(broken()[0]);
        fireEvent.click(host.querySelector('[aria-label="功能菜单"]')!);
        await act(async () => {
            await vi.advanceTimersByTimeAsync(10);
        });
        fireEvent.click(command('失效引用（2）'));
        expect(host.querySelector('dialog')).toHaveTextContent('Hidden');
        expect(host.querySelectorAll('.mindmap-reference-repair')).toHaveLength(1);
        fireEvent.click(host.querySelector('.mindmap-reference-repair')!);
        const input = host.querySelector('dialog input')!;
        expect(host.querySelectorAll('dialog [role=option]')).toHaveLength(2);
        fireEvent.input(input, {target: {value: 'New target'}});
        beforeChange.mockReturnValueOnce(false);
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(host.querySelector('dialog [role=alert]')).toBeInTheDocument();
        expect(current()).toEqual(['b', 'r', 't']);
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(current()).toEqual(['b', 'r', 'n']);
        expect(map.getBacklinks('n')).toEqual(['a']);
        expect(broken()).toHaveLength(0);
        expect(host.querySelector('dialog')).toHaveAccessibleName('失效引用（1）');
        expect(host.querySelector('.mindmap-detail-remove')).toBeNull();
        fireEvent.click(host.querySelector('.mindmap-reference-row button')!);
        expect(map.getSelectedIds()).toEqual(['c']);
        act(() => {
            map.undo();
        });
        fireEvent.click(item('a').querySelector('.mindmap-reference')!);
        fireEvent.click(host.querySelector('[aria-label="移除失效引用（t）"]')!);
        expect(current()).toEqual(['b', 'r']);
        act(() => {
            map.undo();
            map.undo();
        });
        expect(current()).toEqual(['b', 'r', 't']);
        expect(broken()).toHaveLength(0);
        expect(map.getBacklinks('t')).toEqual(['a', 'c']);
    });

    it('collects backlinks in tree order across folds and keeps the index in sync with history', async () => {
        const {map, host, item} = await mount({view: 'outline', data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Source', references: ['t']},
            {id: 'b', text: 'Area', collapsed: true, children: [{id: 'c', text: 'Source', references: ['t']}]},
            {id: 't', text: 'Target', references: ['a']},
        ]}});
        const count = () => item('t').querySelector('.mindmap-backlinks');
        expect(host.querySelectorAll('[aria-label="被引用 2 次 · Target"]')).toHaveLength(2);
        expect(map.getBacklinks('t')).toEqual(['a', 'c']);
        const target = map.getData()!.children![2];
        expect(target.references).toEqual(['a']);
        expect(target).not.toHaveProperty('backlinks');
        act(() => {
            map.moveNode('a', {parentId: 'r', index: 1});
        });
        expect(map.getBacklinks('t')).toEqual(['c', 'a']);
        act(() => {
            map.updateNode('a', {references: undefined});
        });
        expect(count()).toHaveTextContent('1');
        act(() => {
            map.removeNode('b');
        });
        expect(count()).toBeNull();
        expect(map.getBacklinks('t')).toEqual([]);
        act(() => {
            map.undo();
            map.undo();
            map.removeNode('t');
        });
        expect(map.getBacklinks('t')).toEqual([]);
        expect(map.getBacklinks('a')).toEqual([]);
        act(() => {
            map.undo();
            map.render({readonly: true});
        });
        expect(map.getBacklinks('t')).toEqual(['c', 'a']);
        expect(map.getBacklinks('a')).toEqual(['t']);
        await open(item('t'));
        expect(command('被引用 2 次')).toBeTruthy();
        expect(command('节点引用')).toBeTruthy();
        expect(command('管理引用')).toBeNull();
    });

    it('jumps across focused, filtered and folded paths and goes back without editing the document', async () => {
        const {map, item, host} = await mount({view: 'outline', readonly: true, data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Area', children: [{id: 'test', text: 'Test', taskState: 'todo', references: [1]}]},
            {id: 'b', text: 'Other', collapsed: true, children: [{id: 1, text: 'Target'}]},
        ]}});
        const original = map.getData();
        expect(original!.children![0].children![0].references).toEqual(['1']);
        act(() => {
            map.focusBranch('a');
            map.setTaskFilter('todo');
        });
        expect(host.querySelectorAll('.mindmap-reference')).toHaveLength(2);
        fireEvent.click(item('test').querySelector('.mindmap-reference')!);
        expect(map.getSelectedIds()).toEqual(['1']);
        expect(map.getTaskFilter()).toBe('all');
        expect(item('1')).toBeInTheDocument();
        act(() => {
            map.goBack();
        });
        expect(map.getTaskFilter()).toBe('todo');
        expect(map.getSelectedIds()).toEqual(['test']);
        expect(item('r')).toBeNull();
        act(() => {
            map.goForward();
        });
        expect(map.getSelectedIds()).toEqual(['1']);
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
    });

    it('stores references by ID and remaps internal targets for each pasted branch', async () => {
        const {map, tree, item} = await mount({data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Area', children: [{id: 't', text: 'Target'}]},
            {id: 'b', text: 'Outside'},
        ]}});
        await open(item('a'));
        expect(command('添加引用')).toBeTruthy();
        expect(map.updateNode('a', {references: ['a']})).toBe(false);
        expect(map.updateNode('a', {references: ['b', 'b']})).toBe(false);
        expect(map.updateNode('a', {references: ['unknown']})).toBe(false);
        act(() => {
            map.updateNode('a', {references: ['t', 'b']});
        });
        expect(item('a').querySelector('.mindmap-reference')).toHaveTextContent('2');
        const clip = clipboard();
        tree.focus();
        expect(fireEvent.copy(tree, clip)).toBe(false);
        for (let i = 0; i < 2; i++) {
            fireEvent.click(item('r'));
            fireEvent.paste(tree, clip);
            expect(map.getData()!.children).toHaveLength(3 + i);
            const copy = map.getData()!.children!.at(-1)!;
            expect(copy.id).not.toBe('a');
            expect(copy.references).toEqual([copy.children![0].id, 'b']);
            expect(map.getBacklinks(copy.children![0].id)).toEqual([copy.id]);
            expect(map.getBacklinks('b')).toHaveLength(2 + i);
        }
        act(() => {
            map.undo();
            map.undo();
            map.undo();
        });
        expect(item('a').querySelector('.mindmap-reference')).toBeNull();
        expect(map.getBacklinks('b')).toEqual([]);
    });

    it('draws only visible reference arrows in the original direction and highlights the opposite rows', async () => {
        const {map, item, host} = await mount({view: 'outline', readonly: true, data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Source', references: ['b', 'c', 'unknown']},
            {id: 'b', text: 'Target', collapsed: true, children: [{id: 'c', text: 'Hidden'}]},
        ]}});
        const edges = () => host.querySelectorAll('.mindmap-reference-edge');
        const row = (id: string) => host.querySelector(`.mindmap-outline-item[data-id="${id}"]`)!;
        const source = item('a').querySelector('.mindmap-reference')!;
        fireEvent.mouseEnter(source);
        expect(edges()).toHaveLength(1);
        const d = edges()[0].getAttribute('d');
        expect(d).toMatch(/^M.+C/);
        expect(edges()[0]).toHaveAttribute('marker-end', `url(#${host.querySelector('.mindmap-reference-lines marker')!.id})`);
        expect(row('b')).toHaveClass('is-related');
        expect(item('c')).toBeNull();
        fireEvent.mouseLeave(source);
        expect(edges()).toHaveLength(0);
        expect(row('b')).not.toHaveClass('is-related');
        fireEvent.mouseEnter(row('b').querySelector('.mindmap-backlinks')!);
        expect(edges()[0].getAttribute('d')).toBe(d);
        expect(row('a')).toHaveClass('is-related');
        fireEvent.scroll(host.querySelector('.mindmap-outline')!);
        expect(edges()).toHaveLength(0);
        expect(row('a')).not.toHaveClass('is-related');
        expect(map.getSelectedIds()).toEqual([]);
        expect(map.canUndo()).toBe(false);
    });

    it('previews references and backlinks in the map and outline without revealing folded targets', async () => {
        const {map, host, item} = await mount({view: 'outline', readonly: true, data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Source', references: ['b', 'c', 'd'], note: 'Owner notes'},
            {id: 'area', text: 'Area', collapsed: true, children: [
                {id: 'b', text: 'First', taskState: 'done', note: 'Check <b>notes</b>'},
                {id: 'c', text: 'Second', taskState: 'todo'},
                {id: 'd', text: 'Third'},
            ]},
        ]}});
        const original = map.getData();
        const tip = () => host.querySelector('[role=tooltip]');
        fireEvent.mouseEnter(item('a').querySelector('.mindmap-reference')!);
        expect(tip()).toHaveTextContent('Plan › Area');
        expect(tip()).toHaveTextContent('Check <b>notes</b>');
        expect(tip()!.querySelector('b')).toBeNull();
        expect(tip()).toHaveTextContent('已完成');
        expect(tip()).toHaveTextContent('未完成');
        expect(tip()).toHaveTextContent('另有 1 项');
        expect(item('b')).toBeNull();
        expect(map.getSelectedIds()).toEqual([]);
        fireEvent.mouseLeave(item('a').querySelector('.mindmap-reference')!);
        expect(tip()).toBeNull();
        act(() => {
            map.toggleNode('area', false);
        });
        const outline = host.querySelector('.mindmap-outline')!;
        fireEvent.mouseEnter(outline.querySelector('.mindmap-backlinks')!);
        expect(tip()).toHaveTextContent('Owner notes');
        fireEvent.scroll(outline);
        expect(tip()).toBeNull();
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
    });

    it('previews plain-text notes in both views and keeps edits in document history', async () => {
        const {map, host, item} = await mount({view: 'outline', data: {id: 'r', text: 'Plan', caption: 'Summary'}});
        const note = 'Review\n<strong>Draft</strong>';
        await open(item('r'));
        expect(command('添加备注')).toBeTruthy();
        act(() => {
            expect(map.updateNode('r', {note})).toBe(true);
        });
        const icons = () => host.querySelectorAll('.mindmap-note');
        expect(icons()).toHaveLength(2);
        fireEvent.mouseEnter(icons()[0]);
        const hint = host.querySelector('[role=tooltip]')!;
        expect(hint.textContent).toBe(note);
        expect(hint.children).toHaveLength(0);
        fireEvent.mouseLeave(icons()[0]);
        expect(host.querySelector('[role=tooltip]')).toBeNull();
        act(() => {
            map.undo();
        });
        expect(icons()).toHaveLength(0);
        act(() => {
            map.redo();
            map.render({readonly: true});
        });
        expect(map.getData()).toMatchObject({note, caption: 'Summary'});
        await open(item('r'));
        expect(command('查看备注')).toBeTruthy();
        expect(command('编辑备注')).toBeNull();
        expect(map.updateNode('r', {note: undefined})).toBe(false);
    });

    it('stores bookmarks as undoable node updates and refreshes an open bookmark list', async () => {
        const onChange = vi.fn();
        const {map, host, item} = await mount({onChange, data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Draft'}, {id: 'b', text: 'Protected', readonly: true},
        ]}});
        await open(item('a'));
        fireEvent.click(command('添加书签'));
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(map.getData()!.children![0].bookmarked).toBe(true);
        expect(item('a')).toHaveAccessibleDescription('已添加书签');
        act(() => {
            map.openSearch('');
        });
        const options = () => host.querySelectorAll('[role=option]');
        expect(options()).toHaveLength(1);
        expect(options()[0]).toHaveAttribute('title', 'Plan › Draft');
        act(() => {
            map.updateNode('a', {text: 'Review'});
        });
        expect(options()[0]).toHaveAttribute('title', 'Plan › Review');
        await open(item('a'));
        fireEvent.click(command('移除书签'));
        expect(options()).toHaveLength(0);
        expect(map.getData()!.children![0]).not.toHaveProperty('bookmarked');
        act(() => {
            map.undo();
        });
        expect(options()).toHaveLength(1);
        act(() => {
            map.redo();
        });
        expect(options()).toHaveLength(0);
        await open(item('b'));
        expect(command('添加书签')).toBeNull();
    });

    it('changes editable tasks below a branch once, with counts, veto, undo and redo across folds', async () => {
        const beforeChange = vi.fn();
        const onChange = vi.fn();
        const {map, host, tree, item} = await mount({beforeChange, onChange, data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Branch', taskState: 'todo', collapsed: true, children: [
                {id: 'b', text: 'First', taskState: 'todo'},
                {id: 'c', text: 'Locked', readonly: true, taskState: 'todo', children: [
                    {id: 'd', text: 'Nested', taskState: 'todo'},
                    {id: 'e', text: 'Keep', taskState: 'done', readonly: true},
                ]},
                {id: 'f', text: 'Done', taskState: 'done'},
                {id: 'g', text: 'Notes'},
            ]},
            {id: 'h', text: 'Outside', taskState: 'todo'},
        ]}});
        const initial = map.getData();
        await open(item('a'));
        expect(command('完成分支待办（2）')).toBeTruthy();
        expect(command('重开分支任务（1）')).toBeTruthy();
        beforeChange.mockReturnValueOnce(false);
        fireEvent.click(command('完成分支待办（2）'));
        expect(map.getData()).toEqual(initial);
        expect(map.canUndo()).toBe(false);
        expect(host.querySelector('.mindmap-notice')).toBeNull();
        expect(onChange).not.toHaveBeenCalled();
        expect(beforeChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'batch', changes: [
            expect.objectContaining({id: 'b', patch: {taskState: 'done'}}),
            expect.objectContaining({id: 'd', patch: {taskState: 'done'}}),
        ]}));
        await open(item('a'));
        fireEvent.click(command('完成分支待办（2）'));
        expect(tree).toHaveFocus();
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(map.getTaskProgress('a')).toEqual({done: 4, total: 5});
        expect(item('a')).toHaveAttribute('aria-expanded', 'false');
        expect(host.querySelector('.mindmap-notice')).toHaveTextContent('已完成 2 项任务');
        const completed = map.getData();
        expect(completed!.children!.map(n => n.taskState)).toEqual(['todo', 'todo']);
        fireEvent.click(host.querySelector('.mindmap-notice button')!);
        expect(map.getData()).toEqual(initial);
        expect(map.canUndo()).toBe(false);
        act(() => {
            expect(map.redo()).toBe(true);
        });
        expect(map.getData()).toEqual(completed);
        await open(item('a'));
        expect(command('完成分支待办（1）')).toBeNull();
        fireEvent.click(command('重开分支任务（3）'));
        expect(map.getTaskProgress('a')).toEqual({done: 1, total: 5});
        expect(host.querySelector('.mindmap-notice')).toHaveTextContent('已重开 3 项任务');
        act(() => {
            map.undo();
        });
        expect(map.getData()).toEqual(completed);
        map.destroy();
    });

    it('keeps branch actions separate from the selected task, shortcut, multiple selection and readonly mode', async () => {
        const {map, tree, item} = await mount({lang: 'en', data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Branch', taskState: 'todo', children: [{id: 'b', text: 'First', taskState: 'todo'}]},
            {id: 'c', text: 'Locked', children: [{id: 'd', text: 'Keep', taskState: 'todo', readonly: true}]},
        ]}});
        fireEvent.click(item('a'));
        fireEvent.keyDown(tree, {key: 'Enter', ctrlKey: true});
        expect(map.getTaskProgress('a')).toEqual({done: 0, total: 1});
        await open(item('a'));
        fireEvent.click(command('Complete branch tasks (1)'));
        expect(map.getTaskProgress('a')).toEqual({done: 1, total: 1});
        act(() => {
            map.undo();
            map.selectNodes(['a', 'c']);
        });
        await open(item('a'));
        expect(command('Complete branch tasks (1)')).toBeNull();
        act(() => {
            map.selectNode('c');
        });
        await open(item('c'));
        expect(command('Complete branch tasks (1)')).toBeNull();
        act(() => {
            map.selectNode('a');
            map.render({readonly: true});
        });
        await open(item('a'));
        expect(command('Complete branch tasks (1)')).toBeNull();
        expect(command('Copy to-do list')).toBeTruthy();
        map.destroy();
    });

    it('locates a filtered node across focus and nested scopes without saving folds or selecting intermediate roots', async () => {
        const onSelect = vi.fn();
        const onChange = vi.fn();
        const onTaskFilterChange = vi.fn();
        const {tree, map, item} = await mount({onSelect, onChange, onTaskFilterChange, data: {
            id: 'r', text: 'Plan', children: [
                {id: 'a', text: 'Group', collapsed: true, children: [
                    {id: 'b', text: 'Nested', collapsed: true, children: [
                        {id: 'c', text: 'Review', taskState: 'todo'},
                        {id: 'd', text: 'Notes'},
                    ]},
                ]},
                {id: 'e', text: 'Other', collapsed: true, children: [{id: 'f', text: 'Leave folded'}]},
            ],
        }});
        const before = map.getData();
        act(() => {
            map.selectNode('e');
            map.focusBranch('a');
            map.setTaskFilter('todo');
        });
        fireEvent.click(item('b').querySelector('.mindmap-progress button')!);
        expect(item('a')).toBeNull();
        await open(item('c'));
        onSelect.mockClear();
        fireEvent.click(command('在原图中查看'));
        expect(map.getTaskFilter()).toBe('all');
        expect(map.exitFocus()).toBe(false);
        expect(map.getSelectedIds()).toEqual(['c']);
        expect(tree).toHaveFocus();
        expect(item('r')).toBeTruthy();
        expect(item('d')).toBeTruthy();
        expect(item('f')).toBeNull();
        expect(onSelect).not.toHaveBeenCalled();
        expect(onTaskFilterChange.mock.calls).toEqual([['todo'], ['all']]);
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        act(() => {
            expect(map.goBack()).toBe(true);
        });
        expect(map.getTaskFilter()).toBe('todo');
        expect(item('a')).toBeNull();
        expect(item('b')).toHaveAttribute('aria-level', '1');
        expect(item('d')).toBeNull();
        act(() => {
            expect(map.goForward()).toBe(true);
        });
        expect(map.getTaskFilter()).toBe('all');
        expect(item('r')).toBeTruthy();
        expect(item('c')).toHaveAttribute('aria-selected', 'true');
        await open(item('c'));
        expect(command('在原图中查看')).toBeNull();
        fireEvent.keyDown(command('复制'), {key: 'Escape'});
        act(() => {
            expect(map.toggleNode('b', true)).toBe(true);
        });
        expect(item('c')).toBeNull();
        expect(map.getData()).toEqual(before);
        expect(onChange).not.toHaveBeenCalled();
        act(() => {
            expect(map.toggleNode('b', false)).toBe(true);
        });
        expect(item('c')).toBeTruthy();
        expect(map.canUndo()).toBe(true);
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(map.getData()).toEqual(before);
        map.destroy();
    });

    it('reveals completed tasks temporarily in readonly maps and respects subsequent level commands', async () => {
        const {map, item} = await mount({readonly: true, lang: 'en', taskFilter: 'done', data: {
            id: 'r', text: 'Plan', children: [
                {id: 'a', text: 'Group', collapsed: true, children: [{id: 'b', text: 'Done', taskState: 'done'}]},
            ],
        }});
        const before = map.getData();
        await open(item('b'));
        fireEvent.click(command('Show in full map'));
        expect(map.getSelectedIds()).toEqual(['b']);
        expect(item('b')).toBeTruthy();
        expect(map.getTaskFilter()).toBe('all');
        act(() => {
            expect(map.collapseAll()).toBe(true);
        });
        expect(item('b')).toBeNull();
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        map.destroy();
    });

    it('round trips task lists via Markdown clipboard, file import, copy and export as undoable edits', async () => {
        const {tree, map} = await mount({data: {id: 'r', text: 'Root'}});
        const original = map.getData();
        const transfer = clipboard();
        const text = '- [ ] Ship\n  - [x] Design\n  - [ ] Develop\n- Notes';
        transfer.clipboardData.setData('text/markdown', text);
        transfer.clipboardData.setData('text/plain', 'Fallback');
        act(() => {
            map.selectNode('r');
        });
        fireEvent.paste(tree, transfer);
        expect(map.getTaskProgress()).toEqual({total: 3, done: 1});
        const branch = map.getData()!.children![0].id;
        const writeText = vi.fn().mockResolvedValue(undefined);
        vi.spyOn(document, 'hasFocus').mockReturnValue(true);
        vi.stubGlobal('navigator', {clipboard: {writeText}});
        await map.copyAsMarkdown({rootId: branch});
        expect(writeText).toHaveBeenCalledExactlyOnceWith('- [ ] Ship\n  - [x] Design\n  - [ ] Develop');
        expect(map.exportMarkdown({format: 'heading'})).toBe('# Root\n' + text);
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(map.getData()).toEqual(original);
        act(() => {
            map.render({taskFilter: 'todo'});
        });
        act(() => {
            expect(map.importMarkdown(text, {mode: 'replace', title: 'Root'})).toBe(true);
        });
        expect(map.getTaskFilter()).toBe('all');
        act(() => {
            map.render({taskFilter: 'todo'});
        });
        expect(map.getTaskFilter()).toBe('todo');
        expect(tree.querySelectorAll('[role=checkbox]')).toHaveLength(2);
        expect(map.exportMarkdown({format: 'heading'})).toBe('# Root\n' + text);
        expect(map.getTaskProgress()).toEqual({total: 3, done: 1});
        expect(map.undo()).toBe(true);
        expect(map.getData()).toEqual(original);
        expect(map.redo()).toBe(true);
        expect(map.getData()!.children![0].children![0].taskState).toBe('done');
        map.destroy();
    });

    it('copies pending tasks from the current view or a specified branch without changing the tree or clearing the clipboard', async () => {
        const {map, item} = await mount({readonly: true, data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Build', taskState: 'done', collapsed: true, children: [
                {id: 'b', text: '[x] Title\nDetails', taskState: 'todo', readonly: true},
                {id: 'c', text: 'Notes'},
            ]},
            {id: 'd', text: 'Ship', taskState: 'todo', children: [{id: 'e', text: 'Sent', taskState: 'done'}]},
        ]}});
        const before = map.getData();
        const writeText = vi.fn().mockResolvedValue(undefined);
        vi.spyOn(document, 'hasFocus').mockReturnValue(true);
        vi.stubGlobal('navigator', {clipboard: {writeText}});
        const todo = '- [ ] \\[x\\] Title<br>Details';
        const pending = map.copyTodoList();
        expect(writeText).toHaveBeenCalledExactlyOnceWith('- Plan\n  - Build\n    ' + todo + '\n  - [ ] Ship');
        expect(await pending).toBe(true);
        fireEvent.click(item('a').querySelector('.mindmap-progress button')!);
        expect(await map.copyTodoList()).toBe(true);
        expect(writeText).toHaveBeenLastCalledWith('- Build\n  ' + todo);
        expect(await map.copyTodoList('d')).toBe(true);
        expect(writeText).toHaveBeenLastCalledWith('- [ ] Ship');
        expect(await map.copyTodoList('e')).toBe(false);
        await expect(map.copyTodoList('missing')).rejects.toThrow(RangeError);
        expect(writeText).toHaveBeenCalledTimes(3);
        act(() => {
            map.setTaskFilter('all');
            map.focusBranch('d');
        });
        expect(await map.copyTodoList()).toBe(true);
        expect(writeText).toHaveBeenLastCalledWith('- [ ] Ship');
        vi.stubGlobal('navigator', {});
        expect(await map.copyTodoList('c')).toBe(false);
        await expect(map.copyTodoList()).rejects.toThrow(/clipboard/);
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        map.destroy();
        await expect(map.copyTodoList()).rejects.toThrow(/mounted/);
    });

    it('copies Markdown for the current focus or a hidden node without exposing data or changing the map', async () => {
        const {map} = await mount({readonly: true, data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'Branch', data: {owner: 'private'}, children: [{id: 'b', text: 'Child'}]},
            {id: 'c', text: 'Other', collapsed: true, children: [{id: 'd', text: 'Hidden', data: {title: 'secret'}}]},
        ]}});
        const before = map.getData();
        const writeText = vi.fn().mockResolvedValue(undefined);
        vi.spyOn(document, 'hasFocus').mockReturnValue(true);
        vi.stubGlobal('navigator', {clipboard: {writeText}});
        expect(map.focusBranch('a')).toBe(true);
        expect(map.exportMarkdown()).toBe('- Branch\n  - Child');
        expect(map.exportMarkdown({format: 'heading', rootId: 'c'})).toBe('# Other\n## Hidden');
        expect(() => map.exportMarkdown({rootId: 'missing'})).toThrow(RangeError);
        const pending = map.copyAsMarkdown();
        expect(writeText).toHaveBeenCalledWith('- Branch\n  - Child');
        await pending;
        await map.copyAsMarkdown({rootId: 'd', format: 'heading'});
        expect(writeText).toHaveBeenLastCalledWith('# Hidden');
        await expect(map.copyAsMarkdown({rootId: 'missing'})).rejects.toThrow(RangeError);
        expect(writeText).toHaveBeenCalledTimes(2);
        vi.stubGlobal('navigator', {});
        await expect(map.copyAsMarkdown()).rejects.toThrow(/clipboard/);
        expect(map.getData()).toEqual(before);
        expect(map.exitFocus()).toBe(true);
        expect(map.canUndo()).toBe(false);
        map.destroy();
        await expect(map.copyAsMarkdown()).rejects.toThrow(/mounted/);
        expect(() => map.exportMarkdown()).toThrow(/mounted/);
    });

    it('starts a PNG clipboard write in the initiating gesture and ignores notices for a replaced map', async () => {
        const {map, item, host} = await mount({lang: 'en', data: {id: 'r', text: 'Root'}});
        const blob = new Blob(['png'], {type: 'image/png'});
        const write = vi.fn();
        vi.spyOn(document, 'hasFocus').mockReturnValue(true);
        vi.stubGlobal('navigator', {clipboard: {write}});
        vi.stubGlobal('ClipboardItem', class {
            constructor(public data: Record<string, Promise<Blob>>) {}
        });
        const render = vi.spyOn(map.$!, 'exportPng').mockResolvedValue(blob);
        const pending = map.copyAsImage({scale: 1, padding: 12});
        expect(write).toHaveBeenCalledTimes(1);
        expect(render).toHaveBeenCalledWith({scale: 1, padding: 12});
        await expect(write.mock.calls[0][0][0].data['image/png']).resolves.toBe(blob);
        await pending;
        let finish!: () => void;
        write.mockReturnValueOnce(new Promise<void>((resolve) => {
            finish = resolve;
        }));
        await open(item('r'));
        fireEvent.click(command('Copy as image'));
        expect(write).toHaveBeenCalledTimes(2);
        await act(async () => {
            map.setData({text: 'Other'});
            finish();
        });
        expect(host.querySelector('.mindmap-notice')).toBeNull();
        vi.stubGlobal('navigator', {});
        await expect(map.copyAsImage()).rejects.toThrow(/clipboard/i);
        expect(render).toHaveBeenCalledTimes(2);
    });

    it('inserts at the selected index on its stored side and respects remapping, grants and undo', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const {map, tree, item, input} = await mount({beforeChange, layout: 'right', lang: 'en', hotkeys: {insertBefore: 'F6'}, data: {
            id: 'r', text: 'Root', children: [
                {id: 'a', text: 'A', side: 'left'},
                {id: 'b', text: 'B', side: 'right'},
                {id: 'c', text: 'C', side: 'left', readonly: true},
            ],
        }});
        const before = map.getData()!;
        fireEvent.click(item('c'));
        expect(fireEvent.keyDown(tree, {key: 'Enter', shiftKey: true})).toBe(true);
        fireEvent.keyDown(tree, {key: 'F6'});
        expect(beforeChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'add', index: 2, parentId: 'r'}));
        expect(map.getData()).toEqual(before);
        expect(input()).toBeNull();
        await open(item('c'));
        expect(command('Insert sibling above')).toHaveTextContent('F6');
        fireEvent.click(command('Insert sibling above'));
        expect(input()).toHaveFocus();
        const added = map.getData()!.children![2];
        expect(added.side).toBe('left');
        expect(item(added.id)).toHaveAttribute('data-side', 'right');
        fireEvent.input(input(), {target: {value: 'New'}});
        fireEvent.keyDown(input(), {key: 'Enter', ctrlKey: true});
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(map.getData()).toEqual(before);
        expect(map.getSelectedIds()).toEqual(['c']);
    });

    it('does not insert before a view root, a multi-selection or a child of a readonly parent', async () => {
        const beforeChange = vi.fn();
        const {map, tree, item, input} = await mount({lang: 'zh-TW', beforeChange, data: {
            id: 'r', text: 'Root', children: [
                {id: 'a', text: 'A', readonly: true, children: [{id: 'b', text: 'B'}]},
                {id: 'c', text: 'C'},
            ],
        }});
        const insert = () => fireEvent.keyDown(tree, {key: 'Enter', shiftKey: true});
        expect(insert()).toBe(true);
        for (const id of ['r', 'b']) {
            fireEvent.click(item(id));
            expect(insert()).toBe(true);
            await open(item(id));
            expect(command('在上方插入同層節點')).toBeNull();
            fireEvent.keyDown(menu()!, {key: 'Escape'});
        }
        await open(item('c'));
        expect(command('在上方插入同層節點')).toHaveTextContent('Shift+Enter');
        fireEvent.keyDown(menu()!, {key: 'Escape'});
        act(() => {
            map.selectNodes(['a', 'c']);
        });
        expect(insert()).toBe(true);
        act(() => {
            map.focusBranch('a');
        });
        expect(insert()).toBe(true);
        expect(beforeChange).not.toHaveBeenCalled();
        expect(input()).toBeNull();
    });

    it('guards a split as a single edit, appends after existing children and restores folds on undo', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onChange = vi.fn();
        const onToggle = vi.fn();
        const {map, item, tree} = await mount({beforeChange, onChange, onToggle, lang: 'en', data: {
            id: 'r', text: 'Root', children: [
                {id: 'a', text: 'A\nB\nC', collapsed: true, children: [{id: 'x', text: 'X'}]},
            ],
        }});
        const before = map.getData();
        await open(item('a'));
        expect(command('Split into siblings')).toBeVisible();
        fireEvent.click(command('Split into children'));
        expect(beforeChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'batch', id: 'a'}));
        expect(map.getData()).toEqual(before);
        expect(onChange).not.toHaveBeenCalled();
        expect(map.canUndo()).toBe(false);
        act(() => {
            expect(map.splitNode('a', 'children')).toBe(true);
        });
        const saved = map.getData()!;
        expect(saved.children![0].children!.map(node => node.text)).toEqual(['X', 'B', 'C']);
        expect(onToggle).toHaveBeenCalledExactlyOnceWith({id: 'a', collapsed: false, temporary: false});
        expect(onChange).toHaveBeenCalledOnce();
        expect(map.getSelectedIds()).toEqual(['a']);
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(map.getData()).toEqual(before);
        expect(onChange.mock.calls[1][0]).toMatchObject({history: 'undo', type: 'batch', changes: [
            {type: 'update', patch: {text: 'A\nB\nC'}}, {type: 'remove', index: 1}, {type: 'remove', index: 2},
        ]});
        expect(onToggle).toHaveBeenLastCalledWith({id: 'a', collapsed: true, temporary: false});
        expect(map.canUndo()).toBe(false);
        act(() => {
            expect(map.redo()).toBe(true);
        });
        expect(map.getData()).toEqual(saved);
        await open(item('a'));
        expect(command('Split into siblings')).toBeNull();
        expect(command('Split into children')).toBeNull();
    });

    it('keeps a focused split inside the view and preserves its stored fold and readonly limits', async () => {
        const {map, item} = await mount({lang: 'zh-TW', data: {
            id: 'r', text: 'Root', children: [
                {id: 'a', text: 'A\nB', collapsed: true, children: [{id: 'x', text: 'X'}]},
            ],
        }});
        act(() => {
            map.focusBranch('a');
        });
        await open(item('a'));
        expect(command('拆分為同層節點')).toBeNull();
        expect(map.splitNode('a', 'siblings')).toBe(false);
        fireEvent.click(command('拆分為子節點'));
        expect(map.getData()!.children![0]).toMatchObject({text: 'A', collapsed: true, children: [{text: 'X'}, {text: 'B'}]});
        act(() => {
            map.undo();
            map.exitFocus();
            map.render({readonly: true});
        });
        expect(map.splitNode('a', 'siblings')).toBe(false);
        expect(map.splitNode('a', 'children')).toBe(false);
        await open(item('a'));
        expect(command('拆分為同層節點')).toBeNull();
        expect(command('拆分為子節點')).toBeNull();
    });

    it('merges a reversed range in tree order with one guard and restores its folds, fields and selection', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onChange = vi.fn();
        const onToggle = vi.fn();
        const {map, item, tree, host} = await mount({beforeChange, onChange, onToggle, lang: 'en', data: {
            id: 'r', text: 'Root', children: [
                {id: 'a', text: 'A', side: 'left', collapsed: true, children: [{id: 'x', text: 'X'}]},
                {id: 'b', text: 'B', side: 'right'},
                {id: 'c', text: 'C', side: 'left', data: {key: 10}, children: [{id: 'y', text: 'Y'}]},
            ],
        }});
        const before = map.getData();
        fireEvent.click(item('c'));
        fireEvent.click(item('a'), {shiftKey: true});
        expect(map.getSelectedIds()).toEqual(['c', 'a']);
        await open(item('c'));
        fireEvent.click(command('Merge nodes'));
        expect(beforeChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'batch', id: 'a'}));
        expect(map.getData()).toEqual(before);
        expect(onChange).not.toHaveBeenCalled();
        expect(map.canUndo()).toBe(false);
        act(() => {
            expect(map.mergeNodes(['c', 'a'])).toBe(true);
        });
        const after = map.getData()!;
        expect(after.children![0]).toMatchObject({id: 'a', text: 'A\nC', collapsed: false, children: [{id: 'x'}, {id: 'y'}]});
        expect(onChange).toHaveBeenCalledOnce();
        expect(onChange.mock.calls[0][0].changes[1].node).toEqual({id: 'c', text: 'C', side: 'left', data: {key: 10}});
        expect(onToggle).toHaveBeenCalledExactlyOnceWith({id: 'a', collapsed: false, temporary: false});
        expect(map.getSelectedIds()).toEqual(['a']);
        expect(host.querySelector('.mindmap-notice')).toHaveTextContent('2 nodes merged');
        fireEvent.click(host.querySelector('.mindmap-notice button')!);
        expect(tree).toHaveFocus();
        expect(map.getData()).toEqual(before);
        expect(map.getSelectedIds()).toEqual(['c', 'a']);
        expect(map.canUndo()).toBe(false);
        expect(onChange.mock.calls[1][0]).toMatchObject({type: 'batch', history: 'undo', changes: [
            {type: 'update', patch: {text: 'A'}}, {type: 'add', id: 'c', index: 2}, {type: 'move', id: 'y', to: {parentId: 'c', index: 0}},
        ]});
        act(() => {
            map.redo();
        });
        expect(map.getData()).toEqual(after);
        expect(map.getSelectedIds()).toEqual(['a']);
    });

    it('only offers merge for consecutive editable siblings whose children can be moved', async () => {
        const {map, item} = await mount({lang: 'zh-TW', data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'A', side: 'right'}, {id: 'b', text: 'B', side: 'right'},
            {id: 'c', text: 'C', side: 'right', children: [{id: 'x', text: 'X', readonly: true}]},
            {id: 'd', text: 'D', side: 'right', readonly: true},
        ]}});
        for (const ids of [['a'], ['a', 'c'], ['b', 'c'], ['c', 'd'], ['a', 'x']]) {
            act(() => {
                map.selectNodes(ids);
            });
            await open(item(ids[0]));
            expect(command('合併節點')).toBeNull();
            expect(map.mergeNodes(ids)).toBe(false);
            fireEvent.keyDown(menu()!, {key: 'Escape'});
        }
        act(() => {
            map.selectNodes(['a', 'b']);
        });
        await open(item('a'));
        expect(command('合併節點')).toBeVisible();
        act(() => map.render({readonly: true}));
        expect(map.mergeNodes(['a', 'b'])).toBe(false);
        await open(item('a'));
        expect(command('合併節點')).toBeNull();
    });

    it('wraps a range from the menu or shortcut, edits the new title and restores the original range on undo', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onChange = vi.fn();
        const {map, item, tree, input} = await mount({lang: 'en', beforeChange, onChange, data: {
            id: 'r', text: 'Root', children: [{id: 'a', text: 'A', children: [
                {id: 'b', text: 'B'}, {id: 'c', text: 'C'}, {id: 'd', text: 'D'},
            ]}],
        }});
        const original = map.getData();
        const wrap = () => fireEvent.keyDown(tree, {key: 'Tab', shiftKey: true});
        expect(wrap()).toBe(true);
        fireEvent.click(item('d'));
        fireEvent.click(item('b'), {ctrlKey: true});
        expect(wrap()).toBe(true);
        await open(item('b'));
        expect(command('Insert parent')).toBeNull();
        fireEvent.keyDown(menu()!, {key: 'Escape'});
        fireEvent.click(item('d'));
        fireEvent.click(item('c'), {shiftKey: true});
        expect(wrap()).toBe(false);
        expect(beforeChange).toHaveBeenCalledOnce();
        expect(onChange).not.toHaveBeenCalled();
        expect(input()).toBeNull();
        expect(map.getData()).toEqual(original);
        await open(item('d'));
        expect(command('Insert parent')).toHaveTextContent('Shift+Tab');
        fireEvent.click(command('Insert parent'));
        expect(input()).toHaveFocus();
        expect(input()).toHaveValue('Parent topic');
        const [id] = map.getSelectedIds();
        expect(map.getData()!.children![0].children![1]).toMatchObject({id, children: [{id: 'c'}, {id: 'd'}]});
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'batch', id}));
        fireEvent.keyDown(input(), {key: 'Escape'});
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(map.getData()).toEqual(original);
        expect(map.getSelectedIds()).toEqual(['d', 'c']);
        expect(map.canUndo()).toBe(false);
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true, shiftKey: true});
        expect(map.getSelectedIds()).toEqual([id]);
        expect(item(id)).toBeVisible();
    });

    it('supports parent insertion through the public API and respects focus, readonly and shortcut overrides', async () => {
        const {map, item, tree, input} = await mount({lang: 'zh_tw', hotkeys: {insertParent: 'F8'}, data: {
            id: 'r', text: 'Root', children: [
                {id: 'a', text: 'A', children: [{id: 'a1', text: 'A1'}]},
                {id: 'b', text: 'B', readonly: true, children: [{id: 'b1', text: 'B1'}]},
            ],
        }});
        expect(map.insertParent('r')).toBe(false);
        expect(map.insertParent('b')).toBe(false);
        expect(map.insertParent('b1')).toBe(false);
        act(() => {
            expect(map.insertParent('a1', {text: 'P', id: 'p'})).toBe('p');
        });
        expect(input()).toBeNull();
        act(() => {
            expect(map.focusBranch('p')).toBe(true);
        });
        expect(map.insertParent('p')).toBe(false);
        await open(item('p'));
        expect(command('插入父節點')).toBeNull();
        await open(item('a1'));
        expect(command('插入父節點')).toHaveTextContent('F8');
        fireEvent.keyDown(menu()!, {key: 'Escape'});
        expect(fireEvent.keyDown(tree, {key: 'Tab', shiftKey: true})).toBe(true);
        expect(fireEvent.keyDown(tree, {key: 'F8'})).toBe(false);
        expect(input()).toHaveValue('父主題');
        fireEvent.keyDown(input(), {key: 'Escape'});
        act(() => {
            map.render({readonly: true});
        });
        expect(map.insertParent('a1')).toBe(false);
        expect(fireEvent.keyDown(tree, {key: 'F8'})).toBe(true);
    });

    it('deletes just the selected node, focuses its first child and restores the fold and selection in one undo', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onChange = vi.fn();
        const {map, item, tree, host} = await mount({lang: 'en', beforeChange, onChange});
        const original = map.getData();
        const remove = () => command('Delete and keep children');
        await open(item('backlog'));
        fireEvent.click(remove());
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
        expect(onChange).not.toHaveBeenCalled();
        await open(item('backlog'));
        fireEvent.click(remove());
        expect(tree).toHaveFocus();
        expect(item('backlog')).toBeNull();
        expect(map.getSelectedIds()).toEqual(['calendar']);
        expect(item('calendar')).toHaveAttribute('aria-level', '2');
        expect(host.querySelector('.mindmap-notice')).toHaveTextContent('1 deleted');
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'batch', id: 'backlog'}));
        const after = map.getData();
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(map.getData()).toEqual(original);
        expect(map.getSelectedIds()).toEqual(['backlog']);
        expect(item('calendar')).toBeNull();
        expect(map.canUndo()).toBe(false);
        expect(onChange.mock.calls[1][0].changes[0]).toMatchObject({type: 'add', node: {id: 'backlog', collapsed: true}});
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true, shiftKey: true});
        expect(map.getData()).toEqual(after);
        expect(map.getSelectedIds()).toEqual(['calendar']);
        await open(item('calendar'));
        expect(remove()).toBeNull();
    });

    it('hides promotion for invalid selections and keeps ordinary delete recursive', async () => {
        const {map, item, tree} = await mount({lang: 'zh_tw', data: {id: 'r', text: 'Root', children: [
            {id: 'p', text: 'P', children: [{id: 'a', text: 'A'}]},
            {id: 'q', text: 'Q', children: [{id: 'b', text: 'B', readonly: true}]},
        ]}});
        const remove = () => command('刪除並保留子節點');
        await open(item('r'));
        expect(remove()).toBeNull();
        await open(item('q'));
        expect(remove()).toBeNull();
        expect(map.removeNode('q', {keepChildren: true})).toBe(false);
        fireEvent.keyDown(menu()!, {key: 'Escape'});
        fireEvent.click(item('p'), {ctrlKey: true});
        await open(item('p'));
        expect(remove()).toBeNull();
        act(() => {
            map.focusBranch('p');
        });
        expect(map.removeNode('p', {keepChildren: true})).toBe(false);
        await open(item('p'));
        expect(remove()).toBeNull();
        act(() => {
            map.exitFocus();
            map.render({readonly: true});
        });
        expect(map.removeNode('p', {keepChildren: true})).toBe(false);
        await open(item('p'));
        expect(remove()).toBeNull();
        act(() => {
            map.render({readonly: false});
            map.selectNode('p');
        });
        await open(item('p'));
        expect(remove()).toBeVisible();
        fireEvent.keyDown(menu()!, {key: 'Escape'});
        fireEvent.keyDown(tree, {key: 'Delete'});
        expect(item('p')).toBeNull();
        expect(item('a')).toBeNull();
    });

    it('finds hidden destinations by path and commits the move and every fold in a single guarded edit', async () => {
        const onChange = vi.fn();
        const onToggle = vi.fn();
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const nodeRender = vi.fn();
        const {map, host, tree, item} = await mount({lang: 'en', beforeChange, onChange, onToggle, nodeRender, data: {
            id: 'r', text: 'Root', children: [
                {id: 'a', text: 'A', children: [{id: 'a1', text: 'Child'}]},
                {id: 'b', text: 'B', children: [{id: 'b1', text: 'Other'}]},
                {id: 'c', text: 'West', readonly: true, collapsed: true, children: [
                    {id: 'c1', text: 'Area', collapsed: true, children: [
                        {id: 'c2', text: 'Inbox', collapsed: true, children: [{id: 'c3', text: 'Existing'}]},
                    ]},
                ]},
                {id: 'd', text: 'East', children: [{id: 'd1', text: 'Inbox'}]},
            ],
        }});
        const original = map.getData();
        const ids = ['b1', 'a', 'a1'];
        act(() => {
            map.selectNodes(ids);
        });
        await open(item('a'));
        fireEvent.click(command('Move to…'));
        const input = host.querySelector<HTMLInputElement>('[role="combobox"]')!;
        const options = () => [...host.querySelectorAll<HTMLElement>('[role="option"]')];
        const names = () => options().map(option => option.title);
        expect(input).toHaveFocus();
        expect(names()).toEqual(['Root', 'Root / B', 'Root / West / Area', 'Root / West / Area / Inbox',
            'Root / West / Area / Inbox / Existing', 'Root / East', 'Root / East / Inbox']);
        nodeRender.mockClear();
        fireEvent.input(input, {target: {value: 'inbox'}});
        expect(options()).toHaveLength(2);
        fireEvent.keyDown(input, {key: 'ArrowUp'});
        expect(input).toHaveAttribute('aria-activedescendant', options()[1].id);
        fireEvent.input(input, {target: {value: 'west / area / inbox'}});
        expect(names()).toEqual(['Root / West / Area / Inbox']);
        expect(fireEvent.keyDown(input, {key: 'Enter', isComposing: true})).toBe(true);
        expect(beforeChange).not.toHaveBeenCalled();
        expect(nodeRender).not.toHaveBeenCalled();
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(input).toHaveFocus();
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
        expect(onToggle).not.toHaveBeenCalled();
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(input).not.toBeInTheDocument();
        expect(tree).toHaveFocus();
        expect(item('a1')).toBeVisible();
        expect(map.getSelectedIds()).toEqual(ids);
        const moved = map.getData()!;
        const west = moved.children![1];
        expect(west.collapsed).toBe(true);
        expect(west.children![0].collapsed).toBe(false);
        const inbox = west.children![0].children![0];
        expect(inbox.collapsed).toBe(false);
        expect(inbox.children!.map(child => child.id)).toEqual(['c3', 'a', 'b1']);
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'batch', id: 'a'}));
        expect(onToggle.mock.calls.map(([toggle]) => toggle)).toEqual([
            {id: 'c2', collapsed: false, temporary: false}, {id: 'c1', collapsed: false, temporary: false},
            {id: 'c', collapsed: false, temporary: true},
        ]);
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
        expect(item('c1')).toBeNull();
        expect(map.getSelectedIds()).toEqual(ids);
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true, shiftKey: true});
        expect(map.getData()).toEqual(moved);
        expect(item('a')).toBeVisible();
    });

    it('limits the destination list to the focused branch and discards stale choices on cancellation or replacement', async () => {
        const {map, host, item, tree} = await mount({lang: 'zh_tw', data: {id: 'r', text: 'Root', children: [
            {id: 'p', text: 'P', children: [{id: 'a', text: 'A'}, {id: 'b', text: 'B'}]},
            {id: 'q', text: 'Q', readonly: true},
        ]}});
        const original = map.getData()!;
        const picker = () => host.querySelector<HTMLInputElement>('[role="combobox"]')!;
        expect(map.openMoveTo()).toBe(false);
        await open(item('q'));
        expect(command('移動到…')).toBeNull();
        act(() => {
            map.focusBranch('p');
        });
        expect(map.openMoveTo()).toBe(false);
        act(() => {
            map.selectNode('b');
            expect(map.openMoveTo()).toBe(true);
        });
        expect(host.querySelectorAll('[role="option"]')).toHaveLength(1);
        expect(host.querySelector('[role="option"]')).toHaveAttribute('title', 'P / A');
        fireEvent.input(picker(), {target: {value: 'absent'}});
        expect(host.querySelector('[role="status"]')).toHaveTextContent('沒有相符的節點');
        fireEvent.keyDown(picker(), {key: 'Enter'});
        expect(picker()).toHaveFocus();
        fireEvent.keyDown(picker(), {key: 'Escape'});
        expect(tree).toHaveFocus();
        expect(map.getSelectedIds()).toEqual(['b']);
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
        expect(map.closeMoveTo()).toBe(false);
        act(() => {
            map.openMoveTo();
        });
        const previous = picker();
        act(() => {
            map.render({readonly: true});
        });
        expect(previous).not.toBeInTheDocument();
        expect(map.openMoveTo()).toBe(false);
        act(() => {
            map.render({readonly: false});
        });
        act(() => {
            map.openMoveTo();
        });
        expect(picker()).toHaveFocus();
        act(() => {
            map.setData(original);
        });
        expect(picker()).toBeNull();
        expect(map.getData()).toEqual(original);
    });

    it('does not reopen a completed move when a scroll event from the previous results arrives late', async () => {
        const {map, host, item} = await mount({data: {text: 'Root', children: [
            {id: 'a', text: 'Source'}, ...Array.from({length: 65}, (_, i) => ({id: `b${i}`, text: `Branch ${i}`})),
        ]}});
        act(() => {
            map.selectNode('a');
            map.openMoveTo();
        });
        const list = host.querySelector<HTMLElement>('[role="listbox"]')!;
        expect(list.children).toHaveLength(40);
        const target = list.querySelector<HTMLElement>('[title="Root / Branch 1"]')!;
        act(() => {
            target.click();
            list.dispatchEvent(new Event('scroll'));
        });
        expect(host.querySelector('[role="listbox"]')).toBeNull();
        expect(item('a')).toHaveAttribute('aria-level', '3');
        expect(map.closeMoveTo()).toBe(false);
        act(() => {
            map.openMoveTo();
        });
        const input = host.querySelector<HTMLInputElement>('[role="combobox"]')!;
        expect(input).toHaveFocus();
        act(() => {
            input.blur();
        });
        expect(host.querySelector('[role="listbox"]')).toBeNull();
        expect(map.getSelectedIds()).toEqual(['a']);
        expect(map.canUndo()).toBe(true);
    });

    it('balances from the central topic, respects vetoes and never records an unchanged layout', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onChange = vi.fn();
        const {map, host, tree, item} = await mount({lang: 'en', beforeChange, onChange, data: {
            id: 'r', text: 'Root', children: ['a', 'b', 'c', 'd'].map(id => ({id, text: id, side: 'right', readonly: id === 'd'})),
        }});
        const original = map.getData()!;
        const balance = () => command('Balance branches');
        await open(item('a'));
        expect(balance()).toBeNull();
        await open(item('r'));
        fireEvent.click(balance());
        expect(beforeChange).toHaveBeenCalledOnce();
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
        expect(onChange).not.toHaveBeenCalled();
        await open(item('r'));
        fireEvent.click(balance());
        expect(tree).toHaveFocus();
        const after = map.getData()!;
        expect(after.children!.map(node => node.side)).toEqual(['right', 'left', 'left', 'right']);
        expect(map.getSelectedIds()).toEqual(['r']);
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'batch', id: 'b'}));
        await open(item('r'));
        fireEvent.click(balance());
        expect(host.querySelector('.mindmap-notice')).toHaveTextContent('No adjustment needed');
        expect(beforeChange).toHaveBeenCalledTimes(2);
        expect(onChange).toHaveBeenCalledOnce();
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true, shiftKey: true});
        expect(map.getData()).toEqual(after);
        expect(map.canRedo()).toBe(false);
    });

    it('preserves a selection on balance and protects focused or readonly views', async () => {
        const {map, item} = await mount({lang: 'zh_tw', data: {id: 'r', text: 'R', children: [
            {id: 'a', text: 'A', side: 'left', collapsed: true, children: [{id: 'a1', text: 'A1'}]},
            {id: 'b', text: 'B', side: 'left'},
        ]}});
        const original = map.getData()!;
        act(() => {
            map.focusBranch('a');
        });
        expect(map.balanceBranches()).toBe(false);
        await open(item('a'));
        expect(command('自動平衡左右分支')).toBeNull();
        act(() => {
            map.exitFocus();
            map.render({readonly: true});
        });
        await open(item('r'));
        expect(command('自動平衡左右分支')).toBeNull();
        expect(map.balanceBranches()).toBe(false);
        act(() => {
            map.render({readonly: false});
        });
        await open(item('r'));
        expect(command('自動平衡左右分支')).toBeVisible();
        act(() => {
            map.selectNodes(['b', 'a']);
            expect(map.balanceBranches()).toBe(true);
        });
        expect(map.getSelectedIds()).toEqual(['b', 'a']);
        expect(map.getData()!.children![0]).toEqual(original.children![0]);
        expect(map.getData()!.children![1].side).toBe('right');
        act(() => {
            map.undo();
        });
        expect(map.getData()).toEqual(original);
        expect(map.getSelectedIds()).toEqual(['b', 'a']);
        act(() => {
            map.setData({...original, readonly: true});
        });
        expect(map.balanceBranches()).toBe(false);
        expect(map.canUndo()).toBe(false);
    });

    it('uses configured shortcuts and guards, and releases the popup when disabled or unmounted', async () => {
        const beforeChange = vi.fn(() => false);
        const {map, item, tree} = await mount({lang: 'en', hotkeys: {addChild: 'F8', deleteNode: false}, beforeChange, data: {
            id: 'r', text: 'root', children: [
                {id: 'protected', text: 'Protected', children: [{id: 'locked', text: 'Locked', readonly: true}]},
                {id: 'editable', text: 'Editable'},
            ],
        }});
        expect(fireEvent.contextMenu(tree)).toBe(true);
        expect(fireEvent.contextMenu(item('protected').querySelector('.mindmap-toggle')!)).toBe(true);
        await open(item('r'));
        expect(command('Add sibling')).toBeNull();
        expect(command('Cut')).toBeNull();
        expect(command('Delete')).toBeNull();
        await open(item('protected'));
        expect(command('Delete')).toBeNull();
        expect(command('Add child')).toHaveTextContent('F8');
        await open(item('locked'));
        expect(command('Edit title')).toBeNull();
        expect(command('Cut')).toBeNull();
        expect(command('Paste')).toBeNull();
        expect(command('Copy')).not.toBeNull();
        await open(item('editable'));
        expect(command('Delete')).toHaveTextContent(/^Delete$/);
        fireEvent.click(command('Delete'));
        expect(menu()).toBeNull();
        expect(item('editable')).toHaveAttribute('aria-selected', 'true');
        expect(beforeChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'remove', id: 'editable'}));
        await open(item('r'));
        act(() => {
            map.render({contextmenu: false});
        });
        expect(menu()).toBeNull();
        expect(fireEvent.contextMenu(item('r'))).toBe(true);
        act(() => {
            map.render({contextmenu: true, hotkeys: false});
        });
        await open(item('r'));
        expect(menu()!.querySelector('.mindmap-shortcut')).toBeNull();
        map.destroy();
        expect(menu()).toBeNull();
    });

    it('offers sibling paste only with a writable visible parent and ignores late or disabled requests', async () => {
        let resolve!: (text: string) => void;
        const readText = vi.fn().mockRejectedValueOnce(new Error('denied')).mockImplementation(() => new Promise<string>((done) => {
            resolve = done;
        }));
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {readText}});
        try {
            const {map, tree, host, item, input} = await mount({lang: 'en', hotkeys: {pasteSibling: 'F6'}, data: {
                id: 'r', text: 'Root', children: [
                    {id: 'a', text: 'A', readonly: true, children: [{id: 'b', text: 'B'}]},
                    {id: 'c', text: 'C'},
                ],
            }});
            const before = map.getData();
            for (const id of ['r', 'b']) {
                await open(item(id));
                expect(command('Paste as sibling')).toBeNull();
                fireEvent.keyDown(menu()!, {key: 'Escape'});
                fireEvent.keyDown(tree, {key: 'F6'});
            }
            await open(item('a'));
            expect(command('Paste')).toBeNull();
            expect(command('Paste as sibling')).toHaveTextContent('F6');
            expect(readText).not.toHaveBeenCalled();
            await act(async () => {
                fireEvent.click(command('Paste as sibling'));
            });
            expect(host.querySelector('[role=status]')).toHaveTextContent('Allow clipboard access');
            fireEvent.keyDown(tree, {key: 'v', ctrlKey: true, shiftKey: true});
            expect(readText).toHaveBeenCalledTimes(1);
            fireEvent.keyDown(tree, {key: 'F6'});
            await act(async () => {
                map.selectNode('c');
                resolve('Late');
            });
            fireEvent.click(item('c'));
            expect(input()).toHaveFocus();
            expect(fireEvent.keyDown(input(), {key: 'F6'})).toBe(true);
            fireEvent.keyDown(input(), {key: 'Escape'});
            act(() => {
                map.selectNodes(['c', 'a']);
            });
            fireEvent.keyDown(tree, {key: 'F6'});
            act(() => {
                map.focusBranch('a');
            });
            fireEvent.keyDown(tree, {key: 'F6'});
            act(() => {
                map.exitFocus();
                map.selectNode('c');
                map.render({readonly: true});
            });
            fireEvent.keyDown(tree, {key: 'F6'});
            act(() => {
                map.render({readonly: false, hotkeys: false});
            });
            fireEvent.keyDown(tree, {key: 'v', ctrlKey: true, shiftKey: true});
            expect(readText).toHaveBeenCalledTimes(2);
            expect(map.getData()).toEqual(before);
            expect(map.canUndo()).toBe(false);
        } finally {
            Reflect.deleteProperty(navigator, 'clipboard');
        }
    });

    it('only reads the clipboard on demand and ignores late responses after a document change', async () => {
        let resolve!: (text: string) => void;
        const readText = vi.fn().mockRejectedValueOnce(new Error('permission denied')).mockImplementation(() => new Promise<string>((done) => {
            resolve = done;
        }));
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {readText}});
        try {
            const {map, host, item} = await mount({lang: 'en'});
            await open(item('backlog'));
            expect(readText).not.toHaveBeenCalled();
            await act(async () => {
                fireEvent.click(command('Paste'));
            });
            expect(host.querySelector('[role=status]')).toHaveTextContent('Clipboard unavailable');
            expect(map.canUndo()).toBe(false);
            await open(item('backlog'));
            fireEvent.click(command('Paste'));
            const replacement = {id: 'backlog', text: 'Replacement'};
            await act(async () => {
                map.setData(replacement);
                map.selectNode('backlog');
                resolve('Late response');
            });
            expect(map.getData()).toEqual(replacement);
            expect(map.canUndo()).toBe(false);
        } finally {
            Reflect.deleteProperty(navigator, 'clipboard');
        }
    });
});

describe('Mindmap clipboard', () => {
    it('pastes local copies beside a locked anchor on its stored side without mutating the clipboard', async () => {
        const onChange = vi.fn();
        const {map, tree, item} = await mount({onChange, layout: 'right', data: {
            id: 'r', text: 'Root', children: [
                {id: 'a', text: 'A', side: 'right', data: {owner: 1}, children: [{id: 'aa', text: 'AA'}]},
                {id: 'b', text: 'B', side: 'left', readonly: true},
                {id: 'c', text: 'C', side: 'right', collapsed: true, children: [{id: 'cc', text: 'CC'}]},
            ],
        }});
        const before = map.getData()!;
        const clip = clipboard();
        fireEvent.click(item('c'));
        fireEvent.click(item('a'), {ctrlKey: true});
        fireEvent.copy(tree, clip);
        fireEvent.click(item('b'));
        await act(async () => {
            fireEvent.keyDown(tree, {key: 'v', metaKey: true, shiftKey: true});
        });
        const copies = map.getData()!.children!.slice(2, 4);
        expect(copies).toMatchObject([
            {text: 'A', side: 'left', data: {owner: 1}, children: [{text: 'AA'}]},
            {text: 'C', side: 'left', collapsed: true, children: [{text: 'CC'}]},
        ]);
        expect(copies[0].children![0].id).not.toBe('aa');
        expect(copies[1].children![0].id).not.toBe('cc');
        expect(map.getSelectedIds()).toEqual(copies.map(node => node.id));
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'addMany', parentId: 'r', index: 2, nodes: copies}));
        act(() => {
            map.undo();
        });
        expect(map.getData()).toEqual(before);
        expect(map.getSelectedIds()).toEqual(['b']);
        fireEvent.click(item('r'));
        fireEvent.paste(tree, clip);
        expect(map.getData()!.children!.slice(-2).map(node => node.side)).toEqual(['right', 'right']);
    });

    it('moves cut branches from both sides of the insertion index once, retaining the cut after invalid or vetoed targets', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onChange = vi.fn();
        const {map, tree, item} = await mount({beforeChange, onChange, data: {
            id: 'r', text: 'Root', children: [
                {id: 'a', text: 'A', side: 'right', children: [{id: 'aa', text: 'AA'}]},
                {id: 'b', text: 'B', side: 'left'},
                {id: 'c', text: 'C', side: 'right'},
                {id: 'd', text: 'D', side: 'right'},
            ],
        }});
        const before = map.getData();
        const paste = () => act(async () => {
            fireEvent.keyDown(tree, {key: 'v', ctrlKey: true, shiftKey: true});
        });
        fireEvent.click(item('d'));
        fireEvent.click(item('a'), {ctrlKey: true});
        fireEvent.cut(tree, clipboard());
        for (const id of ['a', 'aa', 'b']) {
            fireEvent.click(item(id));
            await paste();
        }
        expect(beforeChange).toHaveBeenCalledTimes(1);
        expect(item('a')).toHaveClass('is-cut');
        expect(onChange).not.toHaveBeenCalled();
        expect(map.getData()).toEqual(before);
        await paste();
        const after = map.getData()!;
        expect(after.children!.map(n => n.id)).toEqual(['b', 'a', 'd', 'c']);
        expect(after.children!.slice(1, 3)).toMatchObject([{side: 'left', children: [{id: 'aa'}]}, {side: 'left'}]);
        expect(map.getSelectedIds()).toEqual(['a', 'd']);
        expect(item('a')).not.toHaveClass('is-cut');
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'batch'}));
        act(() => {
            map.undo();
        });
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        expect(map.getSelectedIds()).toEqual(['b']);
        act(() => {
            map.redo();
        });
        expect(map.getData()).toEqual(after);
    });

    it('binds a single pasted web address without turning pasted outlines or copied branches into links', async () => {
        const link = 'https://example.com/path?q=1#item';
        const {map, host, tree, item} = await mount({data: {id: 'r', text: 'Plan', children: [{id: 'a', text: link}]}});
        const clip = clipboard();
        clip.clipboardData.setData('text/plain', link);
        fireEvent.click(item('r'));
        expect(fireEvent.paste(tree, clip)).toBe(false);
        expect(map.getData()!.link).toBe(link);
        const anchor = host.querySelector('.mindmap-link');
        expect(anchor).toHaveAttribute('href', link);
        expect(anchor).toHaveAttribute('target', '_blank');
        expect(anchor).toHaveAttribute('rel', 'noopener noreferrer');
        expect(map.updateNode('r', {link: 'javascript:alert(1)'})).toBe(false);
        expect(map.updateNode('r', {link: 'https://user:pass@example.com'})).toBe(false);
        act(() => {
            map.undo();
        });
        expect(host.querySelector('.mindmap-link')).toBeNull();
        fireEvent.click(item('a'));
        fireEvent.copy(tree, clip);
        fireEvent.click(item('r'));
        fireEvent.paste(tree, clip);
        expect(map.getData()!.children).toHaveLength(2);
        const lines = clipboard();
        lines.clipboardData.setData('text/plain', link + '\nOther');
        fireEvent.click(item('r'));
        fireEvent.paste(tree, lines);
        expect(map.getData()!.children).toHaveLength(4);
        expect(map.getData()!.link).toBeUndefined();
    });

    it('guards an entire outline, expands once and restores the previous selection and folds on undo', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onChange = vi.fn();
        const onToggle = vi.fn();
        const {map, item, tree} = await mount({onChange, onToggle, beforeChange});
        const before = map.getData();
        const clip = clipboard();
        clip.clipboardData.setData('text/plain', 'First\n    <em>child</em>\nSecond');
        expect(fireEvent.paste(tree, clip)).toBe(true);
        fireEvent.click(item('backlog'));
        expect(fireEvent.paste(tree, clip)).toBe(false);
        expect(beforeChange).toHaveBeenCalledTimes(1);
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        expect(onChange).not.toHaveBeenCalled();
        expect(onToggle).not.toHaveBeenCalled();
        expect(fireEvent.paste(tree, clip)).toBe(false);
        const after = map.getData()!;
        const nodes = after.children![4].children!.slice(2);
        expect(nodes).toMatchObject([{text: 'First', children: [{text: '<em>child</em>'}]}, {text: 'Second'}]);
        expect(nodes[0].side).toBeUndefined();
        expect(tree.querySelector('em')).toBeNull();
        expect(item(nodes[0].id)).toHaveAttribute('aria-selected', 'true');
        expect(onToggle).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledExactlyOnceWith({type: 'addMany', parentId: 'backlog', index: 2, id: nodes[0].id, nodes});
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({type: 'removeMany', history: 'undo', nodes}));
        expect(item('backlog')).toHaveAttribute('aria-selected', 'true');
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true, shiftKey: true});
        expect(map.getData()).toEqual(after);
        expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({type: 'addMany', history: 'redo', nodes}));
        expect(item(nodes[0].id)).toHaveAttribute('aria-selected', 'true');
    });

    it('routes body clipboard events only to the focused tree and unbinds on blur or destroy', async () => {
        const first = await mount();
        const second = await mount();
        const clip = clipboard();
        fireEvent.click(first.item('backlog'));
        fireEvent.click(second.item('backlog'));
        expect(fireEvent.cut(document.body, clip)).toBe(false);
        expect(second.item('backlog')).toHaveClass('is-cut');
        expect(first.item('backlog')).not.toHaveClass('is-cut');
        second.tree.blur();
        expect(fireEvent.copy(document.body, clip)).toBe(true);
        first.tree.focus();
        expect(fireEvent.copy(document.body, clip)).toBe(false);
        expect(fireEvent.copy(first.item('backlog'), clip)).toBe(false);
        expect(fireEvent.copy(first.item('backlog').querySelector('.mindmap-title')!, clip)).toBe(false);
        expect(fireEvent.copy(first.item('backlog').querySelector('button')!, clip)).toBe(true);
        expect(fireEvent.copy(second.item('backlog'), clip)).toBe(true);
        act(() => {
            first.map.setView('outline');
        });
        const row = first.host.querySelector('.mindmap-outline-item[data-id=backlog]')!;
        expect(fireEvent.copy(row.querySelector('.mindmap-title')!, clip)).toBe(false);
        expect(fireEvent.copy(row.querySelector('button')!, clip)).toBe(true);
        const remove = vi.spyOn(document, 'removeEventListener');
        first.map.destroy();
        expect(remove.mock.calls.map(([name]) => name)).toEqual(expect.arrayContaining(['copy', 'cut', 'paste']));
        expect(fireEvent.paste(document.body, clip)).toBe(true);
    });

    it('copies a detached branch including hidden fields with fresh IDs on every paste', async () => {
        const onChange = vi.fn();
        const {tree, map, item} = await mount({onChange, data: {text: 'root', children: [
            {id: 'a', text: 'A', collapsed: true, data: {owner: 'private'}, caption: 'note', color: 'red', children: [{id: 'aa', text: 'AA'}]},
            {id: 'b', text: 'B', collapsed: true, children: [{id: 'bb', text: 'BB'}]},
        ]}});
        const clip = clipboard();
        fireEvent.click(item('a'));
        expect(fireEvent.copy(tree, clip)).toBe(false);
        expect(clip.clipboardData.getData('text/plain')).toBe('A\n\tAA');
        expect(clip.clipboardData.getData('application/x-zui-mindmap')).not.toContain('private');
        expect(map.canUndo()).toBe(false);
        act(() => {
            map.updateNode('a', {text: 'Updated'});
        });
        onChange.mockClear();
        fireEvent.click(item('b'));
        const before = map.getData();
        expect(fireEvent.paste(tree, clip)).toBe(false);
        const target = map.getData()!.children![1];
        expect(target.collapsed).toBe(false);
        const branch = target.children![1];
        expect(branch).toMatchObject({text: 'A', color: 'red', collapsed: true, caption: 'note', data: {owner: 'private'}, children: [{text: 'AA'}]});
        expect(branch.side).toBeUndefined();
        expect(branch.id).not.toBe('a');
        expect(branch.children![0].id).not.toBe('aa');
        expect(item(branch.id)).toHaveAttribute('aria-selected', 'true');
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'add', parentId: 'b', index: 1}));
        act(() => {
            map.undo();
        });
        expect(map.getData()).toEqual(before);
        expect(item('b')).toHaveAttribute('aria-selected', 'true');
        act(() => {
            map.redo();
        });
        expect(item(branch.id)).toHaveAttribute('aria-selected', 'true');
        fireEvent.click(item('b'));
        fireEvent.paste(tree, clip);
        const second = map.getData()!.children![1].children![2];
        expect(second.id).not.toBe(branch.id);
        expect(second.children![0].id).not.toBe(branch.children![0].id);
    });

    it('delays cut until a legal move succeeds and allows Escape, retries and one-step undo', async () => {
        const onChange = vi.fn();
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const {tree, map, item} = await mount({onChange, beforeChange, data: {id: 'r', text: 'R', children: [
            {id: 'a', text: 'A', children: [{id: 'child', text: 'Child'}]},
            {id: 'b', text: 'B'}, {id: 'c', text: 'C', readonly: true},
        ]}});
        const before = map.getData();
        const clip = clipboard();
        fireEvent.click(item('r'));
        expect(fireEvent.cut(tree, clip)).toBe(true);
        fireEvent.click(item('a'));
        expect(fireEvent.cut(tree, clip)).toBe(false);
        expect(item('child')).toHaveClass('is-cut');
        fireEvent.keyDown(tree, {key: 'Escape'});
        expect(item('a')).not.toHaveClass('is-cut');
        expect(item('a')).toHaveAttribute('aria-selected', 'true');
        fireEvent.cut(tree, clip);
        fireEvent.paste(tree, clip);
        for (const id of ['child', 'c', 'b']) {
            fireEvent.click(item(id));
            fireEvent.paste(tree, clip);
        }
        expect(beforeChange).toHaveBeenCalledTimes(1);
        expect(onChange).not.toHaveBeenCalled();
        expect(map.canUndo()).toBe(false);
        expect(map.getData()).toEqual(before);
        expect(item('a')).toHaveClass('is-cut');
        fireEvent.paste(tree, clip);
        expect(map.getData()!.children![0].children![0]).toMatchObject({id: 'a', children: [{id: 'child'}]});
        expect(item('a')).not.toHaveClass('is-cut');
        expect(item('a')).toHaveAttribute('aria-selected', 'true');
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'move', id: 'a'}));
        act(() => {
            map.undo();
        });
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
    });

    it('leaves editors alone and never cuts across readonly or replacement documents', async () => {
        const {tree, map, item, input} = await mount({readonly: true});
        const clip = clipboard();
        fireEvent.click(item('backlog'));
        expect(fireEvent.copy(tree, clip)).toBe(false);
        expect(fireEvent.cut(tree, clip)).toBe(true);
        expect(fireEvent.paste(tree, clip)).toBe(true);
        act(() => {
            map.render({readonly: false});
        });
        fireEvent.click(item('backlog'));
        expect(fireEvent.copy(input(), clip)).toBe(true);
        expect(fireEvent.cut(input(), clip)).toBe(true);
        expect(fireEvent.paste(input(), clip)).toBe(true);
        fireEvent.keyDown(input(), {key: 'Escape'});
        fireEvent.cut(tree, clip);
        expect(item('backlog')).toHaveClass('is-cut');
        act(() => {
            map.setData(project);
            map.render({hotkeys: false});
        });
        expect(tree.querySelector('.is-cut')).toBeNull();
        fireEvent.click(item('backlog'));
        expect(fireEvent.copy(tree, clip)).toBe(true);
        expect(fireEvent.paste(tree, clip)).toBe(true);
        expect(map.canUndo()).toBe(false);
    });
});

describe('Mindmap levels', () => {
    it('describes hidden descendants without changing node titles or persisted readonly folds', async () => {
        const {map, item} = await mount({lang: 'en', readonly: true, data: {
            id: 'r', text: 'Root', children: [
                {id: 'a', text: 'Parent', collapsed: true, children: [
                    {id: 'b', text: 'Child', collapsed: true, children: [{id: 'c', text: 'Leaf'}]},
                ]},
            ],
        }});
        const before = map.getData();
        const toggle = (id: string) => item(id).querySelector('.mindmap-toggle')!;
        expect(item('a')).toHaveAccessibleName('Parent');
        expect(item('a')).toHaveAttribute('aria-description', 'Hidden nodes: 2');
        expect(toggle('a')).toHaveAccessibleName('Expand Parent');
        expect(toggle('a')).toHaveTextContent('+2');
        expect(toggle('a')).toHaveAttribute('title', 'Expand · Hidden nodes: 2');
        fireEvent.click(toggle('a'));
        expect(item('a')).not.toHaveAttribute('aria-description');
        expect(toggle('a')).toHaveTextContent(/^$/);
        expect(toggle('b')).toHaveTextContent('+1');
        fireEvent.click(toggle('b'));
        expect(toggle('c')).toBeNull();
        act(() => {
            map.render({showToggleButton: false});
            map.collapseAll();
        });
        expect(toggle('a')).toBeNull();
        expect(map.getData()).toEqual(before);
    });

    it('sets an exact depth in one guarded edit and restores folds and selection on undo', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onChange = vi.fn();
        const onToggle = vi.fn();
        const {map, item, tree} = await mount({onChange, beforeChange, onToggle, data: {
            id: 'r', text: 'Root', children: [
                {id: 'a', text: 'A', children: [{id: 'b', text: 'B', children: [{id: 'c', text: 'C'}]}]},
                {id: 'd', text: 'D', collapsed: false, children: [{id: 'e', text: 'E'}]},
                {id: 'f', text: 'F', readonly: true, children: [{id: 'g', text: 'G'}]},
            ],
        }});
        const before = map.getData()!;
        fireEvent.click(item('c'));
        for (const level of [0, -1, NaN, Infinity, 1.5]) {
            expect(map.expandToLevel(level)).toBe(false);
        }
        expect(beforeChange).not.toHaveBeenCalled();
        expect(map.expandToLevel(1)).toBe(false);
        expect(item('g')).not.toBeNull();
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        expect(onToggle).not.toHaveBeenCalled();
        act(() => {
            expect(map.expandToLevel(1)).toBe(true);
        });
        expect(tree.querySelectorAll('.mindmap-node')).toHaveLength(4);
        expect(item('a')).toHaveAttribute('aria-selected', 'true');
        expect(onChange).toHaveBeenCalledExactlyOnceWith({
            id: 'r', type: 'toggleMany', toggles: [{id: 'a', collapsed: true}, {id: 'd', collapsed: true}],
        });
        expect(onToggle).toHaveBeenCalledTimes(3);
        expect(onToggle).toHaveBeenCalledWith({id: 'f', collapsed: true, temporary: true});
        const after = map.getData()!;
        expect(after.children![0].children![0].collapsed).toBeUndefined();
        expect(after.children![2].collapsed).toBeUndefined();
        expect(map.expandToLevel(1)).toBe(false);
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(map.getData()).toEqual(before);
        expect(item('c')).toHaveAttribute('aria-selected', 'true');
        expect(item('g')).not.toBeNull();
        expect(map.canUndo()).toBe(false);
        expect(onChange).toHaveBeenLastCalledWith({
            id: 'r', type: 'toggleMany', history: 'undo', toggles: [{id: 'a', collapsed: false}, {id: 'd', collapsed: false}],
        });
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true, shiftKey: true});
        expect(map.getData()).toEqual(after);
        expect(item('g')).toBeNull();
        act(() => {
            expect(map.collapseAll()).toBe(true);
        });
        expect(map.getData()!.children![0].children![0].collapsed).toBe(true);
        act(() => {
            expect(map.expandToLevel(2)).toBe(true);
        });
        expect(item('b')).toHaveAttribute('aria-expanded', 'false');
        expect(item('c')).toBeNull();
        act(() => {
            expect(map.expandAll()).toBe(true);
        });
        expect(item('c')).not.toBeNull();
        expect(map.expandAll()).toBe(false);
    });

    it('keeps level changes temporary in readonly mode and relative to the focused root', async () => {
        const beforeChange = vi.fn();
        const onChange = vi.fn();
        const onToggle = vi.fn();
        const {map, host, tree, item} = await mount({readonly: true, beforeChange, onChange, onToggle, toolbar: false});
        const before = map.getData()!;
        const design = before.children![0];
        const count = () => tree.querySelectorAll('.mindmap-node').length;
        act(() => {
            map.openSearch('日历');
            map.collapseAll();
        });
        expect(count()).toBe(6);
        expect(host.querySelector('.mindmap-search')).toBeNull();
        expect(onToggle.mock.calls.every(([value]) => value.temporary)).toBe(true);
        act(() => {
            map.focusBranch(design.id);
        });
        expect(count()).toBe(3);
        act(() => {
            map.expandToLevel(2);
        });
        expect(count()).toBe(6);
        act(() => {
            map.exitFocus();
        });
        expect(count()).toBe(6);
        expect(item(design.id)).toHaveAttribute('aria-expanded', 'false');
        act(() => {
            map.expandAll();
        });
        expect(count()).toBe(23);
        expect(map.getData()).toEqual(before);
        act(() => {
            map.render({readonly: false});
        });
        expect(count()).toBe(21);
        expect(map.canUndo()).toBe(false);
        expect(onChange).not.toHaveBeenCalled();
        expect(beforeChange).not.toHaveBeenCalled();
    });
});

describe('Mindmap view history', () => {
    it('restores the pre-search view and temporary path independently of edits', async () => {
        const {map, host, tree, item} = await mount({zoom: 0.6, data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'Area', collapsed: true, children: [{id: 'b', text: 'Match'}]},
            {id: 'c', text: 'Other'},
        ]}});
        const stage = tree.querySelector<HTMLElement>('.mindmap-stage')!;
        const start = stage.style.transform;
        act(() => {
            map.selectNode('c');
            map.openSearch('Match');
        });
        expect(map.canGoBack()).toBe(false);
        expect(host.querySelector('.mindmap-view-history')).toBeNull();
        act(() => {
            map.goToSearchResult();
        });
        const hit = stage.style.transform;
        expect(hit).not.toBe(start);
        expect(host.querySelector('[aria-label="视角前进"]')).toBeDisabled();
        act(() => {
            map.updateNode('b', {text: 'Renamed'});
        });
        fireEvent.keyDown(tree, {key: 'ArrowLeft', shiftKey: true, altKey: true});
        expect(map.canGoBack()).toBe(false);
        expect(map.canGoForward()).toBe(true);
        expect(stage.style.transform).toBe(start);
        expect(item('b')).toBeNull();
        expect(map.getSelectedIds()).toEqual(['c']);
        fireEvent.click(host.querySelector('[aria-label="视角前进"]')!);
        expect(item('b')).toHaveTextContent('Renamed');
        expect(map.getSelectedIds()).toEqual(['b']);
        expect(stage.style.transform).toBe(hit);
        expect(tree).toHaveFocus();
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(item('b')).toHaveTextContent('Match');
        expect(map.canUndo()).toBe(false);
        expect(map.canGoBack()).toBe(true);
    });

    it('tracks explicit framing and branch jumps but skips automatic fits, manual zoom and stale destinations', async () => {
        const {map, tree, item} = await mount({animation: false, data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'Left', children: [{id: 'b', text: 'Child'}]},
            {id: 'c', text: 'Right'},
        ]}});
        vi.spyOn(tree, 'clientWidth', 'get').mockReturnValue(500);
        vi.spyOn(tree, 'clientHeight', 'get').mockReturnValue(360);
        act(() => {
            map.setZoom(0.8);
            map.selectNode('c');
            map.focusBranch('a');
        });
        expect(map.canGoBack()).toBe(true);
        act(() => {
            map.goBack();
        });
        expect(map.canGoBack()).toBe(false);
        expect(item('c')).toHaveAttribute('aria-selected', 'true');
        act(() => {
            map.fitSelection();
        });
        expect(map.canGoForward()).toBe(false);
        act(() => {
            map.goBack();
        });
        expect(tree.querySelector<HTMLElement>('.mindmap-stage')!.style.transform).toContain('scale(0.8)');
        fireEvent.keyDown(tree, {key: 'ArrowRight', shiftKey: true, altKey: true});
        expect(tree.querySelector<HTMLElement>('.mindmap-stage')!.style.transform).toContain('scale(2)');
        act(() => {
            map.focusBranch('a');
            map.goBack();
            map.removeNode('a');
        });
        expect(map.goForward()).toBe(false);
        act(() => {
            map.setData(project);
        });
        expect(map.goBack()).toBe(false);
    });
});

describe('Mindmap branch focus', () => {
    it('opens any ancestor from the focus path and restores the original selection at the root', async () => {
        const onChange = vi.fn();
        const {map, host, tree, item} = await mount({onChange, readonly: true, data: {
            id: 'root', text: 'Root', children: [
                {id: 'a', text: 'Area', children: [
                    {id: 'b', text: 'Plan', children: [{id: 'c', text: 'Step', children: [{text: 'Task'}]}]},
                ]},
                {id: 'd', text: 'Other'},
            ],
        }});
        const path = () => host.querySelector('nav[aria-label="聚焦路径"]')!;
        fireEvent.click(item('d'));
        expect(path()).toBeNull();
        act(() => {
            expect(map.focusBranch('c')).toBe(true);
        });
        expect(Array.from(path().querySelectorAll('li'), el => el.textContent)).toEqual(['Root', 'Area', 'Plan', 'Step']);
        expect(path().querySelector('[aria-current]')).toHaveTextContent('Step');
        fireEvent.click(path().querySelectorAll('button')[1]);
        expect(item('a')).toHaveAttribute('aria-level', '1');
        expect(path().querySelector('[aria-current]')).toHaveTextContent('Area');
        expect(map.getSelectedIds()).toEqual(['a']);
        expect(tree).toHaveFocus();
        fireEvent.click(path().querySelector('button')!);
        expect(path()).toBeNull();
        expect(map.getSelectedIds()).toEqual(['d']);
        expect(map.canUndo()).toBe(false);
        expect(onChange).not.toHaveBeenCalled();
    });

    it('temporarily opens a folded branch, scopes search and restores the readonly viewport and selection', async () => {
        const onChange = vi.fn();
        const onToggle = vi.fn();
        const {map, host, tree, item} = await mount({
            lang: 'en', readonly: true, zoom: 0.6, onChange, onToggle,
            data: {id: 'root', text: 'Root', children: [
                {id: 'a', text: 'A', side: 'left', collapsed: true, children: [
                    {id: 'b', text: 'B', collapsed: true, children: [{id: 'c', text: 'Match'}]},
                ]},
                {id: 'd', text: 'Other match', side: 'right'},
            ]},
        });
        const before = map.getData();
        const stage = tree.querySelector<HTMLElement>('.mindmap-stage')!;
        expect(map.focusBranch()).toBe(false);
        expect(map.focusBranch('root')).toBe(false);
        expect(map.focusBranch('b')).toBe(false);
        expect(map.focusBranch('d')).toBe(false);
        fireEvent.click(item('d'));
        expect(host.querySelector('.mindmap-focus')).toBeNull();
        const start = stage.style.transform;
        act(() => {
            expect(map.focusBranch('a')).toBe(true);
        });
        expect(item('d')).toBeNull();
        expect(item('root')).toBeNull();
        expect(item('a')).toHaveAttribute('aria-level', '1');
        expect(item('a')).toHaveAttribute('aria-selected', 'true');
        expect(item('a')).not.toHaveAttribute('aria-expanded');
        expect(item('b')).toHaveAttribute('data-side', 'left');
        expect(item('b')).toHaveAttribute('aria-expanded', 'false');
        expect(host.querySelector('.mindmap-focus')).toHaveAccessibleName('Back to map');
        act(() => {
            map.setZoom(2);
            map.openSearch('match');
        });
        expect(host.querySelector('[role=status]')).toHaveTextContent('1 / 1');
        expect(item('c')).toHaveAttribute('data-match', 'current');
        fireEvent.keyDown(host.querySelector('[type=search]')!, {key: 'Escape'});
        expect(item('c')).toBeNull();
        expect(tree).toHaveFocus();
        fireEvent.keyDown(tree, {key: 'ArrowLeft'});
        expect(item('b')).toHaveAttribute('aria-selected', 'true');
        fireEvent.keyDown(tree, {key: 'Enter', altKey: true});
        expect(item('b')).toHaveAttribute('aria-level', '1');
        expect(item('c')).toHaveAttribute('data-side', 'left');
        fireEvent.keyDown(tree, {key: 'Escape'});
        expect(stage.style.transform).toBe(start);
        expect(item('d')).toHaveAttribute('aria-selected', 'true');
        expect(item('a')).toHaveAttribute('aria-expanded', 'false');
        expect(map.exitFocus()).toBe(false);
        expect(map.getData()).toEqual(before);
        expect(onChange).not.toHaveBeenCalled();
        expect(onToggle).not.toHaveBeenCalled();
    });

    it('protects the local root, edits its real children and keeps the original fold across undo and redo', async () => {
        const onToggle = vi.fn();
        const onChange = vi.fn();
        const {tree, item, host, input, map} = await mount({onToggle, onChange, lang: 'zh-TW'});
        const before = map.getData()!;
        const focusButton = () => host.querySelector<HTMLButtonElement>('.mindmap-focus')!;
        fireEvent.click(item('backlog'));
        expect(focusButton()).toHaveAccessibleName('聚焦分支');
        fireEvent.click(focusButton());
        expect(focusButton()).toHaveAccessibleName('返回全圖');
        expect(tree).toHaveFocus();
        expect(map.canUndo()).toBe(false);
        expect(map.toggleNode('backlog')).toBe(false);
        expect(fireEvent.cut(tree, clipboard())).toBe(true);
        fireEvent.keyDown(tree, {key: 'Delete'});
        fireEvent.keyDown(tree, {key: 'ArrowUp', altKey: true});
        expect(map.getData()).toEqual(before);
        fireEvent.keyDown(tree, {key: 'Enter'});
        expect(input()).toHaveFocus();
        expect(map.getData()!.children).toHaveLength(before.children!.length);
        const added = map.getData()!.children![4].children![2];
        expect(added.side).toBeUndefined();
        expect(item(added.id)).toHaveAttribute('data-side', 'right');
        fireEvent.keyDown(input(), {key: 'Enter', ctrlKey: true});
        expect(item(added.id)).toHaveAttribute('aria-selected', 'true');
        fireEvent.keyDown(tree, {key: 'ArrowLeft', altKey: true});
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'add', parentId: 'backlog'}));
        expect(onToggle).not.toHaveBeenCalled();
        fireEvent.click(focusButton());
        expect(item('backlog')).toHaveAttribute('aria-selected', 'true');
        expect(item('backlog')).toHaveAttribute('aria-expanded', 'false');
        expect(map.getData()!.children![4].children![2]).toEqual(added);
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(map.getData()).toEqual(before);
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true, shiftKey: true});
        expect(map.getData()!.children![4].collapsed).toBe(true);
        expect(map.getData()!.children![4].children![2]).toEqual(added);
        expect(onToggle).not.toHaveBeenCalled();
    });

    it('handles remapping, disabled toolbars, removed focus targets and document changes', async () => {
        const {tree, host, item, map} = await mount({toolbar: false, hotkeys: {focusBranch: 'F6'}});
        fireEvent.click(item('backlog'));
        expect(host.querySelector('.mindmap-controls')).toBeNull();
        expect(fireEvent.keyDown(tree, {key: 'Enter', altKey: true})).toBe(true);
        expect(fireEvent.keyDown(tree, {key: 'F6'})).toBe(false);
        expect(item('calendar')).not.toBeNull();
        fireEvent.click(host.querySelector('.mindmap-focus')!);
        expect(item('calendar')).toBeNull();
        act(() => {
            map.addNode('backlog', {id: 'added', text: 'New', children: [{id: 'child', text: 'Child'}]});
            expect(map.focusBranch('added')).toBe(true);
        });
        expect(tree.querySelectorAll('.mindmap-node')).toHaveLength(2);
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(item('backlog')).toHaveAttribute('aria-expanded', 'false');
        expect(tree.querySelectorAll('.mindmap-node')).toHaveLength(21);
        expect(map.exitFocus()).toBe(false);
        act(() => {
            map.focusBranch('backlog');
            map.setData({text: 'Replacement', id: 'root'});
        });
        expect(map.exitFocus()).toBe(false);
        expect(host.querySelector('.mindmap-controls')).toBeNull();
        expect(item('root')).toHaveTextContent('Replacement');
        expect(map.canUndo()).toBe(false);
        map.destroy();
        expect(map.focusBranch('backlog')).toBe(false);
    });
});

describe('Mindmap layout direction', () => {
    const data: MindmapOptions['data'] = {id: 'root', text: 'R', children: [
        {id: 'a', text: 'A', side: 'left', children: [{id: 'a1', text: 'A1', children: [{id: 'leaf', text: 'Leaf'}]}]},
        {id: 'b', text: 'B', side: 'right'},
        {id: 'c', text: 'C', side: 'left'},
    ]};

    it('keeps the saved side separate from the visible side during focus and layout changes', async () => {
        const onChange = vi.fn();
        const {map, item, tree} = await mount({
            data, layout: 'right', onChange,
            nodeRender: (node, context) => node.id === 'a' ? node.side + '/' + context.side : undefined,
        });
        const original = map.getData();
        expect(item('a')).toHaveTextContent('left/right');
        expect(item('root').querySelector('.mindmap-add')).toHaveAttribute('data-side', 'right');
        expect(map.balanceBranches()).toBe(false);
        fireEvent.click(item('root'));
        fireEvent.keyDown(tree, {key: 'ArrowLeft'});
        expect(item('root')).toHaveAttribute('aria-selected', 'true');
        fireEvent.keyDown(tree, {key: 'ArrowRight'});
        expect(item('a')).toHaveAttribute('aria-selected', 'true');
        act(() => {
            expect(map.focusBranch('a1')).toBe(true);
        });
        expect(item('leaf')).toHaveAttribute('data-side', 'right');
        act(() => map.render({layout: 'both'}));
        expect(item('leaf')).toHaveAttribute('data-side', 'left');
        act(() => {
            expect(map.exitFocus()).toBe(true);
        });
        expect(item('a')).toHaveTextContent('left/left');
        expect(item('b')).toHaveAttribute('data-side', 'right');
        expect(item('a')).toHaveAttribute('aria-selected', 'true');
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
        expect(onChange).not.toHaveBeenCalled();
    });

    it('groups adjacent rows and restores each saved side on undo', async () => {
        const onChange = vi.fn();
        const {map, tree, item} = await mount({data, layout: 'right', onChange});
        const original = map.getData();
        expect(map.insertParent(['a', 'c'])).toBe(false);
        act(() => {
            expect(map.insertParent(['b', 'a'], {id: 'p', text: 'P'})).toBe('p');
        });
        expect(onChange.mock.calls[0][0].changes).toMatchObject([
            {type: 'add', node: {side: 'left'}}, {id: 'a', from: {side: 'left'}}, {id: 'b', from: {side: 'right'}},
        ]);
        expect(map.getData()!.children![0].children!.map(child => child.side)).toEqual([undefined, undefined]);
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(map.getData()).toEqual(original);
        fireEvent.click(item('a1'));
        fireEvent.keyDown(tree, {key: 'ArrowLeft', altKey: true});
        expect(map.getData()!.children![1]).toMatchObject({id: 'a1', side: 'left'});
        act(() => map.render({layout: 'left'}));
        expect(item('b')).toHaveAttribute('data-side', 'left');
        expect(map.canUndo()).toBe(true);
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(map.getData()).toEqual(original);
    });
});

describe('Mindmap continuous fit', () => {
    it('frames only the selected nodes across branches without changing the document', async () => {
        const data: MindmapOptions['data'] = {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'Left', side: 'left', children: [{id: 'child', text: 'Child'}]},
            {id: 'b', text: 'Right', side: 'right'},
        ]};
        const {map, tree} = await mount({data, hSpace: 60, toolbar: false, readonly: true, autoFit: true});
        const stage = tree.querySelector<HTMLElement>('.mindmap-stage')!;
        vi.spyOn(tree, 'clientWidth', 'get').mockReturnValue(408);
        vi.spyOn(tree, 'clientHeight', 'get').mockReturnValue(320);
        expect(map.fitSelection()).toBe(false);
        expect(map.isAutoFit()).toBe(true);
        act(() => {
            map.selectNode('a');
        });
        fireEvent.keyDown(tree, {key: '@', code: 'Digit2', shiftKey: true});
        expect(stage.style.transform).toBe('translate(280px, 0px) scale(2)');
        expect(map.isAutoFit()).toBe(false);
        expect(map.fitSelection()).toBe(false);
        act(() => {
            map.selectNodes(['a', 'b']);
            expect(map.fitSelection()).toBe(true);
        });
        expect(stage.style.transform).toBe('translate(0px, 0px) scale(1)');
        expect(map.getSelectedIds()).toEqual(['a', 'b']);
        act(() => {
            map.setView('outline');
        });
        expect(map.fitSelection()).toBe(false);
        expect(map.canUndo()).toBe(false);
    });

    it('fits measured content within explicit limits, exits on actual zoom and can resume the same option', async () => {
        const onAutoFitChange = vi.fn();
        const onChange = vi.fn();
        const {map, tree} = await mount({toolbar: false, animation: false, onAutoFitChange, onChange});
        const stage = tree.querySelector<HTMLElement>('.mindmap-stage')!;
        vi.spyOn(tree, 'clientWidth', 'get').mockReturnValue(480);
        vi.spyOn(tree, 'clientHeight', 'get').mockReturnValue(320);
        expect(map.isAutoFit()).toBe(false);
        act(() => map.render({autoFit: true, zoomMin: 0.75}));
        expect(map.isAutoFit()).toBe(true);
        expect(stage.style.transform).toContain('scale(0.75)');
        expect(map.setZoom(0.1)).toBe(false);
        expect(map.isAutoFit()).toBe(true);
        act(() => map.render({zoomMin: 0.1, zoomMax: 0.3}));
        expect(stage.style.transform).toContain('scale(0.3)');
        act(() => {
            expect(map.setZoom(0.2)).toBe(true);
        });
        expect(map.isAutoFit()).toBe(false);
        act(() => map.render({readonly: true, density: 'compact'}));
        expect(stage.style.transform).toContain('scale(0.2)');
        act(() => {
            expect(map.fit()).toBe(true);
        });
        expect(map.isAutoFit()).toBe(false);
        act(() => map.render({autoFit: true}));
        expect(map.isAutoFit()).toBe(true);
        expect(map.setAutoFit(true)).toBe(false);
        const before = stage.style.transform;
        expect(map.setAutoFit(false)).toBe(true);
        expect(stage.style.transform).toBe(before);
        expect(onAutoFitChange.mock.calls).toEqual([[true], [false], [true], [false]]);
        expect(onChange).not.toHaveBeenCalled();
        expect(map.canUndo()).toBe(false);
    });

    it('preserves a manual Preact view on unrelated renders and releases observers on unmount', () => {
        const ref = createRef<MindmapView>();
        const onAutoFitChange = vi.fn();
        const view = render(<MindmapView ref={ref} data={project} autoFit onAutoFitChange={onAutoFitChange} />);
        const map = ref.current!;
        expect(map.isAutoFit()).toBe(true);
        expect(onAutoFitChange).not.toHaveBeenCalled();
        act(() => {
            map.zoomIn();
        });
        expect(onAutoFitChange).toHaveBeenCalledExactlyOnceWith(false);
        view.rerender(<MindmapView ref={ref} autoFit theme="forest" onAutoFitChange={onAutoFitChange} />);
        expect(map.isAutoFit()).toBe(false);
        act(() => {
            expect(map.setAutoFit(true)).toBe(true);
        });
        expect(onAutoFitChange).toHaveBeenLastCalledWith(true);
        view.rerender(<MindmapView ref={ref} autoFit={false} />);
        expect(map.isAutoFit()).toBe(false);
        view.unmount();
        expect(disconnect).toHaveBeenCalled();
    });
});

describe('Mindmap layout transitions', () => {
    it('continues from the painted position and cancels pending frames on disabling motion or replacing the tree', async () => {
        const {map, tree, item} = await mount();
        const x = () => parseFloat(item('backlog').style.left) + (parseFloat(item('backlog').style.translate) || 0);
        const start = x();
        act(() => map.render({layout: 'left'}));
        expect(x()).toBeCloseTo(start);
        await vi.advanceTimersByTimeAsync(45);
        const interrupted = x();
        expect(interrupted).toBeLessThan(start);
        expect(interrupted).toBeGreaterThan(-start);
        act(() => map.render({layout: 'right', density: 'compact'}));
        expect(x()).toBeCloseTo(interrupted);
        act(() => map.render({animation: false}));
        expect(item('backlog').style.translate).toBe('');
        act(() => map.render({layout: 'left', density: 'spacious'}));
        expect(x()).toBeLessThan(0);
        expect(tree.querySelector('[style*="translate:"]')).toBeNull();
        act(() => map.render({animation: true, layout: 'both'}));
        expect(item('backlog').style.translate).not.toBe('');
        act(() => {
            map.setData(project);
        });
        await vi.advanceTimersByTimeAsync(200);
        expect(tree.querySelector('[style*="translate:"], .mindmap-leaving')).toBeNull();
        expect(x()).toBeGreaterThan(0);
    });

    it('animates entry on temporary folds without putting the view change in history', async () => {
        const {map, item, tree} = await mount({readonly: true});
        const original = map.getData();
        act(() => {
            map.toggleNode('backlog', false);
        });
        const edge = tree.querySelector<SVGPathElement>('.mindmap-edge[data-id="calendar"]')!;
        expect(item('calendar').style.opacity).toBe('0');
        expect(edge.style.opacity).toBe('0');
        await vi.advanceTimersByTimeAsync(50);
        expect(Number(item('calendar').style.opacity)).toBeGreaterThan(0);
        expect(edge.style.opacity).toBe(item('calendar').style.opacity);
        await vi.advanceTimersByTimeAsync(180);
        expect(item('calendar').style.opacity).toBe('');
        expect(edge.style.opacity).toBe('');
        expect(item('calendar').style.translate).toBe('');
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
    });
});

describe('Mindmap layout density', () => {
    it('applies explicit gaps independently and restores the current preset when cleared', async () => {
        const onChange = vi.fn();
        const {map, item} = await mount({
            density: 'compact', hSpace: 0, vSpace: 0, onChange,
            data: {text: 'R', children: [{id: 'a', text: 'A', side: 'right'}, {id: 'b', text: 'B', side: 'right'}]},
        });
        const x = () => parseFloat(item('a').style.left);
        const y = () => parseFloat(item('b').style.top) - parseFloat(item('a').style.top);
        const width = x();
        const height = y();
        act(() => map.render({vSpace: undefined}));
        expect([x(), y()]).toEqual([width, height + 6]);
        act(() => map.render({density: 'spacious', theme: 'ink', hSpace: 48}));
        expect([x(), y()]).toEqual([width + 48, height + 14]);
        act(() => map.render({hSpace: undefined, vSpace: 0}));
        expect([x(), y()]).toEqual([width + 68, height]);
        act(() => map.render({density: undefined, vSpace: undefined}));
        expect([x(), y()]).toEqual([width + 60, height + 8]);
        expect(onChange).not.toHaveBeenCalled();
        expect(map.canUndo()).toBe(false);
    });

    it('updates Preact spacing without replacing custom padding or an open readonly branch', () => {
        const ref = createRef<MindmapView>();
        const theme = {node: {padding: '4px 10px'}};
        const view = render(<MindmapView ref={ref} data={project} readonly theme={theme} density="compact" />);
        const branch = view.container.querySelector<HTMLElement>('[data-id=backlog].mindmap-node')!;
        const start = parseFloat(branch.style.left);
        act(() => {
            ref.current!.toggleNode('backlog', false);
        });
        view.rerender(<MindmapView ref={ref} readonly theme={theme} density="spacious" />);
        expect(parseFloat(branch.style.left) - start).toBe(32);
        expect(branch).toHaveAttribute('aria-expanded', 'true');
        expect(view.container.querySelector('[data-id=calendar].mindmap-node')).toHaveStyle({padding: '4px 10px'});
        expect(ref.current!.getData().children![4].collapsed).toBe(true);
    });
});

describe('Mindmap themes', () => {
    it('recolors the focused tree in one render and restores the document palette on exit', async () => {
        const nodeRender = vi.fn(() => undefined);
        const {map, item} = await mount({nodeRender});
        act(() => {
            map.focusBranch('backlog');
            map.openSearch('日历');
        });
        nodeRender.mockClear();
        act(() => {
            map.render({theme: {branchColors: ['red', 'green', 'blue'], root: {background: 'navy'}}});
        });
        expect(nodeRender).toHaveBeenCalledTimes(3);
        expect(item('backlog').style.getPropertyValue('--mindmap-color')).toBe('navy');
        expect(item('calendar').style.getPropertyValue('--mindmap-color')).toBe('red');
        expect(item('calendar')).toHaveAttribute('data-match', 'current');
        act(() => {
            map.exitFocus();
        });
        expect(item('backlog').style.getPropertyValue('--mindmap-color')).toBe('green');
        expect(item('backlog')).toHaveAttribute('aria-expanded', 'false');
        expect(map.canUndo()).toBe(false);
    });

    it('honors explicit subtree colors and keeps history, order and selection on a theme change', async () => {
        const onChange = vi.fn();
        const {map, host, item} = await mount({
            theme: {branchColors: ['#111', '#222', '#333']}, onChange,
            data: {id: 'r', text: 'R', color: '#123', children: [
                {id: 'a', text: 'A', children: [{id: 'child', text: 'Child'}]},
                {id: 'b', text: 'B', color: '#456', children: [{id: 'fixed', text: 'Fixed'}]},
                {id: 'c', text: 'C'},
            ]},
        });
        const color = (id: string) => item(id).style.getPropertyValue('--mindmap-color');
        expect(['r', 'a', 'child', 'b', 'fixed', 'c'].map(color)).toEqual(['#123', '#111', '#111', '#456', '#456', '#333']);
        const before = map.getData();
        act(() => {
            map.moveNode('c', {parentId: 'r', index: 0});
            map.selectNodes(['a', 'c']);
        });
        const edited = map.getData();
        act(() => {
            map.render({theme: {base: 'ink', root: {background: '#999'}, branchColors: ['red', 'green']}});
        });
        expect(['r', 'a', 'child', 'b', 'fixed', 'c'].map(color)).toEqual(['#123', 'red', 'red', '#456', '#456', 'red']);
        expect(host.querySelector('.mindmap-edge[data-id="child"]')).toHaveAttribute('stroke', 'red');
        act(() => {
            map.render({theme: {branchColors: ['#111', '#222', '#333']}});
        });
        expect(color('c')).toBe('#333');
        expect(color('a')).toBe('#111');
        expect(map.getSelectedIds()).toEqual(['a', 'c']);
        expect(map.getData()).toEqual(edited);
        expect(onChange).toHaveBeenCalledTimes(1);
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
    });

    it('isolates Preact themes, preserves readonly folds and clears old styles when returning to default', async () => {
        const ref = createRef<MindmapView>();
        const view = render(<MindmapView ref={ref} data={project} readonly theme="midnight" />);
        const canvas = view.container.querySelector<HTMLElement>('.mindmap')!;
        const branch = view.container.querySelector<HTMLElement>('[data-id=backlog].mindmap-node')!;
        expect(canvas).toHaveAttribute('data-mindmap-theme', 'midnight');
        const second = await mount({theme: 'candy'});
        act(() => {
            ref.current!.toggleNode('backlog', false);
        });
        view.rerender(<MindmapView ref={ref} readonly theme={{base: 'forest', branch: {fontSize: 18}}} style={{'--mindmap-bg': 'ivory'}} />);
        expect(canvas.style.getPropertyValue('--mindmap-bg')).toBe('ivory');
        expect(branch.style.fontSize).toBe('18px');
        expect(branch.style.getPropertyValue('--mindmap-node-border')).toBe('1px');
        expect(branch).toHaveAttribute('aria-expanded', 'true');
        expect(ref.current!.getData().children![4].collapsed).toBe(true);
        view.rerender(<MindmapView ref={ref} readonly />);
        expect(canvas.style.getPropertyValue('--mindmap-bg')).toBe('');
        expect(branch.style.getPropertyValue('--mindmap-node-border')).toBe('');
        expect(branch.style.fontSize).toBe('');
        expect(branch).toHaveAttribute('aria-expanded', 'true');
        expect(second.host.querySelector('.mindmap')).toHaveAttribute('data-mindmap-theme', 'candy');
        expect(second.item('backlog')).toHaveAttribute('aria-expanded', 'false');
    });
});

describe('Mindmap lifecycle and data', () => {
    it('registers both entries, validates before registration, and can destroy before the first frame', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const invalid = {id: 1, text: 'a', children: [{id: '1', text: 'duplicate'}]};
        expect(() => new Mindmap(host, {data: invalid})).toThrow('data.children[0]');
        expect(Mindmap.get(host)).toBeFalsy();
        expect(getReactComponent('mindmap')).toBe(MindmapView);
        const map = new Mindmap(host);
        expect(map.getData()).toBeNull();
        await expect(map.exportPng()).rejects.toThrow(/mounted/);
        expect(map.openExportPreview()).toBe(false);
        expect(map.closeExportPreview()).toBe(false);
        expect(map.setData(project)).toBe(false);
        map.destroy();
        await flushAnimationFrame();
        expect(host).toBeEmptyDOMElement();
        const next = new Mindmap(host, {lang: 'zh-CN'});
        await flushAnimationFrame();
        expect(next.getData()?.text).toBe('中心主题');
        expect(Mindmap.get(host)).toBe(next);
        next.destroy();
        expect(next.getData()).toBeNull();
        await expect(next.exportPng()).rejects.toThrow(/mounted/);
        expect(next.openExportPreview()).toBe(false);
        expect(next.addNode('none', {text: 'text'})).toBe(false);
        expect(host).toBeEmptyDOMElement();
        expect(Mindmap.get(host)).toBeFalsy();
    });

    it('rejects PNG export without a measurable viewport or with invalid dimensions', async () => {
        const {map, tree} = await mount();
        await expect(map.exportPng()).rejects.toThrow(/visible/);
        expect(map.openExportPreview()).toBe(false);
        Object.defineProperties(tree, {clientWidth: {value: 800}, clientHeight: {value: 600}});
        for (const options of [{scale: 0}, {scale: Infinity}, {padding: -1}, {padding: NaN}]) {
            await expect(map.exportPng(options)).rejects.toThrow(RangeError);
        }
        expect(map.canUndo()).toBe(false);
    });

    it('owns independent snapshots and does not lose edits when options are replaced', async () => {
        const data = structuredClone(project);
        const {map, host} = await mount({data, minimap: true});
        expect(host.querySelectorAll('.mindmap-node')).toHaveLength(21);
        expect(host.querySelectorAll('.mindmap-edge')).toHaveLength(20);
        data.text = 'outside';
        const snapshot = map.getData()!;
        expect(snapshot.text).toBe('新项目开发');
        snapshot.children![4].text = 'outside';
        act(() => {
            expect(map.updateNode('backlog', {text: '改名'})).toBe(true);
            map.render({toolbar: false, data: {text: 'ignored'}}, true);
        });
        expect(host.querySelector('.mindmap-toolbar')).toBeNull();
        expect(map.getData()?.children![4].text).toBe('改名');
        expect(() => map.setData({text: 'root', id: 'a', children: [{id: 'a', text: 'child'}]})).toThrow('duplicate');
        expect(map.getData()!.text).toBe('新项目开发');
        act(() => {
            expect(map.setZoom(8)).toBe(true);
            expect(map.toggleNode('backlog')).toBe(true);
        });
        expect(host.querySelector('.mindmap-stage')).toHaveStyle({transform: 'translate(0px, 0px) scale(4)'});
        expect(host.querySelectorAll('.mindmap-node')).toHaveLength(23);
        act(() => {
            map.setData(snapshot);
        });
        expect(host.querySelectorAll('.mindmap-node')).toHaveLength(21);
        expect(host.querySelector('.mindmap-stage')).toHaveStyle({transform: 'translate(0px, 0px) scale(1)'});
    });

    it('replaces literal matches in a folded branch with one guard, event and history entry', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onChange = vi.fn();
        const onToggle = vi.fn();
        const {map} = await mount({data: {id: 'r', text: 'Task', children: [
            {id: 'a', text: 'Task A', collapsed: true, children: [
                {id: 'a1', text: 'TASK task', data: {subject: 'task'}, caption: 'task'},
                {id: 'a2', text: 'Task', readonly: true},
            ]},
            {id: 'b', text: 'Task B'},
        ]}, beforeChange, onChange, onToggle});
        const before = map.getData();
        const options = {all: true, rootId: 'a'};
        act(() => {
            expect(map.replaceText('task', '$&', options)).toBe(0);
        });
        expect(map.canUndo()).toBe(false);
        expect(map.getData()).toEqual(before);
        act(() => {
            expect(map.replaceText('task', '$&', options)).toBe(3);
        });
        expect(beforeChange).toHaveBeenCalledTimes(2);
        expect(onChange).toHaveBeenCalledExactlyOnceWith({type: 'batch', id: 'a', changes: [
            {type: 'update', id: 'a', previous: {text: 'Task A'}, patch: {text: '$& A'}},
            {type: 'update', id: 'a1', previous: {text: 'TASK task'}, patch: {text: '$& $&'}},
        ]});
        const changed = map.getData()!;
        expect(changed.children![0]).toMatchObject({collapsed: true, children: [
            {text: '$& $&', caption: 'task', data: {subject: 'task'}}, {text: 'Task'},
        ]});
        expect(changed.text).toBe('Task');
        expect(changed.children![1].text).toBe('Task B');
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        act(() => {
            expect(map.redo()).toBe(true);
            expect(map.focusBranch('a')).toBe(true);
            expect(map.replaceText('Task', 'none', {rootId: 'b', all: true})).toBe(0);
            expect(map.replaceText('Task', 'none', {all: true})).toBe(0);
            expect(map.replaceText('$&', '')).toBe(1);
        });
        expect(map.getData()!.children![0].text).toBe(' A');
        expect(map.getData()!.children![0].children![0].text).toBe('$& $&');
        expect(onToggle).not.toHaveBeenCalled();
        expect(map.replaceText('', 'x')).toBe(0);
        expect(map.replaceText('Task', 'x', {rootId: 'missing'})).toBe(0);
    });

    it('steps over inserted matches, handles composition and never broadens a removed scope', async () => {
        const {map, host} = await mount({view: 'outline', lang: 'en', data: {id: 'r', text: 'X', children: [
            {id: 'a', text: 'X x', children: [{id: 'a1', text: 'X'}]}, {id: 'b', text: 'X'},
        ]}});
        act(() => {
            map.selectNode('a');
            map.openSearch('x');
        });
        const count = () => host.querySelector('.mindmap-search [role=status]')!.textContent;
        expect(count()).toBe('1 / 4');
        fireEvent.click(host.querySelector('.mindmap-replace-toggle')!);
        expect(count()).toBe('1 / 5');
        fireEvent.click(host.querySelector('.mindmap-search-options [type=checkbox]')!);
        expect(count()).toBe('1 / 3');
        const value = host.querySelector<HTMLInputElement>('.mindmap-replace [type=text]')!;
        fireEvent.input(value, {target: {value: 'X'}});
        fireEvent.keyDown(value, {key: 'Enter'});
        expect(count()).toBe('2 / 3');
        expect(map.canUndo()).toBe(false);
        fireEvent.keyDown(host.querySelector('[type=search]')!, {key: 'Enter', shiftKey: true});
        fireEvent.input(value, {target: {value: 'XX'}});
        fireEvent.keyDown(value, {key: 'Enter', isComposing: true});
        expect(map.canUndo()).toBe(false);
        fireEvent.keyDown(value, {key: 'Enter'});
        expect(map.getData()!.children![0].text).toBe('XX x');
        expect(count()).toBe('3 / 4');
        fireEvent.input(value, {target: {value: ''}});
        fireEvent.keyDown(value, {key: 'Enter'});
        expect(map.getData()!.children![0].text).toBe('XX ');
        expect(count()).toBe('3 / 3');
        expect(host.querySelector('[data-match=current]')).toHaveAttribute('data-id', 'a1');
        act(() => {
            map.selectNode('b');
        });
        expect(host.querySelector('.mindmap-search-options [type=checkbox]')).toBeChecked();
        act(() => {
            map.removeNode('a');
        });
        expect(host.querySelector('.mindmap-search')).toBeNull();
        expect(map.getData()!.children![0].text).toBe('X');
        act(() => {
            map.openSearch('x');
        });
        fireEvent.click(host.querySelector('.mindmap-replace-toggle')!);
        act(() => {
            map.render({readonly: true});
        });
        expect(host.querySelector('.mindmap-replace-toggle, .mindmap-replace')).toBeNull();
        expect(map.replaceText('X', 'Y', {all: true})).toBe(0);
        expect(count()).toBe('1 / 2');
    });

    it('reveals only the current search path and restores readonly browsing without editing the tree', async () => {
        const onChange = vi.fn();
        const onToggle = vi.fn();
        const onSelect = vi.fn();
        const {map, host, tree, item} = await mount({
            onChange, onToggle, onSelect, lang: 'en', readonly: true, toolbar: false, zoom: 0.3, zoomMax: 0.8,
            data: {text: 'Root', children: [
                {id: 'a', text: 'A', collapsed: true, children: [
                    {id: 'b', text: 'B', collapsed: true, children: [{id: 'aa', text: 'Match A'}]},
                ]},
                {id: 'c', text: 'C', children: [{id: 'cc', text: 'Match B'}]},
            ]},
        });
        const before = map.getData();
        const stage = tree.querySelector<HTMLElement>('.mindmap-stage')!;
        const start = stage.style.transform;
        act(() => {
            map.toggleNode('c', true);
            map.openSearch('match');
        });
        const input = host.querySelector<HTMLInputElement>('[type=search]')!;
        expect(input).toHaveAccessibleName('Find nodes');
        expect(input).toHaveFocus();
        expect(input.value).toBe('match');
        expect(item('a')).toHaveAttribute('aria-expanded', 'true');
        expect(item('b')).toHaveAttribute('aria-expanded', 'true');
        expect(item('aa')).toHaveAttribute('data-match', 'current');
        expect(item('cc')).toBeNull();
        expect(stage.style.transform).toContain('scale(0.8)');
        fireEvent.keyDown(input, {key: 'Enter', isComposing: true});
        expect(item('aa')).toHaveAttribute('data-match', 'current');
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(item('aa')).toBeNull();
        expect(item('cc')).toHaveAttribute('data-match', 'current');
        expect(host.querySelector('[role=status]')).toHaveTextContent('2 / 2');
        expect(map.getData()).toEqual(before);
        fireEvent.keyDown(input, {key: 'Escape'});
        expect(tree).toHaveFocus();
        expect(input).not.toBeInTheDocument();
        expect(item('aa')).toBeNull();
        expect(item('cc')).toBeNull();
        expect(stage.style.transform).toBe(start);
        expect(map.closeSearch()).toBe(false);
        expect(onToggle).toHaveBeenCalledTimes(1);
        expect(onChange).not.toHaveBeenCalled();
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('shows one highlighted note hit per node, scopes folded results and only replaces titles', async () => {
        const {map, host, item} = await mount({data: {id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Area', collapsed: true, children: [{id: 'c', text: 'Hidden', note: 'First\r\nCheck [ABC] twice [abc]'}]},
            {id: 'b', text: '[ABC]', note: 'Also [abc]'},
        ]}});
        const before = map.getData();
        act(() => {
            map.openSearch(' [abc] ');
        });
        expect(host.querySelectorAll('[role=option]')).toHaveLength(2);
        expect(host.querySelector('mark')?.textContent).toBe('[ABC]');
        expect(item('c')).toHaveAttribute('data-match', 'current');
        fireEvent.click(host.querySelector('.mindmap-replace-toggle')!);
        expect(host.querySelector('[role=status]')).toHaveTextContent('1 / 1');
        expect(host.querySelector('mark')).toBeNull();
        fireEvent.click(host.querySelector('.mindmap-replace-toggle')!);
        act(() => {
            map.openSearch('[abc]', {rootId: 'a', matchesOnly: true});
        });
        expect(item('b')).toBeNull();
        const result = host.querySelector('[role=option]')!;
        expect(result).toHaveTextContent('Hidden');
        expect(result).toHaveTextContent('Check [ABC]');
        fireEvent.click(result);
        expect(map.getSelectedIds()).toEqual(['c']);
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
    });

    it('confirms the current search path without saving folded ancestors or changing edit history', async () => {
        const onChange = vi.fn();
        const {map, host, item, tree} = await mount({onChange, data: {id: 'root', text: 'Root', children: [
            {id: 'a', text: 'First', collapsed: true, children: [{id: 'aa', text: 'Match'}]},
            {id: 'b', text: 'Second', collapsed: true, children: [{id: 'bb', text: 'Match'}]},
        ]}});
        const before = map.getData();
        const path = () => host.querySelector<HTMLButtonElement>('.mindmap-search-result');
        expect(map.goToSearchResult()).toBe(false);
        act(() => {
            map.openSearch('Match');
        });
        const input = host.querySelector<HTMLInputElement>('[type=search]')!;
        const list = host.querySelector('[role=listbox]')!;
        expect(list).toHaveAccessibleName('搜索结果');
        expect(input).toHaveAttribute('aria-controls', list.id);
        expect(list.querySelector('[aria-selected=true]')).toHaveAttribute('title', 'Root › First › Match');
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(list.querySelector('[aria-selected=true]')).toHaveAttribute('title', 'Root › Second › Match');
        const stage = host.querySelector<HTMLElement>('.mindmap-stage')!;
        const camera = stage.style.transform;
        fireEvent.keyDown(input, {key: 'Enter', ctrlKey: true, isComposing: true});
        expect(input).toHaveFocus();
        fireEvent.keyDown(input, {key: 'Enter', metaKey: true});
        expect(tree).toHaveFocus();
        expect(map.getSelectedIds()).toEqual(['bb']);
        expect(item('aa')).toBeNull();
        expect(item('bb')).toHaveAttribute('aria-selected', 'true');
        expect(host.querySelector('[data-match], [type=search]')).toBeNull();
        expect(stage.style.transform).toBe(camera);
        act(() => {
            map.openSearch('missing');
        });
        expect(path()).toBeNull();
        expect(map.goToSearchResult()).toBe(false);
        act(() => {
            map.openSearch('First');
        });
        fireEvent.click(path()!);
        expect(map.getSelectedIds()).toEqual(['a']);
        expect(map.canUndo()).toBe(false);
        expect(onChange).not.toHaveBeenCalled();
        expect(map.getData()).toEqual(before);
    });

    it('previews scoped bookmarks only on demand and jumps to folded nodes in readonly mode', async () => {
        const {map, host, item} = await mount({readonly: true, data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'Area', collapsed: true, children: [{id: 'aa', text: 'First', bookmarked: true}]},
            {id: 'b', text: 'Last', bookmarked: true},
        ]}});
        const original = map.getData();
        act(() => {
            map.openSearch();
        });
        const search = host.querySelector('[type=search]')!;
        expect(host.querySelector('[role=listbox]')).toHaveAccessibleName('书签');
        expect(host.querySelectorAll('[role=option]')).toHaveLength(2);
        expect(search).not.toHaveAttribute('aria-activedescendant');
        expect(item('aa')).toBeNull();
        expect(host.querySelector('[data-match]')).toBeNull();
        fireEvent.keyDown(search, {key: 'ArrowUp'});
        expect(item('b')).toHaveAttribute('data-match', 'current');
        fireEvent.keyDown(search, {key: 'ArrowDown'});
        expect(item('aa')).toHaveAttribute('data-match', 'current');
        fireEvent.input(search, {target: {value: 'Last'}});
        expect(host.querySelector('[role=listbox]')).toBeNull();
        expect(item('aa')).toBeNull();
        act(() => {
            map.openSearch('', {rootId: 'a'});
        });
        expect(host.querySelectorAll('[role=option]')).toHaveLength(1);
        expect(item('aa')).toBeNull();
        fireEvent.keyDown(search, {key: 'ArrowDown'});
        fireEvent.keyDown(search, {key: 'Enter'});
        expect(map.getSelectedIds()).toEqual(['aa']);
        expect(map.canGoBack()).toBe(true);
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
    });

    it('filters the map and outline to matching paths and restores hidden selections and folds', async () => {
        const {map, host, item} = await mount({view: 'outline', readonly: true, data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'Area', collapsed: true, children: [{id: 'a1', text: 'Match'}, {id: 'a2', text: 'Other'}]},
            {id: 'b', text: 'Match B', children: [{id: 'b1', text: 'Child'}]},
            {id: 'c', text: 'Unrelated'},
        ]}});
        const before = map.getData();
        const panes = () => [...host.querySelectorAll('[role=tree]')].map(tree => [...tree.querySelectorAll<HTMLElement>('[role=treeitem]')].map(el => el.dataset.id));
        const original = panes();
        act(() => {
            map.selectNode('c');
            map.openSearch('match', {matchesOnly: true});
        });
        expect(panes()).toEqual([['r', 'a', 'a1', 'b'], ['r', 'a', 'a1', 'b']]);
        expect(host.querySelector('[role=tree][aria-activedescendant]')).toBeNull();
        expect(map.getSelectedIds()).toEqual(['c']);
        const search = host.querySelector('[type=search]')!;
        fireEvent.input(search, {target: {value: 'absent'}});
        expect(panes()).toEqual([['r'], ['r']]);
        fireEvent.input(search, {target: {value: ''}});
        expect(panes()).toEqual(original);
        fireEvent.input(search, {target: {value: 'match'}});
        fireEvent.keyDown(search, {key: 'Escape'});
        expect(panes()).toEqual(original);
        expect(map.getSelectedIds()).toEqual(['c']);
        act(() => {
            map.openSearch('match', {matchesOnly: true, rootId: 'a'});
        });
        expect(panes()).toEqual([['r', 'a', 'a1'], ['r', 'a', 'a1']]);
        fireEvent.keyDown(host.querySelector('[type=search]')!, {key: 'Enter', ctrlKey: true});
        expect(map.getSelectedIds()).toEqual(['a1']);
        expect(item('a2')).toBeInTheDocument();
        expect(item('c')).toBeInTheDocument();
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
    });

    it('scopes ordinary search to a selected branch even in readonly mode and keeps the scope through replacement', async () => {
        const {map, host, item} = await mount({readonly: true, data: {id: 'root', text: 'Root', children: [
            {id: 'a', text: 'Area', collapsed: true, children: [{id: 'aa', text: 'Match'}]},
            {id: 'b', text: 'Other match'},
        ]}});
        act(() => {
            map.selectNode('a');
            map.openSearch('match');
        });
        const count = () => host.querySelector('.mindmap-search [role=status]')!.textContent;
        const scope = () => host.querySelector<HTMLInputElement>('.mindmap-search-options [type=checkbox]')!;
        expect(count()).toBe('1 / 2');
        expect(scope()).toHaveAccessibleName('仅在「Area」分支');
        fireEvent.click(scope());
        expect(count()).toBe('1 / 1');
        expect(item('aa')).toHaveAttribute('data-match', 'current');
        expect(item('b')).not.toHaveAttribute('data-match');
        act(() => map.render({readonly: false}));
        fireEvent.click(host.querySelector('.mindmap-replace-toggle')!);
        expect(scope()).toBeChecked();
        fireEvent.click(host.querySelector('.mindmap-replace-toggle')!);
        expect(count()).toBe('1 / 1');
        fireEvent.click(scope());
        expect(count()).toBe('1 / 2');
        act(() => {
            expect(map.openSearch('match', {rootId: 'a'})).toBe(true);
        });
        expect(count()).toBe('1 / 1');
        expect(map.openSearch('match', {rootId: 'missing'})).toBe(false);
        act(() => {
            map.closeSearch();
            map.focusBranch('a');
        });
        expect(map.openSearch('match', {rootId: 'b'})).toBe(false);
        expect(host.querySelector('[role=search]')).toBeNull();
        expect(map.canUndo()).toBe(false);
    });

    it('previews results from the search input and jumps to another folded match on click', async () => {
        const {map, host, item} = await mount({readonly: true, data: {id: 'root', text: 'Root', children: [
            {id: 'a', text: 'First', collapsed: true, children: [{id: 'aa', text: 'Match'}]},
            {id: 'b', text: 'Second', collapsed: true, children: [{id: 'bb', text: 'Match'}]},
        ]}});
        act(() => {
            map.selectNode('a');
            map.openSearch('match');
        });
        const input = host.querySelector<HTMLInputElement>('[type=search]')!;
        const matches = host.querySelectorAll('[role=option]');
        expect(matches).toHaveLength(2);
        expect(map.goToSearchResult(2)).toBe(false);
        fireEvent.keyDown(input, {key: 'ArrowDown', isComposing: true});
        expect(matches[0]).toHaveAttribute('aria-selected', 'true');
        fireEvent.keyDown(input, {key: 'ArrowUp'});
        expect(input).toHaveFocus();
        expect(input).toHaveAttribute('aria-activedescendant', matches[1].id);
        expect(item('bb')).toHaveAttribute('data-match', 'current');
        expect(map.getSelectedIds()).toEqual(['a']);
        expect(map.canGoBack()).toBe(false);
        fireEvent.click(matches[0]);
        expect(input).not.toBeInTheDocument();
        expect(item('bb')).toBeNull();
        expect(map.getSelectedIds()).toEqual(['aa']);
        expect(map.canGoBack()).toBe(true);
        expect(map.canUndo()).toBe(false);
    });

    it('keeps search paths separate from readonly overrides and edits to a located branch', async () => {
        const onChange = vi.fn();
        const {map, item, tree, host} = await mount({readonly: true, lang: 'zh-TW', onChange});
        act(() => {
            map.toggleNode('backlog', false);
            map.openSearch('日历');
        });
        expect(host.querySelector('[type=search]')).toHaveAccessibleName('搜尋節點');
        act(() => {
            map.render({readonly: false});
        });
        expect(item('calendar')).toHaveAttribute('data-match', 'current');
        act(() => {
            map.removeNode('calendar');
        });
        expect(tree.querySelector('[data-match]')).toBeNull();
        expect(item('backlog')).toHaveAttribute('aria-expanded', 'false');
        act(() => {
            map.undo();
        });
        expect(item('calendar')).toHaveAttribute('data-match', 'current');
        fireEvent.click(item('backlog').querySelector('.mindmap-toggle')!);
        expect(item('calendar')).toBeNull();
        expect(host.querySelector('.mindmap-search')).toBeNull();
        expect(map.getData()!.children![4].collapsed).toBe(true);
        expect(map.canRedo()).toBe(true);
        expect(onChange).toHaveBeenCalledTimes(2);
    });

    it('isolates search from custom rendering, shortcuts, IME and history and clears stale results', async () => {
        const nodeRender = vi.fn(() => undefined);
        const {map, host, tree, item} = await mount({
            lang: 'zh-CN', nodeRender, hotkeys: {search: 'F3'},
            data: {id: 'root', text: 'Task', children: [{id: 'a', text: 'task a'}, {id: 'b', text: 'task b'}]},
        });
        act(() => {
            map.selectNode('a');
        });
        nodeRender.mockClear();
        expect(fireEvent.keyDown(tree, {key: 'f', ctrlKey: true})).toBe(true);
        expect(host.querySelector('.mindmap-actions button')).toHaveAttribute('title', '搜索节点 · F3');
        expect(fireEvent.keyDown(tree, {key: 'F3'})).toBe(false);
        const input = host.querySelector<HTMLInputElement>('[type=search]')!;
        fireEvent.input(input, {target: {value: 'ta'}, isComposing: true});
        expect(tree.querySelector('[data-match]')).toBeNull();
        fireEvent.compositionEnd(input, {target: {value: 'task'}});
        expect(tree.querySelectorAll('[data-match]')).toHaveLength(3);
        expect(item('root')).toHaveAttribute('data-match', 'current');
        fireEvent.keyDown(input, {key: 'Enter', shiftKey: true});
        expect(item('b')).toHaveAttribute('data-match', 'current');
        expect(item('a')).toHaveAttribute('aria-selected', 'true');
        fireEvent.input(input, {target: {value: 'missing'}});
        expect(host.querySelector('[role=status]')).toHaveTextContent('无匹配节点');
        expect(tree.querySelector('[data-match]')).toBeNull();
        expect(nodeRender).not.toHaveBeenCalled();
        expect(map.canUndo()).toBe(false);
        act(() => {
            map.updateNode('b', {text: 'missing'});
        });
        expect(item('b')).toHaveAttribute('data-match', 'current');
        act(() => {
            map.undo();
        });
        expect(tree.querySelector('[data-match]')).toBeNull();
        act(() => {
            map.closeSearch();
        });
        expect(map.canRedo()).toBe(true);
        act(() => {
            map.openSearch('task');
        });
        act(() => {
            map.setData({id: 'root', text: 'new document'});
        });
        expect(host.querySelector('.mindmap-search, [data-match]')).toBeNull();
        map.destroy();
        expect(map.openSearch()).toBe(false);
    });

    it('cleans up document listeners, observers and pending frames when destroyed mid-drag', async () => {
        const add = vi.spyOn(document, 'addEventListener');
        const remove = vi.spyOn(document, 'removeEventListener');
        const frame = vi.spyOn(window, 'requestAnimationFrame');
        const cancel = vi.spyOn(window, 'cancelAnimationFrame');
        const timers = vi.getTimerCount();
        for (let i = 0; i < 3; i++) {
            const {map, host, item} = await mount({view: i ? 'outline' : 'map'});
            fireEvent.mouseDown(item('backlog'), {buttons: 1, clientX: 4, clientY: 5});
            // Focusing the viewport schedules a jsdom selectionchange task.
            await vi.advanceTimersByTimeAsync(2);
            // Core may already have scheduled autoDestroy checks for the mounted components.
            const beforeDrag = vi.getTimerCount();
            const frames = frame.mock.calls.length;
            fireEvent.mouseMove(document, {buttons: 1, clientX: 35, clientY: 50});
            expect(frame.mock.calls.length).toBeGreaterThan(frames);
            expect(vi.getTimerCount()).toBeGreaterThan(beforeDrag);
            const pending = frame.mock.results.at(-1)!.value;
            map.destroy();
            expect(cancel).toHaveBeenCalledWith(pending);
            expect(vi.getTimerCount()).toBe(timers);
            expect(Mindmap.get(host)).toBeFalsy();
            expect(host).toBeEmptyDOMElement();
            // Let core's batched detached-component check finish after DOM removals.
            await vi.advanceTimersByTimeAsync(110);
            expect(vi.getTimerCount()).toBe(timers);
        }
        // Each map shares a single observer with its floating outline.
        expect(disconnect).toHaveBeenCalledTimes(3);
        expect(new Set(disconnect.mock.contexts).size).toBe(3);
        const listeners = add.mock.calls.filter(([name]) => ['mousemove', 'mouseup', 'keydown'].includes(name));
        expect(listeners.length).toBeGreaterThanOrEqual(9);
        for (const [event, callback] of listeners) {
            expect(remove.mock.calls.some(([type, listener]) => type === event && listener === callback)).toBe(true);
        }
    });

    it('pans only for enabled node drags and stops on exit, cancellation, replacement and destroy', async () => {
        const onChange = vi.fn();
        const {map, tree, item} = await mount({autoPan: false, onChange});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const transform = () => tree.querySelector<HTMLElement>('.mindmap-stage')!.style.transform;
        const start = transform();
        const move = async (x: number) => {
            fireEvent.mouseMove(document, {buttons: 1, clientX: x, clientY: 454});
            await vi.advanceTimersByTimeAsync(90);
        };
        const drag = async () => {
            await flushAnimationFrame();
            fireEvent.mouseDown(item('backlog'), {buttons: 1, clientX: 540, clientY: 454});
            await move(796);
            expect(item('backlog')).toHaveClass('is-dragging');
        };
        await drag();
        expect(transform()).toBe(start);
        fireEvent.keyDown(tree, {key: 'Escape'});
        act(() => {
            map.render({autoPan: true});
        });
        await drag();
        expect(transform()).not.toBe(start);
        await move(802);
        const stopped = transform();
        await vi.advanceTimersByTimeAsync(100);
        expect(transform()).toBe(stopped);
        fireEvent.keyDown(tree, {key: 'Escape'});
        expect(transform()).toBe(start);
        await drag();
        act(() => {
            map.setData(project);
        });
        await vi.advanceTimersByTimeAsync(100);
        expect(transform()).toBe(start);
        await drag();
        const cancel = vi.spyOn(window, 'cancelAnimationFrame');
        map.destroy();
        expect(cancel).toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(100);
        expect(onChange).not.toHaveBeenCalled();
    });

    it('delays hover expansion, ignores protected nodes and discards abandoned timers and vetoed drops', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onToggle = vi.fn();
        const onChange = vi.fn();
        const {map, tree, item} = await mount({beforeChange, onToggle, onChange, data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'A', side: 'left'},
            {id: 'b', text: 'B', side: 'right', collapsed: true, children: [{id: 'c', text: 'C'}]},
            {id: 'd', text: 'D', side: 'right', readonly: true, collapsed: true, children: [{id: 'e', text: 'E'}]},
        ]}});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const before = map.getData();
        const start = () => fireEvent.mouseDown(item('a'), {buttons: 1, clientX: 260, clientY: 300});
        const move = async (clientX: number, clientY: number) => {
            fireEvent.mouseMove(document, {buttons: 1, clientX, clientY});
            await flushAnimationFrame();
        };
        const wait = (time: number) => act(async () => {
            await vi.advanceTimersByTimeAsync(time);
        });
        start();
        await move(540, 280);
        await wait(499);
        expect(item('c')).toBeNull();
        await move(540, 320);
        await wait(550);
        expect(item('c')).toBeNull();
        expect(item('e')).toBeNull();
        await move(540, 280);
        await wait(500);
        expect(item('c')).toBeVisible();
        expect(item('a')).toHaveClass('is-dragging');
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        expect(beforeChange).not.toHaveBeenCalled();
        await move(680, 280);
        fireEvent.mouseUp(document, {clientX: 680, clientY: 280});
        expect(beforeChange).toHaveBeenCalledOnce();
        expect(item('c')).toBeNull();
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        start();
        await move(540, 280);
        act(() => {
            map.setData(before!);
        });
        await wait(550);
        expect(item('c')).toBeNull();
        start();
        await move(540, 280);
        map.destroy();
        await wait(550);
        expect(onToggle).not.toHaveBeenCalled();
        expect(onChange).not.toHaveBeenCalled();
    });

    it('keeps a hovered sibling folded when inserting next to it and reports only the destination path', async () => {
        const onToggle = vi.fn();
        const onChange = vi.fn();
        const {map, tree, item} = await mount({onToggle, onChange, data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'A', side: 'left'},
            {id: 'b', text: 'B', side: 'right', collapsed: true, children: [
                {id: 'c', text: 'C', collapsed: true, children: [{id: 'd', text: 'D'}]},
            ]},
        ]}});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const before = map.getData();
        fireEvent.mouseDown(item('a'), {buttons: 1, clientX: 260, clientY: 300});
        for (const clientX of [540, 680]) {
            fireEvent.mouseMove(document, {buttons: 1, clientX, clientY: 300});
            await act(async () => {
                await vi.advanceTimersByTimeAsync(510);
            });
        }
        expect(item('d')).toBeVisible();
        expect(onToggle).not.toHaveBeenCalled();
        fireEvent.mouseMove(document, {buttons: 1, clientX: 680, clientY: 313});
        await flushAnimationFrame();
        fireEvent.mouseUp(document, {clientX: 680, clientY: 313});
        expect(item('d')).toBeNull();
        expect(map.getData()!.children![0].children!.map(node => node.id)).toEqual(['c', 'a']);
        expect(onChange).toHaveBeenCalledOnce();
        expect(onToggle).toHaveBeenCalledExactlyOnceWith({id: 'b', collapsed: false, temporary: false});
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(onToggle).toHaveBeenLastCalledWith({id: 'b', collapsed: true, temporary: false});
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
    });

    it('guards edge insertions using the destination parent and leaves previews out of history', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const {map, tree, item} = await mount({beforeChange, data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'A', side: 'left'},
            {id: 'b', text: 'B', side: 'right', readonly: true, children: [{id: 'c', text: 'C'}]},
        ]}});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const before = map.getData();
        const drop = async (id: string, allowed: boolean) => {
            const point = {clientX: 400 + parseFloat(item(id).style.left), clientY: 300 + parseFloat(item(id).style.top) + 13};
            fireEvent.mouseDown(item('a'), {buttons: 1, clientX: 260, clientY: 300});
            fireEvent.mouseMove(document, {buttons: 1, ...point});
            await flushAnimationFrame();
            expect(tree.querySelector('.mindmap-drop-edge')!.hasAttribute('d')).toBe(allowed);
            expect(tree.parentElement!.querySelector('.mindmap-drop-hint')).toHaveTextContent(allowed ? '插入到下方' : '目标节点只读');
            fireEvent.mouseUp(document, point);
            expect(tree.querySelector('.mindmap-drop-edge')).not.toHaveAttribute('d');
        };
        await drop('c', false);
        expect(beforeChange).not.toHaveBeenCalled();
        await drop('b', true);
        expect(beforeChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'move', to: {parentId: 'r', index: 1, side: 'right'}}));
        expect(map.getData()).toEqual(before);
        expect(map.canUndo()).toBe(false);
        expect(tree.querySelectorAll('[style*="translate:"], .is-dragging')).toHaveLength(0);
        await drop('b', true);
        expect(map.getData()!.children!.map(child => child.id)).toEqual(['b', 'a']);
        expect(map.canUndo()).toBe(true);
    });

    it('retargets a moving branch from its current frame and finishes a fast drop without jumping', async () => {
        const onChange = vi.fn();
        const {map, tree, item} = await mount({
            onChange, data: {text: 'Root', children: ['a', 'b', 'c'].map(id => ({id, text: id, side: 'right'}))},
        });
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const top = (id: string) => parseFloat(item(id).style.top) + (parseFloat(item(id).style.translate.split(' ')[1]) || 0);
        const move = async (y: number, time: number) => {
            fireEvent.mouseMove(document, {buttons: 1, clientX: 600, clientY: y});
            await vi.advanceTimersByTimeAsync(time);
        };
        const first = top('a');
        const middle = top('b');
        const last = top('c');
        fireEvent.mouseDown(item('a'), {buttons: 1, clientX: 540, clientY: 300 + first});
        await move(365, 40);
        const down = top('b');
        expect(down).toBeGreaterThan(first);
        expect(down).toBeLessThan(middle);
        await move(225, 0);
        expect(top('b')).toBeCloseTo(down);
        await vi.advanceTimersByTimeAsync(40);
        expect(top('b')).toBeGreaterThan(down);
        await move(365, 20);
        expect(onChange).not.toHaveBeenCalled();
        const beforeRelease = top('b');
        fireEvent.mouseUp(document, {clientX: 600, clientY: 365});
        await flushAnimationFrame();
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(map.getData()!.children!.map(node => node.id)).toEqual(['b', 'c', 'a']);
        expect(top('b')).toBeCloseTo(beforeRelease);
        await vi.advanceTimersByTimeAsync(160);
        expect([top('b'), top('c'), top('a')]).toEqual([first, middle, last]);
        expect(tree.querySelectorAll('[style*="translate:"]')).toHaveLength(0);
    });

    it('cancels active sibling animations when the tree is replaced or destroyed', async () => {
        const {map, tree, item} = await mount();
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const cancel = vi.spyOn(window, 'cancelAnimationFrame');
        const frames = vi.spyOn(window, 'requestAnimationFrame');
        for (const replace of [true, false]) {
            fireEvent.mouseDown(item('backlog'), {buttons: 1, clientX: 540, clientY: 454});
            fireEvent.mouseMove(document, {buttons: 1, clientX: 600, clientY: 80});
            await vi.advanceTimersByTimeAsync(30);
            expect(tree.querySelectorAll('.mindmap-node:not(.is-dragging)[style*="translate:"]').length).toBeGreaterThan(0);
            const pending = frames.mock.results.at(-1)!.value;
            if (replace) {
                map.setData(project);
            } else {
                map.destroy();
            }
            expect(cancel).toHaveBeenCalledWith(pending);
            await vi.advanceTimersByTimeAsync(200);
            expect(tree.querySelectorAll('[style*="translate:"], .is-dragging')).toHaveLength(0);
        }
    });

    it('measures a draft without rendering the graph and releases title motion on replacement', async () => {
        const nodeRender = vi.fn(() => undefined);
        const {map, input, item, tree} = await mount({
            nodeRender, data: {id: 'root', text: 'Root', children: [{id: 'a', text: 'A'}]},
        });
        const frames = vi.spyOn(window, 'requestAnimationFrame');
        const cancel = vi.spyOn(window, 'cancelAnimationFrame');
        vi.spyOn(item('root'), 'offsetWidth', 'get').mockReturnValue(180);
        vi.spyOn(item('root'), 'offsetHeight', 'get').mockReturnValue(40);
        act(() => {
            map.editNode('root');
        });
        nodeRender.mockClear();
        for (const value of ['a', 'ab', 'abc', 'a much wider root']) {
            fireEvent.input(input(), {target: {value}});
            expect(input().parentElement).toHaveAttribute('data-text', value);
        }
        expect(nodeRender).not.toHaveBeenCalled();
        expect(map.getData()?.text).toBe('Root');
        fireEvent.keyDown(input(), {key: 'Enter'});
        expect(item('a').style.translate).not.toBe('');
        const pending = frames.mock.results.at(-1)!.value;
        act(() => {
            map.setData(project);
        });
        expect(cancel).toHaveBeenCalledWith(pending);
        await vi.advanceTimersByTimeAsync(200);
        expect(tree.querySelectorAll('[style*="translate:"]')).toHaveLength(0);
        expect(map.getData()?.text).toBe(project.text);
    });

    it('keeps Preact initial data, isolates two maps, and releases observer resources', async () => {
        const ref = createRef<MindmapView>();
        const view = render(<MindmapView ref={ref} data={project} lang="zh-TW" />);
        expect(view.getByRole('button', {name: '放大'})).toBeInTheDocument();
        act(() => {
            ref.current!.updateNode('backlog', {text: '保留'});
        });
        view.rerender(<MindmapView ref={ref} data={{text: 'ignore'}} lang="en" i18n={{en: {zoomIn: 'Larger'}}} />);
        expect(view.getByText('保留')).toBeInTheDocument();
        expect(view.getByRole('button', {name: 'Larger'})).toBeInTheDocument();
        expect(view.getByRole('button', {name: 'Zoom out'})).toBeInTheDocument();
        const second = await mount();
        expect(second.item('backlog')).toHaveTextContent('后续迭代');
        view.unmount();
        expect(disconnect).toHaveBeenCalled();
        expect(view.container).toBeEmptyDOMElement();
        expect(second.map.getData()?.text).toBe('新项目开发');
    });
});

describe('Mindmap command contract', () => {
    it('detaches rendering and event data from the model and reports cleared fields', async () => {
        const onChange = vi.fn();
        const {map, item} = await mount({
            data: {id: 'root', text: 'Project', children: [{id: 'a', text: 'Task', caption: 'old', data: {status: 'ready'}}]},
            nodeRender(node) {
                if (node.children) {
                    node.children[0].data!.status = 'outside';
                }
                return undefined;
            },
            beforeChange(change) {
                if (change.type === 'update') {
                    change.patch.text = 'outside';
                }
            },
            onChange,
        });
        act(() => {
            map.updateNode('a', {text: 'Next', caption: undefined});
        });
        expect(onChange.mock.calls[0][0].patch).toStrictEqual({text: 'Next', caption: undefined});
        expect(item('a')).toHaveTextContent('Next');
        expect(map.getData()!.children![0]).toStrictEqual({id: 'a', text: 'Next', side: 'right', data: {status: 'ready'}});
    });

    it('persists editable toggles once and returns focus to a collapsed ancestor', async () => {
        const sequence: string[] = [];
        const {map, item, host} = await mount({
            beforeChange: () => {sequence.push('before');},
            onToggle: event => sequence.push(`toggle:${event.temporary}`),
            onChange: event => sequence.push(`changed:${event.type}:${map.getData()?.children![4].collapsed}`),
        });
        fireEvent.click(item('backlog').querySelector('button')!);
        expect(host.querySelectorAll('.mindmap-node')).toHaveLength(23);
        expect(sequence).toEqual(['before', 'toggle:false', 'changed:toggle:false']);
        expect(map.toggleNode('backlog', false)).toBe(false);
        const expanded = map.getData()!;
        act(() => {
            map.selectNode('calendar');
            map.toggleNode('backlog', true);
        });
        expect(item('backlog')).toHaveAttribute('aria-selected', 'true');
        expect(item('calendar')).toBeNull();
        act(() => {
            map.setData(expanded);
        });
        expect(item('calendar')).not.toBeNull();
        expect(sequence).toHaveLength(6);
    });

    it.each([true, false])('keeps readonly expansion temporary (global %s)', async (global) => {
        const onChange = vi.fn();
        const onToggle = vi.fn();
        const data = structuredClone(project);
        data.children![4].readonly = !global;
        const {map, host, item} = await mount({data, readonly: global, onChange, onToggle});
        fireEvent.click(item('backlog').querySelector('button')!);
        expect(host.querySelectorAll('.mindmap-node')).toHaveLength(23);
        expect(onToggle).toHaveBeenCalledWith({id: 'backlog', collapsed: false, temporary: true});
        expect(map.editNode('backlog')).toBe(false);
        expect(map.addNode('backlog', {text: 'blocked'})).toBe(false);
        expect(map.updateNode('backlog', {text: 'blocked'})).toBe(false);
        expect(map.removeNode('backlog')).toBe(false);
        expect(map.moveNode('backlog', {parentId: map.getData()!.children![0].id})).toBe(false);
        const saved = map.getData()!;
        expect(saved.children![4].collapsed).toBe(true);
        act(() => {
            map.setData(saved);
        });
        expect(host.querySelectorAll('.mindmap-node')).toHaveLength(21);
        expect(onChange).not.toHaveBeenCalled();
    });

    it('vetoes an entire move, then expands and moves with one notification', async () => {
        const beforeChange = vi.fn(() => false);
        const onChange = vi.fn();
        const {map, item} = await mount({beforeChange, onChange});
        const original = map.getData()!;
        const id = original.children![0].children![0].id;
        expect(map.moveNode(id, {parentId: 'backlog'})).toBe(false);
        expect(map.getData()).toEqual(original);
        expect(onChange).not.toHaveBeenCalled();
        beforeChange.mockReturnValue(true);
        act(() => {
            expect(map.moveNode(id, {parentId: 'backlog'})).toBe(true);
        });
        expect(item(id)).toHaveAttribute('data-side', 'right');
        expect(map.getData()!.children![4]).toMatchObject({collapsed: false});
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'move', id, to: {parentId: 'backlog', index: 2}}));
    });
});

describe('Mindmap history', () => {
    it('undoes each named addition in one step, including expansion, and redoes the final title', async () => {
        const onChange = vi.fn();
        const onToggle = vi.fn();
        const {map, tree, item, input} = await mount({onChange, onToggle});
        const original = map.getData();
        fireEvent.click(item('backlog'));
        fireEvent.keyDown(tree, {key: 'Tab'});
        const [id] = map.getSelectedIds();
        fireEvent.input(input(), {target: {value: '反馈'}});
        fireEvent.keyDown(input(), {key: 'Enter'});
        fireEvent.input(input(), {target: {value: '排期'}});
        fireEvent.blur(input());
        const named = map.getData();
        expect(onChange.mock.calls.map(([change]) => change.type)).toEqual(['add', 'update', 'add', 'update']);
        expect(onChange.mock.calls[0][0].node.text).toBe('子主题');
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(map.getSelectedIds()).toEqual([id]);
        expect(item(id)).toHaveTextContent('反馈');
        expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({type: 'remove', history: 'undo', node: expect.objectContaining({text: '排期'})}));
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(map.getData()).toEqual(original);
        expect(map.canUndo()).toBe(false);
        expect(map.getSelectedIds()).toEqual(['backlog']);
        expect(onToggle).toHaveBeenLastCalledWith({id: 'backlog', collapsed: true, temporary: false});
        fireEvent.keyDown(tree, {key: 'y', ctrlKey: true});
        expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({type: 'add', history: 'redo', id, node: expect.objectContaining({id, text: '反馈'})}));
        fireEvent.keyDown(tree, {key: 'y', ctrlKey: true});
        expect(map.getData()).toEqual(named);
        expect(map.canRedo()).toBe(false);
        fireEvent.keyDown(tree, {key: 'a'});
        fireEvent.keyDown(input(), {key: 'Enter'});
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(map.getData()).toEqual(named);
    });

    it('discards an unused or cleared placeholder without losing a redo or exposing a deletion notice', async () => {
        const onChange = vi.fn();
        const {map, host, tree, item, input} = await mount({onChange});
        const original = map.getData();
        fireEvent.click(item('backlog'));
        act(() => {
            map.updateNode('backlog', {text: '改名'});
            map.undo();
        });
        for (const clear of [false, true]) {
            fireEvent.keyDown(tree, {key: 'Tab'});
            if (clear) {
                fireEvent.input(input(), {target: {value: '  '}});
            }
            fireEvent.keyDown(input(), {key: 'Escape'});
            expect(map.getData()).toEqual(original);
            expect(map.getSelectedIds()).toEqual(['backlog']);
            expect(tree).toHaveFocus();
            expect(host.querySelector('.mindmap-notice')).toBeNull();
            expect(map.canUndo()).toBe(false);
            expect(map.canRedo()).toBe(true);
            expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({type: 'remove', parentId: 'backlog', history: 'undo'}));
        }
        fireEvent.keyDown(tree, {key: 'y', ctrlKey: true});
        expect(item('backlog')).toHaveTextContent('改名');
        expect(map.canRedo()).toBe(false);
    });

    it('respects a cancellation veto and never rolls back an intervening application change', async () => {
        const beforeChange = vi.fn((change: {type: string}) => change.type !== 'remove');
        const {map, tree, item, input} = await mount({beforeChange});
        fireEvent.click(item('backlog'));
        fireEvent.keyDown(tree, {key: 'Tab'});
        const [created] = map.getSelectedIds();
        fireEvent.keyDown(input(), {key: 'Escape'});
        expect(item(created)).toHaveAttribute('aria-selected', 'true');
        expect(map.canUndo()).toBe(true);
        expect(map.canRedo()).toBe(false);
        fireEvent.keyDown(tree, {key: 'Enter'});
        const [next] = map.getSelectedIds();
        act(() => {
            map.updateNode(next, {caption: '外部变更'});
        });
        fireEvent.keyDown(input(), {key: 'Escape'});
        expect(item(next)).toHaveTextContent('外部变更');
        expect(beforeChange.mock.calls.map(([change]) => change.type)).toEqual(['add', 'remove', 'add', 'update']);
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(item(next)).not.toHaveTextContent('外部变更');
    });

    it('round trips edits, the last child, side changes, ordering and automatic expansion', async () => {
        const onChange = vi.fn();
        const onToggle = vi.fn();
        const {map, item} = await mount({onChange, onToggle, data: {
            id: 'root', text: 'Root', children: [
                {id: 'a', text: 'A', side: 'left', collapsed: false, children: [{id: 'x', text: 'X'}]},
                {id: 'b', text: 'B', side: 'right', collapsed: true, children: [{id: 'y', text: 'Y'}]},
            ],
        }});
        const states = [map.getData()];
        const record = (run: () => boolean | string) => {
            act(() => {
                expect(run()).toBeTruthy();
            });
            states.push(map.getData());
        };
        act(() => {
            map.selectNode('x');
        });
        record(() => map.moveNode('x', {parentId: 'b', index: 0}));
        record(() => map.updateNode('x', {text: 'Edited', data: {rank: 1}}));
        record(() => map.moveNode('x', {parentId: 'root', index: 0, side: 'right'}));
        record(() => map.moveNode('x', {parentId: 'root', index: 2, side: 'left'}));
        record(() => map.addNode('a', {id: 'new', text: 'New', children: [{text: 'Detail'}]}));
        record(() => map.toggleNode('a'));
        record(() => map.removeNode('new'));
        record(() => map.removeNode('a'));
        for (let pass = 0; pass < 2; pass++) {
            for (const state of states.slice(0, -1).reverse()) {
                act(() => {
                    expect(map.undo()).toBe(true);
                });
                expect(map.getData()).toStrictEqual(state);
            }
            expect(item('x')).toHaveAttribute('aria-selected', 'true');
            expect(map.canUndo()).toBe(false);
            expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({
                type: 'move', id: 'x', history: 'undo', from: {parentId: 'b', index: 0}, to: {parentId: 'a', index: 0},
            }));
            expect(onToggle).toHaveBeenLastCalledWith({id: 'b', collapsed: true, temporary: false});
            for (const state of states.slice(1)) {
                act(() => {
                    expect(map.redo()).toBe(true);
                });
                expect(map.getData()).toStrictEqual(state);
            }
            expect(map.canRedo()).toBe(false);
            expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({type: 'remove', history: 'redo'}));
        }
        expect(onChange).toHaveBeenCalledTimes(5 * (states.length - 1));
    });

    it('preserves both stacks on veto, ignores view changes and resets only on committed writes', async () => {
        let block = false;
        const {map, input, tree, host} = await mount({beforeChange: () => !block});
        const before = map.getData();
        act(() => {
            map.removeNode('backlog');
        });
        expect(host.querySelector('.mindmap-notice')).not.toBeNull();
        block = true;
        expect(map.undo()).toBe(false);
        expect(map.canUndo()).toBe(true);
        act(() => {
            map.render({readonly: true});
        });
        expect(map.undo()).toBe(false);
        expect(host.querySelector('.mindmap-notice')).toBeNull();
        act(() => {
            map.render({readonly: false});
        });
        block = false;
        act(() => {
            expect(map.undo()).toBe(true);
        });
        expect(map.getData()).toEqual(before);
        block = true;
        expect(map.redo()).toBe(false);
        expect(map.updateNode('backlog', {text: 'Rejected'})).toBe(false);
        block = false;
        act(() => {
            map.setZoom(2);
            map.editNode('backlog');
        });
        expect(fireEvent.keyDown(input(), {ctrlKey: true, key: 'z'})).toBe(true);
        expect(map.redo()).toBe(false);
        fireEvent.keyDown(input(), {key: 'Escape'});
        expect(map.canRedo()).toBe(true);
        expect(() => map.setData({id: '', text: 'invalid'})).toThrow();
        expect(map.canRedo()).toBe(true);
        act(() => {
            map.toggleNode('backlog');
        });
        expect(map.canRedo()).toBe(false);
        fireEvent.keyDown(tree, {ctrlKey: true, key: 'z'});
        expect(map.getData()).toEqual(before);
        act(() => {
            map.setData(project);
        });
        expect(map.canUndo() || map.canRedo()).toBe(false);
    });

    it('limits history, respects readonly boundaries and expires only the notice', async () => {
        const {map, host, item, input} = await mount({data: {id: 'root', text: 'Root', children: [{id: 'a', text: 'A'}]}});
        act(() => {
            for (let i = 1; i <= 101; i++) {
                map.updateNode('root', {text: String(i)});
            }
        });
        fireEvent.click(item('root').querySelector('.mindmap-add')!);
        fireEvent.keyDown(input(), {key: 'Escape'});
        act(() => {
            for (let i = 0; i < 100; i++) {
                expect(map.undo()).toBe(true);
            }
        });
        expect(map.getData()?.text).toBe('1');
        expect(map.undo()).toBe(false);
        act(() => {
            map.removeNode('a');
        });
        await act(async () => {
            await vi.advanceTimersByTimeAsync(5100);
        });
        expect(host.querySelector('.mindmap-notice')).toBeNull();
        act(() => {
            expect(map.undo()).toBe(true);
            map.updateNode('a', {readonly: true});
        });
        expect(map.undo() || map.redo()).toBe(false);
        expect(map.removeNode('a')).toBe(false);
    });
});

describe('Mindmap wheel gestures', () => {
    it('keeps fast samples in one gesture and releases page scrolling after inactivity or reset', async () => {
        const {map, tree} = await mount();
        const step = (deltaY: number) => fireEvent.wheel(tree, {deltaY, cancelable: true});
        expect(step(100)).toBe(true);
        expect(step(4)).toBe(false);
        await vi.advanceTimersByTimeAsync(80);
        expect(step(100)).toBe(false);
        await vi.advanceTimersByTimeAsync(80);
        expect(step(100)).toBe(false);
        await vi.advanceTimersByTimeAsync(160);
        expect(step(100)).toBe(true);
        expect(step(5)).toBe(false);
        act(() => {
            map.setData(project);
        });
        expect(step(100)).toBe(true);
    });

    it('pans both axes at screen speed without touching selection, history or custom rendering', async () => {
        const onChange = vi.fn();
        const nodeRender = vi.fn(() => undefined);
        const {map, item, tree, host} = await mount({onChange, nodeRender, zoom: 2, wheelZoom: false, minimap: true, readonly: true});
        const stage = tree.querySelector<HTMLElement>('.mindmap-stage')!;
        const frame = host.querySelector('.mindmap-frame')!;
        act(() => {
            map.selectNode('backlog');
        });
        const before = map.getData();
        const wheel = {deltaX: -8.5, deltaY: 2.25, cancelable: true};
        nodeRender.mockClear();
        expect(fireEvent.wheel(tree, {...wheel, ctrlKey: true})).toBe(true);
        expect(fireEvent.wheel(tree, {...wheel, metaKey: true})).toBe(true);
        expect(fireEvent.wheel(tree, {...wheel, altKey: true})).toBe(true);
        expect(fireEvent.wheel(tree, {...wheel, shiftKey: true})).toBe(true);
        expect(fireEvent.wheel(tree, {...wheel, deltaMode: 1})).toBe(true);
        expect(fireEvent.wheel(item('backlog').querySelector('.mindmap-toggle')!, wheel)).toBe(true);
        expect(fireEvent.wheel(item('backlog'), wheel)).toBe(false);
        expect(stage.style.transform).toBe('translate(8.5px, -2.25px) scale(2)');
        expect(frame).toHaveAttribute('x', '-4.25');
        expect(frame).toHaveAttribute('y', '1.125');
        expect(fireEvent.wheel(tree, {deltaY: -1.25, cancelable: true})).toBe(false);
        expect(stage.style.transform).toBe('translate(8.5px, -1px) scale(2)');
        expect(host.querySelector('.mindmap-percent')).toHaveTextContent('200%');
        expect(item('backlog')).toHaveAttribute('aria-selected', 'true');
        expect(tree).toHaveFocus();
        expect(nodeRender).not.toHaveBeenCalled();
        expect(map.getData()).toEqual(before);
        expect(onChange).not.toHaveBeenCalled();
    });

    it('separates trackpad pan from zoom, editing and active drags and releases the wheel listener', async () => {
        const {map, tree, item, input} = await mount({trackpadPan: false, hotkeys: false, toolbar: false});
        const stage = tree.querySelector<HTMLElement>('.mindmap-stage')!;
        const wheel = {deltaX: 5, deltaY: -10, cancelable: true};
        expect(fireEvent.wheel(tree, wheel)).toBe(true);
        expect(fireEvent.wheel(tree, {...wheel, deltaY: -100, ctrlKey: true})).toBe(false);
        expect(stage.style.transform).toContain('scale(1.2)');
        act(() => {
            map.render({wheelZoom: false});
        });
        expect(fireEvent.wheel(tree, {...wheel, metaKey: true})).toBe(true);
        expect(fireEvent.wheel(tree, wheel)).toBe(true);
        act(() => {
            map.render({trackpadPan: true});
            map.editNode('backlog');
        });
        expect(fireEvent.wheel(input(), wheel)).toBe(true);
        fireEvent.keyDown(input(), {key: 'Escape'});
        fireEvent.mouseDown(item('backlog'), {buttons: 1, clientX: 30, clientY: 30});
        expect(fireEvent.wheel(tree, wheel)).toBe(true);
        fireEvent.mouseUp(document, {clientX: 30, clientY: 30});
        expect(fireEvent.wheel(tree, wheel)).toBe(false);
        expect(stage.style.transform).toBe('translate(-5px, 10px) scale(1.2)');
        expect(map.canUndo()).toBe(false);
        map.destroy();
        expect(fireEvent.wheel(tree, wheel)).toBe(true);
    });

    it('zooms only with modifiers on the canvas, including readonly maps and zoom limits', async () => {
        const onChange = vi.fn();
        const {map, item, input, tree, host} = await mount({onChange, zoomMin: 0.9, zoomMax: 1.1, hotkeys: false});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 50, 1000, 600));
        const percent = host.querySelector('.mindmap-percent')!;
        const wheel = {clientX: 800, clientY: 250, deltaY: -100, cancelable: true};
        const modified = {...wheel, ctrlKey: true};
        expect(fireEvent.wheel(tree, wheel)).toBe(true);
        expect(fireEvent.wheel(tree, {...modified, deltaX: 100, deltaY: 0})).toBe(true);
        expect(fireEvent.wheel(item('backlog').querySelector('.mindmap-toggle')!, modified)).toBe(true);
        act(() => {
            map.editNode('backlog');
        });
        expect(fireEvent.wheel(input(), modified)).toBe(true);
        fireEvent.keyDown(input(), {key: 'Escape'});
        expect(percent).toHaveTextContent('100%');
        expect(fireEvent.wheel(item('backlog'), modified)).toBe(false);
        expect(percent).toHaveTextContent('110%');
        expect(fireEvent.wheel(tree, modified)).toBe(false);
        act(() => {
            map.render({wheelZoom: false});
        });
        expect(fireEvent.wheel(tree, {...wheel, metaKey: true, deltaY: 100})).toBe(true);
        expect(percent).toHaveTextContent('110%');
        act(() => {
            map.render({wheelZoom: true, readonly: true});
        });
        expect(fireEvent.wheel(tree, {...wheel, metaKey: true, deltaY: 100})).toBe(false);
        expect(fireEvent.wheel(tree, {...wheel, metaKey: true, deltaY: 100})).toBe(false);
        expect(percent).toHaveTextContent('90%');
        expect(onChange).not.toHaveBeenCalled();
        expect(map.canUndo()).toBe(false);
        map.destroy();
        expect(fireEvent.wheel(tree, modified)).toBe(true);
    });
});

describe('Mindmap keyboard and editing', () => {
    it('moves whole branches on the same side, indents into a folded sibling and promotes after the parent', async () => {
        const onChange = vi.fn();
        const {tree, map, item} = await mount({onChange, data: {id: 'root', text: 'root', children: [
            {id: 'a', text: 'A', side: 'right', collapsed: true, children: [{id: 'p', text: 'P'}]},
            {id: 'l', text: 'L', side: 'left'},
            {id: 'b', text: 'B', side: 'right', children: [{id: 'bb', text: 'BB'}]},
            {id: 'm', text: 'M', side: 'left'},
        ]}});
        const before = map.getData()!;
        const move = (key: string) => expect(fireEvent.keyDown(tree, {key, altKey: true})).toBe(false);
        const order = (side: string) => map.getData()!.children!.filter(node => node.side === side).map(node => node.id);
        fireEvent.click(item('b'));
        move('ArrowUp');
        expect(order('right')).toEqual(['b', 'a']);
        expect(order('left')).toEqual(['l', 'm']);
        expect(onChange).toHaveBeenCalledExactlyOnceWith({type: 'move', id: 'b',
            from: {parentId: 'root', index: 2, side: 'right'}, to: {parentId: 'root', index: 0, side: 'right'}});
        move('ArrowUp');
        move('ArrowRight');
        move('ArrowLeft');
        expect(onChange).toHaveBeenCalledTimes(1);
        move('ArrowDown');
        expect(order('right')).toEqual(['a', 'b']);
        move('ArrowRight');
        const nested = map.getData()!;
        expect(nested.children![0]).toMatchObject({collapsed: false, children: [{id: 'p'}, {id: 'b', children: [{id: 'bb'}]}]});
        expect(nested.children![0].children![1].side).toBeUndefined();
        expect(item('b')).toHaveAttribute('aria-selected', 'true');
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true});
        expect(item('a')).toHaveAttribute('aria-expanded', 'false');
        expect(item('b')).toHaveAttribute('aria-selected', 'true');
        fireEvent.keyDown(tree, {key: 'z', ctrlKey: true, shiftKey: true});
        expect(map.getData()).toEqual(nested);
        move('ArrowLeft');
        expect(map.getData()!.children![1]).toEqual(before.children![2]);
        fireEvent.click(item('m'));
        move('ArrowLeft');
        expect(map.getData()!.children!.find(node => node.id === 'l')!.children![0].id).toBe('m');
        move('ArrowRight');
        expect(order('left')).toEqual(['l', 'm']);
        expect(item('m')).toHaveAttribute('aria-selected', 'true');
        act(() => {
            while (map.canUndo()) {
                map.undo();
            }
        });
        expect(map.getData()).toEqual(before);
    });

    it('respects keyboard remapping, protected nodes, vetoes and native editor shortcuts', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const {tree, item, map, input} = await mount({beforeChange, hotkeys: {moveUp: 'F7', moveDown: false}, data: {
            id: 'root', text: 'root', children: [
                {id: 'a', text: 'A', side: 'right', readonly: true},
                {id: 'b', text: 'B', side: 'right'},
            ],
        }});
        expect(fireEvent.keyDown(tree, {key: 'ArrowRight', altKey: true})).toBe(true);
        fireEvent.click(item('root'));
        fireEvent.keyDown(tree, {key: 'F7'});
        fireEvent.click(item('a'));
        fireEvent.keyDown(tree, {key: 'ArrowDown', altKey: true});
        fireEvent.click(item('b'));
        fireEvent.keyDown(tree, {key: 'ArrowRight', altKey: true});
        fireEvent.keyDown(tree, {key: 'ArrowUp', altKey: true});
        expect(beforeChange).not.toHaveBeenCalled();
        fireEvent.keyDown(tree, {key: 'F7'});
        expect(beforeChange).toHaveBeenCalledTimes(1);
        expect(map.canUndo()).toBe(false);
        fireEvent.click(item('b'));
        expect(fireEvent.keyDown(input(), {key: 'F7'})).toBe(true);
        fireEvent.keyDown(input(), {key: 'Escape'});
        fireEvent.keyDown(tree, {key: 'F7'});
        expect(map.getData()!.children![0].id).toBe('b');
        act(() => {
            map.render({readonly: true, hotkeys: true});
        });
        fireEvent.keyDown(tree, {key: 'ArrowDown', altKey: true});
        expect(beforeChange).toHaveBeenCalledTimes(2);
        expect(map.getData()!.children![0].id).toBe('b');
    });

    it('adds a child through the same guarded edit as Tab, without handling it as a node click', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onNodeClick = vi.fn();
        const onChange = vi.fn();
        const {map, host, item, input} = await mount({beforeChange, onNodeClick, onChange, hotkeys: false, lang: 'en'});
        const initial = map.getData();
        const add = () => item('backlog').querySelector<HTMLButtonElement>('.mindmap-add')!;
        expect(add()).toHaveAccessibleName('Add child · 后续迭代');
        fireEvent.click(add());
        expect(input()).toBeNull();
        expect(map.getData()).toEqual(initial);
        fireEvent.click(add());
        expect(input()).toHaveFocus();
        expect(input()).toHaveValue('Subtopic');
        expect(input().closest('.mindmap-node')!.querySelector('.mindmap-add')).toBeNull();
        expect(onNodeClick).not.toHaveBeenCalled();
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'add', parentId: 'backlog', index: 2}));
        fireEvent.keyDown(input(), {key: 'Escape'});
        expect(map.getData()).toEqual(initial);
        expect(map.canUndo() || map.canRedo()).toBe(false);
        act(() => {
            map.updateNode('backlog', {readonly: true});
        });
        expect(add()).toBeNull();
        expect(item('backlog').querySelector('.mindmap-toggle')).not.toBeNull();
        act(() => {
            map.render({readonly: true});
        });
        expect(host.querySelector('.mindmap-add')).toBeNull();
        act(() => {
            map.render({readonly: false, showAddButton: false});
        });
        expect(host.querySelector('.mindmap-add')).toBeNull();
    });

    it('drags a reference without moving the selected branch and cancels invalid drops', async () => {
        const onChange = vi.fn();
        const beforeChange = vi.fn();
        const nodeRender = vi.fn(node => node.text);
        const {map, tree, item} = await mount({onChange, beforeChange, nodeRender, data: {id: 'r', text: 'Root', children: [
            {id: 'a', text: 'Source', side: 'left'}, {id: 'b', text: 'Target', side: 'right', readonly: true},
        ]}});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const handle = () => tree.querySelector('.mindmap-reference-handle')!;
        const preview = () => tree.querySelector('.mindmap-reference-edge');
        const drag = async (x: number) => {
            await flushAnimationFrame();
            nodeRender.mockClear();
            fireEvent.mouseDown(handle(), {buttons: 1, clientX: 204, clientY: 280});
            fireEvent.mouseMove(document, {buttons: 1, clientX: x, clientY: 300});
            await flushAnimationFrame();
            expect(preview()).toBeInTheDocument();
            expect(nodeRender).not.toHaveBeenCalled();
        };
        const drop = (clientX: number) => fireEvent.mouseUp(document, {clientX, clientY: 300});
        const initial = map.getData();
        expect(handle()).toBeNull();
        fireEvent.click(item('a'));
        await drag(540);
        expect(tree.querySelector('.mindmap-reference-lines rect')).toBeInTheDocument();
        expect(map.getData()).toEqual(initial);
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(preview()).toBeNull();
        expect(map.getSelectedIds()).toEqual(['a']);
        for (const x of [260, 340, 900]) {
            await drag(x);
            expect(tree.querySelector('.mindmap-reference-lines rect')).toBeNull();
            drop(x);
        }
        expect(beforeChange).not.toHaveBeenCalled();
        await drag(540);
        drop(540);
        expect(preview()).toBeNull();
        expect(map.getBacklinks('b')).toEqual(['a']);
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'update', id: 'a'}));
        await drag(540);
        drop(540);
        expect(onChange).toHaveBeenCalledTimes(1);
        act(() => {
            map.undo();
            map.render({draggable: false});
        });
        expect(map.getData()).toEqual(initial);
        expect(handle()).toBeNull();
    });

    it('previews child positions without editing or rendering nodes and guards only the release', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onChange = vi.fn();
        const onNodeClick = vi.fn();
        const nodeRender = vi.fn(node => node.text);
        const {map, tree, item, input} = await mount({beforeChange, onChange, onNodeClick, nodeRender, hotkeys: false, lang: 'en', data: {
            id: 'r', text: 'Root', children: [
                {id: 'p', text: 'Parent', side: 'right', children: [{id: 'c', text: 'Existing', readonly: true}]},
            ],
        }});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const initial = map.getData();
        const add = () => item('p').querySelector<HTMLButtonElement>('.mindmap-add')!;
        const draft = () => tree.querySelector('.mindmap-draft:not([hidden])');
        expect(add()).toHaveAttribute('title', 'Click to append a child or drag to choose its position');
        fireEvent.click(item('c'));
        onNodeClick.mockClear();
        const drag = async (y: number) => {
            nodeRender.mockClear();
            fireEvent.mouseDown(add(), {buttons: 1, clientX: 595, clientY: 319, altKey: true});
            for (const clientY of [260, 355, y]) {
                fireEvent.mouseMove(document, {buttons: 1, clientX: 680, clientY});
                await flushAnimationFrame();
                expect(draft()).toHaveTextContent('Subtopic');
            }
            expect(tree).not.toHaveClass('is-copying');
            expect(nodeRender).not.toHaveBeenCalled();
            expect(beforeChange).not.toHaveBeenCalled();
            expect(onChange).not.toHaveBeenCalled();
            expect(map.getData()).toEqual(initial);
            expect(map.canUndo()).toBe(false);
            fireEvent.mouseUp(document, {clientX: 680, clientY: y});
            fireEvent.click(add(), {detail: 1});
            expect(onNodeClick).not.toHaveBeenCalled();
            expect(draft()).toBeNull();
            expect(tree.querySelector('.mindmap-drop-edge')).not.toHaveAttribute('d');
        };
        await drag(260);
        expect(beforeChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'add', parentId: 'p', index: 0}));
        expect(map.getData()).toEqual(initial);
        expect(map.getSelectedIds()).toEqual(['c']);
        expect(input()).toBeNull();
        beforeChange.mockClear();
        await drag(355);
        expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'add', parentId: 'p', index: 1}));
        expect(input()).toHaveFocus();
        expect(input()).toHaveValue('Subtopic');
        fireEvent.keyDown(input(), {key: 'Escape'});
        expect(map.getData()).toEqual(initial);
        expect(map.canUndo() || map.canRedo()).toBe(false);
    });

    it('discards a child preview on blur or option changes and keeps click-to-add when dragging is off', async () => {
        const beforeChange = vi.fn();
        const {map, tree, item, input} = await mount({beforeChange, lang: 'en'});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const initial = map.getData()!;
        const parentId = initial.children![0].id;
        const add = () => item(parentId).querySelector<HTMLButtonElement>('.mindmap-add')!;
        const start = async () => {
            await flushAnimationFrame();
            fireEvent.mouseDown(add(), {buttons: 1, clientX: 210, clientY: 251});
            fireEvent.mouseMove(document, {buttons: 1, clientX: 120, clientY: 185});
            await flushAnimationFrame();
        };
        for (const cancel of [() => fireEvent.blur(window), () => map.render({showAddButton: false}), () => map.render({draggable: false})]) {
            act(() => {
                map.render({showAddButton: true});
            });
            await start();
            expect(tree).toHaveClass('is-creating');
            act(() => {
                cancel();
            });
            fireEvent.mouseUp(document, {clientX: 120, clientY: 185});
            expect(tree).not.toHaveClass('is-creating');
            expect(tree.querySelector('.mindmap-draft:not([hidden])')).toBeNull();
            expect(tree.querySelector('.mindmap-drop-edge')).not.toHaveAttribute('d');
        }
        expect(add()).toHaveAttribute('title', 'Add child');
        await start();
        expect(tree).not.toHaveClass('is-moving');
        fireEvent.mouseUp(document, {clientX: 120, clientY: 185});
        expect(beforeChange).not.toHaveBeenCalled();
        expect(map.getData()).toEqual(initial);
        fireEvent.click(add());
        expect(input()).toHaveFocus();
        expect(beforeChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'add', parentId, index: 2}));
    });

    it('offers a single guarded sibling insertion without re-rendering the nodes on hover', async () => {
        const beforeChange = vi.fn().mockReturnValueOnce(false);
        const onChange = vi.fn();
        const nodeRender = vi.fn(node => node.text);
        const {map, tree, input} = await mount({beforeChange, onChange, nodeRender, hotkeys: false, lang: 'en', data: {
            id: 'r', text: 'Root', children: [
                {id: 'a', text: 'A', side: 'right', readonly: true},
                {id: 'b', text: 'B', side: 'left'},
                {id: 'c', text: 'C', side: 'right'},
            ],
        }});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const initial = map.getData();
        const button = () => tree.querySelector<HTMLButtonElement>('.mindmap-insert')!;
        const hover = async () => {
            fireEvent.mouseMove(tree, {clientX: 540, clientY: 300});
            await act(async () => {
                await vi.advanceTimersByTimeAsync(200);
            });
        };
        nodeRender.mockClear();
        await hover();
        expect(button()).toHaveAccessibleName('Add sibling · A / C');
        expect(nodeRender).not.toHaveBeenCalled();
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.click(button());
        expect(beforeChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({type: 'add', parentId: 'r', index: 1}));
        expect(button()).toBeNull();
        expect(input()).toBeNull();
        expect(map.getData()).toEqual(initial);
        await hover();
        fireEvent.click(button());
        expect(input()).toHaveFocus();
        expect(map.getData()!.children![1]).toMatchObject({side: 'right', text: 'Main topic'});
        expect(onChange).toHaveBeenCalledOnce();
        await hover();
        expect(button()).toBeNull();
        fireEvent.keyDown(input(), {key: 'Escape'});
        expect(map.getData()).toEqual(initial);
        expect(map.canUndo() || map.canRedo()).toBe(false);
    });

    it('dismisses stale insertion hints and suppresses them during other interactions', async () => {
        const data: MindmapOptions['data'] = {text: 'Root', children: [
            {id: 'a', text: 'A', side: 'right'}, {id: 'b', text: 'B', side: 'right'},
        ]};
        const {tree, map} = await mount({data});
        vi.spyOn(tree, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
        const button = () => tree.querySelector('.mindmap-insert');
        const move = (options?: MouseEventInit) => fireEvent.mouseMove(tree, {clientX: 540, clientY: 300, ...options});
        const wait = () => act(async () => {
            await vi.advanceTimersByTimeAsync(200);
        });
        move();
        expect(button()).toBeNull();
        fireEvent.mouseLeave(tree);
        await wait();
        expect(button()).toBeNull();
        move();
        await wait();
        expect(button()).toBeVisible();
        act(() => {
            map.setZoom(2);
        });
        expect(button()).toBeNull();
        act(() => {
            map.setZoom(1);
        });
        move();
        act(() => {
            map.setData(data);
        });
        await wait();
        expect(button()).toBeNull();
        for (const options of [{buttons: 1}, {shiftKey: true}, {ctrlKey: true}, {metaKey: true}, {altKey: true}]) {
            move(options);
            await wait();
            expect(button()).toBeNull();
        }
        act(() => {
            map.selectNodes(['a', 'b']);
        });
        move();
        await wait();
        expect(button()).toBeNull();
        act(() => {
            map.selectNodes([]);
        });
        for (const options of [{readonly: true}, {readonly: false, showAddButton: false}]) {
            act(() => map.render(options));
            move();
            await wait();
            expect(button()).toBeNull();
        }
        act(() => map.render({showAddButton: true}));
        move();
        await wait();
        expect(button()).toBeVisible();
        move();
        map.destroy();
        await wait();
        expect(button()).toBeNull();
    });

    it('keeps custom actions separate and only edits the title, respecting IME and blur', async () => {
        const changed = vi.fn();
        const action = vi.fn();
        const {host, input, tree, map} = await mount({
            data: {id: 'root', text: '项目', data: {label: '待办'}},
            nodeRender: node => [node.text, {tag: 'button', onClick: action, children: String(node.data?.label)}],
            onChange: changed,
        });
        const button = host.querySelector('.mindmap-content button')!;
        fireEvent.click(button);
        fireEvent.keyDown(button, {key: 'Enter'});
        expect(action).toHaveBeenCalledOnce();
        expect(host.querySelector('.is-selected')).toBeNull();
        const content = host.querySelector('.mindmap-content')!;
        fireEvent.click(content);
        fireEvent.click(content);
        expect(input()).toHaveFocus();
        expect(input().value).toBe('项目');
        expect(input().selectionEnd).toBe(2);
        fireEvent.input(input(), {target: {value: '新标题'}});
        fireEvent.keyDown(input(), {key: 'Enter', isComposing: true});
        expect(changed).not.toHaveBeenCalled();
        fireEvent.keyDown(input(), {key: 'Enter'});
        expect(changed).toHaveBeenCalledExactlyOnceWith({type: 'update', id: 'root', previous: {text: '项目'}, patch: {text: '新标题'}});
        expect(tree).toHaveFocus();
        expect(map.getData()).toMatchObject({text: '新标题', data: {label: '待办'}});
        expect(fireEvent.keyDown(tree, {key: 'a'})).toBe(false);
        expect(input().value).toBe('a');
        fireEvent.keyDown(input(), {key: 'Escape'});
        expect(changed).toHaveBeenCalledOnce();
        fireEvent.click(host.querySelector('.mindmap-content')!);
        fireEvent.input(input(), {target: {value: '修改'}});
        fireEvent.blur(input());
        expect(changed).toHaveBeenCalledTimes(2);
        expect(map.getData()!.text).toBe('修改');
    });

    it('leaves Shift+Enter to the textarea even with tree hotkeys disabled', async () => {
        const onChange = vi.fn();
        const {map, item, input} = await mount({onChange, hotkeys: false});
        fireEvent.click(item('backlog'));
        fireEvent.click(item('backlog'));
        expect(fireEvent.keyDown(input(), {key: 'Enter', shiftKey: true})).toBe(true);
        fireEvent.input(input(), {target: {value: '后续\n迭代'}});
        expect(input().parentElement).toHaveAttribute('data-text', '后续\n迭代');
        expect(input()).toHaveFocus();
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.keyDown(input(), {key: 'Escape'});
        expect(map.getData()!.children![4].text).toBe('后续迭代');
        expect(map.canUndo()).toBe(false);
    });

    it('continues on the same side or one level deeper only during initial title entry', async () => {
        const {map, tree, input, item} = await mount({data: {id: 'r', text: 'R', children: [
            {id: 'a', text: 'A', side: 'left'}, {id: 'b', text: 'B', side: 'right'},
        ]}});
        fireEvent.click(item('a'));
        fireEvent.keyDown(tree, {key: 'Enter'});
        fireEvent.input(input(), {target: {value: '一'}});
        for (const key of ['Enter', 'Tab']) {
            expect(fireEvent.keyDown(input(), {key, isComposing: true})).toBe(true);
            expect(fireEvent.keyDown(input(), {key, repeat: true})).toBe(false);
        }
        expect(input()).toHaveValue('一');
        expect(map.getData()!.children).toHaveLength(3);
        fireEvent.keyDown(input(), {key: 'Enter'});
        expect(input()).toHaveFocus();
        expect(input().selectionEnd).toBe(input().value.length);
        fireEvent.input(input(), {target: {value: '二'}});
        fireEvent.keyDown(input(), {key: 'Tab'});
        expect(input()).toHaveFocus();
        fireEvent.input(input(), {target: {value: '三'}});
        fireEvent.keyDown(input(), {key: 'Enter', ctrlKey: true});
        expect(tree).toHaveFocus();
        const children = map.getData()!.children!;
        expect(children).toMatchObject([{id: 'a'}, {text: '一', side: 'left'}, {text: '二', side: 'left', children: [{text: '三'}]}, {id: 'b'}]);
        fireEvent.click(item(children[2].children![0].id));
        expect(fireEvent.keyDown(input(), {key: 'Tab'})).toBe(true);
        fireEvent.keyDown(input(), {key: 'Enter'});
        expect(input()).toBeNull();
        expect(map.getData()!.children).toEqual(children);
    });

    it('stops entry on a rejected edit and honors remapped and disabled creation keys', async () => {
        const beforeChange = vi.fn((change: {type: string}) => change.type !== 'update');
        const {map, tree, input, item} = await mount({beforeChange});
        fireEvent.click(item('backlog'));
        fireEvent.keyDown(tree, {key: 'Tab'});
        fireEvent.input(input(), {target: {value: '驳回'}});
        fireEvent.keyDown(input(), {key: 'Enter'});
        expect(beforeChange.mock.calls.map(([change]) => change.type)).toEqual(['add', 'update']);
        expect(tree).toHaveFocus();
        act(() => map.render({hotkeys: {addChild: 'F4', addBrother: false}}));
        fireEvent.keyDown(tree, {key: 'F4'});
        expect(fireEvent.keyDown(input(), {key: 'Tab'})).toBe(true);
        fireEvent.keyDown(input(), {key: 'Enter'});
        expect(input()).toBeNull();
        expect(beforeChange).toHaveBeenCalledTimes(3);
    });

    it('adds, renames and deletes using the focused tree, without trapping Tab', async () => {
        const first = await mount();
        const other = await mount();
        const {map, tree, input, item} = first;
        fireEvent.click(item('backlog').querySelector('.mindmap-title')!);
        expect(fireEvent.keyDown(tree, {key: 'Tab'})).toBe(false);
        expect(input()).toHaveFocus();
        expect(input().selectionStart).toBe(0);
        expect(input().selectionEnd).toBe(input().value.length);
        expect(item('backlog')).toHaveAttribute('aria-expanded', 'true');
        expect(map.getData()!.children![4].children).toHaveLength(3);
        expect(other.map.getData()!.children![4].children).toHaveLength(2);
        fireEvent.keyDown(input(), {key: 'Enter', ctrlKey: true});
        fireEvent.keyDown(tree, {key: 'Backspace'});
        expect(map.getData()!.children![4].children).toHaveLength(2);
        expect(item('batch-assign')).toHaveAttribute('aria-selected', 'true');
        fireEvent.keyDown(tree, {key: 'ArrowLeft'});
        expect(item('backlog')).toHaveAttribute('aria-selected', 'true');
        fireEvent.keyDown(tree, {key: '-'});
        expect(item('calendar')).toBeNull();
        fireEvent.keyDown(tree, {key: 'Escape'});
        expect(fireEvent.keyDown(tree, {key: 'Tab', shiftKey: true})).toBe(true);
        expect(fireEvent.keyDown(tree, {key: 'Tab'})).toBe(true);
    });

    it('keeps edited data across hotkey changes, cancels pending input on readonly and does not rebind twice', async () => {
        const onChange = vi.fn();
        const {map, input, tree, item} = await mount({onChange});
        act(() => {
            map.editNode('backlog');
        });
        fireEvent.input(input(), {target: {value: '未提交'}});
        act(() => {
            map.render({readonly: true});
        });
        expect(input()).toBeNull();
        expect(map.getData()!.children![4].text).toBe('后续迭代');
        expect(fireEvent.keyDown(tree, {key: 'Tab'})).toBe(true);
        fireEvent.click(item('backlog').querySelector('button')!);
        expect(item('calendar')).not.toBeNull();
        act(() => {
            map.render({readonly: false, hotkeys: {addChild: 'F4'}});
            map.render({hotkeys: {addChild: 'F4'}});
        });
        expect(item('calendar')).toBeNull();
        expect(fireEvent.keyDown(tree, {key: 'Tab'})).toBe(true);
        fireEvent.keyDown(tree, {key: 'F4'});
        expect(onChange).toHaveBeenCalledOnce();
        expect(input()).toHaveFocus();
    });

    it('does not emit a change for cancelled edits, invalid moves or unchanged titles', async () => {
        const beforeChange = vi.fn(() => false);
        const onChange = vi.fn();
        const {map, input, item, tree} = await mount({beforeChange, onChange});
        expect(map.updateNode('backlog', {text: '后续迭代'})).toBe(false);
        expect(map.moveNode('backlog', {parentId: 'calendar'})).toBe(false);
        expect(beforeChange).not.toHaveBeenCalled();
        act(() => {
            map.editNode('backlog');
        });
        fireEvent.input(input(), {target: {value: '驳回'}});
        fireEvent.keyDown(input(), {key: 'Enter'});
        expect(beforeChange).toHaveBeenCalledOnce();
        expect(onChange).not.toHaveBeenCalled();
        expect(item('backlog')).toHaveTextContent('后续迭代');
        expect(fireEvent.keyDown(tree, {key: 'Tab'})).toBe(true);
        expect(input()).toBeNull();
        expect(onChange).not.toHaveBeenCalled();
    });
});
