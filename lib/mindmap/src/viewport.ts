import type {Layout, Point, Rect, Size} from './layout';

export interface Viewport extends Point {
    zoom: number;
}

export function clampZoom(zoom: number, min = 0.2, max = 4) {
    const lower = Number.isFinite(min) && min > 0 ? min : 0.2;
    return Math.max(lower, Math.min(Number.isFinite(max) ? max : 4, Number.isFinite(zoom) ? zoom : 1));
}

type CanvasSize = Size & {outlineLeft?: number};

/** The overlay reduces usable space, but the stage origin remains at the center of the whole canvas. */
function usableWidth({width, outlineLeft}: CanvasSize) {
    // A nearly full-screen outline leaves no useful space to fit a map.
    return outlineLeft && outlineLeft >= 96 ? Math.min(width, outlineLeft) : width;
}

/** Fit below the top toolbar, avoiding the bottom-left controls. */
export function fitViewport(bounds: Rect, size: CanvasSize, controls?: Rect & {toolbarBottom?: number}, min?: number, max?: number, preferred = 1): Viewport {
    const right = usableWidth(size);
    const padding = Math.min(24, right / 8, size.height / 8);
    const width = right - 2 * padding;
    const floor = size.height - padding;
    const toolbar = controls?.toolbarBottom;
    const ceiling = toolbar && toolbar + 8 < floor ? Math.max(padding, toolbar + 8) : padding;
    const height = floor - ceiling;
    const scale = (w: number, h: number) => Math.min(w / bounds.width, h / bounds.height, preferred);
    let zoom = scale(width, height);
    let x = right / 2;
    let y = Math.max(ceiling + bounds.height * zoom / 2, Math.min(size.height / 2, floor - bounds.height * zoom / 2));
    if (controls) {
        const left = controls.x + controls.width + 8;
        const bottom = controls.y - 8;
        if (x - bounds.width * zoom / 2 < left && y + bounds.height * zoom / 2 > bottom) {
            const above = scale(width, bottom - ceiling);
            const beside = scale(right - left - padding, height);
            if (above > 0 && above >= beside) {
                zoom = above;
                y = Math.min(y, bottom - bounds.height * zoom / 2);
            } else if (beside > 0) {
                zoom = beside;
                x = Math.max(x, left + bounds.width * zoom / 2);
            }
        }
    }
    // Fitting large trees may require a scale below the default manual zoom range.
    zoom = clampZoom(zoom, min ?? Math.min(zoom, 0.2), max);
    return {
        x: x - size.width / 2 - (bounds.x + bounds.width / 2) * zoom,
        y: y - size.height / 2 - (bounds.y + bounds.height / 2) * zoom,
        zoom,
    };
}

export function toScreen(point: Point, view: Viewport, frame: Rect): Point {
    return {
        x: frame.x + frame.width / 2 + view.x + point.x * view.zoom,
        y: frame.y + frame.height / 2 + view.y + point.y * view.zoom,
    };
}

export function toWorld(point: Point, view: Viewport, frame: Rect): Point {
    return {
        x: (point.x - frame.x - frame.width / 2 - view.x) / view.zoom,
        y: (point.y - frame.y - frame.height / 2 - view.y) / view.zoom,
    };
}

/** WheelEvent has no device flag. Keep a fast swipe and its momentum together after a fine-grained start. */
export function isTrackpadPan(event: Pick<WheelEvent, 'deltaMode' | 'deltaX' | 'deltaY'>, active: boolean) {
    const {deltaMode, deltaX, deltaY} = event;
    if (deltaMode !== 0 || (!deltaX && !deltaY)) {
        return false;
    }
    return active || deltaX !== 0 || Math.abs(deltaY) < 40 || !Number.isInteger(deltaY);
}

/** One wheel notch is typically 100 pixels, three lines or one page. Keep fractional trackpad input. */
export function wheelZoom(zoom: number, deltaY: number, deltaMode: number) {
    const unit = deltaMode === 1 ? 3 : deltaMode === 2 ? 1 : 100;
    const steps = Math.max(-1, Math.min(1, -deltaY / unit));
    return zoom * 1.2 ** steps;
}

/** Translate by the change in the anchor's scaled coordinates to keep its screen position fixed. */
export function zoomAt(view: Viewport, zoom: number, point: Point, frame: Rect): Viewport {
    const anchor = toWorld(point, view, frame);
    const delta = view.zoom - zoom;
    return {x: view.x + anchor.x * delta, y: view.y + anchor.y * delta, zoom};
}

/** Edge velocity in screen pixels per second, independent of zoom and refresh rate. */
export function edgeVelocity(point: Point, frame: Rect): Point {
    const x = point.x - frame.x;
    const y = point.y - frame.y;
    if (x < 0 || x > frame.width || y < 0 || y > frame.height) {
        return {x: 0, y: 0};
    }
    const speed = (offset: number, length: number) => {
        const edge = Math.min(56, length / 4);
        const distance = Math.min(offset, length - offset);
        return distance >= edge ? 0 : (offset < edge ? 720 : -720) * (1 - distance / edge) ** 2;
    };
    return {x: speed(x, frame.width), y: speed(y, frame.height)};
}

/** Stop when the farthest edge of the graph reaches the center, without snapping a manually panned view. */
export function panByEdge(view: Viewport, bounds: Rect, velocity: Point, seconds: number): Viewport {
    const move = (current: number, speed: number, start: number, length: number) => {
        const next = current + speed * seconds;
        return speed > 0
            ? Math.max(current, Math.min(next, -start * view.zoom))
            : Math.min(current, Math.max(next, -(start + length) * view.zoom));
    };
    const x = move(view.x, velocity.x, bounds.x, bounds.width);
    const y = move(view.y, velocity.y, bounds.y, bounds.height);
    return x === view.x && y === view.y ? view : {...view, x, y};
}

export function reveal(box: Rect, view: Viewport, size: CanvasSize): Viewport {
    if (!size.width || !size.height) {
        return view;
    }
    const p = toScreen(box, view, {...size, x: 0, y: 0});
    const shift = (center: number, length: number, limit: number) => {
        const margin = Math.min(limit / 2, length * view.zoom / 2 + 24);
        return Math.min(limit - margin, Math.max(center, margin)) - center;
    };
    const x = shift(p.x, box.width, usableWidth(size));
    const y = shift(p.y, box.height, size.height);
    return x || y ? {...view, x: view.x + x, y: view.y + y} : view;
}

export function visibleArea(view: Viewport, size: Size): Rect {
    const width = size.width / view.zoom;
    const height = size.height / view.zoom;
    return {x: -view.x / view.zoom - width / 2, y: -view.y / view.zoom - height / 2, width, height};
}

/** Keep the same point under the user's eye without bringing an offscreen selection back. */
export function anchorViewport(view: Viewport, size: Size, before: Point, after: Point): Viewport {
    const area = visibleArea(view, size);
    if (before.x < area.x || before.x > area.x + area.width || before.y < area.y || before.y > area.y + area.height) {
        return view;
    }
    const x = view.x + (before.x - after.x) * view.zoom;
    const y = view.y + (before.y - after.y) * view.zoom;
    return x === view.x && y === view.y ? view : {x, y, zoom: view.zoom};
}

/** Center a one-sided tree horizontally, keeping its root reachable on narrow canvases. */
export function layoutOrigin({branchSide, bounds, center}: Layout, view: Viewport, size: Size) {
    if (!branchSide) {
        return 0;
    }
    const limit = Math.max(0, (size.width - center.width * view.zoom) / 2 - 24);
    return Math.max(-limit, Math.min(limit, -(bounds.x + bounds.width / 2) * view.zoom));
}

/** Use a stable extent while the viewport frame is being dragged. */
export function minimapBounds(bounds: Rect, area: Rect): Rect {
    const x = Math.min(bounds.x, area.x) - 32;
    const y = Math.min(bounds.y, area.y) - 32;
    return {
        x, y,
        width: Math.max(bounds.x + bounds.width, area.x + area.width) - x + 32,
        height: Math.max(bounds.y + bounds.height, area.y + area.height) - y + 32,
    };
}
