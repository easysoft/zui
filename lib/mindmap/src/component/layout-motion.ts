import {connectionPath} from '../layout';

import type {Layout, Point, Rect} from '../layout';
import type {MindmapNode} from '../types';

export function motionEnabled(animation = true) {
    return animation && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Visual copies live in an inert layer and must not participate in selection or form submission. */
export function copyVisual(source: HTMLElement) {
    const element = source.cloneNode(true) as HTMLElement;
    element.classList.remove('is-cut', 'is-selected');
    element.removeAttribute('role');
    element.removeAttribute('aria-selected');
    element.removeAttribute('aria-labelledby');
    for (const item of [element, ...element.querySelectorAll('[id], [data-id], [name]')]) {
        item.removeAttribute('id');
        item.removeAttribute('data-id');
        item.removeAttribute('name');
    }
    return element;
}

interface Motion {
    element: HTMLElement;
    box: Rect;
    base: Point;
    start: Point;
    end: Point;
    opacity: number;
    initial: number;
    leaving: boolean;
    outside: number;
}

export interface LayoutChange {
    id?: string;
    from: Layout;
    title?: boolean;
    fold?: boolean;
    /** null means a layout change without an active node. Explicit edits use their own reveal behavior. */
    anchor?: string | null;
    offset?: Point;
    leaving?: HTMLElement[];
    previous?: ReadonlyMap<string, Motion>;
}

/** Ease branches and their edges together using the measured layout, without reading geometry per frame. */
export function animateLayoutChange(host: HTMLElement, change: LayoutChange, to: Layout, parents: ReadonlyMap<string, MindmapNode>, area: Rect, done: () => void) {
    const {from, previous} = change;
    const stage = host.querySelector<HTMLElement>('.mindmap-stage')!;
    const moving = new Map<string, Motion>();
    const edges: {element: SVGPathElement; source: Rect; target: Rect; motion?: Motion; id: string}[] = [];
    // A segment can only be skipped if both endpoints stay beyond the same viewport edge.
    const outside = (box: Rect, {x, y}: Point = box) => {
        if (!area.width || !area.height) {
            return 0;
        }
        const horizontal = x + box.width / 2 < area.x ? 1 : x - box.width / 2 > area.x + area.width ? 2 : 0;
        const vertical = y + box.height / 2 < area.y ? 4 : y - box.height / 2 > area.y + area.height ? 8 : 0;
        return horizontal | vertical;
    };
    const add = (id: string, element: HTMLElement, leaving = false) => {
        const before = from.items.get(id);
        const after = to.items.get(id);
        const base = leaving ? before : after;
        if (!base || (before && after && before.node !== after.node)) {
            return;
        }
        const prior = previous?.get(id);
        let start: Point | undefined = prior?.box ?? before;
        // The stage already uses the new view. Express the first frame in those same coordinates.
        if (start && change.offset) {
            start = {x: start.x + change.offset.x, y: start.y + change.offset.y};
        }
        let end: Point = base;
        // Newly visible and disappearing children travel partway towards their parent.
        if (change.fold && (!before || leaving)) {
            const parentId = parents.get(id)?.id;
            const parent = parentId && (moving.get(parentId)?.box ?? to.items.get(parentId) ?? from.items.get(parentId));
            if (parent) {
                const near = {x: base.x + (parent.x - base.x) / 3, y: base.y + (parent.y - base.y) / 3};
                if (leaving) {
                    end = near;
                } else {
                    start ??= near;
                }
            }
        }
        if (!start) {
            return;
        }
        if (change.title && id === change.id) {
            start = {x: end.x, y: start.y};
        }
        const initial = prior?.opacity ?? (before ? 1 : 0);
        if (leaving || initial < 1 || start.x !== end.x || start.y !== end.y) {
            const clip = outside(base, start) & outside(base, end);
            moving.set(id, {element, box: {...base}, base, start, end, initial, opacity: initial, leaving, outside: clip});
        }
    };
    for (const element of stage.querySelectorAll<HTMLElement>(':scope > .mindmap-node')) {
        add(element.dataset.id!, element);
    }
    // Preact already removed the folded subtree. Only the short-lived visual copy remains.
    let layer: HTMLElement | undefined;
    if (change.leaving?.length) {
        layer = document.createElement('div');
        layer.className = 'mindmap-leaving';
        layer.inert = true;
        layer.setAttribute('aria-hidden', 'true');
        const lines = stage.querySelector('.mindmap-lines')!.cloneNode(false);
        layer.append(lines);
        for (const source of change.leaving) {
            const id = source.dataset.id!;
            const item = from.items.get(id);
            const parent = parents.get(id)?.id;
            const owner = parent && (moving.get(parent)?.box ?? to.items.get(parent) ?? from.items.get(parent));
            if (!item || !owner || to.items.has(id)) {
                continue;
            }
            add(id, source, true);
            const motion = moving.get(id)!;
            if (!motion.outside) {
                motion.element = copyVisual(source);
                layer.append(motion.element);
            }
            if (motion.outside & (moving.get(parent!)?.outside ?? outside(owner))) {
                continue;
            }
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('class', 'mindmap-edge');
            path.setAttribute('stroke', item.color);
            lines.appendChild(path);
            edges.push({element: path, id, source: owner, target: motion.box, motion});
        }
        stage.append(layer);
    }
    if (!moving.size) {
        layer?.remove();
        return;
    }
    for (const element of stage.querySelectorAll<SVGPathElement>(':scope > .mindmap-lines > .mindmap-edge')) {
        const id = element.dataset.id!;
        const parent = parents.get(id)?.id;
        if (parent && (moving.has(parent) || moving.has(id))) {
            const source = moving.get(parent)?.box ?? to.items.get(parent)!;
            const motion = moving.get(id);
            const target = motion?.box ?? to.items.get(id)!;
            if (!((motion?.outside ?? outside(target)) & (moving.get(parent)?.outside ?? outside(source)))) {
                edges.push({element, source, target, id, motion});
            }
        }
    }

    let frame: number;
    const start = performance.now();
    const finish = (layout = to) => {
        cancelAnimationFrame(frame);
        layer?.remove();
        moving.forEach(({element, initial, outside, leaving}) => {
            if (outside || leaving) {
                return;
            }
            element.style.translate = '';
            if (initial < 1) {
                element.style.opacity = '';
            }
        });
        for (const edge of edges) {
            edge.element.setAttribute('d', layout.items.get(edge.id)?.path ?? '');
            if (edge.motion && edge.motion.initial < 1) {
                edge.element.style.opacity = '';
            }
        }
        done();
        return moving;
    };
    const tick = (time: number) => {
        const remaining = Math.min(1, Math.max(0, 1 - (time - start) / 180)) ** 3;
        if (!remaining) {
            finish();
            return;
        }
        moving.forEach((motion) => {
            const {element, base, box, start, end, initial} = motion;
            box.x = end.x + (start.x - end.x) * remaining;
            box.y = end.y + (start.y - end.y) * remaining;
            if (motion.leaving || initial < 1) {
                motion.opacity = motion.leaving ? initial * remaining : 1 - (1 - initial) * remaining;
            }
            if (motion.outside) {
                return;
            }
            element.style.translate = `${box.x - base.x}px ${box.y - base.y}px`;
            if (motion.leaving || initial < 1) {
                element.style.opacity = String(motion.opacity);
            }
        });
        for (const edge of edges) {
            edge.element.setAttribute('d', connectionPath(edge.source, edge.target));
            if (edge.motion && (edge.motion.leaving || edge.motion.initial < 1)) {
                edge.element.style.opacity = String(edge.motion.opacity);
            }
        }
        frame = requestAnimationFrame(tick);
    };
    tick(start);
    return finish;
}
