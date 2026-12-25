import {expect, it} from 'vitest';
import {clampZoom, minimapBounds, reveal, toScreen, toWorld, visibleArea, wheelZoom, zoomAt} from '../../lib/mindmap/src/viewport';

const frame = {x: 100, y: 50, width: 1000, height: 600};

it.each([[0.2, 652, 356], [1, 700, 340], [4, 880, 280]])('maps client and world coordinates at %sx', (zoom, x, y) => {
    const view = {x: 40, y: 10, zoom};
    const point = {x: 60, y: -20};
    expect(toScreen(point, view, frame)).toEqual({x, y});
    expect(toWorld({x, y}, view, frame)).toEqual(point);
    expect(toScreen(point, {...view, x: 80}, frame).x).toBe(x + 40);
    expect(visibleArea(view, frame)).toMatchObject(toWorld(frame, view, frame));
});

it('keeps the pointed world coordinate fixed after pan, fractional zoom and clamping', () => {
    const initial = {x: -136, y: 44, zoom: 1.37};
    const cursor = {x: 917, y: 179};
    const point = toWorld(cursor, initial, frame);
    let view = initial;
    for (const value of [1.415, 2.3, 5, 0.04, 1.37]) {
        view = zoomAt(view, clampZoom(value), cursor, frame);
        expect(toScreen(point, view, frame).x).toBeCloseTo(cursor.x, 8);
        expect(toScreen(point, view, frame).y).toBeCloseTo(cursor.y, 8);
    }
    expect(view.x).toBeCloseTo(initial.x, 8);
    expect(view.y).toBeCloseTo(initial.y, 8);
});

it('normalizes wheel units, preserves small deltas and bounds large jumps', () => {
    expect(wheelZoom(1, -100, 0)).toBeCloseTo(1.2);
    expect(wheelZoom(1, -3, 1)).toBeCloseTo(1.2);
    expect(wheelZoom(1, -1, 2)).toBeCloseTo(1.2);
    expect(wheelZoom(1.2, 4000, 0)).toBeCloseTo(1);
    const zoom = wheelZoom(1, -1.5, 0);
    expect(zoom).toBeGreaterThan(1);
    expect(zoom).toBeLessThan(1.01);
    expect(wheelZoom(zoom, 1.5, 0)).toBeCloseTo(1, 8);
});

it('keeps zoom finite and brings offscreen selections into view after a resize', () => {
    expect(clampZoom(-3)).toBe(0.2);
    expect(clampZoom(9)).toBe(4);
    expect(clampZoom(NaN)).toBe(1);
    const start = {x: 0, y: 0, zoom: 2};
    const box = {x: 410, y: -300, width: 50, height: 40};
    expect(reveal(box, start, {width: 0, height: 0})).toBe(start);
    expect(reveal(box, start, frame)).toMatchObject({x: -394, y: 364});
    const area = visibleArea(start, frame);
    const extent = minimapBounds(box, area);
    expect(extent.x).toBeLessThan(area.x);
    expect(extent.x + extent.width).toBeGreaterThan(box.x + box.width);
});
