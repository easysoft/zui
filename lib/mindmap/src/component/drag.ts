import {Moveable} from '@zui/dnd';
import {dropIndex} from '../layout';
import {edgeVelocity, panByEdge, toWorld} from '../viewport';
import {ReorderPreview} from './reorder';

import type {Signal} from '@zui/core';
import type {Layout, Point} from '../layout';
import type {MindmapModel} from '../model';
import type {MindmapPosition} from '../types';
import type {Viewport} from '../viewport';

export const interactive = 'a, button, input, select, textarea, [contenteditable], [role="button"], [data-mindmap-control]';

/** Only the current drag owns Escape. The normal selection stays intact. */
export function listenForDragCancel(cancel: () => void) {
    const escape = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            cancel();
        }
    };
    window.addEventListener('blur', cancel);
    document.addEventListener('keydown', escape, true);
    return () => {
        window.removeEventListener('blur', cancel);
        document.removeEventListener('keydown', escape, true);
    };
}

interface DragOptions {
    view: Signal<Viewport>;
    layout: () => Layout;
    model: () => MindmapModel;
    enabled: () => boolean;
    autoPan: () => boolean;
    selection: () => readonly string[];
    move: (ids: string[], position: MindmapPosition) => boolean;
}

interface Drag extends Point {
    id?: string;
    ids: Set<string>;
    origin: Viewport;
    moved: boolean;
    unbind: () => void;
    preview?: ReorderPreview;
    target?: Element;
    position?: MindmapPosition;
    pan?: {pointer: Point; time: number; frame: number};
}

/** One mouse binding per viewport. The model is touched only on a valid release. */
export class MindmapDrag {
    private _binding: Moveable;
    private _drag?: Drag;
    private _settling?: ReorderPreview;
    suppressClick = false;

    constructor(private _host: HTMLElement, private _options: DragOptions) {
        this._binding = this._bind();
    }

    get active() {
        return !!this._drag;
    }

    private _bind() {
        return new Moveable(this._host, {
            selector: 'self', move: false, movingClass: '', hasMovingClass: '',
            onMoveStart: this._start, onMove: this._move, onMoveEnd: this._end,
        });
    }

    private _start = (event: MouseEvent) => {
        this.suppressClick = false;
        const element = event.target as Element;
        if (event.button !== 0 || element.closest(interactive)) {
            return false;
        }
        const pressed = element.closest<HTMLElement>('.mindmap-node')?.dataset.id;
        const model = this._options.model();
        const ids = new Set<string>();
        let id: string | undefined;
        if (pressed) {
            if (!this._options.enabled() || event.metaKey || event.ctrlKey || event.shiftKey) {
                return false;
            }
            const selection = this._options.selection();
            const roots = model.branches(selection.includes(pressed) ? selection : [pressed]);
            if (!model.canMove(roots) || roots.some(node => !this._options.layout().items.get(node.id)?.depth)) {
                return false;
            }
            for (const node of roots) {
                ids.add(node.id);
                if (model.contains(node.id, pressed)) {
                    id = node.id;
                }
            }
        }
        this._host.focus({preventScroll: true});
        if (this._drag || this._settling) {
            this._clear();
        }
        const origin = this._options.view.peek();
        const unbind = listenForDragCancel(() => {
            if (id) {
                this._options.view.value = origin;
            }
            this.cancel();
        });
        this._drag = {id, ids, origin, x: event.clientX, y: event.clientY, moved: false, unbind};
    };

    private _move = (event: MouseEvent) => {
        const drag = this._drag;
        if (!drag) {
            return;
        }
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 4) {
            return;
        }
        if (!drag.moved) {
            drag.moved = true;
            this._host.classList.add('is-moving');
        }
        this.suppressClick = true;
        const {id, origin} = drag;
        if (!id) {
            this._host.classList.add('is-panning');
            this._options.view.value = {...origin, x: origin.x + dx, y: origin.y + dy};
            return;
        }
        const pointer = {x: event.clientX, y: event.clientY};
        const frame = this._host.getBoundingClientRect();
        this._preview(drag, id, pointer, frame);
        if (drag.pan) {
            drag.pan.pointer = pointer;
        } else if (this._options.autoPan()) {
            const velocity = edgeVelocity(pointer, frame);
            if (velocity.x || velocity.y) {
                drag.pan = {pointer, time: performance.now(), frame: requestAnimationFrame(this._pan)};
            }
        }
    };

    private _pan = (time: number) => {
        const drag = this._drag;
        if (!drag?.pan || !drag.id) {
            return;
        }
        const {pointer, time: previous} = drag.pan;
        const frame = this._host.getBoundingClientRect();
        const view = this._options.view.peek();
        const seconds = Math.min(40, Math.max(1, time - previous)) / 1000;
        const next = panByEdge(view, this._options.layout().bounds, edgeVelocity(pointer, frame), seconds);
        if (next === view || !this._options.autoPan()) {
            drag.pan = undefined;
            return;
        }
        this._options.view.value = next;
        this._preview(drag, drag.id, pointer, frame);
        drag.pan.time = time;
        drag.pan.frame = requestAnimationFrame(this._pan);
    };

    private _preview(drag: Drag, id: string, pointer: Point, frame: DOMRect) {
        const model = this._options.model();
        const layout = this._options.layout();
        const {items} = layout;
        const parent = model.parents.get(id);
        const source = items.get(id);
        const parentItem = parent && items.get(parent.id);
        if (!parentItem || !source) {
            return;
        }
        const view = this._options.view.peek();
        const dx = pointer.x - drag.x + drag.origin.x - view.x;
        const dy = pointer.y - drag.y + drag.origin.y - view.y;
        const preview = drag.preview ??= new ReorderPreview(this._host, layout, drag.ids);
        if (!preview.move(dx / view.zoom, dy / view.zoom)) {
            return;
        }
        drag.target?.classList.remove('is-target');
        drag.target = undefined;
        const previous = drag.position;
        drag.position = undefined;
        if (pointer.x < frame.left || pointer.x > frame.right || pointer.y < frame.top || pointer.y > frame.bottom) {
            preview.hide();
            return;
        }
        const point = toWorld(pointer, view, frame);
        for (const item of items.values()) {
            const target = item.node;
            if (drag.ids.has(target.id) || Math.abs(point.x - item.x) > item.width / 2) {
                continue;
            }
            const offset = point.y - item.y - preview.offset(target.id);
            if (Math.abs(offset) > item.height / 2) {
                continue;
            }
            if (model.contains(drag.ids, target.id)) {
                preview.hide();
                return;
            }
            if (item.side && Math.abs(offset) >= item.height / 4) {
                const owner = model.parents.get(target.id)!;
                if (owner.readonly) {
                    preview.hide();
                    return;
                }
                const siblings = owner.children!.filter(node => !drag.ids.has(node.id));
                const index = siblings.indexOf(target) + Number(offset > 0);
                drag.position = {parentId: owner.id, index, side: owner === model.root ? item.side : undefined};
                preview.show(items.get(owner.id)!, index, item.side, true);
                return;
            }
            preview.hide(target.id);
            if (item !== preview.parent && !target.readonly) {
                drag.target = this._host.querySelector(`.mindmap-node[data-id="${CSS.escape(target.id)}"]`) ?? undefined;
                drag.target?.classList.add('is-target');
                drag.position = {parentId: target.id};
            }
            return;
        }
        if (previous && preview.holds(point)) {
            drag.position = previous;
            return;
        }

        if (!preview.parent) {
            preview.hide();
            return;
        }
        const side = parent === model.root ? (point.x < 0 ? 'left' : 'right') : source.side!;
        const index = dropIndex(items, parent.children!, id, side, point.y, preview.positions, drag.ids);
        drag.position = {parentId: parent.id, index, side: parent === model.root ? side : undefined};
        preview.show(parentItem, index, side);
    }

    private _end = () => {
        const drag = this._drag;
        this._clear();
        if (!drag?.id || !drag.position || !this._options.enabled()) {
            return;
        }
        const moved = this._options.move([...drag.ids], drag.position);
        if (moved && drag.position.index !== undefined && drag.preview && this._host.isConnected) {
            this._settling = drag.preview;
            this._settling.settle(this._options.layout(), () => {
                this._settling = undefined;
            });
        }
    };

    private _clear() {
        this._settling?.clear();
        this._settling = undefined;
        const drag = this._drag;
        if (drag?.pan) {
            cancelAnimationFrame(drag.pan.frame);
        }
        drag?.unbind();
        this._host.classList.remove('is-panning', 'is-moving');
        drag?.target?.classList.remove('is-target');
        drag?.preview?.clear();
        this._drag = undefined;
    }

    cancel = () => {
        if (this._drag) {
            this.destroy();
            this._binding = this._bind();
        } else if (this._settling) {
            this._clear();
        }
    };

    destroy() {
        this._clear();
        this._binding.destroy();
    }
}
