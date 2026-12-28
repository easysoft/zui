import {edgeVelocity} from '../viewport';

import type {DragOptions} from './drag';
import type {DropHint} from './drop-hint';
import type {Layout, LayoutNode, Point} from '../layout';
import type {MindmapPosition} from '../types';

interface Row {
    el: HTMLElement;
    item: LayoutNode;
    parent?: Row;
    index: number;
    top: number;
    bottom: number;
    end: number;
}

interface Gap {
    parent: Row;
    depth: number;
    index?: number;
    top: number;
    child?: boolean;
}

/** Take one geometry snapshot. Rows keep their size and position throughout the drag. */
function measureRows(host: HTMLElement, layout: Layout, moving: ReadonlySet<string>) {
    const rows: Row[] = [];
    const sources: Pick<Row, 'el' | 'top' | 'bottom'>[] = [];
    const path: Row[] = [];
    let skip = Infinity;
    for (const el of host.querySelectorAll<HTMLElement>('.mindmap-outline-item')) {
        const item = layout.items.get(el.dataset.id!)!;
        const {depth, node} = item;
        if (depth <= skip) {
            skip = moving.has(node.id) ? depth : Infinity;
        }
        const top = el.offsetTop;
        const bottom = top + el.offsetHeight;
        if (depth >= skip) {
            sources.push({el, top, bottom});
            continue;
        }
        // Indices refer to the destination array after the moving subtrees have been detached.
        path.length = Math.min(path.length, depth + 1);
        const index = (path[depth]?.index ?? -1) + 1;
        const row = {el, item, parent: path[depth - 1], index, top, bottom, end: bottom};
        path[depth] = row;
        rows.push(row);
    }
    // A sibling dropped after an expanded branch belongs below its last visible descendant.
    for (let i = rows.length - 1; i > 0; i--) {
        const row = rows[i];
        const parent = row.parent!;
        parent.end = Math.max(parent.end, row.end);
    }
    const padding = (el: Element) => parseFloat(getComputedStyle(el).paddingLeft) || 0;
    const indent = padding(host.querySelector('.mindmap-outline-item[data-depth="1"]')!) - padding(rows[0].el);
    return {rows, sources, indent: Math.max(1, indent)};
}

/** Find the row under the pointer and the gap between row centers in one pass. */
function hitRow<T extends Pick<Row, 'top' | 'bottom'>>(rows: T[], y: number) {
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
    const candidate = rows[low] && y >= rows[low].top ? rows[low] : rows[low - 1];
    const row = candidate && y >= candidate.top && y < candidate.bottom ? candidate : undefined;
    const offset = row ? (y - row.top) / (row.bottom - row.top) : 0;
    return {low, row, middle: offset > 0.25 && offset < 0.75, after: offset >= 0.75};
}

/** A gap may close several branches, but may never split a node from its following children. */
function insertion(rows: Row[], y: number, {low, row, middle, after}: ReturnType<typeof hitRow<Row>>, requested?: number): Gap | undefined {
    if (requested === undefined) {
        // A drag from the canvas has no starting indent. Use the same three zones as a map node.
        if (!row) {
            return;
        }
        if (!row.parent || middle) {
            return {parent: row, depth: row.item.depth + 1, top: (row.top + row.bottom) / 2, child: true};
        }
        return {parent: row.parent, depth: row.item.depth, index: row.index + Number(after), top: after ? row.end : row.top};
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

/** Only the active destination owns a preview. The shared drag commits the final position. */
export function previewOutline(
    host: HTMLElement,
    options: DragOptions,
    ids: ReadonlySet<string>,
    copy: boolean,
    hint: DropHint,
    onHover: (item: LayoutNode | undefined, middle: boolean) => boolean,
    origin?: {x: number; depth: number},
) {
    const marker = host.querySelector<HTMLElement>('.mindmap-outline-drop')!;
    const model = options.model();
    const keys = [...ids];
    const first = model.nodes.get(keys[0])!;
    const geometry = measureRows(host, options.layout(), copy ? new Set() : ids);
    geometry.sources.forEach(row => row.el.classList.add('is-outline-source'));
    marker.firstElementChild!.textContent = `${copy ? '+ ' : ''}${first.text}${keys.length > 1 ? ` +${keys.length - 1}` : ''}`;
    host.classList.add('is-reordering');
    let target: HTMLElement | undefined;
    let position: MindmapPosition | undefined;
    let pointer: Point;
    let frame = 0;
    let last = 0;
    let remainder = 0;

    const preview = () => {
        const rect = host.getBoundingClientRect();
        const requested = origin && origin.depth + Math.round((pointer.x - origin.x) / geometry.indent);
        const y = host.scrollTop + pointer.y - rect.top;
        const hit = hitRow(geometry.rows, y);
        if (!onHover(hit.row?.item, hit.middle)) {
            return;
        }
        const gap = insertion(geometry.rows, y, hit, requested);
        const dest = gap && {parentId: gap.parent.item.node.id, index: gap.index};
        const relative = !origin && !gap?.child ? hit.row?.item.node.id : undefined;
        if (gap && dest && hint.show(dest, relative, relative ? hit.after : undefined)) {
            position = dest;
        } else {
            position = undefined;
            if (!gap) {
                // Moving subtrees are absent from insertion rows, but still occupy their original space.
                const onSource = !origin && !copy && hitRow(geometry.sources, y).row;
                hint.reject(onSource ? 'dropCycle' : 'dropOnRow');
            }
        }
        const next = position ? gap?.parent.el : undefined;
        if (target !== next) {
            target?.classList.remove('is-outline-parent');
            target = next;
            target?.classList.add('is-outline-parent');
        }
        marker.hidden = !position;
        if (gap && position) {
            marker.classList.toggle('is-child', !!gap.child);
            marker.style.top = `${gap.top}px`;
            marker.style.setProperty('--mindmap-depth', String(gap.depth));
        }
        if (!frame && options.autoPan() && edgeVelocity(pointer, rect).y) {
            frame = requestAnimationFrame(scroll);
        }
    };
    const scroll = (time: number) => {
        frame = 0;
        const velocity = edgeVelocity(pointer, host.getBoundingClientRect()).y;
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
    host.addEventListener('scroll', preview);
    return {
        get position() {
            return position;
        },
        move(point: Point) {
            pointer = point;
            preview();
        },
        clear() {
            cancelAnimationFrame(frame);
            host.removeEventListener('scroll', preview);
            target?.classList.remove('is-outline-parent');
            geometry.sources.forEach(row => row.el.classList.remove('is-outline-source'));
            host.classList.remove('is-reordering');
            marker.hidden = true;
            marker.classList.remove('is-child');
            marker.firstElementChild!.textContent = '';
        },
    };
}
