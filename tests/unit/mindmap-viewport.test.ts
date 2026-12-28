import {expect, it} from 'vitest';
import {anchorViewport, clampZoom, edgeVelocity, fitViewport, isTrackpadPan, layoutOrigin, minimapBounds, panByEdge, reveal, toScreen, toWorld, visibleArea, wheelZoom, zoomAt} from '../../lib/mindmap/src/viewport';
import {layoutMindmap} from '../../lib/mindmap/src/layout';

const frame = {x: 100, y: 50, width: 1000, height: 600};

it('keeps a visible anchor fixed through fractional zoom and leaves an offscreen selection alone', () => {
    const view = {x: -65, y: 20, zoom: 1.25};
    const before = {x: 220, y: -130.25};
    const after = {x: -105.5, y: 153};
    const next = anchorViewport(view, frame, before, after);
    expect(toScreen(after, next, frame)).toEqual(toScreen(before, view, frame));
    expect(anchorViewport(next, frame, after, before)).toEqual(view);
    expect(anchorViewport(view, frame, {x: -400, y: 0}, after)).toBe(view);
    expect(anchorViewport(view, frame, before, before)).toBe(view);
});

it('centers a single-sided tree without pushing the root off a narrow canvas', () => {
    const root = {id: 'r', text: 'Root', children: [{id: 'c', text: 'Child', side: 'left' as const}]};
    const view = {x: 0, y: 0, zoom: 1.5};
    for (const side of ['left', 'right', undefined] as const) {
        const layout = layoutMindmap(root, new Map(), new Map(), 60, 8, undefined, side);
        const sign = side === 'left' ? 1 : side === 'right' ? -1 : 0;
        expect(layoutOrigin(layout, view, frame)).toBe(sign * 105);
        expect(layoutOrigin(layout, view, {...frame, width: 220})).toBe(sign * 26);
    }
});

it('accelerates only inside the edges and supports diagonal drags', () => {
    expect(edgeVelocity({x: 600, y: 350}, frame)).toEqual({x: 0, y: 0});
    expect(edgeVelocity({x: 99, y: 51}, frame)).toEqual({x: 0, y: 0});
    expect(edgeVelocity({x: 100, y: 50}, frame)).toEqual({x: 720, y: 720});
    expect(edgeVelocity({x: 1072, y: 350}, frame)).toEqual({x: -180, y: 0});
    expect(edgeVelocity({x: 1100, y: 650}, frame)).toEqual({x: -720, y: -720});
    expect(edgeVelocity({x: 50, y: 40}, {x: 0, y: 0, width: 100, height: 80})).toEqual({x: 0, y: 0});
});

it('pans at the same screen speed across zoom levels and stops without snapping back', () => {
    const bounds = {x: -150, y: -100, width: 500, height: 250};
    const velocity = {x: 400, y: -400};
    for (const zoom of [0.2, 1, 4]) {
        const start = {x: 0, y: 0, zoom};
        expect(panByEdge(start, bounds, velocity, 0.02)).toEqual({x: 8, y: -8, zoom});
        const end = panByEdge(start, bounds, velocity, 2);
        expect(end).toEqual({x: 150 * zoom, y: -150 * zoom, zoom});
        expect(panByEdge(end, bounds, velocity, 1)).toBe(end);
        const outside = {x: 700, y: -700, zoom};
        expect(panByEdge(outside, bounds, velocity, 1)).toBe(outside);
    }
});

it('fits asymmetric bounds, avoids enlarging a small map and respects explicit limits', () => {
    const small = {x: -60, y: -20, width: 200, height: 70};
    expect(fitViewport(small, frame)).toEqual({x: -40, y: -15, zoom: 1});
    expect(fitViewport(small, frame, undefined, undefined, 0.5)).toEqual({x: -20, y: -7.5, zoom: 0.5});
    const tall = {...small, height: 20000};
    expect(fitViewport(tall, frame).zoom).toBeCloseTo(552 / 20000);
    expect(fitViewport(tall, frame, undefined, 0.25).zoom).toBe(0.25);
});

it('reveals and fits in the space beside the outline while keeping the full canvas origin', () => {
    const size = {...frame, outlineLeft: 650};
    const view = {x: 0, y: 0, zoom: 1};
    const item = {x: 300, y: 10, width: 80, height: 32};
    const next = reveal(item, view, size);
    expect(next).toEqual({x: -214, y: 0, zoom: 1});
    expect(reveal(item, next, size)).toBe(next);
    expect(reveal({...item, x: 0}, view, size)).toBe(view);
    const bounds = {x: -400, y: -100, width: 800, height: 200};
    const fit = fitViewport(bounds, size);
    expect(fit.x).toBe(-175);
    expect(fit.zoom).toBeCloseTo(602 / 800);
    expect(fitViewport(bounds, {...frame, outlineLeft: 14})).toEqual(fitViewport(bounds, frame));
});

it('fits tall maps below the toolbar without shifting a smaller map', () => {
    const controls = {x: 14, y: 450, width: 160, height: 136, toolbarBottom: 46};
    const bounds = {x: -60, y: -500, width: 120, height: 1000};
    const fit = fitViewport(bounds, frame, controls);
    expect(fit.zoom).toBeCloseTo((frame.height - 24 - 54) / 1000);
    expect(frame.height / 2 + fit.y - 500 * fit.zoom).toBeCloseTo(54);
    expect(frame.height / 2 + fit.y + 500 * fit.zoom).toBeCloseTo(frame.height - 24);
    const small = {...bounds, y: -70, height: 140};
    expect(fitViewport(small, frame, controls)).toEqual(fitViewport(small, frame));
});

it('places wide maps above the controls and tall ones beside them', () => {
    const controls = {x: 14, y: 450, width: 176, height: 136};
    const wide = {x: -100, y: -200, width: 1000, height: 480};
    const above = fitViewport(wide, frame, controls);
    expect(above.zoom).toBeCloseTo(418 / 480);
    expect(frame.height / 2 + above.y + (wide.y + wide.height) * above.zoom).toBeCloseTo(442);
    const tall = {...wide, width: 760, height: 560};
    const beside = fitViewport(tall, frame, controls);
    expect(beside.zoom).toBeCloseTo(552 / 560);
    expect(frame.width / 2 + beside.x + tall.x * beside.zoom).toBeCloseTo(198);
});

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

it('recognizes pixel gestures and their momentum while preserving independent wheel notches', () => {
    const pan = (deltaX: number, deltaY: number, deltaMode = 0, active = false) =>
        isTrackpadPan({deltaX, deltaY, deltaMode}, active);
    expect(pan(0, 0)).toBe(false);
    expect(pan(0, -3, 1)).toBe(false);
    expect(pan(1, 0, 2)).toBe(false);
    expect(pan(0, 100)).toBe(false);
    expect(pan(0, -120)).toBe(false);
    expect(pan(0, 3)).toBe(true);
    expect(pan(0, -45.5)).toBe(true);
    expect(pan(-60, 0)).toBe(true);
    expect(pan(20, 90)).toBe(true);
    expect(pan(0, 100, 0, true)).toBe(true);
    expect(pan(0, 3, 1, true)).toBe(false);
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
