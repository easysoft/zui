import {connectionPath} from '../layout';

import type {Layout, Rect} from '../layout';
import type {MindmapNode} from '../types';

interface Motion {
    element: HTMLElement;
    box: Rect;
    target: Rect;
    dx: number;
    dy: number;
}

/** Ease moved branches and their edges together. An edited title already has its new width. */
export function animateLayoutChange(host: HTMLElement, from: Layout, to: Layout, editedId: string | undefined, parents: ReadonlyMap<string, MindmapNode>, done: () => void) {
    if (from === to || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return;
    }
    const moving = new Map<string, Motion>();
    for (const element of host.querySelectorAll<HTMLElement>('.mindmap-stage > .mindmap-node')) {
        const key = element.dataset.id!;
        const before = from.items.get(key);
        const target = to.items.get(key);
        if (!before || !target || before.node !== target.node) {
            continue;
        }
        const dx = key === editedId ? 0 : before.x - target.x;
        const dy = before.y - target.y;
        if (dx || dy) {
            moving.set(key, {element, target, box: {...target}, dx, dy});
        }
    }
    if (!moving.size) {
        return;
    }

    const edges: {element: SVGPathElement; source: Rect; target: Rect; id: string}[] = [];
    for (const element of host.querySelectorAll<SVGPathElement>('.mindmap-lines > .mindmap-edge')) {
        const key = element.dataset.id!;
        const parent = parents.get(key)?.id;
        if (parent && (moving.has(parent) || moving.has(key))) {
            const source = moving.get(parent)?.box ?? to.items.get(parent)!;
            const target = moving.get(key)?.box ?? to.items.get(key)!;
            edges.push({element, source, target, id: key});
        }
    }

    let frame: number;
    const start = performance.now();
    const finish = (layout = to) => {
        cancelAnimationFrame(frame);
        moving.forEach(({element}) => {
            element.style.translate = '';
        });
        for (const edge of edges) {
            edge.element.setAttribute('d', layout.items.get(edge.id)?.path ?? '');
        }
        done();
    };
    const tick = (time: number) => {
        const remaining = Math.min(1, Math.max(0, 1 - (time - start) / 160)) ** 3;
        if (!remaining) {
            finish();
            return;
        }
        moving.forEach(({element, target, box, dx, dy}) => {
            box.x = target.x + dx * remaining;
            box.y = target.y + dy * remaining;
            element.style.translate = `${dx * remaining}px ${dy * remaining}px`;
        });
        for (const edge of edges) {
            edge.element.setAttribute('d', connectionPath(edge.source, edge.target));
        }
        frame = requestAnimationFrame(tick);
    };
    tick(start);
    return finish;
}
