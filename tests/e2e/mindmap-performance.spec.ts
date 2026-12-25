import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {cpus, platform, release} from 'node:os';
import Path from 'node:path';
import {gzipSync} from 'node:zlib';
import {expect, test} from '@playwright/test';
import {largeProject, project} from '../../lib/mindmap/example-data';

import type {Mindmap} from '@zui/mindmap';

type BenchmarkWindow = typeof window & {
    zui: {Mindmap: typeof Mindmap};
    benchmark: {
        start: () => void;
        stop: () => number[];
        dispose: () => {residual: boolean; changes: number; longTasks: PerformanceEntry[]};
    };
};

const output = Path.resolve(import.meta.dirname, '../../test-results');
const viewport = {width: 1280, height: 720};
const median = (values: number[]) => {
    const ordered = [...values].sort((a, b) => a - b);
    const middle = Math.floor(ordered.length / 2);
    return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2;
};

test('records production layout, pan and drag with the original, expanded and collapsed trees', async ({browser, browserName, baseURL}, testInfo) => {
    test.skip(process.env.MINDMAP_BENCHMARK !== '1', 'Run with MINDMAP_BENCHMARK=1 after the standalone Mindmap build test.');
    test.skip(browserName !== 'chromium', 'Long task collection requires Chromium.');
    test.setTimeout(180_000);
    const bundle = Path.join(output, 'mindmap-standalone/zui.mindmap');
    const artifacts = [];
    for (const extension of ['js', 'esm.js', 'css']) {
        const bytes = await readFile(`${bundle}.${extension}`);
        artifacts.push({extension, bytes: bytes.length, gzipBytes: gzipSync(bytes).length});
    }
    const reports = [];
    for (const [name, data, visible] of [['project', project, 21], ['expanded', largeProject(), 1000], ['folded', largeProject(true), 10]] as const) {
        const samples = [];
        for (let repeat = 0; repeat < 3; repeat++) {
            const page = await browser.newPage({viewport, deviceScaleFactor: 1, reducedMotion: 'reduce'});
            const errors: string[] = [];
            page.on('pageerror', error => errors.push(error.message));
            try {
                const url = new URL('__mindmap_performance__', baseURL).href;
                await page.route(url, route => route.fulfill({
                    contentType: 'text/html; charset=utf-8',
                    body: '<!doctype html><meta charset="utf-8"><style>body{margin:0}#host{height:100vh}</style><div id="host"></div>',
                }));
                await page.goto(url);
                await page.addStyleTag({path: `${bundle}.css`});
                await page.addScriptTag({path: `${bundle}.js`});
                const initial = await page.evaluate(async (tree) => {
                    const target = window as BenchmarkWindow;
                    const host = document.getElementById('host')!;
                    const tasks: PerformanceEntry[] = [];
                    const observer = new PerformanceObserver(list => tasks.push(...list.getEntries()));
                    observer.observe({type: 'longtask'});
                    let changes = 0;
                    let map: Mindmap;
                    const started = performance.now();
                    await new Promise<void>((resolve) => {
                        map = new target.zui.Mindmap(host, {
                            data: tree,
                            minimap: true,
                            showToggleButton: true,
                            onChange() {
                                changes++;
                            },
                            $onInited() {
                                requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
                            },
                        });
                    });
                    const layoutMs = performance.now() - started;
                    const nodes = host.querySelectorAll('.mindmap-node');
                    const paths = host.querySelectorAll('.mindmap-edge');
                    const source = [...host.querySelectorAll<HTMLElement>('.mindmap-node[data-depth="1"]')]
                        .map(el => el.getBoundingClientRect())
                        .sort((a, b) => Math.abs(a.y - innerHeight / 2) - Math.abs(b.y - innerHeight / 2))[0];
                    let raf = 0;
                    let frames: number[] = [];
                    const tick = (time: number) => {
                        frames.push(time);
                        raf = requestAnimationFrame(tick);
                    };
                    target.benchmark = {
                        start() {
                            frames = [];
                            raf = requestAnimationFrame(tick);
                        },
                        stop() {
                            cancelAnimationFrame(raf);
                            return frames.slice(1).map((time, i) => time - frames[i]);
                        },
                        dispose() {
                            map.destroy();
                            tasks.push(...observer.takeRecords());
                            observer.disconnect();
                            const residual = !!target.zui.Mindmap.get(host) || host.hasChildNodes();
                            return {residual, changes, longTasks: tasks.map(entry => entry.toJSON())};
                        },
                    };
                    return {
                        layoutMs, nodes: nodes.length, paths: paths.length,
                        overviewElements: host.querySelectorAll('.mindmap-minimap *').length,
                        x: source.x + source.width / 2, y: source.y + source.height / 2,
                    };
                }, data);
                expect(initial.nodes).toBe(visible);
                expect(initial.paths).toBe(visible - 1);
                expect(initial.overviewElements).toBeGreaterThan(1);
                expect(initial.overviewElements).toBeLessThan(25);
                const measure = async (x: number, y: number, pan: boolean) => {
                    await page.mouse.move(x, y);
                    await page.mouse.down();
                    await page.evaluate(() => (window as BenchmarkWindow).benchmark.start());
                    await page.mouse.move(x + 72, y + 48, {steps: 36});
                    const frames = await page.evaluate(() => (window as BenchmarkWindow).benchmark.stop());
                    expect(frames.length).toBeGreaterThan(0);
                    if (pan) {
                        await page.mouse.up();
                        await expect(page.locator('.mindmap-stage')).toHaveAttribute('style', /translate\(72px, 48px\)/);
                    } else {
                        await expect(page.locator('.mindmap-node.is-dragging').first()).toBeAttached();
                        await page.keyboard.press('Escape');
                        await page.mouse.up();
                    }
                    return frames;
                };
                const drag = await measure(initial.x, initial.y, false);
                const pan = await measure(15, 15, true);
                const end = await page.evaluate(() => (window as BenchmarkWindow).benchmark.dispose());
                expect(end.changes).toBe(0);
                expect(end.residual).toBe(false);
                expect(errors).toEqual([]);
                samples.push({...initial, drag, pan, ...end});
            } finally {
                await page.close();
            }
        }
        reports.push({
            name, visible, paths: visible - 1,
            layoutMs: median(samples.map(s => s.layoutMs)),
            panFrameMs: median(samples.map(s => median(s.pan))),
            dragFrameMs: median(samples.map(s => median(s.drag))),
            dragDurationMs: median(samples.map(s => s.drag.reduce((total, frame) => total + frame, 0))),
            longTaskCount: median(samples.map(s => s.longTasks.length)),
            samples,
        });
    }
    const result = JSON.stringify({
        browser: browser.version(), viewport, deviceScaleFactor: 1, cpu: cpus()[0].model, platform: platform(), release: release(), artifacts, reports,
    }, null, 2);
    const directory = Path.join(output, 'mindmap-evidence');
    await mkdir(directory, {recursive: true});
    await writeFile(Path.join(directory, 'performance.json'), result);
    await testInfo.attach('Mindmap performance', {body: result, contentType: 'application/json'});
});
