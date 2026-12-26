import type {MindmapNode, MindmapSide} from './types';

export interface Size {
    width: number;
    height: number;
}

export interface Point {
    x: number;
    y: number;
}

export type Rect = Point & Size;

/** x and y are node centers in unscaled map coordinates. */
export interface LayoutNode extends Rect {
    node: MindmapNode;
    children: LayoutNode[];
    depth: number;
    side?: MindmapSide;
    color: string;
    collapsed: boolean;
    span: number;
    path?: string;
}

export interface Layout {
    items: Map<string, LayoutNode>;
    bounds: Rect;
    gap: number;
}

const colors = ['#3977dd', '#8a5ac9', '#079583', '#db8132', '#d55877', '#4588ab'];

/** Default colors belong to branches for the lifetime of a document, independent of sibling order. */
export function createBranchPalette() {
    const assigned = new WeakMap<MindmapNode, string>();
    let next = 0;
    return (node: MindmapNode) => {
        let color = assigned.get(node);
        if (!color) {
            color = colors[next++ % colors.length];
            assigned.set(node, color);
        }
        return color;
    };
}

/** Use the same anchors for layout and for a child moving relative to its parent. */
export function connectionPath(parent: Rect, child: Rect, dx = 0, dy = 0) {
    const x = child.x + dx;
    const y = child.y + dy;
    const distance = x - parent.x;
    const widths = parent.width + child.width;
    if (Math.abs(distance) < widths / 2) {
        // Slide across the overlapping edges instead of flipping from left to right.
        const joint = parent.x + distance * parent.width / widths;
        const vertical = Math.sign(y - parent.y);
        const gap = Math.max(0, Math.abs(y - parent.y) - (parent.height + child.height) / 2);
        return `M${joint},${parent.y + vertical * parent.height / 2}v${vertical * gap}`;
    }
    const direction = Math.sign(distance);
    const start = parent.x + direction * parent.width / 2;
    const end = x - direction * child.width / 2;
    const middle = (start + end) / 2;
    return `M${start},${parent.y} C${middle},${parent.y} ${middle},${y} ${end},${y}`;
}

function span(children: LayoutNode[], gap: number) {
    return children.reduce((height, child) => height + child.span, 0) + Math.max(0, children.length - 1) * gap;
}

function stack(parent: LayoutNode, children: LayoutNode[], gap: number, place: (child: LayoutNode, y: number) => void) {
    let top = parent.y - span(children, gap) / 2;
    for (const child of children) {
        place(child, top + child.span / 2);
        top += child.span + gap;
    }
}

/** Reordering preserves every subtree's span. Only its center moves. */
export function previewOrder(parent: LayoutNode, sources: ReadonlySet<LayoutNode>, index: number, side: MindmapSide, gap: number) {
    const order = parent.children.filter(child => !sources.has(child));
    order.splice(index, 0, ...sources);
    const positions = new Map<LayoutNode, number>();
    const place = (child: LayoutNode, y: number) => positions.set(child, y);
    if (parent.depth) {
        stack(parent, order, gap, place);
    } else {
        const left = order.filter(child => (sources.has(child) ? side : child.side) === 'left');
        const right = order.filter(child => (sources.has(child) ? side : child.side) === 'right');
        stack(parent, left, gap, place);
        stack(parent, right, gap, place);
    }
    return positions;
}

export function layoutMindmap(
    root: MindmapNode, sizes: Map<string, Size>, temporary: Map<string, boolean>, hSpace = 60, vSpace = 8, branchColor = createBranchPalette(),
    branchSide?: MindmapSide,
): Layout {
    const items = new Map<string, LayoutNode>();
    const gap = Math.max(vSpace, 0);

    function measure(node: MindmapNode, depth: number, side?: MindmapSide, color = 'var(--mindmap-accent)'): LayoutNode {
        const {width, height} = sizes.get(node.id) ?? {width: 80, height: 32};
        // A focused branch is a temporary root. Keep its stored fold and child order intact.
        const collapsed = depth > 0 && (temporary.get(node.id) ?? !!node.collapsed);
        const item: LayoutNode = {node, depth, side, color: node.color ?? color, children: [], span: height, collapsed, x: 0, y: 0, width, height};
        items.set(node.id, item);
        if (!collapsed && node.children) {
            item.children = node.children.map(child => measure(child, depth + 1, side ?? child.side ?? branchSide, depth ? item.color : branchColor(child)));
            item.span = Math.max(height, span(item.children, gap));
        }
        return item;
    }

    const center = measure(root, 0);
    let minX = -center.width / 2;
    let minY = -center.height / 2;
    let maxX = -minX;
    let maxY = -minY;

    function place(parent: LayoutNode, children: LayoutNode[], direction: number) {
        const end = parent.x + direction * (parent.width / 2 + Math.max(0, hSpace));
        stack(parent, children, gap, (child, y) => {
            child.x = end + direction * child.width / 2;
            child.y = y;
            child.path = connectionPath(parent, child);
            minX = Math.min(minX, child.x - child.width / 2);
            maxX = Math.max(maxX, child.x + child.width / 2);
            minY = Math.min(minY, child.y - child.height / 2);
            maxY = Math.max(maxY, child.y + child.height / 2);
            place(child, child.children, direction);
        });
    }

    place(center, center.children.filter(item => item.side === 'left'), -1);
    place(center, center.children.filter(item => item.side === 'right'), 1);
    return {items, gap, bounds: {x: minX, y: minY, width: maxX - minX, height: maxY - minY}};
}

/** Insertion is relative to the next (or last) visible sibling on the chosen side. */
export function dropIndex(items: Map<string, LayoutNode>, siblings: MindmapNode[], id: string, side: MindmapSide, y: number, positions?: Map<LayoutNode, number>, moving?: ReadonlySet<string>) {
    let index = 0;
    let after: number | undefined;
    let original: number | undefined;
    for (const sibling of siblings) {
        if (sibling.id === id) {
            if (items.get(id)?.side === side) {
                original = index;
            }
            continue;
        }
        if (moving?.has(sibling.id)) {
            continue;
        }
        const item = items.get(sibling.id);
        if (item?.side === side) {
            if ((positions?.get(item) ?? item.y) > y) {
                // Opposite-side siblings must not turn a drop in the same slot into a change.
                return original ?? index;
            }
            original = undefined;
            after = index + 1;
        }
        index++;
    }
    return original ?? after ?? index;
}
