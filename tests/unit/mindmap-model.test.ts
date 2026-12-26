import {describe, expect, it} from 'vitest';
import {MindmapModel, normalizeTree, snapshot} from '../../lib/mindmap/src/model';
import {project} from '../../lib/mindmap/example-data';
import type {MindmapNodeInput} from '../../lib/mindmap/src/types';

describe('Mindmap data', () => {
    it('finds literal title substrings in the current tree order including hidden nodes', () => {
        const model = new MindmapModel({
            id: 'root', text: 'A.[1]', children: [
                {id: 'a', text: 'one', caption: 'a.[1]', collapsed: true, children: [{id: 'b', text: 'Task A.[1]'}]},
                {id: 'c', text: 'a.[1]'},
            ],
        });
        expect(model.findTitles('   ')).toEqual([]);
        expect(model.findTitles(' A.[1] ')).toEqual(['root', 'b', 'c']);
        model.move('c', {parentId: 'root', index: 0})!.apply();
        expect(model.findTitles('a.[1]')).toEqual(['root', 'c', 'b']);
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
