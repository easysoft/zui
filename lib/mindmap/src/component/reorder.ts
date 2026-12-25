import {connectionPath, previewOrder} from '../layout';

import type {Layout, LayoutNode} from '../layout';
import type {MindmapSide} from '../types';

interface Branch {
    item: LayoutNode;
    elements: (HTMLElement | SVGPathElement)[];
    edge?: SVGPathElement;
    x: number;
    y: number;
}

/** A drag owns these temporary transforms. The layout and data stay unchanged until release. */
export class ReorderPreview {
    private _branches: Branch[] = [];
    private _byId = new Map<string, Branch>();
    private _dragged: Branch;
    private _marker: HTMLElement;
    private _index?: number;
    private _side?: MindmapSide;
    private _frame?: number;
    private _reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    positions?: Map<LayoutNode, number>;

    constructor(host: HTMLElement, private _parent: LayoutNode, source: LayoutNode, private _gap: number) {
        const collect = (item: LayoutNode, branch: Branch) => {
            this._byId.set(item.node.id, branch);
            item.children.forEach(child => collect(child, branch));
        };
        for (const item of _parent.children) {
            const branch = {item, elements: [], x: 0, y: 0};
            this._branches.push(branch);
            collect(item, branch);
        }
        this._dragged = this._byId.get(source.node.id)!;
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
            if (branch === this._dragged) {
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
        edge?.setAttribute('d', translate ? connectionPath(this._parent, item, dx, dy) : item.path!);
    }

    move(dx: number, dy: number) {
        // Moveable repeats the last position on mouseup. Keep the visible slot even if a node slid under it.
        if (dx === this._dragged.x && dy === this._dragged.y) {
            return false;
        }
        this._dragged.x = dx;
        this._dragged.y = dy;
        this._draw(this._dragged, dx, dy);
        return true;
    }

    offset(id: string) {
        const branch = this._byId.get(id);
        return branch === this._dragged ? 0 : branch?.y ?? 0;
    }

    show(index: number, side: MindmapSide) {
        const marker = this._marker;
        marker.hidden = false;
        if (index === this._index && side === this._side) {
            return;
        }
        this._index = index;
        this._side = side;
        const source = this._dragged.item;
        this.positions = previewOrder(this._parent, source, index, side, this._gap);
        marker.style.width = `${source.width}px`;
        marker.style.height = `${source.height}px`;
        marker.style.left = `${side === source.side ? source.x : -source.x}px`;
        marker.style.top = `${this.positions.get(source)}px`;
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
        })).filter(({branch, x, y, to}) => (done || branch !== this._dragged) && (x || y !== to));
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
        this._dragged.elements.forEach(el => el.classList.remove('is-dragging'));
        this._dragged.edge?.classList.remove('is-dragging');
        for (const branch of this._branches) {
            if (branch.x || branch.y) {
                this._draw(branch, 0, 0);
            }
        }
    }
}
