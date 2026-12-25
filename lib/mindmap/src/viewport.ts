import type {Point, Rect, Size} from './layout';

export interface Viewport extends Point {
    zoom: number;
}

export function clampZoom(zoom: number, min = 0.2, max = 4) {
    const lower = Number.isFinite(min) && min > 0 ? min : 0.2;
    return Math.max(lower, Math.min(Number.isFinite(max) ? max : 4, Number.isFinite(zoom) ? zoom : 1));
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

export function reveal(box: Rect, view: Viewport, size: Size): Viewport {
    if (!size.width || !size.height) {
        return view;
    }
    const p = toScreen(box, view, {...size, x: 0, y: 0});
    const shift = (center: number, length: number, limit: number) => {
        const margin = Math.min(limit / 2, length * view.zoom / 2 + 24);
        return Math.min(limit - margin, Math.max(center, margin)) - center;
    };
    const x = shift(p.x, box.width, size.width);
    const y = shift(p.y, box.height, size.height);
    return x || y ? {...view, x: view.x + x, y: view.y + y} : view;
}

export function visibleArea(view: Viewport, size: Size): Rect {
    const width = size.width / view.zoom;
    const height = size.height / view.zoom;
    return {x: -view.x / view.zoom - width / 2, y: -view.y / view.zoom - height / 2, width, height};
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
