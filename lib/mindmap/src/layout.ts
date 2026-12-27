import type {MindmapDensity, MindmapNode, MindmapSide} from './types';

const densities = {
    compact: {hSpace: 36, vSpace: 6},
    medium: {hSpace: 60, vSpace: 8},
    spacious: {hSpace: 68, vSpace: 14},
};

export function resolveDensity(density: MindmapDensity = 'medium') {
    return Object.hasOwn(densities, density) ? densities[density] : densities.medium;
}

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
    center: LayoutNode;
    branchSide?: MindmapSide;
    hSpace: number;
    items: Map<string, LayoutNode>;
    bounds: Rect;
    gap: number;
}

/** Each non-empty side drops one trailing gap, so compare signed branch spans including that gap. */
export function balanceSides({center, gap}: Layout) {
    const groups = new Map<number, MindmapNode[]>();
    let difference = 0;
    for (const {node, side, span} of center.children) {
        const weight = (side === 'left' ? 1 : -1) * (span + gap);
        difference += weight;
        if (!node.readonly && weight) {
            if (!groups.has(weight)) {
                groups.set(weight, []);
                groups.set(-weight, []);
            }
            groups.get(weight)!.push(node);
        }
    }

    // Equal-height branches are interchangeable. Transfer the last one to keep earlier branches stable.
    const sizes = [...groups.keys()].sort((a, b) => a - b);
    const changed = new Set<MindmapNode>();
    const flip = (weight: number) => {
        const node = groups.get(weight)!.pop()!;
        groups.get(-weight)!.push(node);
        if (!changed.delete(node)) {
            changed.add(node);
        }
    };
    const epsilon = 0.001;
    while (Math.abs(difference) > epsilon) {
        const choices = sizes.filter(size => groups.get(size)!.length);
        let best = difference;
        let first = 0;
        let second = 0;
        for (const weight of choices) {
            const next = difference - 2 * weight;
            if (Math.abs(next) + epsilon < Math.abs(best)) {
                best = next;
                first = weight;
            }
        }
        // Scan pairs in linear time. Opposite signs exchange two branches. Prefer a single move on ties.
        let low = 0;
        let high = choices.length - 1;
        while (low <= high && Math.abs(best) > epsilon) {
            const a = choices[low];
            const b = choices[high];
            const next = difference - 2 * (a + b);
            if ((low !== high || groups.get(a)!.length > 1) && Math.abs(next) + epsilon < Math.abs(best)) {
                best = next;
                first = a;
                second = b;
            }
            if (next > 0) {
                low++;
            } else {
                high--;
            }
        }
        if (!first) {
            break;
        }
        flip(first);
        if (second) {
            flip(second);
        }
        difference = best;
    }
    return changed;
}

const colors = ['#3977dd', '#8a5ac9', '#079583', '#db8132', '#d55877', '#4588ab'];

/** Keep a stable slot across reordering and palettes with different lengths. */
export function createBranchPalette() {
    const assigned = new WeakMap<MindmapNode, number>();
    let next = 0;
    return (node: MindmapNode, palette: readonly string[] = colors) => {
        let index = assigned.get(node);
        if (index === undefined) {
            index = next++;
            assigned.set(node, index);
        }
        return palette[index % palette.length];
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

function span(children: {span: number}[], gap: number) {
    return children.reduce((height, child) => height + child.span, 0) + Math.max(0, children.length - 1) * gap;
}

function stack<T extends {span: number}>(parent: Point, children: T[], gap: number, place: (child: T, y: number) => void) {
    let top = parent.y - span(children, gap) / 2;
    for (const child of children) {
        place(child, top + child.span / 2);
        top += child.span + gap;
    }
}

/** Project visible nodes without mutating the tree. A new parent changes both ancestor paths. */
export function previewOrder(parent: LayoutNode, sources: ReadonlySet<LayoutNode>, index: number, side: MindmapSide, gap: number, center = parent) {
    interface Projection {
        item: LayoutNode;
        span: number;
        children: Projection[];
    }
    const project = (item: LayoutNode): Projection => {
        const children = item.children.filter(child => !sources.has(child)).map(project);
        if (item === parent) {
            children.splice(index, 0, ...[...sources].map(source => ({item: source, span: source.span, children: []})));
        }
        return {item, children, span: Math.max(item.height, span(children, gap))};
    };
    const positions = new Map<LayoutNode, number>();
    const place = (child: Projection, y: number) => {
        positions.set(child.item, y);
        stack({x: child.item.x, y}, child.children, gap, place);
    };
    const {children} = project(center);
    if (center.depth) {
        stack(center, children, gap, place);
    } else {
        const direction = ({item}: Projection) => sources.has(item) ? side : item.side;
        stack(center, children.filter(child => direction(child) === 'left'), gap, place);
        stack(center, children.filter(child => direction(child) === 'right'), gap, place);
    }
    return positions;
}

export function layoutMindmap(
    root: MindmapNode, sizes: Map<string, Size>, folds: ReadonlyMap<string, boolean> | 'expand',
    hSpace = densities.medium.hSpace, vSpace = densities.medium.vSpace, branchColor = createBranchPalette(),
    direction?: MindmapSide | 'outline', rootColor = 'var(--mindmap-accent)', include?: (node: MindmapNode) => boolean,
): Layout {
    // An outline follows document order. Its single indentation direction never changes stored sides.
    const branchSide = direction === 'outline' ? 'right' : direction;
    const items = new Map<string, LayoutNode>();
    const gap = Math.max(vSpace, 0);

    function measure(node: MindmapNode, depth: number, side?: MindmapSide, color = rootColor): LayoutNode {
        const {width, height} = sizes.get(node.id) ?? {width: 80, height: 32};
        // A focused branch is a temporary root. Keep its stored fold and child order intact.
        const collapsed = depth > 0 && folds !== 'expand' && (folds.get(node.id) ?? !!node.collapsed);
        const item: LayoutNode = {node, depth, side, color: node.color ?? color, children: [], span: height, collapsed, x: 0, y: 0, width, height};
        items.set(node.id, item);
        if (!collapsed && node.children) {
            const children = include ? node.children.filter(include) : node.children;
            item.children = children.map(child => measure(child, depth + 1, side ?? branchSide ?? child.side, depth ? item.color : branchColor(child)));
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

    if (direction !== 'outline') {
        place(center, center.children.filter(item => item.side === 'left'), -1);
        place(center, center.children.filter(item => item.side === 'right'), 1);
    }
    return {items, center, branchSide, gap, hSpace: Math.max(0, hSpace), bounds: {x: minX, y: minY, width: maxX - minX, height: maxY - minY}};
}

/** Use just the selected boxes, even when a selected parent has visible descendants. */
export function selectionBounds({items}: Layout, ids: ReadonlySet<string>): Rect | undefined {
    let x = Infinity;
    let y = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const id of ids) {
        const item = items.get(id);
        if (item) {
            x = Math.min(x, item.x - item.width / 2);
            y = Math.min(y, item.y - item.height / 2);
            right = Math.max(right, item.x + item.width / 2);
            bottom = Math.max(bottom, item.y + item.height / 2);
        }
    }
    return x === Infinity ? undefined : {x, y, width: right - x, height: bottom - y};
}

export interface SiblingGap extends Rect {
    above: MindmapNode;
    below: MindmapNode;
}

/** Follow the subtree under the pointer. Opposite-side siblings can be interleaved in the data. */
export function siblingGap({center}: Layout, point: Point): SiblingGap | undefined {
    const side = point.x < center.x ? 'left' : 'right';
    let parent: LayoutNode | undefined = center;
    while (parent) {
        let above: LayoutNode | undefined;
        let below: LayoutNode | undefined;
        let branch: LayoutNode | undefined;
        for (const child of parent.children) {
            if (child.side !== side) {
                continue;
            }
            if (Math.abs(child.y - point.y) <= child.span / 2) {
                branch = child;
            }
            if (child.y > point.y) {
                below = child;
                break;
            }
            above = child;
        }
        if (above && below && !parent.node.readonly) {
            const top = above.y + above.height / 2;
            const bottom = below.y - below.height / 2;
            const height = Math.min(18, bottom - top);
            const y = (top + bottom) / 2;
            const x = (above.x + below.x) / 2;
            const width = (above.width + below.width) / 2;
            if (Math.abs(point.y - y) < height / 2 && Math.abs(point.x - x) < width / 2) {
                return {above: above.node, below: below.node, x, y, width, height};
            }
        }
        parent = branch;
    }
}

/** Insertion is relative to the next (or last) visible sibling on the chosen side. */
export function dropIndex(items: Map<string, LayoutNode>, siblings: MindmapNode[], id: string | undefined, side: MindmapSide, y: number, positions?: Map<LayoutNode, number>, moving?: ReadonlySet<string>) {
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
