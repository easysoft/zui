import type {MindmapChange, MindmapNode, MindmapNodeInput, MindmapNodePatch, MindmapPosition, MindmapSide, MindmapToggle} from './types';

const reserved = new Set(['id', 'children', 'type', 'parent', 'count', 'index', 'order', 'ui', 'changed', 'deletions', 'subSide', 'side', 'collapesed', 'collapsed', '__proto__', 'constructor', 'prototype']);

export function snapshot<T>(value: T): T {
    return JSON.parse(JSON.stringify(value));
}

function fail(path: string, reason: string): never {
    throw new TypeError(`Mindmap: ${reason} at ${path}`);
}

function colorValue(color: MindmapNodeInput['color'], path: string): string | undefined {
    if (!color || typeof color === 'string') {
        return color || undefined;
    }
    if (typeof color !== 'object' || (color.a !== undefined && !Number.isFinite(color.a))) {
        fail(path, 'invalid color');
    }
    if ('h' in color && [color.h, color.s, color.l].every(Number.isFinite)) {
        return `hsla(${color.h}, ${color.s * 100}%, ${color.l * 100}%, ${color.a ?? 1})`;
    }
    if ('r' in color && [color.r, color.g, color.b].every(Number.isFinite)) {
        return `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a ?? 1})`;
    }
    fail(path, 'invalid color');
}

function branchBalance(children: MindmapNode[]) {
    return children.reduce((balance, child) => balance + (child.side === 'left' ? -1 : 1), 0);
}

export function nextSide(children: MindmapNode[]): MindmapSide {
    return branchBalance(children) > 0 ? 'left' : 'right';
}

/** Attach each non-empty line to the nearest preceding line with less indentation. */
function parseOutline(text: string) {
    type Topic = {text: string; children: Topic[]};
    const roots: Topic[] = [];
    const stack = [{indent: -1, children: roots}];
    for (const line of text.split(/\r\n?|\n/)) {
        const start = line.search(/\S/);
        if (start < 0) {
            continue;
        }
        let indent = 0;
        for (let i = 0; i < start; i++) {
            indent += line[i] === '\t' ? 4 - indent % 4 : 1;
        }
        while (stack.at(-1)!.indent >= indent) {
            stack.pop();
        }
        const children: Topic[] = [];
        stack.at(-1)!.children.push({text: line.trim(), children});
        stack.push({indent, children});
    }
    return roots;
}

let serial = 0;

/** Never traverse a ZUI 1 ui object. Its references may point back into the live DOM. */
export function normalizeTree(input: MindmapNodeInput, existing?: ReadonlyMap<string, MindmapNode>, level = 0): MindmapNode {
    const seen = new Set<MindmapNodeInput>();
    const ids = new Set<string>();
    let legacy = false;
    function validate(node: MindmapNodeInput, path: string) {
        if (!node || typeof node !== 'object' || Array.isArray(node) || typeof node.text !== 'string') {
            fail(path, 'expected a node with a text string');
        }
        if (seen.has(node)) {
            fail(path, 'cycle or shared node');
        }
        seen.add(node);
        if (node.id !== undefined) {
            const id = String(node.id);
            if (!id || (typeof node.id !== 'string' && !Number.isFinite(node.id)) || existing?.has(id) || ids.has(id)) {
                fail(path, `invalid or duplicate id "${id}"`);
            }
            ids.add(id);
        }
        legacy ||= node.type === 'root' || node.type === 'sub' || 'subSide' in node || 'collapesed' in node;
        if (node.children !== undefined) {
            if (!Array.isArray(node.children)) {
                fail(path, 'expected children array');
            }
            node.children.forEach((child, index) => validate(child, `${path}.children[${index}]`));
        }
    }
    validate(input, 'data');

    function convert(source: MindmapNodeInput, depth: number, path: string, parentColor?: string): MindmapNode {
        let id = source.id?.toString();
        if (!id) {
            do {
                id = `mm-${++serial}`;
            } while (ids.has(id) || existing?.has(id));
        }
        const node: MindmapNode = {id, text: source.text};
        for (const [key, value] of Object.entries(source)) {
            if (reserved.has(key) || key === 'color' || key === 'text' || value === undefined || typeof value === 'function') {
                continue;
            }
            try {
                node[key] = typeof value === 'string' || typeof value === 'boolean' ? value : snapshot(value);
            } catch {
                fail(`${path}.${key}`, 'expected serializable data');
            }
        }
        const color = colorValue(source.color, `${path}.color`);
        if (color && !(legacy && depth > 1 && color === parentColor)) {
            node.color = color;
        }
        const side = source.side ?? source.subSide;
        if (depth === 1 && (side === 'left' || side === 'right')) {
            node.side = side;
        }
        if (source.children?.length) {
            const children = [...source.children];
            if (legacy && children.every(child => Number.isInteger(child.index) && child.index! >= 0)) {
                children.sort((a, b) => a.index! - b.index!);
            }
            const collapsed = source.collapesed ?? source.collapsed;
            if (depth && collapsed !== undefined) {
                node.collapsed = !!collapsed;
            }
            node.children = [];
            let balance = 0;
            for (const [i, child] of children.entries()) {
                const result = convert(child, depth + 1, `${path}.children[${i}]`, color ?? parentColor);
                if (!depth) {
                    result.side ??= balance > 0 ? 'left' : 'right';
                    balance += result.side === 'right' ? 1 : -1;
                }
                node.children.push(result);
            }
        }
        return node;
    }
    return convert(input, level, 'data');
}

export interface Mutation {
    change: MindmapChange;
    expand?: MindmapNode;
    temporary?: MindmapToggle[];
    apply: () => void;
    /** Introducing readonly nodes establishes a new history boundary. */
    revert?: () => void;
}

export function reverseChange(change: MindmapChange): MindmapChange {
    switch (change.type) {
        case 'add': return {...change, type: 'remove'};
        case 'remove': return {...change, type: 'add'};
        case 'addMany': return {...change, type: 'removeMany'};
        case 'removeMany': return {...change, type: 'addMany'};
        case 'update': return {...change, previous: change.patch, patch: change.previous};
        case 'move': return {...change, from: change.to, to: change.from};
        case 'toggle': return {...change, collapsed: !change.collapsed};
        case 'toggleMany': return {...change, toggles: change.toggles.map(({id, collapsed}) => ({id, collapsed: !collapsed}))};
    }
}

function patchNode(node: MindmapNode, fields: MindmapNodePatch) {
    for (const [key, value] of Object.entries(fields)) {
        if (value === undefined) {
            delete node[key];
        } else {
            node[key] = value;
        }
    }
}

export function isProtected(node: MindmapNode): boolean {
    return !!node.readonly || !!node.children?.some(isProtected);
}

function walk(node: MindmapNode, visit: (child: MindmapNode, parent?: MindmapNode) => void, parent?: MindmapNode) {
    visit(node, parent);
    node.children?.forEach(child => walk(child, visit, node));
}

function detach(parent: MindmapNode, index: number) {
    parent.children!.splice(index, 1);
    if (!parent.children!.length) {
        delete parent.children;
        delete parent.collapsed;
    }
}

/** Commands prepare one mutation. No node or index changes until its guard has passed. */
export class MindmapModel {
    readonly root: MindmapNode;
    readonly nodes = new Map<string, MindmapNode>();
    readonly parents = new Map<string, MindmapNode>();
    private _counts = new WeakMap<MindmapNode, number>();

    constructor(input: MindmapNodeInput) {
        this.root = normalizeTree(input);
        this._index(this.root);
    }

    /** One detached tree for all custom renderers, including shared child references. */
    snapshotNodes() {
        const nodes = new Map<string, MindmapNode>();
        walk(snapshot(this.root), node => nodes.set(node.id, node));
        return nodes;
    }

    /** The node index retains insertion order after moves. Search in current tree order instead. */
    findTitles(query: string, root = this.root) {
        const text = query.trim().toLowerCase();
        const ids: string[] = [];
        if (text) {
            walk(root, (node) => {
                if (node.text.toLowerCase().includes(text)) {
                    ids.push(node.id);
                }
            });
        }
        return ids;
    }

    private _index(node: MindmapNode, parent?: MindmapNode) {
        walk(node, (child, owner) => {
            this.nodes.set(child.id, child);
            if (owner) {
                this.parents.set(child.id, owner);
            }
        }, parent);
    }

    /** Count the entire hidden branch once, independent of its nested folds. */
    countDescendants(node: MindmapNode): number {
        let count = this._counts.get(node);
        if (count === undefined) {
            count = node.children?.reduce((total, child) => total + 1 + this.countDescendants(child), 0) ?? 0;
            this._counts.set(node, count);
        }
        return count;
    }

    private _invalidateCounts(node: MindmapNode | undefined) {
        while (node) {
            this._counts.delete(node);
            node = this.parents.get(node.id);
        }
    }

    private _insert(parent: MindmapNode, index: number, node: MindmapNode) {
        this._invalidateCounts(parent);
        (parent.children ??= []).splice(index, 0, node);
        this._index(node, parent);
    }

    private _remove(parent: MindmapNode, index: number, node: MindmapNode) {
        this._invalidateCounts(parent);
        detach(parent, index);
        walk(node, (child) => {
            this.nodes.delete(child.id);
            this.parents.delete(child.id);
        });
    }

    contains(id: string, target?: string | null): boolean {
        while (target) {
            if (target === id) {
                return true;
            }
            target = this.parents.get(target)?.id;
        }
        return false;
    }

    add(parentId: string, input: MindmapNodeInput, index?: number): Mutation | undefined {
        const parent = this.nodes.get(parentId);
        if (!parent || parent.readonly) {
            return;
        }
        const siblings = parent.children ?? [];
        index ??= siblings.length;
        if (!Number.isInteger(index) || index < 0 || index > siblings.length) {
            return;
        }
        let node: MindmapNode;
        try {
            node = normalizeTree(input, this.nodes, parent === this.root ? 1 : 2);
        } catch {
            return;
        }
        if (parent === this.root) {
            node.side ??= nextSide(siblings);
        }
        return {
            change: {type: 'add', id: node.id, parentId, index, node: snapshot(node)},
            expand: parent.collapsed ? parent : undefined,
            apply: () => this._insert(parent, index, node),
            revert: isProtected(node) ? undefined : () => this._remove(parent, index, node),
        };
    }

    pasteText(parentId: string, text: string): Mutation | undefined {
        const parent = this.nodes.get(parentId);
        if (!parent || parent.readonly) {
            return;
        }
        const input = parseOutline(text);
        if (input.length < 2) {
            return input.length ? this.add(parentId, input[0]) : undefined;
        }
        let nodes: MindmapNode[];
        try {
            // Normalize the whole forest together, without assigning sides before the destination is known.
            nodes = normalizeTree({text: '', children: input}, this.nodes, 1).children!;
        } catch {
            return;
        }
        const siblings = parent.children ?? [];
        const index = siblings.length;
        if (parent === this.root) {
            let balance = branchBalance(siblings);
            for (const node of nodes) {
                node.side = balance > 0 ? 'left' : 'right';
                balance += node.side === 'left' ? -1 : 1;
            }
        }
        return {
            change: {type: 'addMany', id: nodes[0].id, parentId, index, nodes: snapshot(nodes)},
            expand: parent.collapsed ? parent : undefined,
            apply: () => nodes.forEach((node, i) => this._insert(parent, index + i, node)),
            revert: () => {
                for (let i = nodes.length - 1; i >= 0; i--) {
                    this._remove(parent, index + i, nodes[i]);
                }
            },
        };
    }

    update(id: string, fields: MindmapNodePatch): Mutation | undefined {
        const node = this.nodes.get(id);
        if (!node || node.readonly || !fields || (fields.text !== undefined && typeof fields.text !== 'string')) {
            return;
        }
        const previous: MindmapNodePatch = {};
        const patch: MindmapNodePatch = {};
        for (const [key, value] of Object.entries(fields)) {
            if (reserved.has(key) || (key === 'text' && value === undefined)
                || (value !== undefined && ['caption', 'className', 'color'].includes(key) && typeof value !== 'string')
                || (key === 'readonly' && value !== undefined && typeof value !== 'boolean')) {
                return;
            }
            try {
                if (node[key] !== value && JSON.stringify(node[key]) !== JSON.stringify(value)) {
                    previous[key] = node[key];
                    patch[key] = value === undefined ? undefined : snapshot(value);
                }
            } catch {
                return;
            }
        }
        if (Object.keys(patch).length) {
            return {
                change: {type: 'update', id, previous, patch},
                apply: () => patchNode(node, patch),
                revert: patch.readonly ? undefined : () => patchNode(node, previous),
            };
        }
    }

    remove(id: string): Mutation | undefined {
        const parent = this.parents.get(id);
        const node = this.nodes.get(id);
        if (!parent || parent.readonly || !node || isProtected(node)) {
            return;
        }
        const index = parent.children!.indexOf(node);
        const {collapsed} = parent;
        return {
            change: {type: 'remove', id, parentId: parent.id, index, node: snapshot(node)},
            apply: () => this._remove(parent, index, node),
            revert: () => {
                this._insert(parent, index, node);
                patchNode(parent, {collapsed});
            },
        };
    }

    toggle(node: MindmapNode, collapsed: boolean): Mutation {
        const previous = node.collapsed;
        return {
            change: {type: 'toggle', id: node.id, collapsed},
            apply: () => {node.collapsed = collapsed;},
            revert: () => patchNode(node, {collapsed: previous}),
        };
    }

    /** A depth limit leaves folds below the boundary alone. Collapse all also folds hidden branches. */
    levels(root: MindmapNode, level: number | 'expand' | 'collapse', readonly: boolean, overrides: ReadonlyMap<string, boolean>): Mutation | undefined {
        const toggles: MindmapToggle[] = [];
        const temporary: MindmapToggle[] = [];
        const previous: (boolean | undefined)[] = [];
        const visit = (node: MindmapNode, depth: number) => {
            if (!node.children?.length) {
                return;
            }
            const collapsed = level === 'collapse' || level === depth;
            if ((overrides.get(node.id) ?? !!node.collapsed) !== collapsed) {
                const toggle = {id: node.id, collapsed};
                if (readonly || node.readonly) {
                    temporary.push(toggle);
                } else {
                    toggles.push(toggle);
                    previous.push(node.collapsed);
                }
            }
            if (depth !== level) {
                node.children.forEach(child => visit(child, depth + 1));
            }
        };
        root.children?.forEach(child => visit(child, 1));
        if (!toggles.length && !temporary.length) {
            return;
        }
        return {
            change: {type: 'toggleMany', id: root.id, toggles},
            temporary,
            apply: () => toggles.forEach(({id, collapsed}) => {this.nodes.get(id)!.collapsed = collapsed;}),
            revert: () => toggles.forEach(({id}, i) => patchNode(this.nodes.get(id)!, {collapsed: previous[i]})),
        };
    }

    move(id: string, position: MindmapPosition): Mutation | undefined {
        const node = this.nodes.get(id);
        const parent = this.parents.get(id);
        const target = this.nodes.get(position?.parentId);
        if (!node || node.readonly || !parent || parent.readonly || !target || target.readonly || this.contains(id, target.id)) {
            return;
        }
        const from = {parentId: parent.id, index: parent.children!.indexOf(node), side: node.side};
        const length = (target.children?.length ?? 0) - Number(parent === target);
        const index = position.index ?? length;
        let side = position.side;
        if (side && (target !== this.root || (side !== 'left' && side !== 'right'))) {
            return;
        }
        if (target === this.root) {
            side ??= node.side ?? nextSide(target.children ?? []);
        }
        if (!Number.isInteger(index) || index < 0 || index > length || (parent === target && index === from.index && side === from.side)) {
            return;
        }
        const {collapsed} = parent;
        const place = (source: MindmapNode, at: number, dest: MindmapNode, to: number, direction?: MindmapSide) => {
            if (source !== dest) {
                this._invalidateCounts(source);
                this._invalidateCounts(dest);
            }
            detach(source, at);
            (dest.children ??= []).splice(to, 0, node);
            this.parents.set(id, dest);
            patchNode(node, {side: direction});
        };
        return {
            change: {type: 'move', id, from, to: {parentId: target.id, index, side}},
            expand: target.collapsed ? target : undefined,
            apply: () => place(parent, from.index, target, index, side),
            revert: () => {
                place(target, index, parent, from.index, from.side);
                patchNode(parent, {collapsed});
            },
        };
    }
}
