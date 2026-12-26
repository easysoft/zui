import {expect, it} from 'vitest';
import {connectionPath, dropIndex, layoutMindmap, previewOrder} from '../../lib/mindmap/src/layout';
import {MindmapModel, normalizeTree} from '../../lib/mindmap/src/model';
import {largeProject, project} from '../../lib/mindmap/example-data';

it('keeps the moving edge on facing borders when a branch crosses its parent', () => {
    const parent = {x: 10, y: 20, width: 80, height: 40};
    const child = {x: 130, y: 60, width: 40, height: 20};
    expect(connectionPath(parent, child, 20, 30)).toBe('M50,20 C90,20 90,90 130,90');
    expect(connectionPath(parent, child, -90, 0)).toBe('M30,40v10');
    expect(connectionPath(parent, child, -120, -100)).toBe('M10,0v-30');
    expect(connectionPath(parent, child, -240, 0)).toBe('M-30,20 C-60,20 -60,60 -90,60');
});

it('reserves whole subtrees and custom gaps at exactly the centers used after a reorder', () => {
    const root = normalizeTree({text: 'Root', children: [
        {id: 'a', text: 'A', side: 'left'},
        {id: 'b', text: 'B', side: 'right', children: [
            {id: 'c', text: 'C'}, {id: 'd', text: 'D'}, {id: 'e', text: 'E'},
        ]},
        {id: 'f', text: 'F', side: 'left', collapsed: true, children: [{text: 'hidden'}]},
        {id: 'g', text: 'G', side: 'right'},
    ]});
    const sizes = new Map([['a', {width: 95, height: 96}], ['d', {width: 110, height: 70}]]);
    const measure = () => layoutMindmap(root, sizes, new Map(), 72, 26);
    for (const [id, parentId, index, side] of [['d', 'b', 0, 'right'], ['b', root.id, 1, 'left']] as const) {
        const {items, gap} = measure();
        const parent = items.get(parentId)!;
        const source = items.get(id)!;
        const before = structuredClone(root);
        const positions = previewOrder(parent, new Set([source]), index, side, gap);
        expect(root).toEqual(before);
        const siblings = parent.node.children!;
        expect(dropIndex(items, siblings, id, side, positions.get(source)!, positions)).toBe(index);
        siblings.splice(siblings.indexOf(source.node), 1);
        siblings.splice(index, 0, source.node);
        if (!parent.depth) {
            source.node.side = side;
        }
        const committed = measure();
        for (const child of parent.children) {
            expect(positions.get(child)).toBe(committed.items.get(child.node.id)!.y);
        }
    }
});

it('matches a group drop across the center with uneven, interleaved branches', () => {
    const model = new MindmapModel({text: 'Root', id: 'r', children: [
        {id: 'a', text: 'A', side: 'left', children: [{text: 'X'}, {text: 'Y'}]},
        {id: 'b', text: 'B', side: 'right'},
        {id: 'c', text: 'C', side: 'left'},
        {id: 'd', text: 'D', side: 'right'},
        {id: 'e', text: 'E', side: 'left'},
    ]});
    const measure = () => layoutMindmap(model.root, new Map(), new Map());
    const {items, gap} = measure();
    const ids = new Set(['a', 'c']);
    const sources = new Set([...ids].map(id => items.get(id)!));
    const index = dropIndex(items, model.root.children!, 'c', 'right', 0, undefined, ids);
    expect(index).toBe(1);
    const positions = previewOrder(items.get('r')!, sources, index, 'right', gap);
    model.moveNodes(['c', 'a'], {parentId: 'r', index, side: 'right'})!.apply();
    const committed = measure();
    expect(model.root.children!.map(child => child.id)).toEqual(['b', 'a', 'c', 'd', 'e']);
    for (const [child, y] of positions) {
        expect(committed.items.get(child.node.id)!.y).toBe(y);
    }
});

it('projects both ancestor paths when inserting existing branches under a different parent', () => {
    const model = new MindmapModel(project);
    const sizes = new Map([...model.nodes.values()].map((n, i) => [n.id, {width: 76 + i * 4, height: 29 + i % 3 * 10}]));
    const measure = () => layoutMindmap(model.root, sizes, new Map(), 30, 6);
    const {center, items, gap} = measure();
    const [design, research, development] = center.children;
    const moving = new Set([design.children[0], research.children[1]]);
    const positions = previewOrder(development, moving, 1, 'right', gap, center);
    expect(positions.get(development.children[0])).not.toBe(development.children[0].y);
    expect(positions.get(design)).not.toBe(design.y);
    expect(model.nodes.size).toBe(23);
    const ids = [...moving].map(item => item.node.id);
    const change = model.moveNodes(ids, {parentId: development.node.id, index: 1})!;
    change.apply();
    const committed = measure();
    for (const [item, y] of positions) {
        expect(committed.items.get(item.node.id)!.y).toBe(y);
    }
    change.revert!();
    expect(measure().items).toEqual(items);
});

it('lays out each side independently and excludes hidden descendants', () => {
    const root = normalizeTree(project);
    const {items} = layoutMindmap(root, new Map(), new Map());
    expect(items.size).toBe(21);
    expect([...items.values()].filter(item => item.path)).toHaveLength(20);
    expect(items.get(root.id)).toMatchObject({x: 0, y: 0});
    for (const item of items.values()) {
        if (item.depth) {
            expect(Math.sign(item.x)).toBe(item.side === 'left' ? -1 : 1);
        }
    }
    const expanded = layoutMindmap(root, new Map(), new Map([['backlog', false]]));
    expect(expanded.items.size).toBe(23);
    expect(expanded.items.get(root.children![0].id)!.y).toBe(items.get(root.children![0].id)!.y);
    expect(layoutMindmap(normalizeTree(largeProject()), new Map(), new Map()).items.size).toBe(1000);
    expect(layoutMindmap(normalizeTree(largeProject(true)), new Map(), new Map()).items.size).toBe(10);
});

it('reserves the greater of parent height and child span and respects insertion order on each side', () => {
    const root = normalizeTree({text: 'r', children: [
        {text: 'A', id: 'a', side: 'right', children: [{text: 'child', id: 'c'}]},
        {text: 'B', id: 'b', side: 'left'},
        {text: 'D', id: 'd', side: 'right'},
    ]});
    const {items, bounds} = layoutMindmap(root, new Map([['a', {width: 90, height: 180}], ['d', {width: 500, height: 40}]]), new Map(), 40, 10);
    expect(bounds.height).toBe(230);
    expect(items.get('a')!.y + 90 + 10).toBe(items.get('d')!.y - 20);
    expect(items.get('c')!.y).toBe(items.get('a')!.y);
    expect(items.get('b')!.y).toBe(0);
    expect(bounds.x + bounds.width).toBe(580);
    expect(dropIndex(items, root.children!, 'b', 'right', 0)).toBe(1);
    expect(dropIndex(items, root.children!, 'd', 'right', -150)).toBe(0);
    expect(dropIndex(items, root.children!, 'a', 'right', 300)).toBe(2);
    expect(dropIndex(items, root.children!, 'a', 'right', items.get('a')!.y)).toBe(0);
    expect(dropIndex(items, root.children!, 'b', 'left', 0)).toBe(1);
    expect(dropIndex(items, root.children!, 'd', 'right', items.get('d')!.y)).toBe(2);
    expect(layoutMindmap({id: 'r', text: 'root'}, new Map(), new Map()).items.size).toBe(1);
});
