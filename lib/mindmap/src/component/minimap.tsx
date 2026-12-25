import {Component} from 'preact';
import {minimapBounds, visibleArea} from '../viewport';
import {listenForDragCancel} from './drag';

import type {JSX} from 'preact';
import type {ReadonlySignal} from '@zui/core';
import type {Layout, Rect, Size} from '../layout';
import type {Viewport} from '../viewport';

interface MinimapProps {
    layout: Layout;
    size: ReadonlySignal<Size>;
    view: ReadonlySignal<Viewport>;
    onPan: (view: Viewport) => void;
}

/** The geometry stays fixed during pan and zoom. Only the viewport rectangle changes. */
class Overview extends Component<{layout: Layout}> {
    shouldComponentUpdate(next: {layout: Layout}) {
        return this.props.layout !== next.layout;
    }

    render({layout}: {layout: Layout}) {
        // The overview has no individual hit targets. Batch its geometry by branch color.
        const groups = new Map<string, {lines: string[]; boxes: string[]}>();
        for (const {x, y, width, height, path, color} of layout.items.values()) {
            let group = groups.get(color);
            if (!group) {
                group = {lines: [], boxes: []};
                groups.set(color, group);
            }
            if (path) {
                group.lines.push(path);
            }
            group.boxes.push(`M${x - width / 2},${y - height / 2}h${width}v${height}h${-width}Z`);
        }
        return (
            <g>
                {[...groups].map(([color, {lines, boxes}]) => (
                    <g key={color}>
                        {!!lines.length && <path d={lines.join(' ')} fill="none" stroke={color} strokeWidth={5} />}
                        <path d={boxes.join(' ')} fill={color} />
                    </g>
                ))}
            </g>
        );
    }
}

export class Minimap extends Component<MinimapProps> {
    private _drag?: {svg: SVGSVGElement; pointerId: number; x: number; y: number; view: Viewport; scale: number; bounds: Rect; unbind: () => void};

    private _start = (event: JSX.TargetedPointerEvent<SVGSVGElement>) => {
        const svg = event.currentTarget;
        const scale = svg.getScreenCTM()?.a;
        if (!scale || event.button !== 0 || this._drag) {
            return;
        }
        const view = this.props.view.peek();
        const bounds = minimapBounds(this.props.layout.bounds, visibleArea(view, this.props.size.peek()));
        svg.setPointerCapture(event.pointerId);
        this._drag = {svg, pointerId: event.pointerId, x: event.clientX, y: event.clientY, view, scale, bounds, unbind: listenForDragCancel(this._end)};
    };

    private _move = (event: JSX.TargetedPointerEvent<SVGSVGElement>) => {
        const drag = this._drag;
        if (drag && drag.pointerId === event.pointerId) {
            const {view, scale} = drag;
            this.props.onPan({
                x: view.x - (event.clientX - drag.x) * view.zoom / scale,
                y: view.y - (event.clientY - drag.y) * view.zoom / scale,
                zoom: view.zoom,
            });
        }
    };

    private _clear() {
        const drag = this._drag;
        this._drag = undefined;
        drag?.unbind();
        if (drag?.svg.hasPointerCapture(drag.pointerId)) {
            drag.svg.releasePointerCapture(drag.pointerId);
        }
    }

    private _end = () => {
        if (this._drag) {
            this._clear();
            this.forceUpdate();
        }
    };

    componentDidUpdate(previous: MinimapProps) {
        if (this._drag && (previous.layout !== this.props.layout || this._drag.view.zoom !== this.props.view.peek().zoom)) {
            this._end();
        }
    }

    componentWillUnmount() {
        this._clear();
    }

    render({layout, view, size}: MinimapProps) {
        const area = visibleArea(view.value, size.value);
        const {x, y, width, height} = this._drag?.bounds ?? minimapBounds(layout.bounds, area);
        return (
            <svg
                className="mindmap-minimap"
                aria-hidden="true"
                viewBox={`${x} ${y} ${width} ${height}`}
                onPointerDown={this._start}
                onPointerMove={this._move}
                onPointerUp={this._end}
                onPointerCancel={this._end}
                onLostPointerCapture={this._end}
            >
                {!!size.value.width && <Overview layout={layout} />}
                <rect className="mindmap-frame" {...area} vectorEffect="non-scaling-stroke" />
            </svg>
        );
    }
}
