import type {ReadonlySignal} from '@zui/core';
import type {Layout, LayoutNode, Point} from '../layout';
import type {DetailHint} from './node-detail';

/** Route around the outside of sibling rows, or bow above/below a horizontal tree edge. */
function referencePath(from: LayoutNode, to: LayoutNode) {
    const dx = Math.abs(from.x - to.x);
    const dy = Math.abs(from.y - to.y);
    if (dx < (from.width + to.width) / 2 + 28) {
        const sign = (from.side ?? to.side) === 'left' ? -1 : 1;
        const edge = (item: LayoutNode) => item.x + sign * (item.width / 2 + 5);
        const x1 = edge(from);
        const x2 = edge(to);
        const bend = sign * (Math.max(x1 * sign, x2 * sign) + Math.min(92, 26 + dy * 0.22));
        return `M${x1} ${from.y}C${bend} ${from.y} ${bend} ${to.y} ${x2} ${to.y}`;
    }
    const sign = from.y + to.y > 0 ? 1 : -1;
    const y1 = from.y + sign * (from.height / 2 + 5);
    const y2 = to.y + sign * (to.height / 2 + 5);
    const direction = Math.sign(to.x - from.x);
    const x1 = from.x + direction * (from.width / 2 - 12);
    const x2 = to.x - direction * (to.width / 2 - 12);
    const turn = (x2 - x1) / 4;
    const bend = sign * (Math.max(y1 * sign, y2 * sign) + Math.min(100, 25 + dx * 0.16));
    return `M${x1} ${y1}C${x1 + turn} ${bend} ${x2 - turn} ${bend} ${x2} ${y2}`;
}

export interface ReferenceDraft {
    start: Point;
    point: Point;
    side: number;
    target?: LayoutNode;
}

function draftPath({start, point, side, target}: ReferenceDraft) {
    const endSide = (target?.x ?? point.x) > start.x ? -1 : 1;
    const x = target ? target.x + endSide * (target.width / 2 + 5) : point.x;
    const y = target?.y ?? point.y;
    const bend = Math.min(90, 18 + Math.hypot(x - start.x, y - start.y) * 0.36);
    return `M${start.x} ${start.y}C${start.x + side * bend} ${start.y} ${x + endSide * bend} ${y} ${x} ${y}`;
}

interface ReferenceLinesProps {
    hint: ReadonlySignal<DetailHint | null>;
    draft: ReadonlySignal<ReferenceDraft | null>;
    layout: Layout;
    marker: string;
}

/** Only the overlay subscribes to hover and pointer motion, outside layout and image rendering. */
export function ReferenceLines({hint, draft, layout, marker}: ReferenceLinesProps) {
    const drag = draft.value;
    const value = hint.value;
    const origin = value?.origin && layout.items.get(value.origin);
    if (!drag && (!origin || typeof value?.content === 'string')) {
        return null;
    }
    const edge = (path: string, item?: LayoutNode) => (
        <g key={item?.node.id}>
            {item && <rect x={item.x - item.width / 2 - 3} y={item.y - item.height / 2 - 3} width={item.width + 6} height={item.height + 6} rx="7" />}
            <path className="mindmap-reference-edge" d={path} marker-end={`url(#${marker})`} />
        </g>
    );
    return (
        <svg className="mindmap-reference-lines" aria-hidden="true">
            <defs>
                <marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
                    <path d="M0 0 10 5 0 10 2 5Z" fill="currentColor" />
                </marker>
            </defs>
            {drag ? edge(draftPath(drag), drag.target) : origin && Array.isArray(value?.content) && value.content.map((id) => {
                const item = layout.items.get(id);
                return item && edge(value.incoming ? referencePath(item, origin) : referencePath(origin, item), item);
            })}
        </svg>
    );
}
