import {readTag, readTags} from './tags';
import {parseOutline} from './markdown';

import type {MindmapBranchChange, MindmapChange, MindmapNode, MindmapNodeInput, MindmapNodePatch, MindmapPosition, MindmapSide, MindmapTag, MindmapTagInput, MindmapTaskPriority, MindmapTaskProgress, MindmapTaskState, MindmapToggle} from './types';

type BranchCounts = MindmapTaskProgress & {descendants: number};
type NodeUpdate = Extract<MindmapBranchChange, {type: 'update'}>;

export interface NodeReference {
    source: MindmapNode;
    target: string;
}

export interface NoteHit {
    text: string;
    start: number;
    end: number;
}

interface SearchFields {
    include?: (node: MindmapNode) => boolean;
    offsets?: number[];
    notes?: Map<string, NoteHit>;
}

export function isTaskPriority(value: unknown): value is MindmapTaskPriority {
    return value === 'high' || value === 'medium' || value === 'low';
}

function isTaskState(value: unknown): value is MindmapTaskState {
    return value === 'todo' || value === 'done';
}

/** Only a complete web address qualifies for the paste shortcut or an active anchor. */
export function isWebLink(value: unknown): value is string {
    if (typeof value !== 'string' || !/^https?:\/\/[^/\\?#\s]/i.test(value) || /[\s\\]/.test(value)) {
        return false;
    }
    try {
        const url = new URL(value);
        return !!url.hostname && !url.username && !url.password;
    } catch {
        return false;
    }
}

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

/** Unlike a pasted outline, title lines all belong to the same level. */
export function titleLines(text: string) {
    return text.split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean);
}

let serial = 0;

export function nextNodeId(existing?: ReadonlyMap<string, MindmapNode>, reservedIds?: ReadonlySet<string>) {
    let id: string;
    do {
        id = `mm-${++serial}`;
    } while (reservedIds?.has(id) || existing?.has(id));
    return id;
}

/** Never traverse a ZUI 1 ui object. Its references may point back into the live DOM. */
export function normalizeTree(input: MindmapNodeInput, existing?: ReadonlyMap<string, MindmapNode>, level = 0): MindmapNode {
    const seen = new Set<MindmapNodeInput>();
    const ids = new Set<string>();
    let legacy = false;
    let catalog: Map<string, MindmapTag> | undefined;
    function validate(node: MindmapNodeInput, path: string) {
        if (!node || typeof node !== 'object' || Array.isArray(node) || typeof node.text !== 'string') {
            fail(path, 'expected a node with a text string');
        }
        if (node.taskState !== undefined && !isTaskState(node.taskState)) {
            fail(path, 'invalid task state');
        }
        if (node.priority !== undefined && (!node.taskState || !isTaskPriority(node.priority))) {
            fail(path, 'expected high, medium or low priority on a task');
        }
        if (node.bookmarked !== undefined && typeof node.bookmarked !== 'boolean') {
            fail(path, 'expected bookmarked to be a boolean');
        }
        if (node.note !== undefined && typeof node.note !== 'string') {
            fail(path, 'expected a note string');
        }
        if (node.link !== undefined && !isWebLink(node.link)) {
            fail(path, 'expected an HTTP or HTTPS link');
        }
        if (node.references !== undefined && (!Array.isArray(node.references) || node.references.some(id => !(typeof id === 'string' && id) && !Number.isFinite(id)))) {
            fail(path, 'expected an array of reference IDs');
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
        const id = source.id?.toString() ?? nextNodeId(existing, ids);
        const node: MindmapNode = {id, text: source.text};
        for (const [key, value] of Object.entries(source)) {
            if (reserved.has(key) || key === 'color' || key === 'text' || value === undefined || typeof value === 'function') {
                continue;
            }
            if (key === 'tags') {
                catalog ??= tagCatalog(existing?.values() ?? []);
                const tags = readTags(source.tags!, catalog);
                if (!tags) {
                    fail(path, 'expected tag names or tags with hexadecimal colors');
                }
                if (tags.length) {
                    node.tags = tags;
                }
                continue;
            }
            if (key === 'references') {
                const targets = new Set(source.references!.map(String));
                targets.delete(id);
                if (targets.size) {
                    node.references = [...targets];
                }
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
    animate?: boolean;
    renameTag?: {from: string; to: string};
    expand?: MindmapNode[];
    temporary?: MindmapToggle[];
    apply: () => void;
    /** Introducing readonly nodes establishes a new history boundary. */
    revert?: () => void;
}

function searchPattern(query: string) {
    const text = query.trim();
    return text ? new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu') : undefined;
}

function groupChanges(changes: MindmapBranchChange[]): MindmapChange {
    return changes.length === 1 ? changes[0] : {type: 'batch', id: changes[0].id, changes};
}

function reverseBranch(change: MindmapBranchChange): MindmapBranchChange {
    if (change.type === 'update') {
        return {...change, previous: change.patch, patch: change.previous};
    }
    return change.type === 'move'
        ? {...change, from: change.to, to: change.from}
        : {...change, type: change.type === 'add' ? 'remove' : 'add'};
}

export function reverseChange(change: MindmapChange): MindmapChange {
    switch (change.type) {
        case 'add':
        case 'remove':
        case 'update':
        case 'move': return reverseBranch(change);
        case 'replace': return {...change, id: change.previous.id, previous: change.node, node: change.previous};
        case 'batch': return {...change, changes: change.changes.map(reverseBranch)};
        case 'addMany': return {...change, type: 'removeMany'};
        case 'removeMany': return {...change, type: 'addMany'};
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

function tagCatalog(nodes: Iterable<MindmapNode>) {
    const catalog = new Map<string, MindmapTag>();
    for (const node of nodes) {
        node.tags?.forEach(tag => catalog.set(tag.name, tag));
    }
    return catalog;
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
    private _counts = new WeakMap<MindmapNode, BranchCounts>();
    private _tags?: Map<string, MindmapTag>;
    private _backlinks = new Map<string, Set<string>>();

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

    findBookmarks(root = this.root, include?: (node: MindmapNode) => boolean) {
        const ids: string[] = [];
        walk(root, (node) => {
            if (node.bookmarked && (!include || include(node))) {
                ids.push(node.id);
            }
        });
        return ids;
    }

    /** References are independent of folds, task filters and the current focus. */
    referenceTargets(source: MindmapNode) {
        const excluded = new Set(source.references);
        excluded.add(source.id);
        const ids: string[] = [];
        walk(this.root, (node) => {
            if (!excluded.has(node.id)) {
                ids.push(node.id);
            }
        });
        return ids;
    }

    /** Missing targets stay indexed so undo and re-import can restore the original links. */
    brokenReferences() {
        const broken: NodeReference[] = [];
        for (const [target, sources] of this._backlinks) {
            if (!this.nodes.has(target)) {
                sources.forEach(id => broken.push({source: this.nodes.get(id)!, target}));
            }
        }
        return broken;
    }

    /** Removal snapshots omit promoted children. Only surviving sources can lose a target. */
    removalImpact(change: MindmapChange) {
        const affected: NodeReference[] = [];
        if (!this._backlinks.size) {
            return affected;
        }
        const removed = new Set<string>();
        for (const part of change.type === 'batch' ? change.changes : [change]) {
            if (part.type === 'remove') {
                walk(part.node, node => removed.add(node.id));
            }
        }
        for (const target of removed) {
            this._backlinks.get(target)?.forEach((id) => {
                if (!removed.has(id)) {
                    affected.push({source: this.nodes.get(id)!, target});
                }
            });
        }
        return affected;
    }

    backlinkCount(id: string) {
        return this._backlinks.get(id)?.size ?? 0;
    }

    /** Resolve tree order only when the list is opened, never for each rendered badge. */
    getBacklinks(id: string) {
        const sources = this._backlinks.get(id);
        if (!sources || !this.nodes.has(id)) {
            return [];
        }
        if (sources.size === 1) {
            return [...sources];
        }
        const ids: string[] = [];
        walk(this.root, (node) => {
            if (sources.has(node.id)) {
                ids.push(node.id);
            }
        });
        return ids;
    }

    /** Find a node once across title and note. Replacement visits editable title occurrences only. */
    findMatches(query: string, root = this.root, {offsets, notes, include}: SearchFields = {}) {
        const pattern = searchPattern(query);
        const ids: string[] = [];
        if (!pattern) {
            return ids;
        }
        walk(root, (node) => {
            if ((offsets && node.readonly) || (include && !include(node))) {
                return;
            }
            pattern.lastIndex = 0;
            if (offsets) {
                for (let hit = pattern.exec(node.text); hit; hit = pattern.exec(node.text)) {
                    ids.push(node.id);
                    offsets.push(hit.index);
                }
                return;
            }
            const title = pattern.test(node.text);
            if (notes && node.note) {
                pattern.lastIndex = 0;
                const hit = pattern.exec(node.note);
                if (hit) {
                    notes.set(node.id, {text: node.note, start: hit.index, end: pattern.lastIndex});
                }
            }
            if (title || notes?.has(node.id)) {
                ids.push(node.id);
            }
        });
        return ids;
    }

    /** Match literal text once per title. A single replacement starts at the current hit. */
    replaceTitles(ids: readonly string[], query: string, value: string, offset?: number) {
        const pattern = searchPattern(query);
        if (!pattern || typeof value !== 'string') {
            return;
        }
        let count = 0;
        const changes: NodeUpdate[] = [];
        for (const id of new Set(ids)) {
            const node = this.nodes.get(id);
            if (!node || node.readonly) {
                continue;
            }
            const previous = node.text;
            const text = previous.replace(pattern, (hit, index: number) => {
                if ((offset !== undefined && index !== offset) || hit === value) {
                    return hit;
                }
                count++;
                return value;
            });
            if (text !== previous) {
                changes.push({type: 'update', id, previous: {text: previous}, patch: {text}});
            }
        }
        const op = this._updates(changes);
        return op && {count, op};
    }

    get tags(): ReadonlyMap<string, MindmapTag> {
        return this._tags ??= tagCatalog(this.nodes.values());
    }

    setTag(ids: readonly string[], input: MindmapTagInput, present: boolean) {
        const tag = readTag(input);
        if (!tag || !Array.isArray(ids) || typeof present !== 'boolean') {
            return;
        }
        const value = this.tags.get(tag.name) ?? tag;
        const changes: NodeUpdate[] = [];
        for (const id of new Set(ids)) {
            const node = this.nodes.get(id);
            if (!node) {
                return;
            }
            const current = node.tags ?? [];
            if (node.readonly || present === current.some(t => t.name === tag.name)) {
                continue;
            }
            const next = present ? [...current, {...value}] : current.filter(t => t.name !== tag.name);
            changes.push({type: 'update', id, previous: {tags: node.tags}, patch: {tags: next.length ? next : undefined}});
        }
        return this._updates(changes);
    }

    updateTag(name: string, input: MindmapTagInput): Mutation | undefined {
        const current = this.tags.get(name);
        const next = readTag(input);
        if (!current || !next || (next.name !== name && this.tags.has(next.name))) {
            return;
        }
        if (typeof input === 'string' || !input.color) {
            next.color = current.color;
        }
        if (next.name === name && next.color === current.color) {
            return;
        }
        const changes: NodeUpdate[] = [];
        for (const node of this.nodes.values()) {
            if (!node.tags?.some(tag => tag.name === name)) {
                continue;
            }
            // A global rename must not leave a second definition on a locked node.
            if (node.readonly) {
                return;
            }
            const tags = node.tags.map(tag => tag.name === name ? {...next} : tag);
            changes.push({type: 'update', id: node.id, previous: {tags: node.tags}, patch: {tags}});
        }
        const op = this._updates(changes);
        return op && {...op, renameTag: {from: name, to: next.name}};
    }

    /** Apply to the exact selection, including selected descendants, without changing readonly nodes. */
    setTaskState(ids: readonly string[], state: MindmapTaskState | null): Mutation | undefined {
        if (!Array.isArray(ids) || (state !== null && !isTaskState(state))) {
            return;
        }
        const changes: NodeUpdate[] = [];
        const taskState = state ?? undefined;
        for (const id of new Set(ids)) {
            const node = this.nodes.get(id);
            if (!node) {
                return;
            }
            if (!node.readonly && node.taskState !== taskState) {
                const previous: MindmapNodePatch = {taskState: node.taskState};
                const patch: MindmapNodePatch = {taskState};
                if (!taskState && node.priority) {
                    previous.priority = node.priority;
                    patch.priority = undefined;
                }
                changes.push({type: 'update', id, previous, patch});
            }
        }
        return this._updates(changes);
    }

    setTaskPriority(ids: readonly string[], value: MindmapTaskPriority | null) {
        if (!Array.isArray(ids) || (value !== null && !isTaskPriority(value))) {
            return;
        }
        const priority = value ?? undefined;
        const changes: NodeUpdate[] = [];
        for (const id of new Set(ids)) {
            const node = this.nodes.get(id);
            if (!node) {
                return;
            }
            if (node.taskState && !node.readonly && node.priority !== priority) {
                changes.push({type: 'update', id, previous: {priority: node.priority}, patch: {priority}});
            }
        }
        return this._updates(changes);
    }

    private _updates(changes: NodeUpdate[]) {
        if (!changes.length) {
            return;
        }
        const write = (key: 'previous' | 'patch') => {
            for (const change of changes) {
                this._updateFields(this.nodes.get(change.id)!, change[key]);
            }
        };
        return {change: groupChanges(changes), apply: () => write('patch'), revert: () => write('previous')};
    }

    private _indexReferences(node: MindmapNode) {
        node.references?.forEach((target) => {
            let sources = this._backlinks.get(target);
            if (!sources) {
                sources = new Set();
                this._backlinks.set(target, sources);
            }
            sources.add(node.id);
        });
    }

    private _unindexReferences(node: MindmapNode) {
        node.references?.forEach((target) => {
            const sources = this._backlinks.get(target);
            if (sources?.delete(node.id) && !sources.size) {
                this._backlinks.delete(target);
            }
        });
    }

    private _indexNode(node: MindmapNode, parent?: MindmapNode) {
        this.nodes.set(node.id, node);
        if (node.tags) {
            this._tags = undefined;
        }
        if (parent) {
            this.parents.set(node.id, parent);
        }
        this._indexReferences(node);
    }

    private _unindexNode(node: MindmapNode) {
        this.nodes.delete(node.id);
        if (node.tags) {
            this._tags = undefined;
        }
        this.parents.delete(node.id);
        this._unindexReferences(node);
    }

    private _index(node: MindmapNode, parent?: MindmapNode) {
        walk(node, (child, owner) => this._indexNode(child, owner), parent);
    }

    /** Fold badges and task progress share one traversal, independent of what is visible. */
    counts(node: MindmapNode): Readonly<BranchCounts> {
        let counts = this._counts.get(node);
        if (!counts) {
            counts = {descendants: 0, total: 0, done: 0};
            for (const child of node.children ?? []) {
                const nested = this.counts(child);
                counts.descendants += 1 + nested.descendants;
                counts.total += Number(!!child.taskState) + nested.total;
                counts.done += Number(child.taskState === 'done') + nested.done;
            }
            this._counts.set(node, counts);
        }
        return counts;
    }

    /** Progress links count descendants only. Ordinary filters also match the branch itself. */
    taskCount(node: MindmapNode, state: MindmapTaskState, includeSelf = true) {
        const {done, total} = this.counts(node);
        return (state === 'todo' ? total - done : done) + Number(includeSelf && node.taskState === state);
    }

    /** Gather editable descendants for the branch menu. A branch never changes its own checkbox. */
    branchTaskIds(root: MindmapNode) {
        const ids: Record<MindmapTaskState, string[]> = {todo: [], done: []};
        if (this.counts(root).total) {
            walk(root, (node, parent) => {
                if (parent && node.taskState && !node.readonly) {
                    ids[node.taskState].push(node.id);
                }
            });
        }
        return ids;
    }

    /** Keep the path to each pending task, treating completed ancestors as group titles. */
    todoBranches(nodes: readonly MindmapNode[]): MindmapNode[] {
        const roots: MindmapNode[] = [];
        for (const node of nodes) {
            const nested = this.taskCount(node, 'todo', false);
            if (node.taskState !== 'todo' && !nested) {
                continue;
            }
            const entry: MindmapNode = {id: node.id, text: node.text};
            if (node.taskState === 'todo') {
                entry.taskState = 'todo';
            }
            if (nested) {
                entry.children = this.todoBranches(node.children!);
            }
            roots.push(entry);
        }
        return roots;
    }

    countDescendants(node: MindmapNode) {
        return this.counts(node).descendants;
    }

    private _updateFields(node: MindmapNode, patch: MindmapNodePatch) {
        if ('references' in patch) {
            this._unindexReferences(node);
        }
        patchNode(node, patch);
        if ('tags' in patch) {
            this._tags = undefined;
        }
        if ('references' in patch) {
            this._indexReferences(node);
        }
        if ('taskState' in patch) {
            this._invalidateCounts(this.parents.get(node.id));
        }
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
        walk(node, child => this._unindexNode(child));
    }

    path(id: string) {
        const nodes: MindmapNode[] = [];
        for (let node = this.nodes.get(id); node; node = this.parents.get(node.id)) {
            nodes.push(node);
        }
        return nodes.reverse();
    }

    contains(id: string | ReadonlySet<string>, target?: string | null): boolean {
        while (target) {
            if (typeof id === 'string' ? target === id : id.has(target)) {
                return true;
            }
            target = this.parents.get(target)?.id;
        }
        return false;
    }

    /** Preserve tree order and operate on each selected subtree exactly once. */
    branches(ids: readonly string[]) {
        if (!Array.isArray(ids) || !ids.length || ids.some(id => !this.nodes.has(id))) {
            return [];
        }
        if (ids.length === 1) {
            return [this.nodes.get(ids[0])!];
        }
        const selected = new Set(ids);
        const parents = new Set<MindmapNode>();
        for (const id of selected) {
            let parent = this.parents.get(id);
            while (parent && !parents.has(parent)) {
                parents.add(parent);
                parent = this.parents.get(parent.id);
            }
        }
        const roots: MindmapNode[] = [];
        const visit = (node: MindmapNode) => {
            if (selected.has(node.id)) {
                roots.push(node);
            } else if (parents.has(node)) {
                node.children!.forEach(visit);
            }
        };
        visit(this.root);
        return roots;
    }

    canMove(nodes: MindmapNode[]) {
        return !!nodes.length && nodes.every(node => node !== this.root && !node.readonly && !this.parents.get(node.id)?.readonly);
    }

    /** In a two-sided view, interleaved branches on the other side leave no visual gap. */
    parentGroup(ids: readonly string[], singleSide = false) {
        if (!Array.isArray(ids) || !ids.length) {
            return;
        }
        const parent = this.parents.get(ids[0]);
        if (!parent || parent.readonly) {
            return;
        }
        const {side} = this.nodes.get(ids[0])!;
        const selected = new Set(ids);
        const members: {node: MindmapNode; index: number; side?: MindmapSide}[] = [];
        for (const [index, node] of parent.children!.entries()) {
            if (!singleSide && node.side !== side) {
                continue;
            }
            if (selected.has(node.id)) {
                if (node.readonly) {
                    return;
                }
                members.push({node, index, side: node.side});
                if (members.length === selected.size) {
                    // A merge reparents only the children of the later siblings.
                    const canMerge = members.length > 1 && members.every(({node}, i) => !i || !node.children || this.canMove(node.children));
                    return {parent, side: members[0].side, members, canMerge};
                }
            } else if (members.length) {
                return;
            }
        }
    }

    insertParent(ids: readonly string[], input: MindmapNodeInput, singleSide = false): Mutation | undefined {
        const group = this.parentGroup(ids, singleSide);
        if (!group || !input || input.readonly || input.children?.length) {
            return;
        }
        const {parent, side, members} = group;
        let wrapper: MindmapNode;
        try {
            wrapper = normalizeTree(input, this.nodes, 2);
        } catch {
            return;
        }
        if (side) {
            wrapper.side = side;
        }
        wrapper.children = members.map(member => member.node);
        return this._wrap(parent, wrapper, members);
    }

    /** Promoting children is the inverse of wrapping them. Keep their subtrees indexed in both directions. */
    private _wrap(parent: MindmapNode, wrapper: MindmapNode, members: {node: MindmapNode; index: number; side?: MindmapSide}[]) {
        const {children: _children, ...fields} = wrapper;
        const index = members[0].index;
        const changes: MindmapBranchChange[] = [{type: 'add', id: wrapper.id, parentId: parent.id, index, node: snapshot(fields)}];
        members.forEach(({node, index: from, side}, i) => changes.push({
            type: 'move', id: node.id, from: {parentId: parent.id, index: from, side}, to: {parentId: wrapper.id, index: i},
        }));
        return {
            change: groupChanges(changes),
            animate: true,
            expand: parent.collapsed ? [parent] : undefined,
            apply: () => {
                this._invalidateCounts(parent);
                for (let i = members.length - 1; i >= 0; i--) {
                    const {node, index: from} = members[i];
                    parent.children!.splice(from, 1);
                    delete node.side;
                    this.parents.set(node.id, wrapper);
                }
                parent.children!.splice(index, 0, wrapper);
                this._indexNode(wrapper, parent);
            },
            revert: () => {
                this._invalidateCounts(wrapper);
                parent.children!.splice(index, 1);
                this._unindexNode(wrapper);
                for (const {node, index: at, side} of members) {
                    parent.children!.splice(at, 0, node);
                    if (side) {
                        node.side = side;
                    }
                    this.parents.set(node.id, parent);
                }
            },
        };
    }

    private _sources(ids: readonly string[]) {
        const roots = this.branches(ids);
        if (!this.canMove(roots)) {
            return;
        }
        // Roots are in tree order, so each sibling list only needs one forward scan.
        const cursors = new Map<MindmapNode, number>();
        return roots.map((node) => {
            const parent = this.parents.get(node.id)!;
            const index = parent.children!.indexOf(node, cursors.get(parent));
            cursors.set(parent, index + 1);
            const from = {parentId: parent.id, index, side: node.side};
            return {node, parent, from, collapsed: parent.collapsed};
        });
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
            expand: parent.collapsed ? [parent] : undefined,
            apply: () => this._insert(parent, index, node),
            revert: isProtected(node) ? undefined : () => this._remove(parent, index, node),
        };
    }

    pasteText(parentId: string, text: string, at?: number, side?: MindmapSide): Mutation | undefined {
        return this.addMany(parentId, parseOutline(text), at, side);
    }

    addMany(parentId: string, input: MindmapNodeInput[], at?: number, side?: MindmapSide): Mutation | undefined {
        const parent = this.nodes.get(parentId);
        if (!parent || parent.readonly) {
            return;
        }
        if (input.length < 2) {
            return input.length ? this.add(parentId, side ? {...input[0], side} : input[0], at) : undefined;
        }
        const siblings = parent.children ?? [];
        const index = at ?? siblings.length;
        if (!Number.isInteger(index) || index < 0 || index > siblings.length) {
            return;
        }
        let nodes: MindmapNode[];
        try {
            // Normalize the whole forest together, without assigning sides before the destination is known.
            nodes = normalizeTree({text: '', children: input}, this.nodes, 1).children!;
        } catch {
            return;
        }
        if (parent === this.root) {
            let balance = branchBalance(siblings);
            for (const [i, node] of nodes.entries()) {
                node.side = side ?? input[i].side ?? (balance > 0 ? 'left' : 'right');
                balance += node.side === 'left' ? -1 : 1;
            }
        }
        return {
            change: {type: 'addMany', id: nodes[0].id, parentId, index, nodes: snapshot(nodes)},
            expand: parent.collapsed ? [parent] : undefined,
            apply: () => nodes.forEach((node, i) => this._insert(parent, index + i, node)),
            revert: nodes.some(isProtected) ? undefined : () => {
                for (let i = nodes.length - 1; i >= 0; i--) {
                    this._remove(parent, index + i, nodes[i]);
                }
            },
        };
    }

    split(id: string, mode: 'siblings' | 'children'): Mutation | undefined {
        const node = this.nodes.get(id);
        if (!node || node.readonly || (mode !== 'siblings' && mode !== 'children')) {
            return;
        }
        const parent = mode === 'siblings' ? this.parents.get(id) : node;
        if (!parent || parent.readonly) {
            return;
        }
        const original = node.text;
        const [text, ...lines] = titleLines(original);
        if (!lines.length) {
            return;
        }
        const index = parent === node ? parent.children?.length ?? 0 : parent.children!.indexOf(node) + 1;
        const side = parent === this.root ? node.side : undefined;
        const added = this.addMany(parent.id, lines.map(line => ({text: line, side})), index);
        if (!added?.revert || (added.change.type !== 'add' && added.change.type !== 'addMany')) {
            return;
        }
        const nodes = 'node' in added.change ? [added.change.node] : added.change.nodes;
        const changes: MindmapBranchChange[] = [{type: 'update', id, previous: {text: original}, patch: {text}}];
        nodes.forEach((child, i) => changes.push({type: 'add', id: child.id, parentId: parent.id, index: index + i, node: child}));
        return {
            change: groupChanges(changes),
            animate: true,
            expand: added.expand,
            apply: () => {
                node.text = text;
                added.apply();
            },
            revert: () => {
                added.revert!();
                node.text = original;
            },
        };
    }

    merge(ids: readonly string[], singleSide = false): Mutation | undefined {
        const group = this.parentGroup(ids, singleSide);
        if (!group?.canMerge) {
            return;
        }
        const {parent, members} = group;
        const first = members[0].node;
        const original = first.text;
        const text = members.map(({node}) => node.text).join('\n');
        const count = first.children?.length ?? 0;
        const changes: MindmapBranchChange[] = [{type: 'update', id: first.id, previous: {text: original}, patch: {text}}];
        const rest = members.slice(1);
        let next = count;
        for (const {node, index} of rest) {
            const {children, ...fields} = node;
            changes.push({type: 'remove', id: node.id, parentId: parent.id, index, node: snapshot(fields)});
            children?.forEach((child, i) => changes.push({
                type: 'move', id: child.id, from: {parentId: node.id, index: i}, to: {parentId: first.id, index: next++},
            }));
        }
        return {
            change: groupChanges(changes),
            animate: true,
            expand: first.collapsed && next > count ? [first] : undefined,
            apply: () => {
                this._invalidateCounts(first);
                first.text = text;
                // Retain the detached nodes and their child lists for undo. Descendants stay indexed.
                for (const {node} of rest) {
                    for (const child of node.children ?? []) {
                        (first.children ??= []).push(child);
                        this.parents.set(child.id, first);
                    }
                    this._unindexNode(node);
                }
                for (let i = rest.length - 1; i >= 0; i--) {
                    parent.children!.splice(rest[i].index, 1);
                }
            },
            revert: () => {
                this._invalidateCounts(first);
                first.text = original;
                if (count) {
                    first.children!.length = count;
                } else {
                    delete first.children;
                }
                for (const {node, index} of rest) {
                    parent.children!.splice(index, 0, node);
                    this._indexNode(node, parent);
                    node.children?.forEach(child => this.parents.set(child.id, node));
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
        const task = Object.hasOwn(fields, 'taskState') ? fields.taskState : node.taskState;
        if (fields.priority !== undefined && (!task || !isTaskPriority(fields.priority))) {
            return;
        }
        if (!task && node.priority) {
            fields = {...fields, priority: undefined};
        }
        if (fields.tags !== undefined) {
            const tags = readTags(fields.tags, new Map(this.tags));
            if (!tags) {
                return;
            }
            fields = {...fields, tags: tags.length ? tags : undefined};
        }
        const {references} = fields;
        if (references !== undefined) {
            // Preserve missing targets so a deleted branch can be restored with undo.
            const known = new Set(node.references);
            if (!Array.isArray(references) || new Set(references).size !== references.length
                || references.some(target => target === id || (!this.nodes.has(target) && !known.has(target)))) {
                return;
            }
        }
        for (const [key, value] of Object.entries(fields)) {
            if (reserved.has(key) || (key === 'text' && value === undefined)
                || (value !== undefined && ['caption', 'note', 'className', 'color'].includes(key) && typeof value !== 'string')
                || (key === 'link' && value !== undefined && !isWebLink(value))
                || (key === 'taskState' && value !== undefined && !isTaskState(value))
                || ((key === 'readonly' || key === 'bookmarked') && value !== undefined && typeof value !== 'boolean')) {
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
                apply: () => this._updateFields(node, patch),
                revert: patch.readonly ? undefined : () => this._updateFields(node, previous),
            };
        }
    }

    remove(id: string, keepChildren = false): Mutation | undefined {
        const node = this.nodes.get(id);
        if (!keepChildren || !node?.children?.length) {
            return this.removeNodes([id]);
        }
        if (!this.canMove([node]) || !this.canMove(node.children)) {
            return;
        }
        const parent = this.parents.get(id)!;
        const index = parent.children!.indexOf(node);
        const members = node.children.map((child, i) => ({node: child, index: index + i, side: node.side}));
        const group = this._wrap(parent, node, members);
        return {
            change: reverseChange(group.change),
            animate: true,
            apply: group.revert,
            revert: group.apply,
        };
    }

    removeNodes(ids: readonly string[]): Mutation | undefined {
        const sources = this._sources(ids);
        if (!sources || sources.some(({node}) => isProtected(node))) {
            return;
        }
        return {
            change: groupChanges(sources.map(({node, from}) => ({
                type: 'remove', id: node.id, parentId: from.parentId, index: from.index, node: snapshot(node),
            }))),
            apply: () => {
                for (let i = sources.length - 1; i >= 0; i--) {
                    const {parent, from, node} = sources[i];
                    this._remove(parent, from.index, node);
                }
            },
            revert: () => {
                for (const {parent, from, node, collapsed} of sources) {
                    this._insert(parent, from.index, node);
                    patchNode(parent, {collapsed});
                }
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
                if (readonly || node.readonly || overrides.has(node.id)) {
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

    flipSides(branches: ReadonlySet<MindmapNode>): Mutation | undefined {
        const {root} = this;
        if (!branches.size || root.readonly || !root.children) {
            return;
        }
        const moves: MindmapBranchChange[] = [];
        for (const [index, node] of root.children.entries()) {
            if (!branches.has(node) || node.readonly) {
                continue;
            }
            const from = {parentId: root.id, index, side: node.side};
            moves.push({type: 'move', id: node.id, from, to: {...from, side: node.side === 'left' ? 'right' : 'left'}});
        }
        if (moves.length !== branches.size) {
            return;
        }
        const flip = () => {
            for (const {id} of moves) {
                const node = this.nodes.get(id)!;
                node.side = node.side === 'left' ? 'right' : 'left';
            }
        };
        return {change: groupChanges(moves), animate: true, apply: flip, revert: flip};
    }

    move(id: string, position: MindmapPosition): Mutation | undefined {
        return this.moveNodes([id], position);
    }

    moveNodes(ids: readonly string[], position: MindmapPosition): Mutation | undefined {
        const target = this.nodes.get(position?.parentId);
        const sources = this._sources(ids);
        if (!target || target.readonly || !sources || sources.some(({node}) => this.contains(node.id, target.id))) {
            return;
        }
        const length = (target.children?.length ?? 0) - sources.filter(({parent}) => parent === target).length;
        const index = position.index ?? length;
        const {side} = position;
        if (!Number.isInteger(index) || index < 0 || index > length
            || (side !== undefined && (target !== this.root || (side !== 'left' && side !== 'right')))) {
            return;
        }
        const direction = target === this.root ? side ?? nextSide(target.children ?? []) : undefined;
        const moves = sources.map(({node, from}, i) => ({
            type: 'move' as const, id: node.id, from,
            to: {parentId: target.id, index: index + i, side: target === this.root ? side ?? node.side ?? direction : undefined},
        }));
        if (moves.every(({from, to}) => from.parentId === to.parentId && from.index === to.index && from.side === to.side)) {
            return;
        }
        // Remove backwards so every source index still describes the unmodified tree.
        // Insert forwards so each original position can be restored exactly on undo.
        const place = (undo: boolean) => {
            for (let i = sources.length - 1; i >= 0; i--) {
                const {parent, from} = sources[i];
                if (parent !== target) {
                    this._invalidateCounts(parent);
                    this._invalidateCounts(target);
                }
                detach(undo ? target : parent, undo ? index + i : from.index);
            }
            sources.forEach(({node, parent, collapsed, from}, i) => {
                const dest = undo ? parent : target;
                const pos = undo ? from : moves[i].to;
                (dest.children ??= []).splice(pos.index, 0, node);
                this.parents.set(node.id, dest);
                patchNode(node, {side: pos.side});
                if (undo) {
                    patchNode(parent, {collapsed});
                }
            });
        };
        return {
            change: groupChanges(moves),
            expand: target.collapsed ? [target] : undefined,
            apply: () => place(false),
            revert: () => place(true),
        };
    }
}
