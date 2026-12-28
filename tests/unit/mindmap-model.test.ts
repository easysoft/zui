import {describe, expect, it} from 'vitest';
import {MindmapModel, normalizeTree, reverseChange, snapshot} from '../../lib/mindmap/src/model';
import {project} from '../../lib/mindmap/example-data';
import type {MindmapNodeInput} from '../../lib/mindmap/src/types';

describe('Mindmap task priority', () => {
    it('updates only editable tasks, keeps order and restores priority when undoing task removal', () => {
        const model = new MindmapModel({id: 'root', text: 'Plan', children: [
            {id: 'a', text: 'A', taskState: 'todo', priority: 'low'},
            {id: 'b', text: 'B', taskState: 'done'},
            {id: 'c', text: 'C', taskState: 'todo', readonly: true},
        ]});
        const initial = snapshot(model.root);
        const op = model.setTaskPriority(['b', 'c', 'root', 'a', 'a'], 'high')!;
        expect(op.change.type).toBe('batch');
        op.apply();
        expect(model.root.children?.map(node => [node.id, node.priority])).toEqual([['a', 'high'], ['b', 'high'], ['c', undefined]]);
        expect(model.root.priority).toBeUndefined();
        const clear = model.setTaskState(['a'], null)!;
        clear.apply();
        expect(model.nodes.get('a')).not.toHaveProperty('priority');
        clear.revert!();
        expect(model.nodes.get('a')?.priority).toBe('high');
        const edit = model.update('a', {taskState: undefined})!;
        edit.apply();
        expect(model.nodes.get('a')).not.toHaveProperty('priority');
        edit.revert!();
        op.revert!();
        expect(model.root).toEqual(initial);
        expect(model.setTaskPriority(['a', 'unknown'], 'medium')).toBeUndefined();
        expect(model.update('root', {priority: 'high'})).toBeUndefined();
        expect(() => normalizeTree({text: 'X', priority: 'low'})).toThrow();
    });
});

describe('Mindmap tags', () => {
    it('normalizes reusable colors, guards invalid data and reverses exact tag batches', () => {
        const model = new MindmapModel({id: 'r', text: 'Root', children: [
            {id: 'a', text: 'A', tags: [{name: ' UI ', color: '#0D9488'}, 'UI']},
            {id: 'b', text: 'B', tags: ['UI']}, {id: 'c', text: 'C', readonly: true},
        ]});
        expect(model.nodes.get('b')?.tags).toEqual([{name: 'UI', color: '#0d9488'}]);
        expect(model.nodes.get('a')?.tags).toHaveLength(1);
        const start = snapshot(model.root);
        const op = model.setTag(['a', 'b', 'c', 'b'], 'Check', true)!;
        expect(op.change.type).toBe('batch');
        expect(model.root).toEqual(start);
        op.apply();
        expect(model.nodes.get('c')?.tags).toBeUndefined();
        expect(model.updateTag('UI', 'Check')).toBeUndefined();
        const rename = model.updateTag('UI', {name: 'UX', color: '#123456'})!;
        rename.apply();
        expect(model.tags.has('UI')).toBe(false);
        expect(model.nodes.get('b')?.tags?.[0]).toEqual({name: 'UX', color: '#123456'});
        rename.revert!();
        op.revert!();
        expect(model.root).toEqual(start);
        expect(model.update('a', {tags: [' ']})).toBeUndefined();
        expect(() => normalizeTree({text: '', tags: [{name: 'X', color: 'url(bad)'}]})).toThrow();
    });
});

describe('Mindmap batch edits', () => {
    it('retains only pending tasks and their ancestor titles across completion and undo', () => {
        const model = new MindmapModel({id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Build', collapsed: true, taskState: 'done', children: [
                {id: 'b', text: 'Review', taskState: 'todo', data: {owner: 'private'}},
                {id: 'c', text: 'Notes'},
            ]},
            {id: 'd', text: 'Test', taskState: 'done'},
        ]});
        const initial = snapshot(model.root);
        const pending = () => model.todoBranches([model.root]);
        const expected = [{id: 'r', text: 'Plan', children: [
            {id: 'a', text: 'Build', children: [{id: 'b', text: 'Review', taskState: 'todo'}]},
        ]}];
        expect(pending()).toEqual(expected);
        expect(model.root).toEqual(initial);
        const op = model.setTaskState(['b'], 'done')!;
        op.apply();
        expect(pending()).toEqual([]);
        op.revert!();
        expect(pending()).toEqual(expected);
        expect(model.root).toEqual(initial);
    });

    it('changes exact task IDs atomically and keeps unchecked tasks distinct from ordinary nodes', () => {
        const model = new MindmapModel({id: 'r', text: 'R', children: [
            {id: 'a', text: 'A', taskState: 'todo', children: [{id: 'b', text: 'B'}]},
            {id: 'c', text: 'C', taskState: 'done', readonly: true},
        ]});
        const initial = snapshot(model.root);
        const op = model.setTaskState(['a', 'b', 'a', 'c'], 'done')!;
        expect(op.change).toEqual({type: 'batch', id: 'a', changes: [
            {type: 'update', id: 'a', previous: {taskState: 'todo'}, patch: {taskState: 'done'}},
            {type: 'update', id: 'b', previous: {taskState: undefined}, patch: {taskState: 'done'}},
        ]});
        expect(model.root).toEqual(initial);
        op.apply();
        expect(model.nodes.get('b')!.taskState).toBe('done');
        expect(model.setTaskState(['b', 'c'], 'done')).toBeUndefined();
        expect(model.setTaskState(['a', 'missing'], null)).toBeUndefined();
        expect(model.setTaskState(['a'], undefined as never)).toBeUndefined();
        expect(model.update('a', {taskState: 'bad' as never})).toBeUndefined();
        expect(() => normalizeTree({text: 'test', taskState: 'bad' as never})).toThrow(/task state/);
        const clear = model.setTaskState(['a', 'c'], null)!;
        clear.apply();
        expect(model.nodes.get('a')).not.toHaveProperty('taskState');
        expect(model.nodes.get('c')!.taskState).toBe('done');
        clear.revert!();
        op.revert!();
        expect(model.root).toStrictEqual(initial);
    });

    it('splits a multiline title in place, preserving the original subtree and generating stable sibling IDs', () => {
        const text = '  A\r\n\tB\r \nC \n';
        const model = new MindmapModel({id: 'r', text: 'Root', children: [
            {id: 'a', text, side: 'left', data: {owner: 1}, color: 'red', collapsed: true, children: [{id: 'child', text: 'Hidden'}]},
            {id: 'b', text: 'Other', side: 'right'},
        ]});
        const original = snapshot(model.root);
        const first = model.nodes.get('a');
        const op = model.split('a', 'siblings')!;
        expect(op.change).toMatchObject({type: 'batch', id: 'a', changes: [
            {type: 'update', id: 'a', previous: {text}, patch: {text: 'A'}},
            {type: 'add', parentId: 'r', index: 1, node: {text: 'B', side: 'left'}},
            {type: 'add', parentId: 'r', index: 2, node: {text: 'C', side: 'left'}},
        ]});
        expect(model.root).toEqual(original);
        expect(model.countDescendants(model.root)).toBe(3);
        op.apply();
        const saved = snapshot(model.root);
        const [a, b, c, other] = model.root.children!;
        expect(a).toBe(first);
        expect(a).toEqual({...original.children![0], text: 'A'});
        expect(b).toEqual({id: expect.any(String), text: 'B', side: 'left'});
        expect(c.id).not.toBe(b.id);
        expect(other.id).toBe('b');
        expect(model.parents.get(c.id)).toBe(model.root);
        expect(model.countDescendants(model.root)).toBe(5);
        expect(reverseChange(reverseChange(op.change))).toEqual(op.change);
        op.revert!();
        expect(model.root).toEqual(original);
        expect(model.nodes.has(b.id) || model.parents.has(c.id)).toBe(false);
        expect(model.countDescendants(model.root)).toBe(3);
        op.apply();
        expect(model.root).toEqual(saved);
    });

    it('splits a root only into children and skips empty, single-line and readonly titles', () => {
        const model = new MindmapModel({id: 'r', text: 'Root\nNext', children: [
            {id: 'a', text: 'A\n \n', side: 'right'},
            {id: 'b', text: 'B\nC', readonly: true, children: [{id: 'c', text: 'D\nE'}]},
        ]});
        expect(model.split('r', 'siblings')).toBeUndefined();
        expect(model.split('a', 'children')).toBeUndefined();
        expect(model.split('b', 'children')).toBeUndefined();
        expect(model.split('b', 'siblings')).toBeUndefined();
        expect(model.split('c', 'siblings')).toBeUndefined();
        expect(model.split('c', 'children')).toBeDefined();
        const op = model.split('r', 'children')!;
        op.apply();
        expect(model.root.text).toBe('Root');
        expect(model.root.children![2]).toMatchObject({text: 'Next', side: 'right'});
        op.revert!();
        expect(model.root.text).toBe('Root\nNext');
    });

    const create = () => new MindmapModel({id: 'r', text: 'Root', children: [
        {id: 'a', text: 'A', side: 'left', children: [
            {id: 'a1', text: 'A1'}, {id: 'a2', text: 'A2'}, {id: 'a3', text: 'A3'},
        ]},
        {id: 'b', text: 'B', side: 'right', collapsed: true, children: [{id: 'b1', text: 'B1'}]},
        {id: 'c', text: 'C', side: 'right'},
        {id: 'd', text: 'D', side: 'left', children: [{id: 'd1', text: 'D1', readonly: true}]},
    ]});

    it('merges in visual order, retains descendant identity and restores interleaved branches and counts', () => {
        const model = new MindmapModel({id: 'r', text: 'Root', children: [
            {id: 'a', text: 'A', side: 'left', color: 'red', data: {owner: 1}, children: [{id: 'x', text: 'X', readonly: true}]},
            {id: 'b', text: 'B', side: 'right'},
            {id: 'c', text: 'C\nTitle', side: 'left', data: {owner: 2}, collapsed: true, children: [
                {id: 'y', text: 'Y', children: [{id: 'yy', text: 'YY', readonly: true}]}, {id: 'z', text: 'Z'},
            ]},
            {id: 'd', text: 'D', side: 'right'},
            {id: 'e', text: 'E', side: 'left', children: [{id: 'w', text: 'W'}]},
        ]});
        const before = snapshot(model.root);
        const first = model.nodes.get('a')!;
        const child = model.nodes.get('y')!;
        const originalIndex = new Map(model.parents);
        expect(model.countDescendants(model.root)).toBe(10);
        expect(model.countDescendants(first)).toBe(1);
        const op = model.merge(['e', 'a', 'c'])!;
        expect(model.root).toEqual(before);
        expect(op.change).toMatchObject({id: 'a', type: 'batch', changes: [
            {type: 'update', id: 'a', previous: {text: 'A'}, patch: {text: 'A\nC\nTitle\nE'}},
            {type: 'remove', id: 'c', parentId: 'r', index: 2, node: {data: {owner: 2}, collapsed: true}},
            {type: 'move', id: 'y', from: {parentId: 'c', index: 0}, to: {parentId: 'a', index: 1}},
            {type: 'move', id: 'z', from: {parentId: 'c', index: 1}, to: {parentId: 'a', index: 2}},
            {type: 'remove', id: 'e', parentId: 'r', index: 4},
            {type: 'move', id: 'w', from: {parentId: 'e', index: 0}, to: {parentId: 'a', index: 3}},
        ]});
        expect(reverseChange(reverseChange(op.change))).toEqual(op.change);
        for (let i = 0; i < 2; i++) {
            op.apply();
            expect(model.root.children!.map(node => node.id)).toEqual(['a', 'b', 'd']);
            expect(first).toMatchObject({text: 'A\nC\nTitle\nE', data: {owner: 1}, side: 'left', color: 'red'});
            expect(first.children!.map(node => node.id)).toEqual(['x', 'y', 'z', 'w']);
            expect(first.children![1]).toBe(child);
            expect(model.parents.get('y')).toBe(first);
            expect(model.parents.get('yy')).toBe(child);
            expect(model.nodes.has('c') || model.parents.has('e')).toBe(false);
            expect(model.countDescendants(first)).toBe(5);
            expect(model.countDescendants(model.root)).toBe(8);
            op.revert!();
            expect(model.root).toEqual(before);
            expect(model.parents).toEqual(originalIndex);
            expect(model.countDescendants(first)).toBe(1);
            expect(model.countDescendants(model.root)).toBe(10);
        }
    });

    it('requires a contiguous mergeable range and respects displayed sides and protected children', () => {
        const model = create();
        for (const ids of [[], ['a'], ['a', 'a'], ['r', 'a'], ['a', 'b'], ['a1', 'a3'], ['a1', 'b1'], ['a', 'd'], ['a', 'missing']]) {
            expect(model.merge(ids)).toBeUndefined();
        }
        expect(model.merge(['a', 'd'], true)).toBeUndefined();
        const op = model.merge(['b', 'a'], true)!;
        const original = snapshot(model.root);
        op.apply();
        expect(model.nodes.get('a')).toMatchObject({text: 'A\nB', side: 'left'});
        expect(model.parents.get('b1')!.id).toBe('a');
        op.revert!();
        expect(model.root).toEqual(original);
    });

    it('wraps adjacent same-side branches at their first visual position and undoes interleaved root indices', () => {
        const model = create();
        const before = snapshot(model.root);
        const first = model.nodes.get('a')!;
        expect(model.countDescendants(model.root)).toBe(9);
        const op = model.insertParent(['d', 'a', 'd'], {id: 'p', text: 'Group', side: 'right', data: {team: 42}})!;
        expect(model.root).toEqual(before);
        expect(model.nodes.has('p')).toBe(false);
        expect(op.change).toMatchObject({type: 'batch', id: 'p', changes: [
            {type: 'add', id: 'p', index: 0, parentId: 'r', node: {text: 'Group', side: 'left', data: {team: 42}}},
            {type: 'move', id: 'a', from: {parentId: 'r', index: 0, side: 'left'}, to: {parentId: 'p', index: 0}},
            {type: 'move', id: 'd', from: {parentId: 'r', index: 3, side: 'left'}, to: {parentId: 'p', index: 1}},
        ]});
        op.apply();
        expect(model.root.children!.map(node => node.id)).toEqual(['p', 'b', 'c']);
        const wrapper = model.nodes.get('p')!;
        expect(wrapper.children!.map(node => node.id)).toEqual(['a', 'd']);
        expect(wrapper.children![0]).toBe(first);
        expect(first.side).toBeUndefined();
        expect(model.parents.get('d')).toBe(wrapper);
        expect(model.countDescendants(model.root)).toBe(10);
        expect(model.countDescendants(wrapper)).toBe(6);
        expect(reverseChange(op.change)).toMatchObject({changes: [
            {type: 'remove', id: 'p'}, {type: 'move', id: 'a', to: {index: 0}}, {type: 'move', id: 'd', to: {index: 3}},
        ]});
        op.revert!();
        expect(model.root).toEqual(before);
        expect(model.nodes.has('p')).toBe(false);
        expect(model.parents.get('a')).toBe(model.root);
        expect(model.countDescendants(model.root)).toBe(9);
        op.apply();
        expect(model.nodes.get('p')).toBe(wrapper);
    });

    it('rejects invalid parent groups and preserves folds and IDs when wrapping a single child', () => {
        const model = create();
        const before = snapshot(model.root);
        for (const ids of [[], ['r'], ['absent'], ['a1', 'a3'], ['a', 'a2'], ['b', 'a'], ['b1', 'c'], ['d1']]) {
            expect(model.insertParent(ids, {text: 'Rejected'})).toBeUndefined();
        }
        for (const input of [{id: 'c', text: 'Conflict'}, {text: 'Locked', readonly: true}, {text: 'Children', children: [{text: 'Child'}]}]) {
            expect(model.insertParent(['c'], input)).toBeUndefined();
        }
        expect(model.root).toEqual(before);
        const op = model.insertParent(['b'], {text: 'Parent'})!;
        op.apply();
        expect(model.nodes.get('b')!.collapsed).toBe(true);
        expect(model.parents.get('b1')).toBe(model.nodes.get('b'));
        expect(model.nodes.get(op.change.id)!.side).toBe('right');
        op.revert!();
        expect(model.root).toEqual(before);
    });

    it('promotes a folded branch in place without copying or reindexing its descendants', () => {
        const model = create();
        const before = snapshot(model.root);
        const children = model.nodes.get('a')!.children!;
        expect(model.countDescendants(model.root)).toBe(9);
        const op = model.remove('a', true)!;
        expect(model.root).toEqual(before);
        expect(op.change).toEqual({type: 'batch', id: 'a', changes: [
            {type: 'remove', id: 'a', parentId: 'r', index: 0, node: {id: 'a', text: 'A', side: 'left'}},
            ...children.map(({id}, index) => ({
                type: 'move', id, from: {parentId: 'a', index}, to: {parentId: 'r', index, side: 'left'},
            })),
        ]});
        op.apply();
        expect(model.root.children!.map(node => node.id)).toEqual(['a1', 'a2', 'a3', 'b', 'c', 'd']);
        expect(model.nodes.has('a')).toBe(false);
        expect(model.parents.has('a')).toBe(false);
        expect(model.countDescendants(model.root)).toBe(8);
        children.forEach((child, i) => {
            expect(model.root.children![i]).toBe(child);
            expect(child.side).toBe('left');
            expect(model.parents.get(child.id)).toBe(model.root);
        });
        op.revert!();
        expect(model.root).toEqual(before);
        expect(model.countDescendants(model.root)).toBe(9);
        const folded = model.remove('b', true)!;
        folded.apply();
        expect(model.root.children![1]).toEqual({id: 'b1', text: 'B1', side: 'right'});
        folded.revert!();
        expect(model.root).toEqual(before);
        expect(model.parents.get('b1')).toBe(model.nodes.get('b'));
    });

    it('preserves nested folds and business fields, guarding only nodes whose immediate relationships change', () => {
        const model = new MindmapModel({id: 'r', text: 'Root', children: [{id: 'p', text: 'P', children: [
            {id: 'a', text: 'A'},
            {id: 'b', text: 'B', collapsed: true, children: [
                {id: 'c', text: 'C', collapsed: true, data: {key: 1}, children: [{id: 'd', text: 'D', readonly: true}]},
                {id: 'e', text: 'E'},
            ]},
            {id: 'locked', text: 'Locked', readonly: true, children: [{id: 'l', text: 'L', children: [{text: 'L1'}]}]},
        ]}]});
        const before = snapshot(model.root);
        for (const id of ['r', 'missing', 'p', 'c', 'd', 'locked', 'l']) {
            expect(model.remove(id, true)).toBeUndefined();
        }
        expect(model.remove('b')).toBeUndefined();
        const op = model.remove('b', true)!;
        op.apply();
        const items = model.nodes.get('p')!.children!;
        expect(items.map(node => node.id)).toEqual(['a', 'c', 'e', 'locked']);
        expect(items[1]).toEqual(before.children![0].children![1].children![0]);
        expect(model.parents.get('d')).toBe(model.nodes.get('c'));
        expect(model.remove('e', true)!.change.type).toBe('remove');
        op.revert!();
        expect(model.root).toEqual(before);
    });

    it('inserts a fresh forest at the requested index without displacing the source or losing the undo position', () => {
        const model = create();
        const before = snapshot(model.root);
        const inputs = [{text: 'X', children: [{text: 'nested'}]}, {text: 'Y'}];
        for (const index of [-1, 1.2, 4, NaN]) {
            expect(model.addMany('a', inputs, index)).toBeUndefined();
            expect(model.addMany('a', [inputs[0]], index)).toBeUndefined();
        }
        const op = model.addMany('a', inputs, 1)!;
        expect(model.root).toEqual(before);
        expect(op.change).toMatchObject({type: 'addMany', index: 1, parentId: 'a'});
        op.apply();
        const siblings = model.nodes.get('a')!.children!;
        expect(siblings.map(node => node.text)).toEqual(['A1', 'X', 'Y', 'A2', 'A3']);
        const child = siblings[1].children![0];
        expect(model.parents.get(child.id)).toBe(siblings[1]);
        const after = snapshot(model.root);
        op.revert!();
        expect(model.nodes.has(child.id)).toBe(false);
        expect(model.root).toEqual(before);
        op.apply();
        expect(model.root).toEqual(after);
    });

    it('removes disjoint branches once in tree order and recovers exact positions and nested folds', () => {
        const model = create();
        const before = snapshot(model.root);
        const op = model.removeNodes(['b', 'a3', 'a1', 'b1', 'a1'])!;
        expect(op.change).toMatchObject({type: 'batch', id: 'a1', changes: [
            {type: 'remove', id: 'a1', index: 0}, {type: 'remove', id: 'a3', index: 2}, {type: 'remove', id: 'b', index: 1},
        ]});
        expect(reverseChange(op.change)).toMatchObject({type: 'batch', changes: [
            {type: 'add', id: 'a1'}, {type: 'add', id: 'a3'}, {type: 'add', id: 'b'},
        ]});
        expect(model.root).toEqual(before);
        expect(model.countDescendants(model.root)).toBe(9);
        op.apply();
        expect(model.nodes.size).toBe(6);
        expect(model.parents.has('b1')).toBe(false);
        expect(model.countDescendants(model.root)).toBe(5);
        op.revert!();
        expect(model.parents.get('b1')).toBe(model.nodes.get('b'));
        expect(model.root).toEqual(before);
        expect(model.countDescendants(model.root)).toBe(9);
        expect(model.removeNodes(['b', 'b1'])!.change.type).toBe('remove');
    });

    it('computes target indexes after all removals, preserving identity, order and side on repeated undo', () => {
        const model = create();
        const original = snapshot(model.root);
        const b1 = model.nodes.get('b1')!;
        const op = model.moveNodes(['b1', 'a3', 'a1', 'c'], {parentId: 'a', index: 1})!;
        expect(model.root).toEqual(original);
        expect(op.change).toMatchObject({type: 'batch', id: 'a1', changes: [
            {id: 'a1', from: {index: 0}, to: {index: 1}},
            {id: 'a3', from: {index: 2}, to: {index: 2}},
            {id: 'b1', from: {parentId: 'b'}, to: {index: 3}},
            {id: 'c', from: {side: 'right'}, to: {index: 4}},
        ]});
        expect(reverseChange(reverseChange(op.change))).toEqual(op.change);
        for (let i = 0; i < 2; i++) {
            expect(model.countDescendants(model.nodes.get('a')!)).toBe(3);
            op.apply();
            const a = model.nodes.get('a')!;
            expect(a.children!.map(n => n.id)).toEqual(['a2', 'a1', 'a3', 'b1', 'c']);
            expect(model.parents.get('b1')).toBe(a);
            expect(model.nodes.get('b1')).toBe(b1);
            expect(model.nodes.get('b')).not.toHaveProperty('collapsed');
            expect(model.nodes.get('c')).not.toHaveProperty('side');
            expect(model.countDescendants(a)).toBe(5);
            op.revert!();
            expect(model.root).toEqual(original);
            expect(model.parents.get('b1')).toBe(model.nodes.get('b'));
        }
        const side = model.moveNodes(['a1', 'a2'], {parentId: 'r', side: 'right', index: 1})!;
        side.apply();
        expect(model.root.children!.slice(1, 3)).toMatchObject([{id: 'a1', side: 'right'}, {id: 'a2', side: 'right'}]);
        side.revert!();
        expect(model.root).toEqual(original);
    });

    it('rejects the entire edit for invalid or protected members, cycles and unchanged positions', () => {
        const model = create();
        const before = snapshot(model.root);
        for (const ids of [[], ['c', 'missing'], ['a', 'r'], ['a1', 'd1']]) {
            expect(model.removeNodes(ids)).toBeUndefined();
            expect(model.moveNodes(ids, {parentId: 'b'})).toBeUndefined();
        }
        expect(model.removeNodes(['a1', 'd'])).toBeUndefined();
        expect(model.moveNodes(['a', 'b1'], {parentId: 'a1'})).toBeUndefined();
        expect(model.moveNodes(['a1', 'a2'], {parentId: 'a', index: 0})).toBeUndefined();
        expect(model.moveNodes(['a1', 'a3'], {parentId: 'a', index: 2})).toBeUndefined();
        expect(model.moveNodes(['a1', 'a3'], {parentId: 'd1'})).toBeUndefined();
        expect(model.root).toEqual(before);
    });
});

describe('Mindmap data', () => {
    it('updates progress on both sides of a move, including hidden tasks and undo', () => {
        const model = new MindmapModel({id: 'r', text: 'Root', children: [
            {id: 'a', text: 'A', taskState: 'done', collapsed: true, children: [
                {id: 'b', text: 'B', collapsed: true, children: [{id: 'c', text: 'C', taskState: 'todo'}]},
            ]},
            {id: 'd', text: 'D', children: [{id: 'e', text: 'E', taskState: 'done', readonly: true}]},
        ]});
        const counts = (id: string) => model.counts(model.nodes.get(id)!);
        const untouched = counts('d');
        expect(counts('r')).toEqual({descendants: 5, total: 3, done: 2});
        expect(counts('a')).toEqual({descendants: 2, total: 1, done: 0});
        const update = model.update('c', {taskState: 'done'})!;
        update.apply();
        expect(counts('r').done).toBe(3);
        expect(counts('d')).toBe(untouched);
        const move = model.move('b', {parentId: 'd'})!;
        move.apply();
        expect(counts('a')).toEqual({descendants: 0, total: 0, done: 0});
        expect(counts('d')).toEqual({descendants: 3, total: 2, done: 2});
        const clear = model.setTaskState(['a', 'c'], null)!;
        clear.apply();
        expect(counts('r')).toEqual({descendants: 5, total: 1, done: 1});
        clear.revert!();
        expect(counts('r').total).toBe(3);
        move.revert!();
        expect(counts('a').done).toBe(1);
        expect(counts('d')).toEqual(untouched);
        update.revert!();
        expect(counts('r')).toEqual({descendants: 5, total: 3, done: 2});
    });

    it('counts all descendants across nested folds, edits and their inverses', () => {
        const model = new MindmapModel({id: 'r', text: 'Root', children: [
            {id: 'a', text: 'A', collapsed: true, children: [
                {id: 'b', text: 'B', collapsed: true, children: [{id: 'c', text: 'C'}]},
                {id: 'd', text: 'D'},
            ]},
            {id: 'e', text: 'E'},
        ]});
        const counts = () => ['r', 'a', 'b', 'e'].map(id => model.countDescendants(model.nodes.get(id)!));
        const before = snapshot(model.root);
        expect(counts()).toEqual([5, 3, 1, 0]);
        const add = model.pasteText('b', 'Foo\n    Bar\nBaz')!;
        add.apply();
        expect(counts()).toEqual([8, 6, 4, 0]);
        const move = model.move('b', {parentId: 'e'})!;
        move.apply();
        expect(counts()).toEqual([8, 1, 4, 5]);
        const remove = model.remove('c')!;
        remove.apply();
        expect(counts()).toEqual([7, 1, 3, 4]);
        remove.revert!();
        expect(counts()).toEqual([8, 1, 4, 5]);
        move.revert!();
        expect(counts()).toEqual([8, 6, 4, 0]);
        add.revert!();
        expect(counts()).toEqual([5, 3, 1, 0]);
        expect(model.root).toEqual(before);
    });

    it('uses heading levels above indented Markdown lists and keeps adjacent sections separate', () => {
        const model = new MindmapModel({id: 'r', text: 'Root'});
        const text = [
            '# 新项目开发', '### 产品设计 ###', '- 原型设计', '  1. 线框图', '     + 首页', '  2) 高保真',
            '* 交互设计', '', '## 功能开发', '- 前端开发', '\t- [x] 测试', '- 后端开发', '# 总结',
        ].join('\r\n');
        const op = model.pasteText('r', text)!;
        expect(op.change.type).toBe('addMany');
        op.apply();
        expect(model.root.children).toMatchObject([
            {text: '新项目开发', children: [
                {text: '产品设计', children: [
                    {text: '原型设计', children: [{text: '线框图', children: [{text: '首页'}]}, {text: '高保真'}]},
                    {text: '交互设计'},
                ]},
                {text: '功能开发', children: [{text: '前端开发', children: [{text: '测试', taskState: 'done'}]}, {text: '后端开发'}]},
            ]},
            {text: '总结'},
        ]);
        op.revert!();
        expect(model.nodes.size).toBe(1);
    });

    it('leaves literal punctuation alone and recognizes a Markdown outline copied with its fence', () => {
        const model = new MindmapModel({id: 'r', text: 'Root'});
        const text = ['#123', '-12', '1.2.3', 'C#', '####### Title', '+', '---', '1)Title', '```sh', '# Comment', '- literal', '```'];
        model.pasteText('r', text.join('\n'))!.apply();
        expect(model.root.children!.map(node => node.text)).toEqual(text);
        const fenced = '\n```markdown\n## 发版\n- 准备\n  - 依赖\n```\n';
        expect(model.pasteText('r', fenced)!.change).toMatchObject({
            type: 'add', node: {text: '发版', children: [{text: '准备', children: [{text: '依赖'}]}]},
        });
    });

    it('pastes mixed indentation as one ordered forest and balances new branches against the existing tree', () => {
        const model = new MindmapModel({id: 'root', text: 'Root', children: [
            {text: 'A', side: 'right'}, {text: 'B', side: 'right'}, {text: 'C', side: 'right'},
        ]});
        const before = snapshot(model.root);
        const op = model.pasteText('root', '  产品设计  \r\n\t原型设计\r\n        页面\n    交互设计\n\n  技术开发\r      前端开发\r    后端开发\n  交付\n')!;
        expect(model.root).toEqual(before);
        expect(op.change.type).toBe('addMany');
        expect(reverseChange(op.change).type).toBe('removeMany');
        op.apply();
        const nodes = model.root.children!.slice(3);
        expect(nodes).toMatchObject([
            {text: '产品设计', side: 'left', children: [{text: '原型设计', children: [{text: '页面'}]}, {text: '交互设计'}]},
            {text: '技术开发', side: 'left', children: [{text: '前端开发'}, {text: '后端开发'}]},
            {text: '交付', side: 'left'},
        ]);
        expect(op.change).toMatchObject({parentId: 'root', index: 3, id: nodes[0].id, nodes});
        expect(model.nodes.size).toBe(12);
        expect(model.parents.get(nodes[0].children![1].id)).toBe(nodes[0]);
        op.revert!();
        expect(model.root).toEqual(before);
        expect(model.nodes.size).toBe(4);
        expect(model.parents.size).toBe(3);
        op.apply();
        expect(model.root.children!.slice(3)).toEqual(nodes);
    });

    it('handles one root, blank text, protected destinations and a thousand-line outline', () => {
        const model = new MindmapModel({text: 'Root', id: 'root', children: [{id: 'locked', text: 'Locked', readonly: true}]});
        expect(model.pasteText('root', ' \n \t\r\n')).toBeUndefined();
        expect(model.pasteText('locked', 'first\nsecond')).toBeUndefined();
        expect(model.pasteText('root', 'single\n  child')!.change).toMatchObject({type: 'add', node: {text: 'single', children: [{text: 'child'}]}});
        const op = model.pasteText('root', Array.from({length: 1000}, (_, i) => `${i % 10 ? '\t' : ''}Task ${i}`).join('\n'))!;
        op.apply();
        expect(model.root.children).toHaveLength(101);
        expect(model.nodes.size).toBe(1002);
        expect(model.root.children!.at(-1)!.children!.at(-1)!.text).toBe('Task 999');
        op.revert!();
        expect(model.nodes.size).toBe(2);
    });

    it('enumerates literal editable hits and keeps replacement strings verbatim', () => {
        const model = new MindmapModel({id: 'r', text: 'A.[1] 🧠 a.[1]', children: [
            {id: 'a', text: 'A.[1]', readonly: true}, {id: 'b', text: 'a.[1]'},
        ]});
        const offsets: number[] = [];
        const ids = model.findMatches(' a.[1] ', model.root, {offsets});
        expect(ids).toEqual(['r', 'r', 'b']);
        expect(offsets).toEqual([0, 9, 0]);
        const current = model.replaceTitles(['r'], 'A.[1]', '$&', offsets[1])!;
        expect(current.count).toBe(1);
        current.op.apply();
        expect(model.root.text).toBe('A.[1] 🧠 $&');
        current.op.revert();
        const all = model.replaceTitles([...ids, 'a'], 'a.[1]', '$1')!;
        expect(all.count).toBe(3);
        all.op.apply();
        expect(model.root.text).toBe('$1 🧠 $1');
        expect(model.nodes.get('a')!.text).toBe('A.[1]');
        expect(model.nodes.get('b')!.text).toBe('$1');
        expect(model.replaceTitles(ids, '$1', '$1')).toBeUndefined();
        expect(model.replaceTitles(ids, '  ', 'x')).toBeUndefined();
        all.op.revert();
        expect(model.root.text).toBe('A.[1] 🧠 a.[1]');
    });

    it('finds literal title substrings in the current tree order including hidden nodes', () => {
        const model = new MindmapModel({
            id: 'root', text: 'A.[1]', children: [
                {id: 'a', text: 'one', caption: 'a.[1]', collapsed: true, children: [{id: 'b', text: 'Task A.[1]'}]},
                {id: 'c', text: 'a.[1]'},
            ],
        });
        expect(model.findMatches('   ')).toEqual([]);
        expect(model.findMatches(' A.[1] ')).toEqual(['root', 'b', 'c']);
        model.move('c', {parentId: 'root', index: 0})!.apply();
        expect(model.findMatches('a.[1]')).toEqual(['root', 'c', 'b']);
    });

    it('round trips the entire ZUI 1 example including the hidden nodes', () => {
        const tree = new MindmapModel(project);
        expect(tree.nodes.size).toBe(23);
        expect(tree.root.children?.map(node => node.side)).toEqual(['left', 'left', 'right', 'right', 'right']);
        expect(tree.nodes.get('backlog')).toEqual({
            id: 'backlog', side: 'right', text: '后续迭代', collapsed: true,
            children: [{id: 'calendar', text: '日历视图'}, {id: 'batch-assign', text: '批量修改负责人'}],
        });
        expect(normalizeTree(snapshot(tree.root))).toEqual(tree.root);
        expect(project).not.toHaveProperty('id');
    });

    it('imports runtime exports without following ui references, preserving explicit colors and business data', () => {
        const color = {h: 150, s: 0.5, l: 0.2, a: 0.5};
        const input: MindmapNodeInput = {
            type: 'root', id: 0, text: 'project', children: [
                {text: 'B', index: 1, changed: 'add', deletions: []},
                {
                    text: 'A', index: 0, count: 0, subSide: 'left', color, collapesed: true, collapsed: false,
                    children: [{text: 'task', color, data: {state: ['draft']}, issue: 3}],
                },
            ],
        };
        input.ui = {node: input};
        const tree = normalizeTree(input);
        const branch = tree.children![0];
        expect(tree.id).toBe('0');
        expect(tree).not.toHaveProperty('ui');
        expect(branch).toMatchObject({text: 'A', side: 'left', collapsed: true, color: 'hsla(150, 50%, 20%, 0.5)'});
        expect(branch.children![0]).not.toHaveProperty('color');
        expect(branch.children![0]).toMatchObject({data: {state: ['draft']}, issue: 3});
        expect(tree.children![1]).not.toHaveProperty('changed');
        branch.children![0].color = branch.color;
        expect(normalizeTree(tree)).toEqual(tree);
        (branch.children![0].data!.state as string[]).push('edited');
        expect(input.children![1].children![0].data).toEqual({state: ['draft']});
    });

    it('checks explicit IDs, cycles and shared hidden descendants before import', () => {
        const child = {text: 'child', id: 1};
        const input: MindmapNodeInput = {text: 'A', children: [child, {text: 'B', collapsed: true, children: [{text: '', id: '1'}]}]};
        expect(() => normalizeTree(input)).toThrow('data.children[1].children[0]');
        input.children = [child, child];
        expect(() => normalizeTree(input)).toThrow('shared node');
        input.children = [input];
        expect(() => normalizeTree(input)).toThrow('cycle');
        expect(() => normalizeTree([] as unknown as MindmapNodeInput)).toThrow('data');
        expect(() => normalizeTree({text: 'bad', data: {id: BigInt(1)}})).toThrow('data.data');
        expect(() => normalizeTree({text: 'bad', color: {h: NaN, s: 0, l: 0}})).toThrow('data.color');
        const model = new MindmapModel({id: 'root', text: 'root'});
        expect(model.update('root', {data: {cycle: input}})).toBeUndefined();
        expect(model.update('root', {issue: BigInt(1)})).toBeUndefined();
    });

    it('prepares a move without changing the source, then updates both indices and direction', () => {
        const tree = new MindmapModel(project);
        const [left, , right] = tree.root.children!;
        const board = left.children![0];
        const op = tree.move(board.id, {parentId: right.id})!;
        expect(op.change).toMatchObject({type: 'move', from: {index: 0}, to: {index: 3}});
        expect(left.children).toHaveLength(2);
        op.apply();
        expect(left.children).toHaveLength(1);
        expect(right.children![3]).toBe(board);
        expect(tree.parents.get(board.id)).toBe(right);
        expect(tree.nodes.size).toBe(23);
        expect(tree.move(board.id, {parentId: board.children![0].id})).toBeUndefined();
        expect(tree.move(board.id, {parentId: right.id})).toBeUndefined();
        expect(tree.move(tree.root.id, {parentId: left.id})).toBeUndefined();
        tree.move(board.id, {parentId: tree.root.id, index: 0, side: 'left'})!.apply();
        expect(tree.root.children![0]).toBe(board);
        expect(board.side).toBe('left');
        tree.move(board.id, {parentId: left.id})!.apply();
        expect(board).not.toHaveProperty('side');
        expect(tree.root.children![0]).toBe(left);
    });

    it('guards readonly lists, protected subtrees, duplicate additions and structural patches', () => {
        const tree = new MindmapModel({id: 'root', text: 'R', children: [
            {id: 'p', text: 'P', children: [{id: 'a', text: 'A', readonly: true}, {id: 'b', text: 'B'}]},
            {id: 'q', text: 'Q', readonly: true, children: [{id: 'c', text: 'C'}]},
        ]});
        expect(tree.add('q', {text: 'x'})).toBeUndefined();
        expect(tree.add('p', {text: 'x', id: 'c'})).toBeUndefined();
        expect(tree.move('b', {parentId: 'q'})).toBeUndefined();
        expect(tree.move('c', {parentId: 'p'})).toBeUndefined();
        expect(tree.update('a', {text: 'x'})).toBeUndefined();
        expect(tree.update('p', {children: []})).toBeUndefined();
        expect(tree.remove('p')).toBeUndefined();
        expect(tree.remove('c')).toBeUndefined();
        tree.remove('b')!.apply();
        expect(tree.parents.has('b')).toBe(false);
        expect(tree.nodes.has('b')).toBe(false);
    });
});
