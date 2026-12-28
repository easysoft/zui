import {Moveable} from '@zui/dnd';
import {dropIndex} from '../layout';
import {isProtected} from '../model';
import {edgeVelocity, panByEdge, toWorld} from '../viewport';
import {ReorderPreview, type PreviewSource} from './reorder';
import {previewOutline} from './outline-drag';
import {DropHint} from './drop-hint';

import type {Signal} from '@zui/core';
import type {Translate} from '../i18n';
import type {ReferenceDraft} from './reference-lines';
import type {Layout, LayoutNode, Point, Rect} from '../layout';
import type {MindmapModel} from '../model';
import type {MindmapPosition} from '../types';
import type {Viewport} from '../viewport';

export const interactive = 'a, button, input, select, textarea, [contenteditable], [role="button"], [data-mindmap-control]';
export const dragThreshold = 4;

/** Only the current drag owns Escape. The normal selection stays intact. */
export function listenForDragCancel(cancel: () => void, setCopy?: (copy: boolean) => void) {
    const key = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && event.type === 'keydown') {
            event.preventDefault();
            event.stopPropagation();
            cancel();
        } else if (setCopy && event.key === 'Alt') {
            event.preventDefault();
            setCopy(event.type === 'keydown');
        }
    };
    window.addEventListener('blur', cancel);
    document.addEventListener('keydown', key, true);
    if (setCopy) {
        document.addEventListener('keyup', key, true);
    }
    return () => {
        window.removeEventListener('blur', cancel);
        document.removeEventListener('keydown', key, true);
        document.removeEventListener('keyup', key, true);
    };
}

export interface DragOptions {
    translate: Translate;
    view: Signal<Viewport>;
    pan: (view: Viewport) => void;
    onEnd: () => void;
    layout: () => Layout;
    model: () => MindmapModel;
    enabled: () => boolean;
    animation: () => boolean;
    autoPan: () => boolean;
    selection: () => readonly string[];
    boxCount: Signal<number | null>;
    referenceDraft: Signal<ReferenceDraft | null>;
    connect: (source: string, target: string) => boolean;
    outline: () => HTMLElement | null | undefined;
    select: (ids: readonly string[], outline?: boolean) => void;
    relayout: () => void;
    create: (position: MindmapPosition) => boolean;
    drop: (ids: string[], position: MindmapPosition, opened: readonly string[], copy: boolean) => boolean;
}

interface SelectionBox {
    element: HTMLElement;
    nodes: Map<string, HTMLElement>;
    base: Set<string>;
    selected: Set<string>;
}

/** Update only changed highlights. Rendering a thousand custom nodes on every frame stalls the pointer. */
function highlightBox(box: SelectionBox, ids: Set<string>) {
    const mark = (id: string, selected: boolean) => {
        const el = box.nodes.get(id);
        el?.classList.toggle('is-selected', selected);
        el?.setAttribute('aria-selected', String(selected));
    };
    for (const id of box.selected) {
        if (!ids.has(id)) {
            mark(id, false);
        }
    }
    for (const id of ids) {
        if (!box.selected.has(id)) {
            mark(id, true);
        }
    }
    box.selected = ids;
}

interface Drag extends Point, PreviewSource {
    id?: string;
    origin: Viewport;
    moved: boolean;
    unbind: () => void;
    box?: SelectionBox;
    linking: boolean;
    preview?: ReorderPreview;
    fromOutline?: {depth: number; x: number};
    outline?: ReturnType<typeof previewOutline>;
    inOutline?: boolean;
    hint?: DropHint;
    scrollTop?: number;
    target?: Element;
    position?: MindmapPosition;
    pointer?: Point;
    hover?: {id: string; timer: number};
    opened: string[];
    regions: Rect[];
    waiting?: boolean;
    pan?: {pointer: Point; time: number; frame: number};
}

/** Include the gaps between a revealed node and its children, so the pointer can reach them. */
function branchRegion(item: LayoutNode): Rect {
    let left = item.x - item.width / 2;
    let right = item.x + item.width / 2;
    const visit = (node: LayoutNode) => {
        left = Math.min(left, node.x - node.width / 2);
        right = Math.max(right, node.x + node.width / 2);
        node.children.forEach(visit);
    };
    visit(item);
    return {x: left - 6, y: item.y - item.span / 2 - 4, width: right - left + 12, height: item.span + 8};
}

/** Canvas nodes and outline grips share a single drag. The model changes only on a valid release. */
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

    get usingOutline() {
        return !!(this._drag?.fromOutline || this._drag?.inOutline);
    }

    get creating() {
        return !!this._drag?.draft;
    }

    get opened() {
        return this._drag?.opened;
    }

    get waiting() {
        return !!this._drag?.waiting;
    }

    private _bind() {
        return new Moveable(this._host, {
            selector: 'self', move: false, movingClass: '', hasMovingClass: '',
            onMoveStart: this._start, onMove: this._move, onMoveEnd: this._end,
        });
    }

    /** Keep native outline scrolling outside the grip. A captured pointer can move into either pane. */
    startOutline(event: PointerEvent) {
        const grip = (event.target as Element).closest<HTMLElement>('.mindmap-outline-grip');
        if (!grip || !event.isPrimary || this.active || this._start(event) === false) {
            return;
        }
        const drag = this._drag!;
        const unbind = drag.unbind;
        const {pointerId} = event;
        event.preventDefault();
        grip.setPointerCapture(pointerId);
        const move = (e: PointerEvent) => {
            if (e.pointerId === pointerId) {
                this._move(e);
                if (e.type === 'pointerup') {
                    this._end();
                }
            }
        };
        grip.addEventListener('pointermove', move);
        grip.addEventListener('pointerup', move);
        grip.addEventListener('pointercancel', this.cancel);
        grip.addEventListener('lostpointercapture', this.cancel);
        drag.unbind = () => {
            unbind();
            grip.removeEventListener('pointermove', move);
            grip.removeEventListener('pointerup', move);
            grip.removeEventListener('pointercancel', this.cancel);
            grip.removeEventListener('lostpointercapture', this.cancel);
            if (grip.hasPointerCapture(pointerId)) {
                grip.releasePointerCapture(pointerId);
            }
        };
    }

    private _start = (event: MouseEvent) => {
        this.suppressClick = false;
        const element = event.target as Element;
        const grip = element.closest('.mindmap-outline-grip');
        const creating = !!element.closest('.mindmap-node > .mindmap-add');
        const linking = !!element.closest('.mindmap-node > .mindmap-reference-handle');
        if (event.button !== 0 || (!grip && !creating && !linking && element.closest(interactive))) {
            return false;
        }
        const pressed = element.closest<HTMLElement>(grip ? '.mindmap-outline-item' : '.mindmap-node')?.dataset.id;
        const model = this._options.model();
        const ids = new Set<string>();
        let id: string | undefined;
        let draft: HTMLElement | undefined;
        if (pressed && (!this._options.enabled() || (!grip && (event.metaKey || event.ctrlKey || event.shiftKey)))) {
            return false;
        }
        if (linking) {
            if (!pressed || model.nodes.get(pressed)?.readonly || this._options.selection().length !== 1) {
                return false;
            }
            id = pressed;
        } else if (creating) {
            const parent = pressed && this._options.layout().items.get(pressed);
            if (!parent || parent.node.readonly) {
                return false;
            }
            draft = this._host.querySelector<HTMLElement>(`.mindmap-draft[data-depth="${parent.depth ? 2 : 1}"]`) ?? undefined;
            if (!draft) {
                return false;
            }
            id = pressed;
        } else if (pressed) {
            const selection = this._options.selection();
            const roots = model.branches(selection.includes(pressed) ? selection : [pressed]);
            if (!model.canMove(roots) || roots.some(node => !this._options.layout().items.get(node.id)?.depth) || (event.altKey && roots.some(isProtected))) {
                return false;
            }
            for (const node of roots) {
                ids.add(node.id);
                if (model.contains(node.id, pressed)) {
                    id = node.id;
                }
            }
        }
        const list = this._options.outline();
        (grip ? list : this._host)?.focus({preventScroll: true});
        if (this._drag || this._settling) {
            this._clear();
        }
        const origin = this._options.view.peek();
        const unbind = listenForDragCancel(this.cancel, ids.size ? this._setCopy : undefined);
        this._drag = {
            id, ids, origin, initial: this._options.layout(), x: event.clientX, y: event.clientY, moved: false,
            fromOutline: grip ? {depth: this._options.layout().items.get(pressed!)!.depth, x: event.clientX} : undefined,
            scrollTop: ids.size ? list?.scrollTop : undefined,
            unbind, opened: [], regions: [], draft, linking, copy: !!id && !creating && !linking && event.altKey,
        };
        if (!pressed && event.shiftKey) {
            const selected = new Set(this._options.selection());
            this._drag.box = {
                element: this._host.querySelector<HTMLElement>('.mindmap-selection-box')!,
                nodes: new Map(),
                base: event.ctrlKey || event.metaKey ? selected : new Set(),
                selected,
            };
        }
    };

    private _setCopy = (copy: boolean) => {
        const drag = this._drag;
        if (!drag?.id || drag.copy === copy) {
            return;
        }
        // Adding a protected descendant would clear undo history. Never fall back to moving it.
        if (copy && [...drag.ids].some(id => isProtected(this._options.model().nodes.get(id)!))) {
            this.cancel();
            return;
        }
        drag.copy = copy;
        drag.outline?.clear();
        drag.outline = undefined;
        drag.preview?.clear();
        drag.preview = undefined;
        if (drag.pointer) {
            this._preview(drag, drag.id, drag.pointer, this._host.getBoundingClientRect());
        }
    };

    private _move = (event: MouseEvent) => {
        const drag = this._drag;
        if (!drag) {
            return;
        }
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < dragThreshold) {
            return;
        }
        if (!drag.moved) {
            drag.moved = true;
            this._host.classList.add('is-moving');
            if (drag.fromOutline) {
                this._host.classList.add('is-from-outline');
            }
            if (drag.linking) {
                this._host.classList.add('is-linking');
            }
            if (drag.draft) {
                this._host.classList.add('is-creating');
            }
            if (drag.box) {
                this._host.classList.add('is-selecting');
                drag.box.element.hidden = false;
                for (const node of this._host.querySelectorAll<HTMLElement>('.mindmap-stage > .mindmap-node')) {
                    drag.box.nodes.set(node.dataset.id!, node);
                }
            }
        }
        this.suppressClick = true;
        const {id, origin} = drag;
        if (drag.box) {
            this._selectBox(drag, drag.box, event);
            return;
        }
        if (!id) {
            this._host.classList.add('is-panning');
            this._options.pan({...origin, x: origin.x + dx, y: origin.y + dy});
            return;
        }
        const pointer = {x: event.clientX, y: event.clientY};
        const frame = this._host.getBoundingClientRect();
        this._preview(drag, id, pointer, frame);
        if (drag.outline || drag.waiting) {
            return;
        }
        if (drag.pan) {
            drag.pan.pointer = pointer;
        } else if (this._options.autoPan()) {
            const velocity = edgeVelocity(pointer, frame);
            if (velocity.x || velocity.y) {
                drag.pan = {pointer, time: performance.now(), frame: requestAnimationFrame(this._pan)};
            }
        }
    };

    /** The box is in viewport pixels. Hit-test the visible tree in unscaled map coordinates. */
    private _selectBox(drag: Drag, box: SelectionBox, event: MouseEvent) {
        const frame = this._host.getBoundingClientRect();
        const x = Math.max(frame.left, Math.min(frame.right, event.clientX));
        const y = Math.max(frame.top, Math.min(frame.bottom, event.clientY));
        const left = Math.min(x, drag.x);
        const top = Math.min(y, drag.y);
        const width = Math.abs(x - drag.x);
        const height = Math.abs(y - drag.y);
        Object.assign(box.element.style, {
            left: `${left - frame.left}px`, top: `${top - frame.top}px`, width: `${width}px`, height: `${height}px`,
        });
        const start = toWorld({x: left, y: top}, drag.origin, frame);
        const end = toWorld({x: left + width, y: top + height}, drag.origin, frame);
        const ids = new Set(box.base);
        for (const item of drag.initial.items.values()) {
            if (item.x + item.width / 2 >= start.x && item.x - item.width / 2 <= end.x
                && item.y + item.height / 2 >= start.y && item.y - item.height / 2 <= end.y) {
                ids.add(item.node.id);
            }
        }
        highlightBox(box, ids);
        this._options.boxCount.value = ids.size;
    }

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
        if (!drag.pan) {
            return;
        }
        drag.pan.time = time;
        drag.pan.frame = requestAnimationFrame(this._pan);
    };

    private _open(drag: Drag, opened: string[]) {
        this._hover(drag);
        drag.preview?.clear();
        drag.preview = undefined;
        drag.outline?.clear();
        drag.outline = undefined;
        drag.opened = opened;
        drag.waiting = true;
        this._options.relayout();
    }

    private _hover(drag: Drag, id?: string) {
        if (id === drag.hover?.id) {
            return;
        }
        window.clearTimeout(drag.hover?.timer);
        drag.hover = undefined;
        if (id) {
            const timer = window.setTimeout(() => {
                if (this._drag === drag && drag.hover?.id === id) {
                    this._open(drag, [...drag.opened, id]);
                }
            }, 500);
            drag.hover = {id, timer};
        }
    }

    /** A reveal adds measurable DOM nodes. Reconnect the preview after the final size pass. */
    resume() {
        const drag = this._drag;
        if (drag?.waiting && drag.id && drag.pointer) {
            drag.waiting = false;
            const {items} = this._options.layout();
            drag.regions = drag.inOutline ? [] : drag.opened.map(id => branchRegion(items.get(id)!));
            this._preview(drag, drag.id, drag.pointer, this._host.getBoundingClientRect());
        }
    }

    /** Keep a temporary path open while crossing its descendants, including during list auto-scroll. */
    private _hoverOutline(drag: Drag, item: LayoutNode | undefined, middle: boolean) {
        const model = this._options.model();
        const outside = drag.opened.findIndex(id => !model.contains(id, item?.node.id));
        if (outside >= 0) {
            this._open(drag, drag.opened.slice(0, outside));
            return false;
        }
        const node = middle && item?.collapsed && item.node;
        this._hover(drag, node && node.children?.length && !node.readonly && !model.contains(drag.ids, node.id) ? node.id : undefined);
        return true;
    }

    /** Give the floating list priority over the canvas underneath it. */
    private _overOutline(drag: Drag, pointer: Point) {
        const list = this._options.outline();
        if (!list) {
            return false;
        }
        const rect = list.getBoundingClientRect();
        const inside = pointer.x >= rect.left && pointer.x < rect.right && pointer.y >= rect.top && pointer.y < rect.bottom;
        if (inside !== !!drag.inOutline) {
            drag.inOutline = inside;
            drag.hint?.hide();
            this._hover(drag);
            drag.outline?.clear();
            drag.outline = undefined;
            drag.preview?.clear();
            drag.preview = undefined;
            drag.target?.classList.remove('is-target');
            drag.target = undefined;
            drag.position = undefined;
            if (drag.pan) {
                cancelAnimationFrame(drag.pan.frame);
                drag.pan = undefined;
            }
            if (drag.opened.length) {
                this._open(drag, []);
                return true;
            }
        }
        if (inside) {
            drag.outline ??= previewOutline(list, this._options, drag.ids, drag.copy, drag.hint!,
                (item, middle) => this._hoverOutline(drag, item, middle), drag.fromOutline);
            drag.outline.move(pointer);
        }
        return inside;
    }

    private _preview(drag: Drag, id: string, pointer: Point, frame: DOMRect) {
        drag.pointer = pointer;
        if (drag.ids.size) {
            drag.hint ??= new DropHint(this._host.parentElement!, this._options.model(), drag.ids, this._options.translate);
            drag.hint.move(pointer, frame, drag.copy);
            if (!drag.waiting && this._overOutline(drag, pointer)) {
                return;
            }
        }
        const overlay = drag.ids.size && this._options.outline() && document.elementFromPoint?.(pointer.x, pointer.y);
        const outsideCanvas = pointer.x < frame.left || pointer.x > frame.right || pointer.y < frame.top || pointer.y > frame.bottom
            || (overlay && !this._host.contains(overlay));
        if (drag.draft && (outsideCanvas || Math.hypot(pointer.x - drag.x, pointer.y - drag.y) < dragThreshold || !this._host.contains(drag.draft))) {
            drag.position = undefined;
            drag.preview?.hide();
            return;
        }
        if (drag.waiting) {
            return;
        }
        const layout = this._options.layout();
        const {items} = layout;
        const source = items.get(id);
        if (!source) {
            return;
        }
        const view = this._options.view.peek();
        const point = toWorld(pointer, view, frame);
        if (drag.linking) {
            let target: LayoutNode | undefined;
            if (!outsideCanvas) {
                for (const item of items.values()) {
                    if (Math.abs(point.x - item.x) <= item.width / 2 && Math.abs(point.y - item.y) <= item.height / 2) {
                        if (item !== source && !source.node.references?.includes(item.node.id)) {
                            target = item;
                        }
                        break;
                    }
                }
            }
            const start = toWorld(drag, drag.origin, frame);
            this._options.referenceDraft.value = {start, point, target, side: start.x < source.x ? -1 : 1};
            return;
        }
        if (drag.draft && source.collapsed) {
            // A quick release can precede measurement of the temporarily revealed children.
            drag.position = {parentId: id, index: point.y < source.y ? 0 : source.node.children?.length};
            this._open(drag, [id]);
            return;
        }
        const enteringMap = drag.fromOutline && !drag.preview;
        const preview = drag.preview ??= new ReorderPreview(this._host, layout, drag, this._options.animation());
        if (drag.draft) {
            // The handle fixes the parent. Only a two-sided root can choose a direction.
            const side = source.side ?? layout.branchSide ?? (point.x < source.x ? 'left' : 'right');
            const index = dropIndex(items, source.node.children ?? [], undefined, side, point.y, preview.positions);
            drag.position = {parentId: id, index, side: !source.depth && !layout.branchSide ? side : undefined};
            preview.show(source, index, side, true);
            return;
        }
        const model = this._options.model();
        const parent = model.parents.get(id);
        const parentItem = parent && items.get(parent.id);
        if (!parentItem) {
            return;
        }
        // A grip is outside map coordinates. Anchor the branch itself under the pointer on entry.
        const start = drag.fromOutline && drag.initial.items.get(id);
        const dx = start ? point.x - start.x : (pointer.x - drag.x + drag.origin.x - view.x) / view.zoom;
        const dy = start ? point.y - start.y : (pointer.y - drag.y + drag.origin.y - view.y) / view.zoom;
        const badge = drag.copy ? {x: pointer.x - frame.left, y: pointer.y - frame.top} : undefined;
        // A grip may enter at the source center with zero offset. It still needs a fresh hit test.
        if (!preview.move(dx, dy, badge) && !enteringMap) {
            return;
        }
        drag.target?.classList.remove('is-target');
        drag.target = undefined;
        const previous = drag.position;
        drag.position = undefined;
        if (outsideCanvas) {
            drag.hint?.hide();
            preview.hide();
            this._hover(drag);
            if (drag.opened.length) {
                this._open(drag, []);
            }
            return;
        }
        let hit: LayoutNode | undefined;
        let folded: LayoutNode | undefined;
        let offset = 0;
        for (const item of items.values()) {
            const target = item.node;
            if ((!drag.fromOutline && drag.ids.has(target.id)) || Math.abs(point.x - item.x) > item.width / 2) {
                continue;
            }
            offset = point.y - item.y - preview.offset(target.id);
            // Background sorting can displace a folded node as the pointer approaches it.
            if (item.collapsed && !target.readonly && Math.abs(point.y - item.y) < item.height / 4 && !preview.holds(point)) {
                folded = item;
            }
            if (Math.abs(offset) <= item.height / 2) {
                hit = item;
                break;
            }
        }
        if (folded && (!hit || (hit === folded && Math.abs(offset) >= hit.height / 4))) {
            hit = folded;
            offset = 0;
            preview.hide();
        }
        if (!hit && previous && preview.holds(point)) {
            drag.position = previous;
            return;
        }
        const outside = drag.regions.findIndex((rect, i) => hit ? !model.contains(drag.opened[i], hit.node.id)
            : point.x < rect.x || point.x > rect.x + rect.width || point.y < rect.y || point.y > rect.y + rect.height);
        if (outside >= 0) {
            this._open(drag, drag.opened.slice(0, outside));
            return;
        }
        if (hit) {
            const item = hit;
            const target = item.node;
            const insert = item.side && Math.abs(offset) >= item.height / 4;
            const cycle = model.contains(drag.ids, target.id);
            this._hover(drag, !cycle && !insert && !target.readonly && item.collapsed && item.node.children?.length ? target.id : undefined);
            if (cycle) {
                drag.hint?.reject('dropCycle');
                preview.hide();
                return;
            }
            if (insert && item.side) {
                const owner = model.parents.get(target.id)!;
                if (owner.readonly) {
                    drag.hint?.reject('dropReadonly');
                    preview.hide();
                    return;
                }
                const siblings = drag.copy ? owner.children! : owner.children!.filter(node => !drag.ids.has(node.id));
                const index = siblings.indexOf(target) + Number(offset > 0);
                drag.position = {parentId: owner.id, index, side: owner === model.root && !layout.branchSide ? item.side : undefined};
                drag.hint?.show(drag.position, target.id, offset > 0);
                preview.show(items.get(owner.id)!, index, item.side, true);
                return;
            }
            preview.hide(target.id);
            if ((drag.copy || item !== preview.parent) && !target.readonly) {
                drag.target = this._host.querySelector(`.mindmap-node[data-id="${CSS.escape(target.id)}"]`) ?? undefined;
                drag.target?.classList.add('is-target');
                drag.position = {parentId: target.id};
                drag.hint?.show(drag.position);
            } else {
                drag.hint?.reject(target.readonly ? 'dropReadonly' : 'dropUnchanged');
            }
            return;
        }
        this._hover(drag);
        if (drag.fromOutline || drag.opened.length || !preview.parent) {
            drag.hint?.reject('dropOnNode');
            preview.hide();
            return;
        }
        const side = layout.branchSide ?? (parent === model.root ? (point.x < 0 ? 'left' : 'right') : source.side!);
        const index = dropIndex(items, parent.children!, drag.copy ? undefined : id, side, point.y, preview.positions, drag.copy ? undefined : drag.ids);
        drag.position = {parentId: parent.id, index, side: parent === model.root && !layout.branchSide ? side : undefined};
        drag.hint?.show(drag.position);
        preview.show(parentItem, index, side);
    }

    private _end = () => {
        const drag = this._drag;
        if (drag?.outline) {
            drag.position = drag.outline.position;
        }
        const selection = drag?.box && drag.moved ? [...drag.box.selected] : null;
        const target = drag?.linking ? this._options.referenceDraft.peek()?.target : undefined;
        const invalidDrop = (drag?.draft || drag?.scrollTop !== undefined) && !drag?.position;
        if (drag?.moved && (invalidDrop || (drag.linking && !target))) {
            this._restore(drag);
        }
        this._clear();
        if (selection) {
            this._options.select(selection);
            return;
        }
        if (!drag?.id || !this._options.enabled()) {
            return;
        }
        if (target) {
            this._options.connect(drag.id, target.node.id);
            return;
        }
        if (!drag.position) {
            return;
        }
        if (drag.draft) {
            this._options.create(drag.position);
            return;
        }
        const changed = this._options.drop([...drag.ids], drag.position, drag.opened, drag.copy);
        if (!changed) {
            if (drag.scrollTop !== undefined) {
                this._restore(drag);
            }
            return;
        }
        if (drag.fromOutline || drag.outline) {
            this._options.select(drag.copy ? this._options.selection() : [...drag.ids], !!drag.outline);
        }
        if (!drag.copy && drag.position.index !== undefined && drag.preview && this._host.isConnected) {
            this._settling = drag.preview;
            this._settling.settle(this._options.layout(), () => {
                this._settling = undefined;
            });
        }
    };

    private _restore(drag: Drag) {
        const list = this._options.outline();
        if (list && drag.scrollTop !== undefined) {
            list.scrollTop = drag.scrollTop;
        }
        this._options.view.value = drag.origin;
    }

    private _clear(destroying = false) {
        this._settling?.clear();
        this._settling = undefined;
        const drag = this._drag;
        window.clearTimeout(drag?.hover?.timer);
        if (drag?.box) {
            drag.box.element.hidden = true;
            this._host.classList.remove('is-selecting');
            highlightBox(drag.box, new Set(this._options.selection()));
            this._options.boxCount.value = null;
        }
        if (drag?.pan) {
            cancelAnimationFrame(drag.pan.frame);
        }
        drag?.unbind();
        drag?.outline?.clear();
        drag?.hint?.remove();
        if (drag?.linking) {
            this._options.referenceDraft.value = null;
        }
        this._host.classList.remove('is-panning', 'is-moving', 'is-creating', 'is-linking', 'is-from-outline');
        drag?.target?.classList.remove('is-target');
        drag?.preview?.clear();
        this._drag = undefined;
        if (drag && !destroying) {
            if (drag.opened.length) {
                this._options.relayout();
            }
            if (drag.moved) {
                this._options.onEnd();
            }
        }
    }

    cancel = () => {
        if (this._drag) {
            const drag = this._drag;
            if (drag.id) {
                this._restore(drag);
            }
            this._clear();
            if (!drag.fromOutline) {
                this._binding.destroy();
                this._binding = this._bind();
            }
        } else if (this._settling) {
            this._clear();
        }
    };

    destroy() {
        this._clear(true);
        this._binding.destroy();
    }
}
