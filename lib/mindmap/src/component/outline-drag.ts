import {edgeVelocity} from '../viewport';
import {dragThreshold, listenForDragCancel, type DragOptions} from './drag';

import type {Layout, LayoutNode} from '../layout';
import type {MindmapPosition} from '../types';

interface Row {
    el: HTMLElement;
    item: LayoutNode;
    parent?: Row;
    index: number;
    top: number;
    bottom: number;
}

/** Take one geometry snapshot. Rows keep their size and position throughout the drag. */
function measureRows(host: HTMLElement, layout: Layout, moving: Set<string>) {
    const rows: Row[] = [];
    const sources: HTMLElement[] = [];
    const path: Row[] = [];
    let skip = Infinity;
    for (const el of host.querySelectorAll<HTMLElement>('.mindmap-outline-item')) {
        const item = layout.items.get(el.dataset.id!)!;
        const {depth, node} = item;
        if (depth <= skip) {
            skip = moving.has(node.id) ? depth : Infinity;
        }
        if (depth >= skip) {
            sources.push(el);
            continue;
        }
        // Indices refer to the destination array after the moving subtrees have been detached.
        path.length = Math.min(path.length, depth + 1);
        const index = (path[depth]?.index ?? -1) + 1;
        const top = el.offsetTop;
        const row = {el, item, parent: path[depth - 1], index, top, bottom: top + el.offsetHeight};
        path[depth] = row;
        rows.push(row);
    }
    const padding = (el: Element) => parseFloat(getComputedStyle(el).paddingLeft);
    const indent = padding(host.querySelector('.mindmap-outline-item[data-depth="1"]')!) - padding(rows[0].el);
    return {rows, sources, indent: Math.max(1, indent)};
}

/** A gap may close several branches, but may never split a node from its following children. */
function insertion(rows: Row[], y: number, requested: number) {
    let low = 0;
    let high = rows.length;
    while (low < high) {
        const mid = (low + high) >>> 1;
        const row = rows[mid];
        if (y < (row.top + row.bottom) / 2) {
            high = mid;
        } else {
            low = mid + 1;
        }
    }
    if (!low) {
        return;
    }
    const above = rows[low - 1];
    const below = rows[low];
    const depth = Math.min(above.item.depth + 1, Math.max(below?.item.depth ?? 1, requested));
    let prev = above;
    while (prev.item.depth > depth) {
        prev = prev.parent!;
    }
    const nested = prev.item.depth < depth;
    const parent = nested ? prev : prev.parent!;
    const index = nested ? (prev.item.collapsed ? prev.item.node.children?.length : 0) : prev.index + 1;
    const top = below && y > (above.bottom + below.top) / 2 ? below.top : above.bottom;
    return {parent, depth, index, top};
}

/** Native scrolling stays available outside the grip. Only a valid pointer release edits the tree. */
export class OutlineDrag {
    private _stop?: (apply: boolean) => void;

    constructor(private _host: HTMLElement, private _options: DragOptions) {
        this._host.addEventListener('pointerdown', this._start);
    }

    get active() {
        return !!this._stop;
    }

    private _start = (event: PointerEvent) => {
        const grip = (event.target as Element).closest<HTMLElement>('.mindmap-outline-grip');
        const host = this._host;
        const options = this._options;
        if (!grip || !event.isPrimary || event.button || this.active || !options.enabled()) {
            return;
        }
        const id = grip.parentElement!.dataset.id!;
        const model = options.model();
        const layout = options.layout();
        const selection = options.selection();
        const roots = model.branches(selection.includes(id) ? selection : [id]);
        if (!model.canMove(roots) || roots.some(node => !layout.items.get(node.id)?.depth)) {
            return;
        }
        event.preventDefault();
        host.focus({preventScroll: true});
        grip.setPointerCapture(event.pointerId);
        const ids = roots.map(node => node.id);
        const depth = layout.items.get(id)!.depth;
        const marker = host.querySelector<HTMLElement>('.mindmap-outline-drop')!;
        const origin = host.scrollTop;
        const cleanup = listenForDragCancel(this.cancel);
        let geometry: ReturnType<typeof measureRows> | undefined;
        let target: HTMLElement | undefined;
        let position: MindmapPosition | undefined;
        let pointer = event;
        let frame = 0;
        let last = 0;
        let remainder = 0;

        const preview = () => {
            if (!geometry) {
                return;
            }
            const rect = host.getBoundingClientRect();
            const {clientX: x, clientY: y} = pointer;
            const requested = depth + Math.round((x - event.clientX) / geometry.indent);
            const gap = x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom
                ? insertion(geometry.rows, host.scrollTop + y - rect.top, requested) : undefined;
            if (gap?.parent.el !== target || gap?.index !== position?.index) {
                target?.classList.remove('is-outline-parent');
                target = undefined;
                position = undefined;
                if (gap) {
                    const dest = {parentId: gap.parent.item.node.id, index: gap.index};
                    if (model.moveNodes(ids, dest)) {
                        position = dest;
                        target = gap.parent.el;
                        target.classList.add('is-outline-parent');
                    }
                }
            }
            marker.hidden = !position;
            if (gap && position) {
                marker.style.top = `${gap.top}px`;
                marker.style.setProperty('--mindmap-depth', String(gap.depth));
            }
            if (!frame && options.autoPan() && edgeVelocity({x, y}, rect).y) {
                frame = requestAnimationFrame(scroll);
            }
        };
        const scroll = (time: number) => {
            frame = 0;
            const velocity = edgeVelocity({x: pointer.clientX, y: pointer.clientY}, host.getBoundingClientRect()).y;
            if (!velocity || !options.autoPan() || (velocity > 0 ? host.scrollTop <= 0 : host.scrollTop + host.clientHeight >= host.scrollHeight)) {
                last = remainder = 0;
                return;
            }
            // WebKit rounds scrollTop to whole pixels. Accumulate small steps until they move a row.
            remainder -= velocity * (last ? Math.min(50, time - last) : 16) / 1000;
            last = time;
            const delta = Math.trunc(remainder);
            remainder -= delta;
            host.scrollTop += delta;
            frame = requestAnimationFrame(scroll);
        };
        const move = (e: PointerEvent) => {
            if (e.pointerId !== event.pointerId) {
                return;
            }
            pointer = e;
            if (!geometry) {
                if (Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) < dragThreshold) {
                    return;
                }
                geometry = measureRows(host, layout, new Set(ids));
                geometry.sources.forEach(row => row.classList.add('is-outline-source'));
                marker.firstElementChild!.textContent = roots.length === 1 ? roots[0].text : `${roots[0].text} +${roots.length - 1}`;
                host.classList.add('is-reordering');
            }
            preview();
        };
        const end = (e: PointerEvent) => {
            if (e.pointerId === event.pointerId) {
                move(e);
                this._stop?.(true);
            }
        };
        this._stop = (apply) => {
            this._stop = undefined;
            cleanup();
            cancelAnimationFrame(frame);
            grip.removeEventListener('pointermove', move);
            grip.removeEventListener('pointerup', end);
            grip.removeEventListener('pointercancel', this.cancel);
            grip.removeEventListener('lostpointercapture', this.cancel);
            host.removeEventListener('scroll', preview);
            target?.classList.remove('is-outline-parent');
            geometry?.sources.forEach(row => row.classList.remove('is-outline-source'));
            host.classList.remove('is-reordering');
            marker.hidden = true;
            marker.firstElementChild!.textContent = '';
            if (apply && position && options.enabled() && options.drop(ids, position, [], false)) {
                options.select(ids);
            } else if (geometry) {
                host.scrollTop = origin;
            }
        };
        grip.addEventListener('pointermove', move);
        grip.addEventListener('pointerup', end);
        grip.addEventListener('pointercancel', this.cancel);
        grip.addEventListener('lostpointercapture', this.cancel);
        host.addEventListener('scroll', preview);
    };

    cancel = () => this._stop?.(false);

    destroy() {
        this.cancel();
        this._host.removeEventListener('pointerdown', this._start);
    }
}
