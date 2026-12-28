import type {ReadonlySignal} from '@zui/core';
import type {LayoutNode, Size} from '../layout';
import type {Viewport} from '../viewport';

const icons = {
    task: 'M3 2h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1ZM5 8l2 2 4-4',
    priority: 'M3 14V2c4-3 6 3 10 0v7c-4 3-6-3-10 0',
    note: 'M2 2h12v8l-4 4H2ZM10 14v-4h4M5 5h6M5 8h2',
    link: 'm6 10 4-4M6 6 9.25 2.75a2.83 2.83 0 1 1 4 4L11 9M10 10l-3.25 3.25a2.83 2.83 0 0 1-4-4L5 7',
    reference: 'M2 3v5a3 3 0 0 0 3 3h9M10 7l4 4-4 4',
    bookmark: 'M3.5 2h9v12L8 11l-4.5 3z',
    copy: 'M6 6h8v8H6ZM10 3V2H2v8h1',
    move: 'M1.5 4v9h13V4h-7L6 2.5H1.5ZM5 8.5h6m-2-2 2 2-2 2',
    tags: 'M2 2h6l6 6-6 6-6-6zM5 5h.01',
    details: 'M2 2.5h12v11H2ZM9.5 2.5v11',
    more: 'M3 8h.01M8 8h.01M13 8h.01',
};

export interface NodeTool {
    icon: keyof typeof icons;
    text: string;
    active?: boolean;
    run: (button: HTMLButtonElement) => void;
}

interface NodeToolbarProps {
    label: string;
    tools: NodeTool[];
    view: ReadonlySignal<Viewport>;
    size: ReadonlySignal<Size>;
    anchor?: LayoutNode;
    items: LayoutNode[];
    onReturn: () => void;
}

/** Position in screen pixels so zoom never shrinks the buttons. Prefer space above the node. */
function position(item: LayoutNode, items: LayoutNode[], view: Viewport, size: Size, count: number) {
    const {zoom} = view;
    const x = size.width / 2 + view.x + item.x * zoom;
    const y = size.height / 2 + view.y + item.y * zoom;
    const halfW = item.width * zoom / 2;
    const halfH = item.height * zoom / 2;
    const width = count * 24 + 8;
    const height = 32;
    if (size.width && (x + halfW < 0 || x - halfW > size.width || y + halfH < 0 || y - halfH > size.height)) {
        return {display: 'none'};
    }
    const left = Math.max(6, Math.min(size.width - width - 6, x - width / 2));
    const gap = Math.max(halfH + 9, 32 * zoom + 3);
    const above = y - gap - height;
    const below = y + gap;
    const outside = x + (item.side === 'left' ? -halfW - width - 32 * zoom : halfW + 32 * zoom);
    // A dense stack of siblings often leaves room only on its outer edge.
    const slots = [[left, above], [left, below], [outside, y - height / 2], [outside, above], [outside, below]];
    for (const offset of [height + 8, 2 * (height + 8)]) {
        slots.push([left, above - offset], [left, below + offset]);
    }
    for (const [l, t] of slots) {
        if (l < 4 || l + width > size.width - 4 || t < 4 || t + height > size.height - 4) {
            continue;
        }
        if (!items.some(other => other !== item
            && Math.abs((other.y - item.y) * zoom + y - t - height / 2) < (other.height * zoom + height) / 2 + 3
            && Math.abs((other.x - item.x) * zoom + x - l - width / 2) < (other.width * zoom + width) / 2 + 3)) {
            return {left: l, top: t};
        }
    }
    return {left, top: Math.max(4, Math.min(size.height - height - 4, above >= 4 ? above : below))};
}

export function NodeToolbar({label, tools, anchor, items, view, size, onReturn}: NodeToolbarProps) {
    return (
        <div
            className="mindmap-node-tools"
            role="group"
            aria-label={label}
            data-mindmap-control=""
            style={anchor ? position(anchor, items, view.value, size.value, tools.length) : undefined}
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    onReturn();
                }
            }}
        >
            {tools.map(({icon, text, active, run}) => (
                <button
                    key={icon}
                    type="button"
                    title={text}
                    aria-label={text}
                    aria-pressed={active}
                    aria-haspopup={icon === 'more' || icon === 'priority' ? 'menu' : undefined}
                    aria-expanded={icon === 'more' || icon === 'priority' ? false : undefined}
                    onClick={(event) => {
                        event.stopPropagation();
                        onReturn();
                        run(event.currentTarget);
                    }}
                >
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d={icons[icon]} stroke-width={icon === 'more' ? 2.6 : undefined} /></svg>
                </button>
            ))}
        </div>
    );
}
