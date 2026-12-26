import {connectionPath, previewOrder} from '../layout';
import {copyVisual, motionEnabled} from './layout-motion';

import type {Layout, LayoutNode, Point, Rect} from '../layout';
import type {MindmapSide} from '../types';

interface Pose extends Rect {
    item: LayoutNode;
    element: HTMLElement;
    parent?: Pose;
    edge?: SVGPathElement;
    dragged: boolean;
}

export interface PreviewSource {
    initial: Layout;
    ids: ReadonlySet<string>;
    copy: boolean;
    draft?: HTMLElement;
}

/** World positions during a drag. The layout and data stay unchanged until release. */
export class ReorderPreview {
    private _initial: Layout;
    private _nodes = new Map<string, Pose>();
    private _dragged: Pose[] = [];
    private _sources = new Set<LayoutNode>();
    private _copy?: {layer: HTMLElement; badge: HTMLElement};
    private _marker: HTMLElement;
    private _guide: SVGPathElement;
    private _slot?: Rect;
    private _destination?: LayoutNode;
    private _index?: number;
    private _side?: MindmapSide;
    private _frame?: number;
    private _reducedMotion: boolean;
    positions?: Map<LayoutNode, number>;
    readonly parent?: LayoutNode;

    constructor(host: HTMLElement, private _layout: Layout, {initial, ids, copy, draft}: PreviewSource, animation: boolean) {
        this._initial = initial;
        this._reducedMotion = !motionEnabled(animation);
        const elements = new Map<string, HTMLElement>();
        for (const el of host.querySelectorAll<HTMLElement>('.mindmap-stage > .mindmap-node')) {
            elements.set(el.dataset.id!, el);
        }
        const collect = (item: LayoutNode, parent?: Pose) => {
            const {node, x, y, width, height} = item;
            const source = ids.has(node.id);
            const dragged = source || !!parent?.dragged;
            const element = elements.get(node.id)!;
            const pose = {item, parent, element, dragged, x, y, width, height};
            this._nodes.set(node.id, pose);
            if (source) {
                // A distinct slot lets the projected layout keep the original branch in place.
                this._sources.add(copy ? {...item} : item);
            }
            if (dragged) {
                this._dragged.push(pose);
                if (!copy) {
                    element.classList.add('is-dragging');
                }
            }
            item.children.forEach(child => collect(child, pose));
        };
        collect(_layout.center);
        for (const edge of host.querySelectorAll<SVGPathElement>('.mindmap-lines > .mindmap-edge')) {
            const pose = this._nodes.get(edge.dataset.id!)!;
            pose.edge = edge;
            if (pose.dragged && !copy) {
                edge.classList.add('is-dragging');
            }
        }
        if (draft) {
            // Measure the themed placeholder once. Only its geometry enters the projected tree.
            this._marker = draft;
            draft.hidden = false;
            const width = draft.offsetWidth || 80;
            const height = draft.offsetHeight || 32;
            this._sources.add({..._layout.center, width, height, span: height, children: []});
        } else {
            const owner = this._dragged[0].parent!.item;
            this.parent = [...this._sources].every(item => this._nodes.get(item.node.id)!.parent?.item === owner) ? owner : undefined;
            this._marker = host.querySelector<HTMLElement>('.mindmap-drop')!;
        }
        this._guide = host.querySelector<SVGPathElement>('.mindmap-drop-edge')!;
        if (copy) {
            this._copy = this._createCopy(host);
        }
    }

    /** Keep the real nodes in the tree and move an inert visual copy with its own edges. */
    private _createCopy(host: HTMLElement) {
        const layer = document.createElement('div');
        layer.className = 'mindmap-copy-preview';
        layer.inert = true;
        layer.setAttribute('aria-hidden', 'true');
        const lines = this._guide.ownerSVGElement!.cloneNode(false);
        layer.append(lines);
        const copies = new Map<Pose, Pose>();
        this._dragged = this._dragged.map((pose) => {
            pose.dragged = false;
            const element = copyVisual(pose.element);
            element.classList.add('is-dragging');
            layer.append(element);
            const edge = pose.edge!.cloneNode(false) as SVGPathElement;
            edge.removeAttribute('data-id');
            edge.classList.add('is-dragging');
            lines.appendChild(edge);
            const copy = {...pose, parent: copies.get(pose.parent!) ?? pose.parent, element, edge, dragged: true};
            copies.set(pose, copy);
            return copy;
        });
        this._marker.parentElement!.append(layer);
        const badge = document.createElement('span');
        badge.className = 'mindmap-copy-badge';
        badge.setAttribute('aria-hidden', 'true');
        badge.textContent = '+';
        host.append(badge);
        host.classList.add('is-copying');
        return {layer, badge};
    }

    private _draw(pose: Pose) {
        const dx = pose.x - pose.item.x;
        const dy = pose.y - pose.item.y;
        pose.element.style.translate = dx || dy ? `${dx}px ${dy}px` : '';
    }

    private _connect(pose: Pose) {
        if (pose.parent && pose.edge) {
            pose.edge.setAttribute('d', connectionPath(pose.parent, pose));
        }
    }

    move(dx: number, dy: number, pointer?: Point) {
        if (this._copy && pointer) {
            this._copy.badge.style.transform = `translate(${pointer.x + 12}px, ${pointer.y + 12}px)`;
        }
        // Moveable repeats the last position on mouseup. Keep a stationary pointer's visible slot.
        const first = this._dragged[0];
        const origin = this._initial.items.get(first.item.node.id)!;
        if (origin.x + dx === first.x && origin.y + dy === first.y) {
            return false;
        }
        for (const pose of this._dragged) {
            // Revealing another branch can move the source's layout origin during a drag.
            const start = this._initial.items.get(pose.item.node.id)!;
            pose.x = start.x + dx;
            pose.y = start.y + dy;
            this._draw(pose);
            this._connect(pose);
        }
        return true;
    }

    offset(id: string) {
        const pose = this._nodes.get(id);
        return pose && !pose.dragged ? pose.y - pose.item.y : 0;
    }

    /** The target makes room under the pointer. Small movements inside that gap keep the slot. */
    holds(point: Point) {
        const slot = this._slot;
        return slot && Math.abs(point.x - slot.x) <= slot.width / 2 && Math.abs(point.y - slot.y) <= slot.height / 2;
    }

    show(parent: LayoutNode, index: number, side: MindmapSide, precise = false) {
        const marker = this._marker;
        const changed = parent !== this._destination || index !== this._index || side !== this._side;
        if (!changed && !marker.hidden && !!this._slot === precise) {
            return;
        }
        marker.hidden = false;
        if (changed) {
            this._destination = parent;
            this._index = index;
            this._side = side;
            const {gap, center} = this._layout;
            this.positions = previewOrder(parent, this._sources, index, side, gap, !this._copy && parent === this.parent ? parent : center);
        }
        const positions = this.positions!;
        const sources = [...this._sources];
        const first = sources[0];
        const last = sources.at(-1)!;
        const top = positions.get(first)! - first.height / 2;
        const bottom = positions.get(last)! + last.height / 2;
        const width = sources.reduce((max, item) => Math.max(max, item.width), 0);
        const x = parent.x + (side === 'right' ? 1 : -1) * ((parent.width + width) / 2 + this._layout.hSpace);
        const slot = {x, y: (top + bottom) / 2, width, height: bottom - top};
        if (this._dragged.length) {
            marker.style.width = `${width}px`;
            marker.style.height = `${slot.height}px`;
        }
        marker.style.left = `${x}px`;
        marker.style.top = `${slot.y}px`;
        this._slot = precise ? slot : undefined;
        if (precise) {
            this._guide.setAttribute('d', connectionPath({...parent, y: positions.get(parent) ?? parent.y}, slot));
        } else {
            this._guide.removeAttribute('d');
        }
        if (changed) {
            this._animate();
        }
    }

    hide(targetId?: string) {
        this._marker.hidden = true;
        this._slot = undefined;
        this._guide.removeAttribute('d');
        // A shifted drop target must not slide away from the pointer on hover.
        if (!this.positions || (targetId && this.offset(targetId))) {
            return;
        }
        this._index = undefined;
        this.positions = undefined;
        this._animate();
    }

    /** Keep the last painted positions and ease the remaining distance to the committed tree. */
    settle(layout: Layout, done: () => void) {
        if (this._reducedMotion || [...this._nodes].some(([id, pose]) => layout.items.get(id)?.node !== pose.item.node)) {
            done();
            return;
        }
        this.positions = undefined;
        const sync = (item: LayoutNode, parent?: Pose) => {
            const pose = this._nodes.get(item.node.id);
            if (pose) {
                pose.parent = parent;
                pose.item = item;
                item.children.forEach(child => sync(child, pose));
            }
        };
        sync(layout.center);
        this._animate(done);
    }

    private _animate(done?: () => void) {
        if (this._frame !== undefined) {
            cancelAnimationFrame(this._frame);
            this._frame = undefined;
        }
        const moving = new Set<Pose>();
        const moves: {pose: Pose; x: number; y: number; dx: number; dy: number}[] = [];
        for (const pose of this._nodes.values()) {
            if (pose.dragged && !done) {
                continue;
            }
            const x = pose.item.x;
            const y = this.positions?.get(pose.item) ?? pose.item.y;
            if (pose.x !== x || pose.y !== y) {
                moves.push({pose, x, y, dx: pose.x - x, dy: pose.y - y});
                moving.add(pose);
            }
        }
        if (!moves.length) {
            done?.();
            return;
        }
        const edges = [...this._nodes.values()].filter(pose => pose.parent && (moving.has(pose) || moving.has(pose.parent)));
        if (this._copy) {
            edges.push(...this._dragged.filter(pose => pose.parent && moving.has(pose.parent)));
        }
        const start = performance.now();
        const duration = done ? 120 : 160;
        const tick = (time: number) => {
            const progress = this._reducedMotion ? 1 : Math.min(1, Math.max(0, (time - start) / duration));
            const remaining = (1 - progress) ** 3;
            for (const {pose, x, y, dx, dy} of moves) {
                pose.x = x + dx * remaining;
                pose.y = y + dy * remaining;
                this._draw(pose);
            }
            for (const edge of edges) {
                this._connect(edge);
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
        if (this._copy) {
            this._copy.layer.remove();
            this._copy.badge.parentElement?.classList.remove('is-copying');
            this._copy.badge.remove();
        }
        if (this._frame !== undefined) {
            cancelAnimationFrame(this._frame);
            this._frame = undefined;
        }
        this._marker.hidden = true;
        this._guide.removeAttribute('d');
        for (const pose of this._nodes.values()) {
            if (pose.dragged) {
                pose.element.classList.remove('is-dragging');
                pose.edge?.classList.remove('is-dragging');
            }
            const moved = pose.x !== pose.item.x || pose.y !== pose.item.y;
            if (moved) {
                pose.element.style.translate = '';
            }
            const parent = pose.parent;
            if (pose.edge && (moved || (parent && (parent.x !== parent.item.x || parent.y !== parent.item.y)))) {
                pose.edge.setAttribute('d', pose.item.path!);
            }
        }
    }
}
