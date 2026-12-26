import {connectionPath, previewOrder} from '../layout';

import type {Layout, LayoutNode} from '../layout';
import type {MindmapSide} from '../types';

interface Branch {
    item: LayoutNode;
    parent: LayoutNode;
    dragged: boolean;
    elements: (HTMLElement | SVGPathElement)[];
    edge?: SVGPathElement;
    x: number;
    y: number;
}

/** A drag owns these temporary transforms. The layout and data stay unchanged until release. */
export class ReorderPreview {
    private _branches: Branch[] = [];
    private _byId = new Map<string, Branch>();
    private _dragged: Branch[];
    private _sources: Set<LayoutNode>;
    private _marker: HTMLElement;
    private _index?: number;
    private _side?: MindmapSide;
    private _frame?: number;
    private _reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    positions?: Map<LayoutNode, number>;
    readonly parent?: LayoutNode;

    constructor(host: HTMLElement, sources: {item: LayoutNode; parent: LayoutNode}[], private _gap: number) {
        const collect = (item: LayoutNode, branch: Branch) => {
            this._byId.set(item.node.id, branch);
            item.children.forEach(child => collect(child, branch));
        };
        this._sources = new Set(sources.map(source => source.item));
        const owner = sources[0].parent;
        // A mixed selection can be dropped onto a node but has no common sibling list.
        this.parent = sources.every(source => source.parent === owner) ? owner : undefined;
        const branches = this.parent ? owner.children.map(item => ({item, parent: owner})) : sources;
        for (const {item, parent} of branches) {
            const branch = {item, parent, dragged: this._sources.has(item), elements: [], x: 0, y: 0};
            this._branches.push(branch);
            collect(item, branch);
        }
        this._dragged = this._branches.filter(branch => branch.dragged);
        this._marker = host.querySelector<HTMLElement>('.mindmap-drop')!;
        for (const el of host.querySelectorAll<HTMLElement | SVGPathElement>('.mindmap-node, .mindmap-edge')) {
            const branch = this._byId.get(el.dataset.id!);
            if (!branch) {
                continue;
            }
            if (el.dataset.id === branch.item.node.id && el instanceof SVGElement) {
                branch.edge = el;
            } else {
                branch.elements.push(el);
            }
            if (branch.dragged) {
                el.classList.add('is-dragging');
            }
        }
    }

    private _draw(branch: Branch, dx: number, dy: number) {
        const translate = dx || dy ? `${dx}px ${dy}px` : '';
        for (const el of branch.elements) {
            el.style.translate = translate;
        }
        const {item, edge} = branch;
        edge?.setAttribute('d', translate ? connectionPath(branch.parent, item, dx, dy) : item.path!);
    }

    move(dx: number, dy: number) {
        // Moveable repeats the last position on mouseup. Keep the visible slot even if a node slid under it.
        if (dx === this._dragged[0].x && dy === this._dragged[0].y) {
            return false;
        }
        for (const branch of this._dragged) {
            branch.x = dx;
            branch.y = dy;
            this._draw(branch, dx, dy);
        }
        return true;
    }

    offset(id: string) {
        const branch = this._byId.get(id);
        return branch?.dragged ? 0 : branch?.y ?? 0;
    }

    show(index: number, side: MindmapSide) {
        const marker = this._marker;
        marker.hidden = false;
        if (index === this._index && side === this._side) {
            return;
        }
        this._index = index;
        this._side = side;
        this.positions = previewOrder(this.parent!, this._sources, index, side, this._gap);
        const first = this._dragged[0].item;
        const last = this._dragged.at(-1)!.item;
        const top = this.positions.get(first)! - first.height / 2;
        const bottom = this.positions.get(last)! + last.height / 2;
        const widest = this._dragged.reduce((a, b) => a.item.width >= b.item.width ? a : b).item;
        marker.style.width = `${widest.width}px`;
        marker.style.height = `${bottom - top}px`;
        marker.style.left = `${side === widest.side ? widest.x : -widest.x}px`;
        marker.style.top = `${(top + bottom) / 2}px`;
        this._animate();
    }

    hide(targetId?: string) {
        this._marker.hidden = true;
        // A shifted drop target must not slide away from the pointer on hover.
        if (!this.positions || (targetId && this.offset(targetId))) {
            return;
        }
        this._index = undefined;
        this.positions = undefined;
        this._animate();
    }

    /** The new layout is now the base. Keep the last painted positions and ease the remaining distance. */
    settle(layout: Layout, done: () => void) {
        if (this._reducedMotion || this._branches.some(({item}) => layout.items.get(item.node.id)?.node !== item.node)) {
            done();
            return;
        }
        this.positions = undefined;
        for (const branch of this._branches) {
            const next = layout.items.get(branch.item.node.id)!;
            branch.x += branch.item.x - next.x;
            branch.y += branch.item.y - next.y;
            branch.item = next;
        }
        this._animate(done);
    }

    private _animate(done?: () => void) {
        if (this._frame !== undefined) {
            cancelAnimationFrame(this._frame);
            this._frame = undefined;
        }
        const moves = this._branches.map(branch => ({
            branch, x: branch.x, y: branch.y, to: (this.positions?.get(branch.item) ?? branch.item.y) - branch.item.y,
        })).filter(({branch, x, y, to}) => (done || !branch.dragged) && (x || y !== to));
        if (!moves.length) {
            done?.();
            return;
        }
        const start = performance.now();
        const duration = done ? 120 : 160;
        const tick = (time: number) => {
            const progress = this._reducedMotion ? 1 : Math.min(1, Math.max(0, (time - start) / duration));
            const remaining = (1 - progress) ** 3;
            for (const {branch, x, y, to} of moves) {
                branch.x = x * remaining;
                branch.y = to + (y - to) * remaining;
                this._draw(branch, branch.x, branch.y);
            }
            if (progress < 1) {
                this._frame = requestAnimationFrame(tick);
            } else {
                this._frame = undefined;
                done?.();
            }
        };
        tick(start);
    }

    clear() {
        if (this._frame !== undefined) {
            cancelAnimationFrame(this._frame);
            this._frame = undefined;
        }
        this._marker.hidden = true;
        for (const branch of this._dragged) {
            branch.elements.forEach(el => el.classList.remove('is-dragging'));
            branch.edge?.classList.remove('is-dragging');
        }
        for (const branch of this._branches) {
            if (branch.x || branch.y) {
                this._draw(branch, 0, 0);
            }
        }
    }
}
