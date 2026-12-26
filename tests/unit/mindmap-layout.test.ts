import {expect, it} from 'vitest';
import {balanceSides, connectionPath, dropIndex, layoutMindmap, previewOrder, siblingGap} from '../../lib/mindmap/src/layout';
import {MindmapModel, normalizeTree} from '../../lib/mindmap/src/model';
import {largeProject, project} from '../../lib/mindmap/example-data';

it('finds neighboring siblings by displayed side and centers the hint between measured titles', () => {
    const root = normalizeTree({text: 'Root', children: [
        {id: 'a', text: 'A\nTitle', side: 'left', readonly: true},
        {id: 'b', text: 'B', side: 'right'},
        {id: 'c', text: 'C', side: 'left'},
        {id: 'd', text: 'D', side: 'right'},
    ]});
    const sizes = new Map([['a', {width: 120, height: 64}]]);
    const layout = layoutMindmap(root, sizes, new Map(), 36, 6);
    expect(siblingGap(layout, {x: -126, y: 16})).toMatchObject({
        above: {id: 'a'}, below: {id: 'c'}, x: -126, y: 16, width: 100, height: 6,
    });
    expect(siblingGap(layout, {x: 116, y: 0})).toMatchObject({above: {id: 'b'}, below: {id: 'd'}});
    expect(siblingGap(layout, {x: -126, y: 12})).toBeUndefined();
    expect(siblingGap(layout, {x: 0, y: 0})).toBeUndefined();
    const right = layoutMindmap(root, sizes, new Map(), 36, 6, undefined, 'right');
    expect(siblingGap(right, {x: 116, y: 16})).toMatchObject({above: {id: 'b'}, below: {id: 'c'}});
});

it('skips gaps across parents, inside folded or locked branches, and between touching nodes', () => {
    const root = normalizeTree({text: 'Root', children: [
        {id: 'a', text: 'A', side: 'right', children: [{id: '1', text: '1'}, {id: '2', text: '2'}]},
        {id: 'b', text: 'B', side: 'right', readonly: true, children: [{text: '3'}, {text: '4'}]},
    ]});
    const layout = layoutMindmap(root, new Map(), new Map());
    expect(siblingGap(layout, {x: 280, y: -40})).toMatchObject({above: {id: '1'}, below: {id: '2'}});
    expect(siblingGap(layout, {x: 280, y: 0})).toBeUndefined();
    expect(siblingGap(layout, {x: 280, y: 40})).toBeUndefined();
    const folded = layoutMindmap(root, new Map(), new Map([['a', true]]));
    expect(siblingGap(folded, {x: 280, y: folded.items.get('a')!.y})).toBeUndefined();
    const touching = layoutMindmap(root, new Map(), new Map(), 60, 0);
    expect(siblingGap(touching, {x: 280, y: touching.items.get('a')!.y})).toBeUndefined();
});

it('balances visible spans with custom spacing, changing only one side and preserving the original tree order', () => {
    const model = new MindmapModel({id: 'r', text: 'Root', children: [
        {id: 'a', side: 'left', text: 'A', children: [{text: '1'}, {text: '2'}, {text: '3'}]},
        {id: 'b', side: 'right', text: 'B'},
        {id: 'c', side: 'right', text: 'C'},
        {id: 'd', side: 'right', text: 'D', data: {id: 123}},
    ]});
    const temporary = new Map<string, boolean>();
    const plan = () => balanceSides(layoutMindmap(model.root, new Map(), temporary, 50, 6.5));
    expect(plan().size).toBe(0);
    temporary.set('a', true);
    const original = structuredClone(model.root);
    const move = model.flipSides(plan())!;
    expect(model.root).toEqual(original);
    expect(move.change).toEqual({
        type: 'move', id: 'd',
        from: {parentId: 'r', index: 3, side: 'right'}, to: {parentId: 'r', index: 3, side: 'left'},
    });
    move.apply();
    expect(model.root.children![3]).toMatchObject({id: 'd', side: 'left', data: {id: 123}});
    expect(plan().size).toBe(0);
    move.revert!();
    expect(model.root).toEqual(original);
});

it('swaps branches of different heights when a single transfer would increase the imbalance', () => {
    const model = new MindmapModel({id: 'r', text: 'Root', children: [
        {id: 'a', text: 'A', side: 'left', readonly: true}, {id: 'b', text: 'B', side: 'left'},
        {id: 'c', text: 'C', side: 'right'}, {id: 'd', text: 'D', side: 'right'},
    ]});
    const children = model.root.children!;
    const original = structuredClone(model.root);
    const sizes = new Map(children.map(({id}, i) => [id, {width: 60, height: [100, 80, 70, 50][i]}]));
    const plan = () => balanceSides(layoutMindmap(model.root, sizes, new Map()));
    expect([...plan()].map(node => node.id).sort()).toEqual(['b', 'd']);
    expect(model.flipSides(new Set([children[0], children[1]]))).toBeUndefined();
    expect(model.flipSides(new Set([model.root]))).toBeUndefined();
    const op = model.flipSides(plan())!;
    expect(op.change).toMatchObject({type: 'batch', id: 'b', changes: [
        {id: 'b', from: {index: 1, side: 'left'}, to: {index: 1, side: 'right'}},
        {id: 'd', from: {index: 3, side: 'right'}, to: {index: 3, side: 'left'}},
    ]});
    op.apply();
    expect(children.map(node => node.side)).toEqual(['left', 'right', 'right', 'left']);
    expect(model.flipSides(plan())).toBeUndefined();
    op.revert!();
    expect(model.root).toEqual(original);
    op.apply();
    expect(children.map(node => node.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(plan().size).toBe(0);
});

it('balances a thousand equal branches deterministically without touching pinned branches', () => {
    const model = new MindmapModel({text: 'Root', children: Array.from({length: 1000}, (_, index) => ({
        text: String(index), side: 'right', readonly: index === 999,
    }))});
    const plan = () => balanceSides(layoutMindmap(model.root, new Map(), new Map()));
    const changes = plan();
    expect(changes.size).toBe(500);
    expect(changes.has(model.root.children![0])).toBe(false);
    expect(changes.has(model.root.children![999])).toBe(false);
    const op = model.flipSides(changes)!;
    op.apply();
    expect(plan().size).toBe(0);
    op.revert!();
    expect(model.root.children!.every(node => node.side === 'right')).toBe(true);
});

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
