import {expect, it} from 'vitest';
import {clampZoom, minimapBounds, reveal, toScreen, toWorld, visibleArea} from '../../lib/mindmap/src/viewport';

const frame = {x: 100, y: 50, width: 1000, height: 600};

it.each([[0.2, 652, 356], [1, 700, 340], [4, 880, 280]])('maps client and world coordinates at %sx', (zoom, x, y) => {
    const view = {x: 40, y: 10, zoom};
    const point = {x: 60, y: -20};
    expect(toScreen(point, view, frame)).toEqual({x, y});
    expect(toWorld({x, y}, view, frame)).toEqual(point);
    expect(toScreen(point, {...view, x: 80}, frame).x).toBe(x + 40);
    expect(visibleArea(view, frame)).toMatchObject(toWorld(frame, view, frame));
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
