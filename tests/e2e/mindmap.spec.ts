import {readFile} from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import {expect, test} from '@playwright/test';
import {contrastRatio} from '../helpers/solid-skin';

import type {Locator, Page} from '@playwright/test';
import type {Mindmap, MindmapPngOptions} from '@zui/mindmap';

type Demo = typeof window & {mindmapDemo: Mindmap};
const errors = new WeakMap<Page, string[]>();

test.beforeEach(async ({page}) => {
    errors.set(page, []);
    page.on('pageerror', error => errors.get(page)!.push(error.message));
    await page.goto('/mindmap/');
    await expect(page.locator('#mindmapHost .mindmap-node')).toHaveCount(21, {timeout: 60000});
    await page.locator('#mindmapHost').scrollIntoViewIfNeeded();
});

test.afterEach(({page}) => {
    expect(errors.get(page)).toEqual([]);
});

function node(page: Page, name: string) {
    return page.locator('#mindmapHost .mindmap-node').filter({has: page.getByText(name, {exact: true})});
}

function listButton(page: Page) {
    return page.locator('#mindmapHost').getByRole('button', {name: '列表', exact: true});
}

// Follow the list while open, then the original canvas after the toggle closes it.
function editingTree(host: Locator) {
    return host.locator('.mindmap-outline, .mindmap[data-mindmap-view="map"] > .mindmap-viewport');
}

function historyButton(page: Page, name: '撤销' | '重做') {
    return page.locator('#mindmapHost').getByRole('group', {name: '脑图工具'}).getByRole('button', {name});
}

async function canvasAction(page: Page, name: '居中' | '适应画布' | '显示缩略图' | '隐藏缩略图') {
    await page.locator('#mindmapHost').getByRole('button', {name: '更多操作'}).click();
    await page.getByRole('menu', {name: '更多操作'}).getByRole('menuitem', {name, exact: true}).click();
}

async function mapAction(page: Page, group: string, name: string, role: 'menuitem' | 'menuitemradio' | 'menuitemcheckbox' = 'menuitem') {
    await page.locator('#mindmapHost').getByRole('button', {name: '功能菜单'}).click();
    await page.getByRole('menu', {name: '功能菜单'}).getByRole('menuitem', {name: group, exact: true}).click();
    await page.getByRole('menu', {name: group, exact: true}).getByRole(role, {name, exact: true}).click();
}

async function center(locator: Locator) {
    const box = (await locator.boundingBox())!;
    return {x: box.x + box.width / 2, y: box.y + box.height / 2};
}

function fitsCanvas(host: Locator) {
    return host.evaluate((el) => {
        const frame = el.getBoundingClientRect();
        const panel = el.querySelector('.mindmap-controls')?.getBoundingClientRect();
        const tools = el.querySelector('.mindmap-action-bar')?.getBoundingClientRect();
        return [...el.querySelectorAll('.mindmap-node, .mindmap-toggle[aria-expanded="false"]')].every((item) => {
            const box = item.getBoundingClientRect();
            return box.left > frame.left && box.top > frame.top && box.right < frame.right && box.bottom < frame.bottom
                && (!tools || box.top > tools.bottom || box.right < tools.left)
                && (!panel || box.left > panel.right || box.bottom < panel.top);
        });
    });
}

async function startDrag(page: Page, source: Locator, target: Locator | {x: number; y: number}) {
    const start = await center(source);
    const end = 'x' in target ? target : await center(target);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, {steps: 6});
}

async function rim(target: Locator, edge: 'top' | 'bottom') {
    const box = (await target.boundingBox())!;
    return {x: box.x + box.width / 2, y: box.y + box.height * (edge === 'top' ? 0.12 : 0.88)};
}

const data = (page: Page) => page.evaluate(() => (window as Demo).mindmapDemo.getData()!);

/** Inspect the encoded PNG in the browser without sending a full bitmap over the test transport. */
function pngReader(page: Page) {
    return page.evaluateHandle(() => async (options?: MindmapPngOptions) => {
        const map = (window as Demo).mindmapDemo;
        const blob = await map.exportPng(options);
        const image = await createImageBitmap(blob);
        const canvas = document.createElement('canvas');
        const {width, height} = image;
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d')!;
        context.drawImage(image, 0, 0);
        image.close();
        const pixel = (x: number, y: number) => [...context.getImageData(x, y, 1, 1).data];
        const unchanged = async () => {
            const next = await map.exportPng(options);
            const before = new Uint8Array(await blob.arrayBuffer());
            const after = new Uint8Array(await next.arrayBuffer());
            return before.length === after.length && before.every((v, i) => v === after[i]);
        };
        return {blob, width, height, context, pixel, unchanged};
    });
}

test('copies a PNG from the readonly map menu and reports denied clipboard access', async ({page}) => {
    const before = await data(page);
    await page.locator('#mindmapReadonly').check();
    const capture = await page.evaluateHandle(() => {
        const received: Blob[] = [];
        const clipboard = {async write(items: ClipboardItem[]) {
            if (items.length !== 1 || items[0].types.join() !== 'image/png') {
                throw new Error('Expected only the PNG');
            }
            received.push(await items[0].getType('image/png'));
        }};
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: clipboard});
        return received;
    });
    const root = node(page, '新项目开发');
    const copyImage = async () => {
        await root.click({button: 'right'});
        await page.getByRole('menuitem', {name: '复制为图片', exact: true}).click();
    };
    await copyImage();
    const notice = page.locator('#mindmapHost .mindmap-notice');
    await expect(notice).toHaveText('图片已复制');
    const result = await capture.evaluate(async ([blob]) => {
        const image = await createImageBitmap(blob);
        const {width, height} = image;
        image.close();
        return {type: blob.type, width, height};
    });
    expect(result.type).toBe('image/png');
    expect(result.width).toBeGreaterThan(1200);
    expect(result.height).toBeGreaterThan(400);
    await page.evaluate(() => {
        navigator.clipboard.write = () => Promise.reject(new DOMException('Denied', 'NotAllowedError'));
    });
    await copyImage();
    await expect(notice).toHaveText('无法复制图片，请使用导出 PNG');
    await expect(page.locator('#mindmapHost [role=tree]')).toBeFocused();
    expect(await data(page)).toEqual(before);
    await expect(historyButton(page, '撤销')).toBeDisabled();
});

test('exports a branch PNG identical to focusing it without changing the live view', async ({page}) => {
    await mapAction(page, '主题', '森林');
    await node(page, '测试发布').click();
    const before = await data(page);
    const result = await page.evaluate(async () => {
        const map = (window as Demo).mindmapDemo;
        const stage = document.querySelector<HTMLElement>('#mindmapHost .mindmap-stage')!;
        const view = stage.style.transform;
        const ids = map.getSelectedIds();
        const rootId = map.getData()!.children![0].id;
        const branch = await map.exportPng({rootId});
        const preserved = view === stage.style.transform && ids.join() === map.getSelectedIds().join()
            && document.querySelectorAll('#mindmapHost .mindmap-node').length === 21;
        map.focusBranch(rootId);
        await new Promise(requestAnimationFrame);
        const focused = await map.exportPng();
        const a = new Uint8Array(await branch.arrayBuffer());
        const b = new Uint8Array(await focused.arrayBuffer());
        const identical = a.length === b.length && a.every((v, i) => v === b[i]);
        const hidden = map.getData()!.children!.at(-1)!.children![0].id;
        const leaf = await createImageBitmap(await map.exportPng({rootId: hidden, scale: 1}));
        const width = leaf.width;
        leaf.close();
        const invalid = await map.exportPng({rootId: 'missing'}).then(() => false, e => e instanceof RangeError);
        return {preserved, identical, invalid, width};
    });
    expect(result.preserved).toBe(true);
    expect(result.identical).toBe(true);
    expect(result.invalid).toBe(true);
    expect(result.width).toBeLessThan(250);
    await expect(node(page, '产品设计')).toHaveAttribute('aria-level', '1');
    await expect(page.locator('#mindmapHost .mindmap-stage')).toHaveCount(1);
    expect(await data(page)).toEqual(before);
    await expect(historyButton(page, '撤销')).toBeDisabled();
});

test('expands stored and temporary folds only in the PNG for the map or a branch', async ({page}) => {
    await mapAction(page, '显示设置', '布局动画', 'menuitemcheckbox');
    await page.locator('#mindmapReadonly').check();
    await node(page, '测试发布').click();
    const before = await data(page);
    const result = await page.evaluate(async () => {
        const map = (window as Demo).mindmapDemo;
        const design = map.getData()!.children![0];
        const rootId = design.id;
        const events: string[] = [];
        map.render({onChange: () => events.push('change'), onToggle: () => events.push('toggle'), onSelect: () => events.push('select')});
        map.toggleNode(design.children![0].id, true);
        await new Promise(requestAnimationFrame);
        const stage = document.querySelector<HTMLElement>('#mindmapHost .mindmap-stage')!;
        const state = () => [stage.style.transform, stage.textContent, map.getSelectedIds().join(), map.canUndo(), map.canRedo()];
        const initial = state();
        events.length = 0;
        const bytes = async (options?: MindmapPngOptions) => new Uint8Array(await (await map.exportPng(options)).arrayBuffer());
        const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);
        const folded = await bytes();
        const foldedBranch = await bytes({rootId});
        const expanded = await bytes({expandAll: true});
        const expandedBranch = await bytes({rootId, expandAll: true});
        const preserved = same(folded, await bytes({expandAll: false})) && same(foldedBranch, await bytes({rootId}));
        const after = state();
        const notifications = events.slice();
        map.expandAll();
        await new Promise(requestAnimationFrame);
        return {
            preserved, initial, after, notifications,
            whole: !same(folded, expanded) && same(expanded, await bytes()),
            branch: !same(foldedBranch, expandedBranch) && same(expandedBranch, await bytes({rootId})),
        };
    });
    expect(result.initial).toEqual(result.after);
    expect(result.notifications).toEqual([]);
    expect(result.preserved).toBe(true);
    expect(result.whole).toBe(true);
    expect(result.branch).toBe(true);
    expect(await data(page)).toEqual(before);
});

test('copies and downloads the same branch PNG from a readonly node menu', async ({page}) => {
    await page.locator('#mindmapReadonly').check();
    const capture = await page.evaluateHandle(() => {
        const blobs: Blob[] = [];
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {
            async write([item]: ClipboardItem[]) {
                blobs.push(await item.getType('image/png'));
            },
        }});
        return blobs;
    });
    const parent = node(page, '后续迭代');
    await parent.click({button: 'right'});
    await page.getByRole('menuitem', {name: '复制为图片'}).click();
    await expect(page.locator('.mindmap-notice')).toHaveText('图片已复制');
    const copied = await capture.evaluate(async ([blob]) => {
        const image = await createImageBitmap(blob);
        const {width, height} = image;
        image.close();
        return {width, height};
    });
    expect(copied.width).toBeLessThan(1100);
    expect(copied.height).toBeGreaterThan(200);
    await parent.click({button: 'right'});
    await page.getByRole('menuitem', {name: '导出 PNG'}).click();
    const preview = page.getByRole('dialog', {name: '导出预览'});
    await expect(preview.getByRole('img', {name: '后续迭代'})).toBeVisible();
    await expect(preview.getByRole('status')).toHaveText(`${copied.width} × ${copied.height} px`);
    const pending = page.waitForEvent('download');
    await preview.getByRole('button', {name: '下载 PNG'}).click();
    const file = await pending;
    const bytes = await readFile(await file.path());
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([copied.width, copied.height]);
    await expect(parent).toHaveAttribute('aria-expanded', 'false');
    await expect(parent).toHaveAttribute('aria-selected', 'true');
    await expect(node(page, '新项目开发')).toHaveCount(1);
    await expect(page.locator('#mindmapHost .mindmap-stage')).toHaveCount(1);
});

test('exports the full layout to PNG independently of the zoom, selection and viewport', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await mapAction(page, '主题', '午夜');
    await host.scrollIntoViewIfNeeded();
    const before = await data(page);
    const result = await host.evaluate(async (el, read) => {
        const map = (window as Demo).mindmapDemo;
        const nodes = [...el.querySelectorAll<HTMLElement>('.mindmap-node')];
        const box = (node: HTMLElement) => ({
            x: parseFloat(node.style.left), y: parseFloat(node.style.top),
            w: node.offsetWidth / 2, h: node.offsetHeight / 2,
        });
        const boxes = nodes.map(box);
        const left = Math.min(...boxes.map(n => n.x - n.w)) - 24;
        const top = Math.min(...boxes.map(n => n.y - n.h)) - 24;
        const expected = [
            (Math.max(...boxes.map(n => n.x + n.w)) + 24 - left) * 2,
            (Math.max(...boxes.map(n => n.y + n.h)) + 24 - top) * 2,
        ];
        const {blob, width, height, pixel, unchanged} = await read();
        const root = boxes[0];
        const path = el.querySelector<SVGPathElement>('.mindmap-edge')!;
        const mid = path.getPointAtLength(path.getTotalLength() / 2);
        map.setZoom(3);
        map.selectNode(nodes.at(-1)!.dataset.id!);
        await new Promise(requestAnimationFrame);
        const stage = el.querySelector<HTMLElement>('.mindmap-stage')!;
        const view = stage.style.transform;
        return {
            type: blob.type, signature: [...new Uint8Array(await blob.slice(0, 8).arrayBuffer())], expected, size: [width, height],
            paper: pixel(0, 0), root: pixel((root.x - root.w + 8 - left) * 2, (root.y - top) * 2),
            edge: pixel((mid.x - left) * 2, (mid.y - top) * 2),
            identical: await unchanged(),
            viewUnchanged: view === stage.style.transform, selected: map.getSelectedIds(), last: nodes.at(-1)!.dataset.id,
        };
    }, await pngReader(page));
    expect(result.type).toBe('image/png');
    expect(result.signature).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(result.size).toEqual(result.expected);
    expect(result.paper).toEqual([16, 24, 39, 255]);
    expect(result.root).toEqual([133, 217, 255, 255]);
    expect(result.edge).toEqual([120, 182, 255, 255]);
    expect(result.identical).toBe(true);
    expect(result.viewUnchanged).toBe(true);
    expect(result.selected).toEqual([result.last]);
    expect(await data(page)).toEqual(before);
    await expect(historyButton(page, '撤销')).toBeDisabled();
});

test('exports PNG labels and committed multiline text without closing the editor', async ({page}) => {
    const reader = await pngReader(page);
    const result = await reader.evaluate(async (read) => {
        const map = (window as Demo).mindmapDemo;
        map.render({
            animation: false,
            nodeRender(node) {
                if (node.id === 'label') {
                    return {tag: 'span', style: {backgroundColor: '#ff00ff'}, children: '已完成'};
                }
            },
        });
        map.setData({text: '项目', children: [{id: 'label', text: '状态', side: 'right', children: [
            {id: 'note', text: 'A & <B>\n下一行', caption: '附注\u0000\uD800'},
        ]}]});
        const {width, height, context, pixel, unchanged} = await read({scale: 1, padding: 0, background: '#f0faf5'});
        const pixels = context.getImageData(0, 0, width, height).data;
        const label = pixels.some((v, i) => i % 4 === 0 && v === 255 && pixels[i + 1] === 0 && pixels[i + 2] === 255);
        map.editNode('note');
        await new Promise(requestAnimationFrame);
        const editor = document.querySelector<HTMLTextAreaElement>('#mindmapHost .mindmap-editor')!;
        editor.value = '未保存的草稿';
        editor.dispatchEvent(new Event('input', {bubbles: true}));
        return {
            label, paper: pixel(width - 4, height / 2), unchanged: await unchanged(),
            focused: document.activeElement === editor, text: editor.value,
        };
    });
    expect(result).toEqual({label: true, paper: [240, 250, 245, 255], unchanged: true, focused: true, text: '未保存的草稿'});
});

test('previews, copies and downloads identical PNG bytes without replacing the saved data snapshot', async ({page}, testInfo) => {
    await page.locator('#mindmapSave').click();
    const snapshot = await page.locator('#mindmapPreview').textContent();
    const clipboard = await page.evaluateHandle(() => {
        const captured: Blob[] = [];
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {
            async write([item]: ClipboardItem[]) {
                captured.push(await item.getType('image/png'));
            },
        }});
        return captured;
    });
    await mapAction(page, '导出', '图片');
    const preview = page.getByRole('dialog', {name: '导出预览'});
    const image = preview.getByRole('img', {name: '新项目开发'});
    const save = preview.getByRole('button', {name: '下载 PNG'});
    const status = preview.getByRole('status');
    await expect(image).toBeVisible();
    const initial = await image.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]);
    await preview.getByRole('combobox', {name: '导出倍率'}).selectOption('1');
    await preview.getByRole('spinbutton', {name: '四周留白'}).fill('12');
    await preview.getByRole('combobox', {name: '背景'}).selectOption('transparent');
    await preview.getByRole('checkbox', {name: '展开全部节点'}).check();
    await expect(save).toBeEnabled();
    const result = await image.evaluate((img: HTMLImageElement) => {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d')!;
        context.drawImage(img, 0, 0);
        return {width: img.naturalWidth, height: img.naturalHeight, alpha: context.getImageData(0, 0, 1, 1).data[3]};
    });
    expect(result.width).toBe(initial[0] / 2 - 24);
    expect(result.height).toBeGreaterThan(initial[1] / 2 - 24);
    expect(result.alpha).toBe(0);
    await expect(status).toHaveText(`${result.width} × ${result.height} px`);
    await preview.getByRole('button', {name: '复制为图片'}).click();
    await expect(status).toHaveText('图片已复制');
    const original = await image.evaluateHandle(async (img: HTMLImageElement) => (await fetch(img.src)).blob());
    const pending = page.waitForEvent('download');
    await save.click();
    const download = await pending;
    expect(download.suggestedFilename()).toBe('mindmap.png');
    await download.saveAs(testInfo.outputPath('mindmap.png'));
    expect(await download.failure()).toBeNull();
    const bytes = await readFile(await download.path());
    expect(await page.evaluate(async ({original, clipboard, base64}) => {
        const expected = atob(base64);
        for (const blob of [original, ...clipboard]) {
            const data = new Uint8Array(await blob.arrayBuffer());
            if (expected.length !== data.length || data.some((value, i) => value !== expected.charCodeAt(i))) {
                return false;
            }
        }
        return clipboard.length === 1;
    }, {original, clipboard, base64: bytes.toString('base64')})).toBe(true);
    await expect(preview).toHaveCount(0);
    await expect(page.locator('#mindmapHost').getByRole('button', {name: '功能菜单'})).toBeEnabled();
    await expect(page.locator('.mindmap-notice')).toHaveText('已导出 PNG');
    await expect(node(page, '后续迭代')).toHaveAttribute('aria-expanded', 'false');
    expect(await page.locator('#mindmapPreview').textContent()).toBe(snapshot);
    await expect(page.locator('#mindmapLoad')).toBeEnabled();
});

test('uses the title committed on blur when opening the PNG preview programmatically', async ({page}) => {
    const root = node(page, '新项目开发');
    await root.click();
    await root.click();
    await page.locator('#mindmapHost textarea').fill('更新后的中心主题');
    expect(await page.evaluate(() => (window as Demo).mindmapDemo.openExportPreview())).toBe(true);
    const preview = page.getByRole('dialog', {name: '导出预览'});
    await expect(preview.getByText('更新后的中心主题')).toBeVisible();
    await expect(preview.getByRole('img', {name: '更新后的中心主题'})).toBeVisible();
    expect(await page.evaluate(() => (window as Demo).mindmapDemo.closeExportPreview())).toBe(true);
    await expect(preview).toHaveCount(0);
    await expect(node(page, '更新后的中心主题')).toHaveCount(1);
    await historyButton(page, '撤销').click();
    await expect(root).toHaveCount(1);
});

test('inspects a PNG at actual size on a narrow screen and returns focus on Escape', async ({page}) => {
    await page.setViewportSize({width: 375, height: 690});
    const host = page.locator('#mindmapHost');
    await host.getByRole('button', {name: '功能菜单'}).press('Enter');
    await page.getByRole('menuitem', {name: '导出', exact: true}).press('ArrowRight');
    await page.getByRole('menuitem', {name: '图片', exact: true}).press('Enter');
    const dialog = page.getByRole('dialog', {name: '导出预览'});
    const scale = dialog.getByRole('button', {name: '查看原始尺寸'});
    await scale.press('Enter');
    const fit = dialog.getByRole('button', {name: '查看完整图片'});
    expect(await fit.evaluate((button) => {
        const img = button.querySelector('img')!;
        return img.width === img.naturalWidth && img.height === img.naturalHeight && button.scrollLeft > 0;
    })).toBe(true);
    await fit.press('Enter');
    expect(await scale.evaluate(button => button.scrollWidth <= button.clientWidth)).toBe(true);
    await dialog.getByRole('combobox', {name: '背景'}).selectOption('custom');
    await dialog.getByLabel('自定义颜色', {exact: true}).evaluate((el: HTMLInputElement) => {
        el.value = '#fedcba';
        el.dispatchEvent(new Event('input', {bubbles: true}));
    });
    await expect(dialog.getByRole('button', {name: '下载 PNG'})).toBeEnabled();
    const details = await dialog.evaluate((el) => {
        const context = document.createElement('canvas').getContext('2d')!;
        context.drawImage(el.querySelector('img')!, 0, 0);
        return {fits: el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight, color: [...context.getImageData(0, 0, 1, 1).data]};
    });
    expect(details).toEqual({fits: true, color: [254, 220, 186, 255]});
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(host.getByRole('tree')).toBeFocused();
    await expect(historyButton(page, '撤销')).toBeDisabled();
});

test('discards stale PNG previews, retries errors and releases object URLs on replacement and destroy', async ({page}) => {
    const trace = await page.evaluateHandle(() => {
        const map = (window as Demo).mindmapDemo;
        const view = map.$!;
        const generate = view.exportPng.bind(view);
        const revoke = URL.revokeObjectURL.bind(URL);
        const released: string[] = [];
        URL.revokeObjectURL = (url) => {
            released.push(url);
            revoke(url);
        };
        let resume: () => void;
        const blocked = new Promise<void>((resolve) => {
            resume = resolve;
        });
        let calls = 0;
        view.exportPng = async (options) => {
            if (++calls === 1) {
                const first = await generate(options);
                await blocked;
                return first;
            }
            if (calls === 2) {
                throw new Error('Test retry');
            }
            return generate(options);
        };
        return {map, released, calls: () => calls, resume: () => resume()};
    });
    const dialog = page.getByRole('dialog', {name: '导出预览'});
    expect(await trace.evaluate(({map}) => map.openExportPreview({rootId: 'missing'}))).toBe(false);
    expect(await trace.evaluate(({map}) => map.openExportPreview({scale: 1.5, padding: 0, background: 'ivory', expandAll: true}))).toBe(true);
    await expect.poll(() => trace.evaluate(t => t.calls())).toBe(1);
    await expect(dialog.getByRole('checkbox')).toBeChecked();
    await expect(dialog.getByRole('spinbutton')).toHaveValue('0');
    await expect(dialog.getByRole('combobox', {name: '背景'})).toHaveValue('ivory');
    const scale = dialog.getByRole('combobox', {name: '导出倍率'});
    await expect(scale).toHaveValue('1.5');
    await scale.selectOption('2');
    await expect(dialog.getByRole('alert')).toBeVisible();
    await expect(dialog.getByRole('button', {name: '下载 PNG'})).toBeDisabled();
    await dialog.getByRole('button', {name: '重试'}).click();
    const img = dialog.getByRole('img');
    await expect(img).toBeVisible();
    const previous = await img.getAttribute('src');
    await trace.evaluate(t => t.resume());
    await scale.selectOption('1');
    await expect(img).not.toHaveAttribute('src', previous!);
    await expect(dialog.getByRole('button', {name: '下载 PNG'})).toBeEnabled();
    const current = await img.getAttribute('src');
    expect(await trace.evaluate(({map}) => map.setData({text: '新脑图'}))).toBe(true);
    await expect(dialog).toHaveCount(0);
    expect(await trace.evaluate(t => t.released)).toEqual([previous, current]);
    expect(await trace.evaluate(({map}) => map.closeExportPreview())).toBe(false);
    await trace.evaluate(({map}) => map.openExportPreview());
    await expect(img).toBeVisible();
    const last = await img.getAttribute('src');
    await trace.evaluate(({map}) => map.destroy());
    await expect(dialog).toHaveCount(0);
    expect(await trace.evaluate(t => t.released)).toEqual([previous, current, last]);
});

test('exports a focused branch with a transparent margin and honors temporary readonly folds', async ({page}) => {
    const before = await data(page);
    const parent = node(page, '产品设计');
    await parent.click();
    await page.keyboard.press('Alt+Enter');
    await page.locator('#mindmapReadonly').check();
    await expect(parent).toHaveAttribute('aria-level', '1');
    const reader = await pngReader(page);
    const result = await reader.evaluate(async (read) => {
        const map = (window as Demo).mindmapDemo;
        const capture = async (padding: number) => {
            const {width, height, pixel} = await read({scale: 1, padding, background: 'transparent'});
            return {width, height, alpha: pixel(0, 0)[3]};
        };
        const full = await capture(12);
        const padded = await capture(22);
        map.collapseAll();
        const folded = await capture(12);
        return {full, padded, folded};
    });
    expect(result.full.alpha).toBe(0);
    expect(result.padded.width - result.full.width).toBe(20);
    expect(result.padded.height - result.full.height).toBe(20);
    expect(result.folded.width).toBeLessThan(result.full.width);
    expect(result.folded.height).toBeLessThan(result.full.height);
    await expect(parent).toHaveAttribute('aria-level', '1');
    await expect(node(page, '待办')).toHaveCount(0);
    expect(await data(page)).toEqual(before);
});

test('scales a thousand-node PNG to fit the canvas budget without cropping the outer branches', async ({page}) => {
    await page.locator('#mindmapExample').selectOption('large');
    await expect(page.locator('#mindmapHost .mindmap-node')).toHaveCount(1000);
    const reader = await pngReader(page);
    const result = await reader.evaluate(async (read) => {
        const {width, height, context} = await read({background: 'transparent'});
        const hasInk = (y: number) => context.getImageData(0, y, width, 100).data.some((value, i) => i % 4 === 3 && value > 100);
        return {top: hasInk(0), bottom: hasInk(height - 100), width, height};
    });
    expect(result.width * result.height).toBeLessThanOrEqual(16_777_216);
    expect(result.height).toBeLessThanOrEqual(16384);
    expect(result.top && result.bottom).toBe(true);
});

/** Exercise native keyboard dispatch and browser-specific event targets using an isolated clipboard. */
function clipboard(page: Page) {
    return page.evaluateHandle(() => {
        const transfer = new DataTransfer();
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {readText: async () => transfer.getData('text/plain')}});
        for (const type of ['copy', 'cut', 'paste']) {
            window.addEventListener(type, (event) => {
                Object.defineProperty(event, 'clipboardData', {value: transfer});
            }, true);
        }
        return transfer;
    });
}

test('opens a floating list below the toolbar and search without resizing the map', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const toggle = listButton(page);
    const canvas = host.getByRole('tree', {name: '脑图'});
    const outline = host.getByRole('tree', {name: '大纲'});
    const tools = host.getByRole('group', {name: '脑图工具'});
    const dimensions = () => canvas.evaluate(el => [el.offsetLeft, el.offsetTop, el.clientWidth, el.clientHeight]);
    await expect(host.locator('.mindmap-view-switch, .mindmap-divider')).toHaveCount(0);
    for (const width of [930, 375, 190]) {
        await host.evaluate((el, size) => {
            el.style.width = `${size}px`;
            el.style.height = '520px';
        }, width);
        const initial = await dimensions();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(outline).toBeFocused();
        expect(await dimensions()).toEqual(initial);
        const frame = (await host.boundingBox())!;
        const list = (await host.locator('.mindmap-outline-panel').boundingBox())!;
        const button = (await toggle.boundingBox())!;
        const bar = (await tools.boundingBox())!;
        expect(button.x + button.width).toBeLessThan(bar.x);
        expect(button.y).toBeCloseTo(bar.y, 0);
        expect(bar.y - frame.y).toBeCloseTo(15, 0);
        expect(frame.x + frame.width - bar.x - bar.width).toBeCloseTo(15, 0);
        expect(list.x).toBeGreaterThan(frame.x);
        expect(list.x + list.width).toBeCloseTo(bar.x + bar.width, 0);
        expect(list.y - bar.y - bar.height).toBeCloseTo(8, 0);
        expect(frame.y + frame.height - list.y - list.height).toBeCloseTo(15, 0);
        await tools.getByRole('button', {name: '搜索节点'}).click();
        const search = (await host.getByRole('search').boundingBox())!;
        expect(search.y - bar.y - bar.height).toBeCloseTo(8, 0);
        expect((await outline.boundingBox())!.y - search.y - search.height).toBeCloseTo(8, 0);
        await host.getByRole('searchbox').press('Escape');
        await expect(outline).toBeVisible();
        await toggle.click();
        await expect(outline).toHaveCount(0);
        await expect(canvas).toBeFocused();
        expect(await dimensions()).toEqual(initial);
    }
    for (const [lang, label] of [['en', 'List'], ['zh_tw', '列表']]) {
        await page.evaluate((value) => {
            (window as Demo).mindmapDemo.render({lang: value});
        }, lang);
        await expect(host.getByRole('button', {name: label, exact: true})).toHaveAttribute('aria-expanded', 'false');
    }
    await page.locator('#mindmapToolbar').uncheck();
    await expect(host.locator('.mindmap-action-bar')).toHaveCount(0);
    await expect(host.locator('.mindmap-minimap')).toBeVisible();
});

test('shows configured shortcuts on demand and keeps question marks in the editor', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    const dialog = host.getByRole('dialog', {name: '快捷键'});
    await node(page, '产品设计').click();
    await tree.press('Shift+Slash');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('添加子节点', {exact: true})).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tree).toBeFocused();
    await node(page, '产品设计').click();
    const editor = host.locator('.mindmap-editor');
    await editor.press('Shift+Slash');
    await expect(editor).toHaveValue('?');
    await expect(dialog).toHaveCount(0);
    await editor.press('Escape');
    await page.evaluate(() => {
        (window as Demo).mindmapDemo.render({readonly: true, hotkeys: {showShortcuts: 'F6', search: 'F3', focusBranch: false}});
    });
    await tree.press('F6');
    await expect(dialog.getByText('F3', {exact: true})).toBeVisible();
    await expect(dialog.getByText('添加子节点')).toHaveCount(0);
    await expect(dialog.getByText('聚焦分支')).toHaveCount(0);
    await dialog.getByRole('button', {name: '关闭快捷键面板'}).click();
    await host.getByRole('button', {name: '功能菜单'}).click();
    await page.getByRole('menuitem', {name: '快捷键', exact: true}).click();
    await expect(dialog.getByText('F6', {exact: true})).toBeVisible();
});

test('changes layout and theme from the actions menu in fullscreen without editing the tree', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const map = host.locator('.mindmap');
    const before = await data(page);
    await host.getByRole('button', {name: '进入全屏'}).click();
    await expect(host.getByRole('button', {name: '退出全屏'})).toBeVisible();
    await host.getByRole('button', {name: '功能菜单'}).click();
    const menu = page.getByRole('menu', {name: '功能菜单'});
    await expect(menu.getByRole('menuitem')).toHaveText(['布局', '主题', '显示设置', '复制', '导入', '导出', '快捷键?']);
    await menu.getByRole('menuitem', {name: '布局'}).press('ArrowRight');
    await expect(page.getByRole('menuitem', {name: '双侧自动'})).toBeFocused();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect(host.locator('.mindmap-node[data-depth="1"][data-side="right"]')).toHaveCount(5);
    await mapAction(page, '主题', '森林');
    await expect(map).toHaveAttribute('data-mindmap-theme', 'forest');
    await host.getByRole('button', {name: '退出全屏'}).click();
    await expect(host.getByRole('button', {name: '进入全屏'})).toBeVisible();
    await expect(host.locator('.mindmap-node[data-depth="1"][data-side="right"]')).toHaveCount(5);
    await expect(map).toHaveAttribute('data-mindmap-theme', 'forest');
    await mapAction(page, '布局', '双侧自动');
    await expect(host.locator('.mindmap-node[data-depth="1"][data-side="left"]')).toHaveCount(2);
    expect(await data(page)).toEqual(before);
});

test('previews JSON, preserves IDs on replacement and exports the complete tree', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const before = await data(page);
    const source = {id: 'plan', text: '计划', children: [
        {id: 'build', text: '实现', taskState: 'done', side: 'left', data: {owner: '研发'}},
        {id: 'check', text: '检查', taskState: 'todo', side: 'right'},
    ]};
    const pick = page.waitForEvent('filechooser');
    await mapAction(page, '导入', '数据（.json）');
    await (await pick).setFiles({name: 'plan.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(source))});
    const dialog = host.getByRole('dialog', {name: '导入脑图数据'});
    await expect(dialog.getByRole('listitem')).toHaveCount(3);
    expect(await data(page)).toEqual(before);
    await dialog.getByRole('button', {name: '确认替换'}).click();
    expect(await data(page)).toEqual(source);
    const pending = page.waitForEvent('download');
    await mapAction(page, '导出', '数据（.json）');
    const file = await pending;
    expect(file.suggestedFilename()).toBe('mindmap.json');
    expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toEqual(source);
    await host.getByRole('tree').press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await host.locator('input[type=file]').setInputFiles({name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"text":false}')});
    await expect(dialog.getByRole('alert')).toContainText('JSON');
    await expect(dialog.getByRole('button', {name: '确认替换'})).toHaveCount(0);
    expect(await data(page)).toEqual(before);
});

test('reveals a covered outline selection and fits beside the floating list', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const panel = host.locator('.mindmap-outline-panel');
    const target = node(page, '分配任务时');
    await listButton(page).click();
    const available = (await panel.boundingBox())!.x;
    const right = async (item: Locator) => item.evaluate(el => el.getBoundingClientRect().right);
    await panel.getByRole('treeitem', {name: '分配任务时'}).click();
    await expect.poll(() => right(target)).toBeLessThan(available);
    await expect(host.locator('.mindmap-percent')).toHaveText('100%');
    await page.evaluate(() => (window as Demo).mindmapDemo.fit());
    const graphRight = () => host.locator('.mindmap-node').evaluateAll(nodes => Math.max(...nodes.map(el => el.getBoundingClientRect().right)));
    await expect.poll(graphRight).toBeLessThan(available);
    await page.evaluate(() => (window as Demo).mindmapDemo.setAutoFit(true));
    const handle = panel.getByRole('separator');
    const pos = await center(handle);
    await startDrag(page, handle, {x: pos.x - 80, y: pos.y});
    await page.mouse.up();
    await expect.poll(graphRight).toBeLessThan(available - 80);
    await expect(historyButton(page, '撤销')).toBeDisabled();
});

test('resizes the list from the left edge and remembers its width without changing the canvas', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const toggle = listButton(page);
    const handle = host.getByRole('separator', {name: '调整列表宽度'});
    const panel = host.locator('.mindmap-outline-panel');
    const canvas = host.getByRole('tree', {name: '脑图'});
    await toggle.click();
    const before = (await panel.boundingBox())!;
    const map = await canvas.boundingBox();
    const start = await center(handle);
    await startDrag(page, handle, {x: start.x - 84, y: start.y});
    const resized = (await panel.boundingBox())!;
    expect(resized.width).toBeCloseTo(before.width + 84, 0);
    expect(resized.x + resized.width).toBeCloseTo(before.x + before.width);
    await page.mouse.up();
    await toggle.click();
    await toggle.click();
    expect(await panel.boundingBox()).toEqual(resized);
    await startDrag(page, handle, start);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    expect(await panel.boundingBox()).toEqual(resized);
    expect(await canvas.boundingBox()).toEqual(map);
    await handle.dblclick();
    expect(await panel.boundingBox()).toEqual(before);
    await expect(historyButton(page, '撤销')).toBeDisabled();
});

test('returns focus to the unchanged map when the list is dismissed with Escape', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const toggle = listButton(page);
    await node(page, '产品设计').click();
    await toggle.press('Enter');
    const list = host.getByRole('tree', {name: '大纲'});
    await expect(list).toBeFocused();
    await list.press('ArrowDown');
    await expect(node(page, '任务看板')).toHaveAttribute('aria-selected', 'true');
    await list.press('Escape');
    await expect(list).toHaveCount(0);
    await expect(host.getByRole('tree', {name: '脑图'})).toBeFocused();
    await expect(node(page, '任务看板')).toHaveAttribute('aria-selected', 'true');
    await expect(historyButton(page, '撤销')).toBeDisabled();
});

test('shares selection, editing, folds and history between the outline and the map', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const tree = editingTree(host);
    const before = await data(page);
    await node(page, '产品设计').click();
    await host.getByRole('button', {name: '放大'}).click();
    const stage = host.locator('.mindmap-stage');
    const camera = await stage.getAttribute('style');
    const reader = await pngReader(page);
    const original = await reader.evaluateHandle(read => read({scale: 1}));
    await listButton(page).click();
    await expect(tree).toHaveAccessibleName('大纲');
    await expect(tree).toBeFocused();
    await expect(stage).toHaveAttribute('style', camera!);
    await expect(host.locator('.mindmap-minimap, .mindmap-percent')).toHaveCount(2);
    await expect(tree.getByRole('treeitem', {selected: true})).toHaveAccessibleName('产品设计');
    expect(await original.evaluate(({unchanged}) => unchanged())).toBe(true);
    await original.dispose();
    await reader.dispose();
    await listButton(page).click();
    await expect(stage).toHaveAttribute('style', camera!);
    await listButton(page).click();
    await tree.press('ArrowDown');
    await expect(tree.getByRole('treeitem', {selected: true})).toHaveAccessibleName('任务看板');
    await tree.press('ArrowLeft');
    await expect(tree.getByRole('button', {name: '展开 任务看板'})).toBeVisible();
    await tree.press('ArrowRight');
    await tree.press('ArrowRight');
    const todo = tree.getByRole('treeitem', {name: '待办'});
    await expect(todo).toHaveAttribute('aria-selected', 'true');
    await todo.click();
    const editor = tree.getByRole('textbox');
    await expect(editor).toBeFocused();
    await editor.fill('本周');
    await editor.press('Shift+Enter');
    await page.keyboard.insertText('优先');
    await expect(editor).toHaveValue('本周\n优先');
    expect(await editor.evaluate(el => el.clientHeight)).toBeGreaterThan(35);
    await listButton(page).click();
    await expect(node(page, '本周 优先')).toHaveAttribute('aria-selected', 'true');
    await tree.press('ControlOrMeta+z');
    await expect(node(page, '待办')).toHaveAttribute('aria-selected', 'true');
    await listButton(page).click();
    await tree.press('ControlOrMeta+Shift+z');
    await expect(tree.getByRole('treeitem', {selected: true})).toHaveAccessibleName('本周 优先');
    await tree.press('ControlOrMeta+z');
    await tree.press('ControlOrMeta+z');
    await expect(tree.getByRole('button', {name: '展开 任务看板'})).toBeVisible();
    await tree.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
});

test('previews outline order and depth before committing a single move', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await listButton(page).click();
    const tree = editingTree(host);
    const row = (name: string) => tree.getByRole('treeitem', {name, exact: true});
    const before = await data(page);
    const source = row('任务详情页');
    const grip = source.locator('.mindmap-outline-grip');
    const marker = tree.locator('.mindmap-outline-drop');
    await source.hover();
    await expect(grip).toHaveCSS('cursor', 'grab');
    const {x} = await center(grip);
    const {y} = await rim(row('确定首版范围'), 'bottom');
    await startDrag(page, grip, {x, y});
    await expect(marker).toBeVisible();
    const left = (await marker.boundingBox())!.x;
    await expect(row('需求分析')).toHaveClass(/is-outline-parent/);
    await page.mouse.move(x + 24, y);
    await expect(row('确定首版范围')).toHaveClass(/is-outline-parent/);
    await expect(host.locator('.mindmap-drop-hint bdi')).toHaveText('需求分析 › 确定首版范围');
    expect((await marker.boundingBox())!.x).toBeGreaterThan(left + 12);
    await page.mouse.move(x - 24, y);
    await expect(row('新项目开发')).toHaveClass(/is-outline-parent/);
    expect((await marker.boundingBox())!.x).toBeLessThan(left - 12);
    await page.mouse.move(x + 24, y);
    expect(await data(page)).toEqual(before);
    await expect(historyButton(page, '撤销')).toBeDisabled();
    await page.mouse.up();
    await expect(marker).toBeHidden();
    await expect(source).toHaveAttribute('aria-level', '4');
    await expect(source).toHaveAttribute('aria-selected', 'true');
    expect((await data(page)).children![1].children![1].children).toEqual([before.children![0].children![1]]);
    await tree.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await startDrag(page, grip, {x, y: (await rim(row('任务看板'), 'top')).y});
    await page.mouse.up();
    expect((await data(page)).children![0].children).toEqual([...before.children![0].children!].reverse());
    await listButton(page).click();
    await tree.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
});

test('opens nested folds while dragging into the floating outline and undoes the whole path', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await page.evaluate(() => {
        const map = (window as Demo).mindmapDemo;
        map.setData({id: 'r', text: 'Root', children: [
            {id: 'a', text: 'Source', side: 'left'},
            {id: 'b', text: 'Fold', side: 'right', collapsed: true, children: [
                {id: 'c', text: 'Nested', collapsed: true, children: [{id: 'd', text: 'Leaf'}]},
            ]},
        ]});
        map.setView('outline');
    });
    const list = editingTree(host);
    const row = (name: string) => list.getByRole('treeitem', {name, exact: true});
    const before = await data(page);
    await startDrag(page, node(page, 'Source'), row('Fold'));
    await expect(row('Nested')).toBeVisible();
    const nested = await center(row('Nested'));
    await page.mouse.move(nested.x, nested.y, {steps: 4});
    await expect(row('Leaf')).toBeVisible();
    expect(await data(page)).toEqual(before);
    const leaf = await center(row('Leaf'));
    await page.mouse.move(leaf.x, leaf.y, {steps: 4});
    await expect(row('Leaf')).toHaveClass(/is-outline-parent/);
    const hint = host.locator('.mindmap-drop-hint');
    await expect(hint.locator('strong')).toHaveText('移入');
    await expect(hint.locator('bdi')).toHaveText('Fold › Nested › Leaf');
    await expect(hint).toHaveCSS('pointer-events', 'none');
    const box = (await hint.boundingBox())!;
    const frame = (await host.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(frame.x);
    expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width);
    expect(box.y + box.height).toBeLessThan(leaf.y);
    await page.mouse.up();
    await expect(hint).toHaveCount(0);
    await expect(row('Source')).toHaveAttribute('aria-level', '5');
    await expect(row('Source')).toHaveAttribute('aria-selected', 'true');
    await historyButton(page, '撤销').click();
    expect(await data(page)).toEqual(before);
    await expect(row('Nested')).toHaveCount(0);
    await expect(historyButton(page, '撤销')).toBeDisabled();
});

test('moves multiple outline branches into a fold and respects veto, readonly and cancellation', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await page.evaluate(() => {
        const map = (window as Demo).mindmapDemo;
        map.setData({id: 'r', text: 'Root', children: [
            {id: 'a', text: 'A', children: [{text: 'First'}]},
            {id: 'b', text: 'B'},
            {id: 'c', text: 'C', readonly: true, children: [{text: 'Locked'}]},
            {id: 'd', text: 'D', collapsed: true, children: [{text: 'Hidden'}]},
        ]});
        map.setView('outline');
        map.selectNodes(['b', 'a']);
    });
    const tree = editingTree(host);
    const source = tree.locator('[data-id=a] .mindmap-outline-grip');
    await expect(tree.locator('.mindmap-outline-grip')).toHaveCount(4);
    const before = await data(page);
    const x = (await center(source)).x + 24;
    const y = (await rim(tree.locator('[data-id=d]'), 'bottom')).y;
    const marker = tree.locator('.mindmap-outline-drop');
    await startDrag(page, source, {x, y});
    await expect(marker).toHaveText('A +1');
    await expect(tree.locator('.is-outline-source')).toHaveCount(3);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(marker).toBeHidden();
    await expect(tree.locator('.is-outline-source')).toHaveCount(0);
    expect(await data(page)).toEqual(before);
    await expect(tree.getByRole('treeitem', {selected: true})).toHaveCount(2);
    await page.evaluate(() => {
        (window as Demo).mindmapDemo.render({beforeChange: () => false});
    });
    await startDrag(page, source, {x, y});
    await page.mouse.up();
    expect(await data(page)).toEqual(before);
    await page.evaluate(() => {
        (window as Demo).mindmapDemo.render({beforeChange: () => true});
    });
    await startDrag(page, source, {x, y});
    await page.mouse.up();
    const moved = (await data(page)).children!;
    expect(moved.map(child => child.id)).toEqual(['c', 'd']);
    expect(moved[1].children!.map(child => child.text)).toEqual(['Hidden', 'A', 'B']);
    await expect(tree.locator('[data-id=d]')).toHaveAttribute('aria-expanded', 'true');
    await tree.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await page.locator('#mindmapReadonly').check();
    await expect(tree.locator('.mindmap-outline-grip')).toHaveCount(0);
});

test('extends an outline selection across levels, shrinks it and drags only the outer branches', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await listButton(page).click();
    const tree = editingTree(host);
    const row = (name: string) => tree.getByRole('treeitem', {name, exact: true});
    const selected = tree.getByRole('treeitem', {selected: true});
    const initial = await data(page);
    await row('已完成').click();
    await row('访谈团队成员').click({modifiers: ['Shift']});
    await expect(selected).toHaveCount(4);
    await expect(tree).toHaveAttribute('aria-activedescendant', (await row('访谈团队成员').getAttribute('id'))!);
    await tree.press('Shift+ArrowUp');
    await expect(selected).toHaveCount(3);
    await tree.press('Shift+ArrowDown');
    await tree.press('Shift+ArrowDown');
    await expect(selected).toHaveCount(5);
    await expect(host.getByRole('button', {name: /已选 5 项/})).toBeVisible();
    const grip = row('已完成').locator('.mindmap-outline-grip');
    const {x} = await center(grip);
    const {y} = await rim(row('拖拽排序'), 'top');
    await startDrag(page, grip, {x: x - 24, y});
    await expect(tree.locator('.is-outline-parent')).toHaveAccessibleName('功能开发');
    await expect(tree.locator('.mindmap-outline-drop')).toHaveText('已完成 +2');
    await page.mouse.up();
    const moved = (await data(page)).children![1];
    expect(moved.text).toBe('功能开发');
    expect(moved.children!.slice(0, 3).map(child => child.text)).toEqual(['已完成', '任务详情页', '需求分析']);
    expect(moved.children![2].children).toEqual(initial.children![1].children);
    await tree.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(initial);
    await expect(selected).toHaveCount(5);
    await listButton(page).click();
    await expect(selected).toHaveCount(5);
    await node(page, '拖拽排序').click({modifiers: ['Shift']});
    await expect(selected).toHaveCount(1);
});

test('keeps the active end of a long outline range visible without scrolling the page', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await listButton(page).click();
    await host.scrollIntoViewIfNeeded();
    const tree = editingTree(host);
    const top = await page.evaluate(() => scrollY);
    await tree.getByRole('treeitem', {name: '产品设计', exact: true}).click();
    for (let i = 0; i < 19; i++) {
        await tree.press('Shift+ArrowDown');
    }
    await expect(tree.getByRole('treeitem', {selected: true})).toHaveCount(20);
    await expect(tree.getByRole('treeitem', {name: '日历视图'})).toHaveCount(0);
    await expect.poll(() => tree.evaluate((el) => {
        const end = document.getElementById(el.getAttribute('aria-activedescendant')!)!;
        return el.scrollTop > 0 && end.getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom + 1;
    })).toBe(true);
    expect(await page.evaluate(() => scrollY)).toBe(top);
    await tree.press('Shift+ArrowUp');
    await expect(tree.getByRole('treeitem', {selected: true})).toHaveCount(19);
});

test('auto-scrolls large outline drags and restores the origin on cancellation', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await listButton(page).click();
    await page.locator('#mindmapExample').selectOption('large');
    await host.scrollIntoViewIfNeeded();
    const tree = editingTree(host);
    const grip = tree.getByRole('treeitem', {name: '任务 1.1.1', exact: true}).locator('.mindmap-outline-grip');
    const box = (await tree.boundingBox())!;
    const x = (await center(grip)).x;
    const y = box.y + box.height - 6;
    await startDrag(page, grip, {x, y});
    await expect.poll(() => tree.evaluate(el => el.scrollTop)).toBeGreaterThan(70);
    await page.mouse.move(x, y + 20);
    await expect(tree.locator('.mindmap-outline-drop')).toBeHidden();
    await page.mouse.up();
    await expect.poll(() => tree.evaluate(el => el.scrollTop)).toBe(0);
    await expect(historyButton(page, '撤销')).toBeDisabled();
    await page.evaluate(() => {
        (window as Demo).mindmapDemo.render({draggable: false});
    });
    await expect(tree.locator('.mindmap-outline-grip')).toHaveCount(0);
});

test('pastes Markdown into the outline, adds a child and moves a row without changing stored sides', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const tree = editingTree(host);
    await page.setViewportSize({width: 390, height: 844});
    const transfer = await clipboard(page);
    await listButton(page).click();
    const before = await data(page);
    const target = tree.getByRole('treeitem', {name: '后续迭代'});
    await target.click();
    await expect(target).toHaveAttribute('aria-selected', 'true');
    await expect(target).toHaveAttribute('aria-expanded', 'false');
    await target.getByRole('button', {name: '添加子节点 · 后续迭代'}).click();
    const editor = tree.getByRole('textbox');
    await editor.fill('下一轮排期\n讨论风险\n核对范围\n调整里程碑');
    await expect.poll(() => editor.evaluate((input) => {
        const viewport = input.closest('[role=tree]')!.getBoundingClientRect();
        const box = input.getBoundingClientRect();
        return box.height >= 80 && box.top >= viewport.top && box.bottom <= viewport.bottom + 1;
    })).toBe(true);
    await editor.fill('计划');
    await editor.press('ControlOrMeta+Enter');
    await tree.press('Alt+ArrowUp');
    expect((await data(page)).children!.at(-1)!.children!.map(child => child.text)).toEqual(['日历视图', '计划', '批量修改负责人']);
    await transfer.evaluate(dt => dt.setData('text/plain', '# 下一步\n- 分工\n- 评审'));
    await tree.press('ControlOrMeta+v');
    await expect(tree.getByRole('treeitem', {name: '评审'})).toHaveAttribute('aria-level', '5');
    await listButton(page).click();
    await expect(node(page, '下一步')).toHaveAttribute('aria-selected', 'true');
    expect((await data(page)).children!.map(n => n.side)).toEqual(before.children!.map(n => n.side));
    await tree.press('ControlOrMeta+z');
    await tree.press('ControlOrMeta+z');
    await tree.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await transfer.dispose();
});

test('scrolls a thousand-node outline natively and locates search results without moving the page', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await listButton(page).click();
    await page.locator('#mindmapExample').selectOption('large');
    await page.locator('#mindmapReadonly').check();
    await host.scrollIntoViewIfNeeded();
    const tree = editingTree(host);
    await expect(tree).toHaveAccessibleName('只读大纲');
    await expect(tree.getByRole('treeitem')).toHaveCount(1000);
    const before = await data(page);
    const top = await page.evaluate(() => scrollY);
    await tree.hover();
    await page.mouse.wheel(0, 345);
    await expect.poll(() => tree.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    const position = await tree.evaluate(el => el.scrollTop);
    await page.evaluate(() => (window as Demo).mindmapDemo.openSearch('任务 9.10.10'));
    const result = tree.locator('[data-match=current]');
    await expect(result).toHaveAccessibleName('任务 9.10.10');
    await expect.poll(() => result.evaluate((row) => {
        const host = row.closest('.mindmap-viewport')!.getBoundingClientRect();
        const rect = row.getBoundingClientRect();
        return rect.top >= host.top && rect.bottom <= host.bottom + 1;
    })).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(() => tree.evaluate(el => el.scrollTop)).toBe(position);
    expect(await page.evaluate(() => scrollY)).toBe(top);
    await expect(tree.getByRole('button', {name: /添加子节点/})).toHaveCount(0);
    expect(await data(page)).toEqual(before);
    await listButton(page).click();
    await expect(host.locator('.mindmap-percent')).toHaveText('100%');
    await expect(host.locator('.mindmap-node')).toHaveCount(1000);
    await expect(tree).toHaveAccessibleName('只读脑图');
    expect(await tree.evaluate(el => el.scrollTop)).toBe(0);
    await listButton(page).click();
    await expect.poll(() => tree.evaluate(el => el.scrollTop)).toBe(position);
    await page.locator('#mindmapExample').selectOption('project');
    await expect.poll(() => tree.evaluate(el => el.scrollTop)).toBe(0);
});

test('inserts above the first sibling with Shift+Enter and still breaks lines while editing', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const editor = host.getByRole('textbox');
    const before = await data(page);
    const first = node(page, '产品设计');
    await first.click();
    await page.keyboard.press('Shift+Enter');
    await expect(editor).toBeFocused();
    await page.keyboard.insertText('产品');
    await editor.press('Shift+Enter');
    await page.keyboard.insertText('调研');
    await expect(editor).toHaveValue('产品\n调研');
    await editor.press('Enter');
    await expect(editor).toHaveValue('分支主题');
    await editor.press('Escape');
    const saved = await data(page);
    expect(saved.children![0]).toMatchObject({side: 'left', text: '产品\n调研'});
    expect(saved.children!.slice(1)).toEqual(before.children);
    expect((await center(host.locator('.mindmap-node.is-selected'))).y).toBeLessThan((await center(first)).y);
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await expect(first).toHaveAttribute('aria-selected', 'true');
    await node(page, '回归测试').click({button: 'right'});
    await page.getByRole('menuitem', {name: '在上方插入同级节点'}).click();
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('子主题');
    await editor.press('Escape');
    expect(await data(page)).toEqual(before);
    await page.keyboard.press('ControlOrMeta+Shift+z');
    expect(await data(page)).toEqual(saved);
});

test('splits multiline titles into siblings or children from the same folded branch', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const target = host.locator('.mindmap-node[data-id="backlog"]');
    const editor = host.getByRole('textbox');
    await target.click();
    await target.click();
    await editor.fill('后续迭代\n  \n日程\n预算');
    await editor.press('Enter');
    const original = await data(page);
    for (const siblings of [true, false]) {
        await target.click({button: 'right'});
        const action = page.getByRole('menuitem', {name: siblings ? '拆分为同级节点' : '拆分为子节点'});
        await expect(action).toBeVisible();
        await action.click();
        await expect(host.getByRole('tree')).toBeFocused();
        await expect(target).toHaveAttribute('aria-selected', 'true');
        await expect(target).toHaveAttribute('aria-expanded', String(!siblings));
        const after = await data(page);
        const branch = after.children![4];
        expect(branch).toMatchObject({id: 'backlog', text: '后续迭代', side: 'right'});
        expect(branch.children!.slice(0, 2)).toEqual(original.children![4].children);
        expect((siblings ? after.children! : branch.children!).slice(-2).map(n => n.text)).toEqual(['日程', '预算']);
        const parent = siblings ? node(page, '新项目开发') : target;
        for (const title of ['日程', '预算']) {
            const created = node(page, title);
            await expect(created).toHaveAttribute('aria-level', siblings ? '2' : '3');
            await checkConnection(parent, created);
        }
        await page.keyboard.press('ControlOrMeta+z');
        expect(await data(page)).toEqual(original);
        await expect(target).toHaveAttribute('aria-expanded', 'false');
        await page.keyboard.press('ControlOrMeta+Shift+z');
        expect(await data(page)).toEqual(after);
        await page.keyboard.press('ControlOrMeta+z');
    }
});

test('merges adjacent branches from the bottom up and restores the original branches from the notice', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const selected = host.locator('.mindmap-node.is-selected');
    const original = await data(page);
    const first = node(page, '测试发布');
    const last = node(page, '后续迭代');
    await last.click();
    await first.click({modifiers: ['Shift']});
    await expect(selected).toHaveCount(2);
    await last.click({button: 'right'});
    await page.getByRole('menuitem', {name: '合并节点'}).click();
    await expect(selected).toHaveCount(1);
    await expect(host.getByRole('status')).toContainText('已合并 2 个节点');
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    const saved = await data(page);
    const [a, b] = original.children!.slice(-2);
    expect(saved.children).toEqual([...original.children!.slice(0, -2), {
        ...a, text: '测试发布\n后续迭代', children: [...a.children!, ...b.children!],
    }]);
    for (const title of ['回归测试', '发布 v1.0', '日历视图', '批量修改负责人']) {
        await checkConnection(selected, node(page, title));
    }
    await host.getByRole('status').getByRole('button', {name: '撤销'}).click();
    await expect(host.getByRole('tree')).toBeFocused();
    await expect(selected).toHaveCount(2);
    await expect(last).toHaveAttribute('aria-expanded', 'false');
    expect(await data(page)).toEqual(original);
    await page.keyboard.press('ControlOrMeta+Shift+z');
    expect(await data(page)).toEqual(saved);
});

test('round trips plain siblings through the selection menu and a multiline title', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await node(page, '待办').click();
    await node(page, '已完成').click({modifiers: ['Shift']});
    const original = await data(page);
    await host.getByRole('button', {name: '已选 3 项'}).click();
    await page.getByRole('menuitem', {name: '合并节点'}).click();
    const merged = host.locator('.mindmap-node.is-selected');
    await expect(merged).toHaveAccessibleName('待办 进行中 已完成');
    await merged.click({button: 'right'});
    await page.getByRole('menuitem', {name: '拆分为同级节点'}).click();
    const siblings = host.locator('.mindmap-node[aria-level="4"][data-side="left"] .mindmap-title');
    await expect(siblings).toHaveText(['待办', '进行中', '已完成']);
    await page.keyboard.press('ControlOrMeta+z');
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(original);
    await expect(host.locator('.mindmap-node.is-selected')).toHaveCount(3);
});

test('inserts a common parent with Shift+Tab, selects its title and restores the previous selection in one undo', async ({page, browserName}) => {
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    const editor = host.getByRole('textbox');
    const before = await data(page);
    const a = node(page, '回归测试');
    const b = node(page, '小范围试用');
    await b.click();
    await a.click({modifiers: ['Shift']});
    const ids = await page.evaluate(() => (window as Demo).mindmapDemo.getSelectedIds());
    await page.keyboard.press('Shift+Tab');
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('父主题');
    expect(await editor.evaluate((el: HTMLTextAreaElement) => el.selectionEnd - el.selectionStart)).toBe(3);
    const parent = tree.locator('.mindmap-node.is-editing');
    await checkConnection(parent, a);
    await checkConnection(parent, b);
    await checkConnection(node(page, '测试发布'), parent);
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    const result = await data(page);
    expect(result.children![3].children![0].children).toEqual(before.children![3].children!.slice(0, 2));
    if (browserName === 'chromium') {
        await host.screenshot({path: 'test-results/mindmap-evidence/parent.png'});
    }
    await page.keyboard.press('Escape');
    await expect(tree).toBeFocused();
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    expect(await page.evaluate(() => (window as Demo).mindmapDemo.getSelectedIds())).toEqual(ids);
    await page.keyboard.press('ControlOrMeta+Shift+z');
    expect(await data(page)).toEqual(result);
    await expect(node(page, '父主题')).toHaveAttribute('aria-selected', 'true');
});

test('inserts a parent from the context menu on a folded first-level branch and keeps the original fold', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const target = node(page, '后续迭代');
    const before = await data(page);
    await target.click({button: 'right'});
    const insert = page.getByRole('menuitem', {name: '插入父节点'});
    await expect(insert).toContainText('Shift+Tab');
    await insert.click();
    const editor = host.getByRole('textbox');
    await expect(editor).toBeFocused();
    await editor.fill('未来版本');
    await editor.press('Enter');
    const parent = node(page, '未来版本');
    await expect(parent).toHaveAttribute('data-side', 'right');
    await expect(target).toHaveAttribute('aria-expanded', 'false');
    await expect(target).toHaveAttribute('aria-level', '3');
    await checkConnection(parent, target);
    await page.keyboard.press('ControlOrMeta+z');
    await expect(node(page, '父主题')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await expect(target).toHaveAttribute('aria-level', '2');
    await expect(target).toHaveAttribute('aria-selected', 'true');
});

test('deletes only a folded parent, promotes its children on the same side and restores it from the notice', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    const target = node(page, '后续迭代');
    const before = await data(page);
    await target.click({button: 'right'});
    await page.getByRole('menuitem', {name: '删除并保留子节点'}).click();
    await expect(tree).toBeFocused();
    await expect(target).toHaveCount(0);
    const first = node(page, '日历视图');
    const second = node(page, '批量修改负责人');
    await expect(first).toHaveAttribute('aria-selected', 'true');
    await expect(second).toHaveAttribute('aria-level', '2');
    await expect(host.locator('.mindmap-notice')).toContainText('已删除 1 个节点');
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    const after = await data(page);
    expect(after.children!.slice(4)).toEqual(before.children![4].children!.map(child => ({...child, side: 'right'})));
    await checkConnection(node(page, '新项目开发'), first);
    await checkConnection(node(page, '新项目开发'), second);
    await host.locator('.mindmap-notice').getByRole('button', {name: '撤销'}).click();
    expect(await data(page)).toEqual(before);
    await expect(target).toHaveAttribute('aria-expanded', 'false');
    await expect(target).toHaveAttribute('aria-selected', 'true');
    await expect(first).toHaveCount(0);
});

test('promotes nested children in place with one keyboard undo and redo', async ({page, browserName}) => {
    const host = page.locator('#mindmapHost');
    const before = await data(page);
    await node(page, '任务看板').click();
    await page.keyboard.press('Shift+F10');
    await expect(page.getByRole('menuitem', {name: '编辑标题'})).toBeFocused();
    await page.keyboard.press('End');
    await expect(page.getByRole('menuitem', {name: '删除', exact: true})).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(page.getByRole('menuitem', {name: '删除并保留子节点'})).toBeFocused();
    await page.keyboard.press('Enter');
    const parent = node(page, '产品设计');
    const after = await data(page);
    expect(after.children![0].children).toEqual([...before.children![0].children![0].children!, before.children![0].children![1]]);
    for (const name of ['待办', '进行中', '已完成', '任务详情页']) {
        const child = node(page, name);
        await expect(child).toHaveAttribute('aria-level', '3');
        await checkConnection(parent, child);
    }
    if (browserName === 'chromium') {
        await host.screenshot({path: 'test-results/mindmap-evidence/promote.png'});
    }
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await expect(node(page, '任务看板')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ControlOrMeta+Shift+z');
    expect(await data(page)).toEqual(after);
    await expect(node(page, '待办')).toHaveAttribute('aria-selected', 'true');
});

test('moves multiple branches to a hidden destination and restores the previous tree in one undo', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    const before = await data(page);
    const first = node(page, '拖拽排序');
    const second = node(page, '按负责人筛选');
    await second.click();
    await first.click({modifiers: ['Shift']});
    const selection = await page.evaluate(() => (window as Demo).mindmapDemo.getSelectedIds());
    await host.getByRole('button', {name: '已选 2 项'}).click();
    await page.getByRole('menuitem', {name: '移动到…'}).click();
    const input = host.getByRole('combobox', {name: '搜索目标节点'});
    await expect(input).toBeFocused();
    await input.fill('日历');
    await expect(host.getByRole('option')).toHaveAttribute('title', '新项目开发 / 后续迭代 / 日历视图');
    await expect(node(page, '日历视图')).toHaveCount(0);
    expect(await data(page)).toEqual(before);
    await input.press('Enter');
    await expect(input).toHaveCount(0);
    await expect(tree).toBeFocused();
    await expect(node(page, '后续迭代')).toHaveAttribute('aria-expanded', 'true');
    await expect(first).toHaveAttribute('aria-selected', 'true');
    await expect(second).toHaveAttribute('aria-selected', 'true');
    await expect(first).toHaveAttribute('aria-level', '4');
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    const moved = await data(page);
    expect(moved.children![4].children![0].children).toEqual(before.children![2].children!.slice(0, 2));
    await checkConnection(node(page, '日历视图'), first);
    await checkConnection(node(page, '日历视图'), second);
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    expect(await page.evaluate(() => (window as Demo).mindmapDemo.getSelectedIds())).toEqual(selection);
    await expect(node(page, '日历视图')).toHaveCount(0);
    await page.keyboard.press('ControlOrMeta+Shift+z');
    expect(await data(page)).toEqual(moved);
    await expect(node(page, '日历视图')).toBeVisible();
});

test('filters destination paths on a narrow canvas and cancels without changing selection or search', async ({page, browserName}) => {
    const host = page.locator('#mindmapHost');
    const picker = host.locator('.mindmap-move-to');
    const input = picker.getByRole('combobox');
    const before = await data(page);
    await host.evaluate((el) => {
        el.style.width = '320px';
        el.style.height = '280px';
    });
    await page.evaluate(() => (window as Demo).mindmapDemo.openSearch('日历'));
    const source = node(page, '日历视图');
    await source.click({button: 'right'});
    await page.getByRole('menuitem', {name: '移动到…'}).click();
    await expect(input).toBeFocused();
    await expect(host.getByRole('searchbox')).toBeHidden();
    await expect(picker.getByRole('option', {name: /日历视图/})).toHaveCount(0);
    const box = (await picker.boundingBox())!;
    const bounds = (await host.boundingBox())!;
    expect(box.x).toBeGreaterThan(bounds.x);
    expect(box.y + box.height).toBeLessThan(bounds.y + bounds.height);
    await input.press('ArrowUp');
    await expect(picker.locator('[aria-selected=true]')).toBeInViewport();
    await input.fill('任务看板');
    await expect(picker.locator('[aria-selected=true]')).toHaveAttribute('title', '新项目开发 / 产品设计 / 任务看板');
    if (browserName === 'chromium') {
        await host.screenshot({path: 'test-results/mindmap-evidence/move-narrow.png'});
    }
    await input.press('Escape');
    await expect(source).toHaveAttribute('aria-selected', 'true');
    await expect(host.getByRole('tree')).toBeFocused();
    await expect(host.getByRole('searchbox')).toHaveValue('日历');
    expect(await data(page)).toEqual(before);
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
});

test('chooses a destination by pointer, scrolls long results and distinguishes repeated titles', async ({page, browserName}) => {
    const host = page.locator('#mindmapHost');
    const picker = host.locator('.mindmap-move-to');
    await page.locator('#mindmapExample').selectOption('folded');
    const before = await data(page);
    const source = node(page, '项目 1');
    await source.click({button: 'right'});
    await page.getByRole('menuitem', {name: '移动到…'}).click();
    const input = picker.getByRole('combobox');
    await expect(input).toBeFocused();
    await expect(picker.getByRole('option')).toHaveCount(40);
    await picker.getByRole('listbox').evaluate((el) => {
        el.scrollTop = el.scrollHeight;
    });
    await expect(picker.getByRole('option')).toHaveCount(80);
    await input.fill('迭代 2');
    await expect(picker.getByRole('option')).toHaveCount(8);
    await input.press('ArrowDown');
    await expect(picker.locator('[aria-selected=true]')).toBeInViewport();
    if (browserName === 'chromium') {
        for (const theme of ['light', 'dark']) {
            if (theme === 'dark') {
                await input.press('Escape');
                await page.locator('#themeToggle').click();
                await page.evaluate(() => (window as Demo).mindmapDemo.openMoveTo());
                await input.fill('迭代 2');
                await input.press('ArrowDown');
            }
            await host.screenshot({path: `test-results/mindmap-evidence/move-to-${theme}.png`});
            const report = await new AxeBuilder({page}).include('.mindmap-move-to')
                .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
            expect(report.violations.map(({id, nodes}) => ({theme, id, issues: nodes.map(n => n.failureSummary)}))).toEqual([]);
        }
    }
    await input.fill('项目 8 迭代 2');
    await expect(picker.getByRole('option')).toHaveCount(1);
    await picker.getByTitle('项目组合 / 项目 8 / 迭代 2', {exact: true}).click();
    await expect(picker).toHaveCount(0);
    await expect(source).toHaveAttribute('aria-level', '4');
    await expect(source).toHaveAttribute('aria-selected', 'true');
    await expect(source).toHaveAttribute('aria-expanded', 'false');
    await expect(source).toBeInViewport();
    const after = await data(page);
    expect(after.children![6].children![1].children!.at(-1)?.id).toBe(before.children![0].id);
    expect(after.children!.filter(child => !child.collapsed).map(child => child.text)).toEqual(['项目 8']);
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
});

test('dismisses the move chooser with the cancel button and ignores delayed scrolling after an offscreen choice', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await page.locator('#mindmapExample').selectOption('folded');
    const before = await data(page);
    await node(page, '项目 1').click({button: 'right'});
    await page.getByRole('menuitem', {name: '移动到…'}).click();
    await host.getByRole('button', {name: '取消移动'}).click();
    await expect(host.getByRole('tree')).toBeFocused();
    expect(await data(page)).toEqual(before);
    await page.evaluate(() => (window as Demo).mindmapDemo.openMoveTo());
    const picker = host.locator('.mindmap-move-to');
    await picker.getByRole('option').nth(39).click();
    await expect(node(page, '项目 1')).toHaveAttribute('aria-level', '5');
    await expect(picker).toHaveCount(0);
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
});

test('balances measured branch heights from the root menu, animates the transfer and skips repeated edits', async ({page, browserName}) => {
    await page.emulateMedia({reducedMotion: 'no-preference'});
    const host = page.locator('#mindmapHost');
    const root = node(page, '新项目开发');
    const target = node(page, '后续迭代');
    const command = page.getByRole('menuitem', {name: '自动平衡左右分支'});
    const gap = () => host.evaluate((el) => {
        const height = (side: string) => {
            const boxes = [...el.querySelectorAll(`.mindmap-node[data-side="${side}"]`)].map(item => item.getBoundingClientRect());
            return Math.max(...boxes.map(box => box.bottom)) - Math.min(...boxes.map(box => box.top));
        };
        return Math.abs(height('left') - height('right'));
    });
    const before = await data(page);
    const difference = await gap();
    const color = await target.evaluate(el => el.style.getPropertyValue('--mindmap-color'));
    await root.click({button: 'right'});
    await expect(command).toBeVisible();
    const motion = await target.evaluateHandle((element) => {
        const samples: string[] = [];
        const observer = new MutationObserver(() => {
            if (element.style.translate) {
                samples.push(element.style.translate);
                observer.disconnect();
            }
        });
        observer.observe(element, {attributes: true, attributeFilter: ['style']});
        return samples;
    });
    await command.click();
    await expect(target).toHaveAttribute('data-side', 'left');
    await expect(target).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(() => target.evaluate(el => el.style.translate)).toBe('');
    expect(await motion.jsonValue()).toHaveLength(1);
    await motion.dispose();
    expect(await gap()).toBeLessThan(difference);
    expect(await target.evaluate(el => el.style.getPropertyValue('--mindmap-color'))).toBe(color);
    await checkConnection(root, target);
    await expect(root).toHaveAttribute('aria-selected', 'true');
    const after = await data(page);
    expect(after.children!.map(n => n.id)).toEqual(before.children!.map(n => n.id));
    expect(after.children![4]).toEqual({...before.children![4], side: 'left'});
    if (browserName === 'chromium') {
        await host.screenshot({path: 'test-results/mindmap-evidence/balance.png'});
    }
    await root.click({button: 'right'});
    await command.click();
    await expect(host.getByRole('status')).toContainText('左右分支无需调整');
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await expect(target).toHaveAttribute('data-side', 'right');
    await page.keyboard.press('ControlOrMeta+Shift+z');
    expect(await data(page)).toEqual(after);
    await page.locator('#mindmapReadonly').check();
    await root.click({button: 'right'});
    await expect(page.getByRole('menu', {name: '节点操作'})).toBeVisible();
    await expect(command).toHaveCount(0);
});

test('balances a one-sided tree with pinned branches and respects reduced motion and programmatic selection', async ({page}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.evaluate(() => {
        const map = (window as Demo).mindmapDemo;
        map.setData({id: 'r', text: 'R', children: ['A', 'B', 'C', 'D', 'E', 'F'].map(id => ({
            id, text: id, side: 'left', readonly: id === 'F',
        }))});
        map.selectNodes(['B', 'D']);
    });
    const tree = page.locator('#mindmapHost').getByRole('tree');
    await expect(tree.getByRole('treeitem')).toHaveCount(7);
    const original = await data(page);
    expect(await page.evaluate(() => (window as Demo).mindmapDemo.balanceBranches())).toBe(true);
    await expect(tree.locator('.mindmap-node[data-side="right"]')).toHaveCount(3);
    await expect(node(page, 'F')).toHaveAttribute('data-side', 'left');
    expect(await tree.locator('.mindmap-node').evaluateAll(nodes => nodes.every(el => !(el as HTMLElement).style.translate))).toBe(true);
    await expect(tree.locator('[aria-selected="true"]')).toHaveText(['B', 'D']);
    await checkConnection(node(page, 'R'), node(page, 'D'));
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(original);
    await expect(tree.locator('[aria-selected="true"]')).toHaveText(['B', 'D']);
});

test('opens the node menu by pointer and keyboard, preserves native controls and respects readonly mode', async ({page, browserName}) => {
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    const target = node(page, '后续迭代');
    const menu = page.getByRole('menu', {name: '节点操作'});
    const action = (name: string) => menu.getByRole('menuitem', {name, exact: true});
    const before = await data(page);
    await target.click({button: 'right'});
    await expect(target).toHaveAttribute('aria-selected', 'true');
    await expect(action('添加子节点')).toContainText('Tab');
    await expect(action('删除')).toContainText('Delete');
    await expect(action('编辑标题')).toBeFocused();
    const box = (await menu.boundingBox())!;
    const view = page.viewportSize()!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height + 1);
    if (browserName === 'chromium') {
        await page.screenshot({path: 'test-results/mindmap-evidence/menu.png'});
    }
    await page.keyboard.press('ArrowUp');
    await expect(action('删除')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(tree).toBeFocused();
    await expect(target).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Shift+F10');
    await expect(action('编辑标题')).toBeFocused();
    await page.keyboard.press('Enter');
    const editor = host.getByRole('textbox');
    await expect(editor).toBeFocused();
    await editor.click({button: 'right'});
    await expect(menu).toHaveCount(0);
    await editor.press('Escape');
    await target.click({button: 'right'});
    await action('展开').click();
    await expect(target).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await page.locator('#mindmapReadonly').check();
    await target.click({button: 'right'});
    await expect(menu.getByRole('menuitem')).toHaveCount(7);
    await expect(action('复制')).toBeVisible();
    await action('聚焦分支').click();
    await expect(target).toHaveAttribute('aria-level', '1');
    await target.click({button: 'right'});
    await action('返回全图').click();
    await expect(target).toHaveAttribute('aria-expanded', 'false');
    expect(await data(page)).toEqual(before);
});

test('cuts, pastes and undoes from the node menu without changing the real clipboard', async ({page}) => {
    await page.evaluate(() => {
        let text = '';
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {
            async write(items: ClipboardItem[]) {
                text = await (await items[0].getType('text/plain')).text();
            },
            async readText() {return text;},
        }});
    });
    const source = node(page, '任务看板');
    const destination = node(page, '后续迭代');
    const before = await data(page);
    await source.click({button: 'right'});
    await page.getByRole('menuitem', {name: '剪切'}).click();
    await expect(source).toHaveClass(/is-cut/);
    await destination.click({button: 'right'});
    await page.getByRole('menuitem', {name: '粘贴', exact: true}).click();
    await expect(source).toHaveAttribute('data-side', 'right');
    await expect(source).toHaveAttribute('aria-selected', 'true');
    await checkConnection(destination, source);
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
});

test('switches between moving and copying a full branch under a stationary pointer without touching the clipboard', async ({page, browserName}) => {
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    const transfer = await clipboard(page);
    const before = await data(page);
    const source = node(page, '任务看板');
    const target = node(page, '测试发布');
    const copy = host.locator('.mindmap-copy-preview');
    const badge = host.locator('.mindmap-copy-badge');
    await node(page, '待办').click();
    await page.keyboard.press('ControlOrMeta+c');
    await expect.poll(() => transfer.evaluate(clip => clip.getData('text/plain'))).toBe('待办');
    await source.click();
    const id = await source.getAttribute('data-id');
    const original = tree.locator(`.mindmap-node[data-id="${id}"]`);
    const origin = await center(source);
    await startDrag(page, source, target);
    await expect(original).toHaveClass(/is-dragging/);
    await expect(target).toHaveClass(/is-target/);
    await page.keyboard.down('Alt');
    await expect(copy.locator('.mindmap-node')).toHaveCount(4);
    await expect(copy.locator('.mindmap-edge')).toHaveCount(4);
    await expect(badge).toBeVisible();
    await expect(tree).toHaveCSS('cursor', 'copy');
    await expect(tree.getByRole('treeitem')).toHaveCount(21);
    expect(await center(original)).toEqual(origin);
    await checkConnection(node(page, '产品设计'), original);
    expect(await data(page)).toEqual(before);
    await page.keyboard.up('Alt');
    await expect(copy).toHaveCount(0);
    await expect(original).toHaveClass(/is-dragging/);
    await page.keyboard.down('Alt');
    await expect(badge).toBeVisible();
    if (browserName === 'chromium') {
        await host.screenshot({path: 'test-results/mindmap-evidence/copy.png'});
    }
    await page.mouse.up();
    await page.keyboard.up('Alt');
    await expect(copy).toHaveCount(0);
    await expect(badge).toHaveCount(0);
    const after = await data(page);
    const added = after.children![3].children!.at(-1)!;
    const first = before.children![0].children![0];
    expect(after.children![0]).toEqual(before.children![0]);
    expect(added.text).toBe(first.text);
    expect(added.id).not.toBe(id);
    expect(added.children!.map(n => n.text)).toEqual(first.children!.map(n => n.text));
    for (const child of added.children!) {
        expect(first.children!.some(n => n.id === child.id)).toBe(false);
    }
    const newNode = tree.locator(`.mindmap-node[data-id="${added.id}"]`);
    await expect(newNode).toHaveAttribute('aria-selected', 'true');
    await expect(original).toHaveAttribute('aria-selected', 'false');
    await checkConnection(target, newNode);
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    expect(await transfer.evaluate(clip => clip.getData('text/plain'))).toBe('待办');
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await expect(original).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ControlOrMeta+Shift+z');
    expect(await data(page)).toEqual(after);
    await expect(newNode).toHaveAttribute('aria-selected', 'true');
});

test('copies a mixed selection into a temporarily opened branch at the previewed slot', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 1000});
    const host = page.locator('#mindmapHost');
    await host.scrollIntoViewIfNeeded();
    const a = node(page, '任务详情页');
    const b = node(page, '按负责人筛选');
    const parent = node(page, '后续迭代');
    const before = await data(page);
    await b.click();
    await a.click({modifiers: ['ControlOrMeta']});
    const ids = await page.evaluate(() => (window as Demo).mindmapDemo.getSelectedIds());
    await page.keyboard.down('Alt');
    await startDrag(page, a, parent);
    await expect(node(page, '日历视图')).toBeVisible();
    await expect(host.locator('.mindmap-copy-preview .mindmap-node')).toHaveCount(2);
    const slot = await rim(node(page, '日历视图'), 'bottom');
    await page.mouse.move(slot.x, slot.y, {steps: 6});
    await expect(host.locator('.mindmap-drop-edge')).toHaveAttribute('d', /^M/);
    const preview = await center(host.locator('.mindmap-drop'));
    expect(await data(page)).toEqual(before);
    await page.mouse.up();
    await page.keyboard.up('Alt');
    const result = await data(page);
    const branch = result.children!.at(-1)!;
    expect(result.children!.slice(0, -1)).toEqual(before.children!.slice(0, -1));
    expect(branch.collapsed).toBe(false);
    expect(branch.children!.map(n => n.text)).toEqual(['日历视图', '任务详情页', '按负责人筛选', '批量修改负责人']);
    const selected = host.locator('.mindmap-node.is-selected');
    await expect(selected).toHaveCount(2);
    const one = await center(selected.first());
    const two = await center(selected.last());
    expect((one.y + two.y) / 2).toBeCloseTo(preview.y, 0);
    await checkConnection(parent, selected.first());
    await checkConnection(parent, selected.last());
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(parent).toHaveAttribute('aria-expanded', 'false');
    expect(await data(page)).toEqual(before);
    expect(await page.evaluate(() => (window as Demo).mindmapDemo.getSelectedIds())).toEqual(ids);
});

test('box-selects across a zoomed and panned viewport, previews live and restores the batch on undo', async ({page, browserName}) => {
    await page.setViewportSize({width: 1440, height: 1000});
    const host = page.locator('#mindmapHost');
    await host.scrollIntoViewIfNeeded();
    const tree = host.getByRole('tree');
    const box = host.locator('.mindmap-selection-box');
    const selected = tree.locator('[aria-selected="true"]');
    const stage = tree.locator('.mindmap-stage');
    const before = await data(page);
    await page.evaluate(() => (window as Demo).mindmapDemo.setZoom(0.8));
    const frame = (await tree.boundingBox())!;
    await page.mouse.move(frame.x + 40, frame.y + 40);
    await page.mouse.down();
    await page.mouse.move(frame.x + 105, frame.y + 85, {steps: 4});
    await page.mouse.up();
    const view = await stage.getAttribute('style');
    const first = (await node(page, '待办').boundingBox())!;
    const last = (await node(page, '已完成').boundingBox())!;
    await page.keyboard.down('Shift');
    await page.mouse.move(last.x - 9, first.y - 6);
    await page.mouse.down();
    await page.mouse.move(last.x + last.width + 4, last.y + last.height + 4, {steps: 6});
    await expect(box).toBeVisible();
    await expect(selected).toHaveCount(3);
    await expect(host.locator('.mindmap-selection')).toContainText('3');
    await expect(node(page, '任务看板')).toHaveAttribute('aria-selected', 'false');
    expect(await page.evaluate(() => (window as Demo).mindmapDemo.getSelectedIds())).toEqual([]);
    if (browserName === 'chromium') {
        await host.screenshot({path: 'test-results/mindmap-evidence/box.png'});
    }
    await page.mouse.move(last.x + last.width + 4, last.y - 2);
    await expect(selected).toHaveCount(2);
    await page.mouse.up();
    await page.keyboard.up('Shift');
    await expect(box).toBeHidden();
    expect(await stage.getAttribute('style')).toBe(view);
    await expect(node(page, '待办')).toHaveAttribute('aria-selected', 'true');
    await expect(node(page, '进行中')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
    await page.keyboard.press('Delete');
    await expect(node(page, '待办')).toHaveCount(0);
    await expect(node(page, '进行中')).toHaveCount(0);
    await expect(node(page, '已完成')).toBeVisible();
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await expect(selected).toHaveCount(2);
});

test('cancels a reverse box and appends it to a readonly selection without panning', async ({page}) => {
    await page.locator('#mindmapReadonly').check();
    const host = page.locator('#mindmapHost');
    await host.scrollIntoViewIfNeeded();
    const selected = host.locator('[aria-selected="true"]');
    const old = node(page, '回归测试');
    await old.click();
    const before = await data(page);
    const view = await host.locator('.mindmap-stage').getAttribute('style');
    const first = (await node(page, '待办').boundingBox())!;
    const last = (await node(page, '已完成').boundingBox())!;
    for (const append of [false, true]) {
        if (append) {
            await page.keyboard.down('ControlOrMeta');
        }
        await page.keyboard.down('Shift');
        await page.mouse.move(last.x + last.width + 5, last.y + last.height + 6);
        await page.mouse.down();
        await page.mouse.move(last.x - 5, first.y - 4, {steps: 6});
        await expect(selected).toHaveCount(append ? 4 : 3);
        if (!append) {
            await page.keyboard.press('Escape');
        }
        await page.mouse.up();
        await page.keyboard.up('Shift');
        if (append) {
            await page.keyboard.up('ControlOrMeta');
        }
        await expect(host.locator('.mindmap-selection-box')).toBeHidden();
        await expect(selected).toHaveCount(append ? 4 : 1);
        await expect(old).toHaveAttribute('aria-selected', 'true');
        expect(await host.locator('.mindmap-stage').getAttribute('style')).toBe(view);
    }
    await page.keyboard.press('Delete');
    expect(await data(page)).toEqual(before);
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
});

test('offers batch actions for pointer and keyboard selections, with one undo and readonly copy', async ({page, browserName}) => {
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    const selected = tree.locator('[aria-selected="true"]');
    const first = node(page, '待办');
    const second = node(page, '进行中');
    const third = node(page, '已完成');
    const menu = page.getByRole('menu', {name: '节点操作'});
    const before = await data(page);
    await first.click();
    await third.click({modifiers: ['Shift']});
    await expect(selected).toHaveCount(3);
    await page.keyboard.press('Shift+ArrowUp');
    await expect(selected).toHaveCount(2);
    await expect(third).toHaveAttribute('aria-selected', 'false');
    await third.click({modifiers: ['ControlOrMeta']});
    await second.click({modifiers: ['ControlOrMeta']});
    await expect(selected).toHaveText(['待办', '已完成']);
    await expect(tree.locator('.mindmap-add:visible')).toHaveCount(0);
    await first.click({button: 'right'});
    await expect(menu.getByRole('menuitem')).toHaveCount(6);
    await expect(menu.getByRole('menuitem', {name: '设为任务'})).toBeVisible();
    await expect(menu.getByRole('menuitem', {name: '移动到…'})).toBeVisible();
    await expect(menu.getByRole('menuitem', {name: '插入父节点'})).toHaveCount(0);
    await expect(menu.getByRole('menuitem', {name: '编辑标题'})).toHaveCount(0);
    await expect(selected).toHaveCount(2);
    if (browserName === 'chromium') {
        await host.screenshot({path: 'test-results/mindmap-evidence/multiple.png', animations: 'disabled'});
        for (const theme of ['light', 'dark']) {
            if (theme === 'dark') {
                await page.locator('#themeToggle').click();
                await first.click({button: 'right'});
                await expect(menu).toBeVisible();
            }
            const result = await new AxeBuilder({page}).include('#mindmapHost').include('.mindmap-menu')
                .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
            expect(result.violations.map(({id, nodes}) => ({theme, id, issues: nodes.map(n => n.failureSummary)}))).toEqual([]);
        }
    }
    await page.keyboard.press('Escape');
    const actions = host.getByRole('button', {name: '已选 2 项'});
    await actions.click();
    await expect(actions).toHaveAttribute('aria-expanded', 'true');
    await menu.getByRole('menuitem', {name: '删除'}).click();
    await expect(first).toHaveCount(0);
    await expect(third).toHaveCount(0);
    await expect(second).toHaveAttribute('aria-selected', 'true');
    await expect(host.locator('.mindmap-notice')).toContainText('已删除 2 个节点');
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(selected).toHaveText(['待办', '已完成']);
    expect(await data(page)).toEqual(before);
    await page.locator('#mindmapReadonly').check();
    await first.click({button: 'right'});
    await expect(menu.getByRole('menuitem')).toHaveCount(2);
    await expect(menu.getByRole('menuitem', {name: '复制', exact: true})).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Delete');
    expect(await data(page)).toEqual(before);
    await first.click();
    await expect(selected).toHaveCount(1);
    await expect(actions).toHaveCount(0);
});

test('selects 900 leaves, deletes once and restores their identities in the thousand-node map', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await page.locator('#mindmapExample').selectOption('large');
    await expect(host.locator('.mindmap-node')).toHaveCount(1000);
    const ids = await page.evaluate(() => {
        const map = (window as Demo).mindmapDemo;
        const leaves = map.getData()!.children!.flatMap(project => project.children!.flatMap(group => group.children!.map(node => node.id)));
        map.selectNodes(leaves);
        return leaves;
    });
    await expect(host.locator('.mindmap-node.is-selected')).toHaveCount(900);
    await page.keyboard.press('Delete');
    await expect(host.locator('.mindmap-node')).toHaveCount(100);
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(host.locator('.mindmap-node.is-selected')).toHaveCount(900);
    expect(await page.evaluate(() => (window as Demo).mindmapDemo.getSelectedIds())).toEqual(ids);
    expect(await page.evaluate(() => (window as Demo).mindmapDemo.canUndo())).toBe(false);
});

test('copies and cuts a multi-selection in map order and pastes it as one undo step', async ({page}) => {
    const transfer = await clipboard(page);
    const tree = page.locator('#mindmapHost').getByRole('tree');
    const first = node(page, '任务看板');
    const second = node(page, '任务详情页');
    const destination = node(page, '后续迭代');
    const before = await data(page);
    for (const action of ['c', 'x']) {
        await second.click();
        await first.click({modifiers: ['ControlOrMeta']});
        await node(page, '待办').click({modifiers: ['ControlOrMeta']});
        await page.keyboard.press(`ControlOrMeta+${action}`);
        await expect.poll(() => transfer.evaluate(clip => clip.getData('text/plain'))).toBe('任务看板\n\t待办\n\t进行中\n\t已完成\n任务详情页');
        await expect(tree.locator('.is-cut')).toHaveCount(action === 'x' ? 5 : 0);
        await destination.click();
        await page.keyboard.press('ControlOrMeta+v');
        await expect(tree.locator('.is-selected')).toHaveText(['任务看板', '任务详情页']);
        await expect(tree.locator('.is-cut')).toHaveCount(0);
        await expect(first).toHaveCount(action === 'x' ? 1 : 2);
        await expect(second).toHaveCount(action === 'x' ? 1 : 2);
        const after = await data(page);
        const pasted = after.children!.at(-1)!.children!.slice(2);
        expect(pasted.map(child => child.text)).toEqual(['任务看板', '任务详情页']);
        expect(pasted[0].id === before.children![0].children![0].id).toBe(action === 'x');
        await page.keyboard.press('ControlOrMeta+z');
        expect(await data(page)).toEqual(before);
        await expect(destination).toHaveAttribute('aria-selected', 'true');
    }
    await transfer.dispose();
});

test('previews a group reorder with live edges and moves the same selection by keyboard', async ({page, browserName}) => {
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    const board = node(page, '任务看板');
    const first = node(page, '待办');
    const second = node(page, '进行中');
    const last = node(page, '已完成');
    const before = await data(page);
    await first.click();
    await second.click({modifiers: ['Shift']});
    const top = await center(first);
    const bottom = await center(last);
    await startDrag(page, second, {x: bottom.x - 36, y: bottom.y + 28});
    await expect(tree.locator('.mindmap-node.is-dragging')).toHaveCount(2);
    await expect.poll(async () => (await center(last)).y).toBeCloseTo(top.y, 0);
    await checkConnection(board, first);
    await checkConnection(board, second);
    await checkConnection(board, last);
    const slot = tree.locator('.mindmap-drop');
    await expect(slot).toBeVisible();
    expect((await slot.boundingBox())!.height).toBeGreaterThan((await first.boundingBox())!.height * 2);
    expect(await data(page)).toEqual(before);
    if (browserName === 'chromium') {
        await host.screenshot({path: 'test-results/mindmap-evidence/group-drag.png', animations: 'disabled'});
    }
    await page.mouse.up();
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    const titles = async () => (await data(page)).children![0].children![0].children!.map(n => n.text);
    expect(await titles()).toEqual(['已完成', '待办', '进行中']);
    await expect(tree.locator('.is-selected')).toHaveCount(2);
    await expect.poll(async () => (await center(second)).y).toBeCloseTo(bottom.y, 0);
    await page.keyboard.press('Alt+ArrowUp');
    expect(await data(page)).toEqual(before);
    await page.keyboard.press('Alt+ArrowDown');
    expect(await titles()).toEqual(['已完成', '待办', '进行中']);
    await page.keyboard.press('Alt+ArrowLeft');
    await expect(first).toHaveAttribute('data-depth', '4');
    await checkConnection(last, second);
    await page.keyboard.press('Alt+ArrowRight');
    expect(await titles()).toEqual(['已完成', '待办', '进行中']);
    for (let i = 0; i < 5; i++) {
        await page.keyboard.press('ControlOrMeta+z');
    }
    expect(await data(page)).toEqual(before);
    await expect(tree.locator('.is-selected')).toHaveCount(2);
});

test('keeps separate parent edges on a cross-branch drag, cancels safely and moves the group once', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const first = node(page, '任务详情页');
    const second = node(page, '确定首版范围');
    const target = node(page, '后续迭代');
    const before = await data(page);
    await second.click();
    await first.click({modifiers: ['ControlOrMeta']});
    await startDrag(page, first, target);
    await expect(target).toHaveClass(/is-target/);
    await checkConnection(node(page, '产品设计'), first);
    await checkConnection(node(page, '需求分析'), second);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(host.locator('.is-dragging, .is-target')).toHaveCount(0);
    await expect(host.locator('.is-selected')).toHaveCount(2);
    expect(await data(page)).toEqual(before);
    await startDrag(page, first, target);
    await page.mouse.up();
    await expect(host.locator('.is-selected')).toHaveCount(2);
    await checkConnection(target, first);
    await checkConnection(target, second);
    expect((await data(page)).children!.at(-1)!.children!.slice(2).map(n => n.text)).toEqual(['任务详情页', '确定首版范围']);
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await expect(host.locator('.is-selected')).toHaveCount(2);
});

test('continues a checklist from a completed task and undoes each new task with its title', async ({page}) => {
    await page.locator('#mindmapExample').selectOption('tasks');
    const tree = editingTree(page.locator('#mindmapHost'));
    const editor = tree.getByRole('textbox');
    await node(page, '接口开发').locator('.mindmap-title').click();
    await tree.press('Enter');
    await editor.fill('联调准备');
    await editor.press('Enter');
    await editor.fill('用例评审');
    await editor.press('Enter');
    await editor.press('Escape');
    await expect(node(page, '联调准备').getByRole('checkbox')).not.toBeChecked();
    await expect(node(page, '功能开发').getByRole('progressbar')).toHaveText('1/5');
    await tree.press('ControlOrMeta+z');
    await expect(node(page, '功能开发').getByRole('progressbar')).toHaveText('1/4');
    await listButton(page).click();
    const row = (name: string) => tree.getByRole('treeitem', {name, exact: true});
    await row('前端开发').locator('.mindmap-title').click();
    await tree.press('Enter');
    await editor.fill('上线确认');
    await editor.press('ControlOrMeta+Enter');
    await expect(row('上线确认').getByRole('checkbox')).not.toBeChecked();
    await expect(row('功能开发').getByRole('progressbar')).toHaveText('1/5');
    await expect(tree).toBeFocused();
});

test('makes tasks from an exact outline range, completes and clears them in single undo steps', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await listButton(page).click();
    const tree = editingTree(host);
    const row = (name: string) => tree.getByRole('treeitem', {name, exact: true});
    const before = await data(page);
    await row('产品设计').click();
    await row('待办').click({modifiers: ['Shift']});
    await row('任务看板').click({button: 'right'});
    await page.getByRole('menuitem', {name: '设为任务'}).click();
    await expect(tree.getByRole('checkbox')).toHaveCount(3);
    await expect(tree.getByRole('treeitem', {selected: true})).toHaveCount(3);
    await tree.press('ControlOrMeta+Enter');
    await expect(tree.getByRole('checkbox', {checked: true})).toHaveCount(3);
    await row('产品设计').click({button: 'right'});
    await page.getByRole('menuitem', {name: '转为普通节点'}).click();
    await expect(tree.getByRole('checkbox')).toHaveCount(0);
    await tree.press('ControlOrMeta+z');
    await expect(tree.getByRole('checkbox', {checked: true})).toHaveCount(3);
    await tree.press('ControlOrMeta+z');
    await expect(tree.getByRole('checkbox', {checked: false})).toHaveCount(3);
    await tree.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
});

test('follows unchecked tasks across map and outline without completing the next one on key repeat', async ({page}) => {
    await page.locator('#mindmapExample').selectOption('tasks');
    const host = page.locator('#mindmapHost');
    const tree = editingTree(host);
    const row = (name: string) => tree.getByRole('treeitem', {name, exact: true});
    await host.getByRole('button', {name: '筛选任务'}).click();
    await page.getByRole('menuitem', {name: '未完成'}).click();
    await row('前端开发').getByRole('checkbox').click();
    await expect(row('联调测试')).toHaveAttribute('aria-selected', 'true');
    await expect(tree).toBeFocused();
    await page.keyboard.down('Control');
    await page.keyboard.down('Enter');
    await expect(row('回归测试')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    await page.keyboard.up('Control');
    await expect(row('回归测试').getByRole('checkbox')).not.toBeChecked();
    await tree.press('ControlOrMeta+z');
    await expect(row('联调测试')).toHaveAttribute('aria-selected', 'true');
    await listButton(page).click();
    await row('联调测试').click({button: 'right'});
    await page.getByRole('menuitem', {name: '标记为已完成'}).click();
    await expect(row('回归测试')).toHaveAttribute('aria-selected', 'true');
    await expect(tree).toBeFocused();
    await page.keyboard.press('ControlOrMeta+Enter');
    await expect(host.getByRole('button', {name: '未完成 0 · 清除任务筛选'})).toBeVisible();
    await expect(tree.getByRole('treeitem', {selected: true})).toHaveCount(0);
    await tree.press('Escape');
    await expect(row('版本发布').getByRole('progressbar')).toHaveText('6/6');
});

test('completes and reopens a folded branch with a single undo across map, filter and outline', async ({page}) => {
    await page.locator('#mindmapExample').selectOption('tasks');
    const host = page.locator('#mindmapHost');
    const tree = editingTree(host);
    const row = (name: string) => tree.getByRole('treeitem', {name, exact: true});
    const build = row('功能开发');
    const menu = async () => build.locator('.mindmap-title').click({button: 'right'});
    await build.locator('.mindmap-toggle').click();
    const before = await data(page);
    await menu();
    await expect(page.getByRole('menuitem', {name: '重开分支任务（1）'})).toBeVisible();
    await page.getByRole('menuitem', {name: '完成分支待办（2）'}).click();
    await expect(build.getByRole('progressbar')).toHaveText('3/3');
    await expect(build).toHaveAttribute('aria-expanded', 'false');
    await expect(row('版本发布').getByRole('progressbar')).toHaveText('5/6');
    await host.getByRole('status').getByRole('button', {name: '撤销'}).click();
    expect(await data(page)).toEqual(before);
    await listButton(page).click();
    await build.locator('.mindmap-progress button').click();
    await menu();
    await page.getByRole('menuitem', {name: '完成分支待办（2）'}).click();
    await expect(tree.getByRole('treeitem')).toHaveCount(1);
    await expect(host.getByRole('button', {name: '未完成 0 · 清除任务筛选'})).toBeVisible();
    await tree.press('Shift+F10');
    await page.getByRole('menuitem', {name: '重开分支任务（3）'}).click();
    await expect(tree.getByRole('checkbox', {checked: false})).toHaveCount(3);
    await expect(build.getByRole('progressbar')).toHaveText('0/3');
    await tree.press('ControlOrMeta+z');
    await expect(tree.getByRole('treeitem')).toHaveCount(1);
    await tree.press('ControlOrMeta+z');
    await tree.press('Escape');
    expect(await data(page)).toEqual(before);
    await expect(build).toHaveAttribute('aria-expanded', 'false');
});

test('locates the selected task in the full tree without saving folds, zoom or extra history', async ({page}) => {
    await page.locator('#mindmapExample').selectOption('tasks');
    const host = page.locator('#mindmapHost');
    const tree = editingTree(host);
    const row = (name: string) => tree.getByRole('treeitem', {name, exact: true});
    await row('功能开发').locator('.mindmap-toggle').click();
    await page.evaluate(() => (window as Demo).mindmapDemo.setZoom(0.8));
    const before = await data(page);
    await row('功能开发').locator('.mindmap-progress button').click();
    await row('联调测试').locator('.mindmap-title').click({button: 'right'});
    await page.getByRole('menuitem', {name: '在原图中查看'}).click();
    await expect(row('版本发布')).toBeVisible();
    await expect(row('接口开发')).toBeVisible();
    await expect(row('联调测试')).toHaveAttribute('aria-selected', 'true');
    await expect(host.locator('.mindmap-percent')).toHaveText('80%');
    await expect(tree).toBeFocused();
    await expect.poll(async () => {
        const target = (await row('联调测试').boundingBox())!;
        const viewport = (await tree.boundingBox())!;
        return Math.abs(target.x + target.width / 2 - viewport.x - viewport.width / 2);
    }).toBeLessThan(2);
    expect(await data(page)).toEqual(before);
    await row('功能开发').locator('.mindmap-toggle').click();
    await expect(row('联调测试')).toHaveCount(0);
    await listButton(page).click();
    await host.getByRole('button', {name: '筛选任务'}).click();
    await page.getByRole('menuitem', {name: '已完成'}).click();
    await row('接口开发').locator('.mindmap-title').click();
    await tree.press('Shift+F10');
    await page.getByRole('menuitem', {name: '在原图中查看'}).click();
    await expect(host.getByRole('tree', {name: '大纲'})).toBeVisible();
    await expect(row('接口开发')).toHaveAttribute('aria-selected', 'true');
    await expect(row('回归测试')).toBeVisible();
    expect(await data(page)).toEqual(before);
    await tree.press('ControlOrMeta+z');
    await expect(row('功能开发')).toHaveAttribute('aria-expanded', 'true');
    expect((await data(page)).children![1].collapsed).toBeFalsy();
});

test('jumps between pending items by button or shortcut without changing completion or focus', async ({page}) => {
    await page.locator('#mindmapExample').selectOption('tasks');
    const host = page.locator('#mindmapHost');
    const tree = editingTree(host);
    const selected = tree.getByRole('treeitem', {selected: true});
    const previous = host.getByRole('button', {name: '上一条待办'});
    const next = host.getByRole('button', {name: '下一条待办'});
    const before = await data(page);
    await expect(next).toHaveCount(0);
    await host.getByRole('button', {name: '筛选任务'}).click();
    await page.getByRole('menuitem', {name: '未完成'}).click();
    await next.click();
    await expect(selected).toHaveAccessibleName('前端开发');
    await expect(tree).toBeFocused();
    await tree.press('ControlOrMeta+ArrowUp');
    await expect(selected).toHaveAccessibleName('回归测试');
    await listButton(page).click();
    await previous.click();
    await expect(selected).toHaveAccessibleName('联调测试');
    await tree.press('ControlOrMeta+ArrowDown');
    await expect(selected).toHaveAccessibleName('回归测试');
    expect(await data(page)).toEqual(before);
    await tree.press('ControlOrMeta+Enter');
    await expect(selected).toHaveAccessibleName('前端开发');
    await tree.press('Escape');
    await expect(previous).toHaveCount(0);
});

test('adds pending tasks from a filtered fold and from an empty scoped checklist in outline', async ({page}) => {
    await page.locator('#mindmapExample').selectOption('tasks');
    const host = page.locator('#mindmapHost');
    const tree = editingTree(host);
    const row = (name: string) => tree.getByRole('treeitem', {name, exact: true});
    const editor = tree.getByRole('textbox');
    await row('功能开发').locator('.mindmap-toggle').click();
    await row('功能开发').locator('.mindmap-progress button').click();
    await expect(row('前端开发')).toHaveAttribute('aria-selected', 'true');
    await tree.press('Enter');
    await editor.fill('接口联调');
    await editor.press('Enter');
    await editor.fill('上线检查');
    await editor.press('Enter');
    await editor.press('Escape');
    await expect(row('上线检查')).toHaveAttribute('aria-selected', 'true');
    await expect(row('功能开发').getByRole('progressbar')).toHaveText('1/5');
    const build = (await data(page)).children![1];
    expect(build.collapsed).toBe(true);
    expect(build.children!.map(n => n.text)).toEqual(['接口开发', '前端开发', '接口联调', '上线检查', '联调测试']);
    await tree.press('ControlOrMeta+z');
    await expect(row('上线检查')).toHaveCount(0);
    await listButton(page).click();
    await row('联调测试').locator('.mindmap-title').click({button: 'right'});
    await page.getByRole('menuitem', {name: '添加同级待办'}).click();
    await expect(editor).toBeFocused();
    await editor.press('Escape');
    for (let i = 0; i < 3; i++) {
        await tree.press('ControlOrMeta+Enter');
    }
    await expect(tree.getByRole('treeitem')).toHaveCount(1);
    await tree.press('Enter');
    await editor.fill('补充测试');
    await editor.press('ControlOrMeta+Enter');
    await expect(row('补充测试').getByRole('checkbox')).not.toBeChecked();
    await tree.press('Escape');
    await expect(row('功能开发')).toHaveAttribute('aria-expanded', 'false');
    await expect(row('功能开发').getByRole('progressbar')).toHaveText('4/5');
});

test('filters tasks live across views and restores selection, folds and zoom with Escape', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const tree = editingTree(host);
    const filter = host.getByRole('button', {name: '筛选任务'});
    await expect(filter).toHaveCount(0);
    await page.locator('#mindmapExample').selectOption('tasks');
    const row = (name: string) => tree.getByRole('treeitem', {name, exact: true});
    await row('功能开发').locator('.mindmap-toggle').click();
    await row('原型设计').locator('.mindmap-title').click();
    await page.evaluate(() => (window as Demo).mindmapDemo.setZoom(0.8));
    await expect(host.locator('.mindmap-percent')).toHaveText('80%');
    const before = await data(page);
    await filter.click();
    await page.getByRole('menuitem', {name: '未完成'}).click();
    await expect(host.getByRole('button', {name: '未完成 3 · 清除任务筛选'})).toBeVisible();
    await expect(tree.getByRole('treeitem')).toHaveCount(6);
    await expect(row('前端开发')).toBeVisible();
    await expect(row('功能开发').getByRole('progressbar')).toHaveText('1/3');
    await expect(row('原型设计')).toHaveCount(0);
    expect(await data(page)).toEqual(before);
    await row('前端开发').getByRole('checkbox').click();
    await expect(row('前端开发')).toHaveCount(0);
    await expect(host.getByRole('button', {name: '未完成 2 · 清除任务筛选'})).toBeVisible();
    await tree.press('ControlOrMeta+z');
    await expect(row('前端开发')).toBeVisible();
    await listButton(page).click();
    await expect(tree.getByRole('checkbox')).toHaveCount(3);
    await filter.click();
    await page.getByRole('menuitem', {name: '已完成'}).click();
    await expect(tree.getByRole('checkbox', {checked: true})).toHaveCount(3);
    await expect(row('测试发布')).toHaveCount(0);
    await tree.press('ControlOrMeta+f');
    await host.getByRole('searchbox').fill('开发');
    await expect(host.getByRole('search').getByRole('status')).toHaveText('1 / 2');
    await host.getByRole('searchbox').press('Escape');
    await tree.press('Escape');
    await expect(row('原型设计')).toHaveAttribute('aria-selected', 'true');
    await expect(row('功能开发')).toHaveAttribute('aria-expanded', 'false');
    await listButton(page).click();
    await expect(host.locator('.mindmap-percent')).toHaveText('80%');
    expect(await data(page)).toEqual(before);
});

test('restores scroll after clearing an empty task filter on a readonly outline', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const tree = editingTree(host);
    await page.evaluate(() => {
        const map = (window as Demo).mindmapDemo;
        map.setData({text: 'List', children: Array.from({length: 70}, (_, i) => ({text: String(i), taskState: 'done'}))});
        map.setView('outline');
    });
    await page.locator('#mindmapReadonly').check();
    await expect(tree.getByRole('checkbox')).toHaveCount(70);
    await tree.evaluate((el) => {
        el.scrollTop = 500;
    });
    const position = await tree.evaluate(el => el.scrollTop);
    expect(position).toBeGreaterThan(0);
    await host.getByRole('button', {name: '筛选任务'}).click();
    await page.getByRole('menuitem', {name: '未完成'}).click();
    await expect(tree.getByRole('treeitem')).toHaveCount(1);
    await host.getByRole('button', {name: '未完成 0 · 清除任务筛选'}).click();
    await expect(tree.getByRole('checkbox')).toHaveCount(70);
    await expect.poll(() => tree.evaluate(el => el.scrollTop)).toBe(position);
    await expect(tree).toBeFocused();
});

test('opens remaining branch tasks from progress and returns to the same selection, folds and zoom', async ({page}) => {
    await page.locator('#mindmapExample').selectOption('tasks');
    const host = page.locator('#mindmapHost');
    const tree = editingTree(host);
    const row = (name: string) => tree.getByRole('treeitem', {name, exact: true});
    await row('功能开发').locator('.mindmap-toggle').click();
    await row('回归测试').locator('.mindmap-title').click();
    await page.evaluate(() => (window as Demo).mindmapDemo.setZoom(0.8));
    await expect(host.locator('.mindmap-percent')).toHaveText('80%');
    const before = await data(page);
    await expect(row('产品设计').locator('.mindmap-progress button')).toHaveCount(0);
    await row('功能开发').getByRole('button', {name: '查看未完成任务 · 功能开发'}).click();
    await expect(tree.getByRole('treeitem')).toHaveCount(3);
    await expect(row('功能开发')).toHaveAttribute('aria-level', '1');
    await expect(row('接口开发')).toHaveCount(0);
    await expect(row('回归测试')).toHaveCount(0);
    await expect(row('前端开发')).toHaveAttribute('aria-selected', 'true');
    await expect(tree).toBeFocused();
    expect(await data(page)).toEqual(before);
    await tree.press('ControlOrMeta+Enter');
    await expect(row('联调测试')).toHaveAttribute('aria-selected', 'true');
    await tree.press('ControlOrMeta+Enter');
    await expect(host.getByRole('button', {name: '未完成 0 · 清除任务筛选'})).toBeVisible();
    await tree.press('Escape');
    await expect(row('功能开发')).toHaveAttribute('aria-expanded', 'false');
    await expect(row('回归测试')).toHaveAttribute('aria-selected', 'true');
    await expect(host.locator('.mindmap-percent')).toHaveText('80%');
    await expect(row('功能开发').getByRole('progressbar')).toHaveText('3/3');
    await expect(row('功能开发').locator('.mindmap-progress button')).toHaveCount(0);
    await tree.press('ControlOrMeta+z');
    await listButton(page).click();
    await row('功能开发').click({button: 'right'});
    await page.getByRole('menuitem', {name: '查看未完成任务'}).click();
    await expect(tree.getByRole('treeitem')).toHaveCount(2);
    await expect(row('联调测试')).toHaveAttribute('aria-selected', 'true');
    await host.getByRole('button', {name: '未完成 1 · 清除任务筛选'}).click();
    await expect(row('回归测试')).toBeVisible();
    await expect(row('功能开发')).toHaveAttribute('aria-expanded', 'false');
});

test('tracks branch progress through task edits, folding and undo in either view', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const tree = editingTree(host);
    await expect(tree.getByRole('progressbar')).toHaveCount(0);
    await page.locator('#mindmapExample').selectOption('tasks');
    const branch = tree.getByRole('treeitem', {name: '功能开发', exact: true});
    const progress = branch.getByRole('progressbar');
    const total = tree.getByRole('treeitem', {name: '版本发布', exact: true}).getByRole('progressbar');
    await expect(tree.getByRole('progressbar')).toHaveCount(4);
    await expect(total).toHaveText('3/6');
    await expect(progress).toHaveText('1/3');
    await tree.getByRole('treeitem', {name: '前端开发', exact: true}).getByRole('checkbox').click();
    await expect(progress).toHaveText('2/3');
    await expect(total).toHaveText('4/6');
    await tree.press('ControlOrMeta+z');
    await expect(total).toHaveText('3/6');
    await branch.locator('.mindmap-toggle').click();
    await expect(tree.getByRole('checkbox')).toHaveCount(3);
    await expect(progress).toHaveText('1/3');
    await listButton(page).click();
    await expect(progress).toHaveAccessibleName('已完成 1/3 项任务');
    await expect(total).toHaveText('3/6');
    await page.locator('#mindmapReadonly').check();
    await expect(progress).toBeVisible();
});

test('checks a task in place without editing, preserves it in both views and disables it in readonly mode', async ({page}) => {
    await page.locator('#mindmapExample').selectOption('tasks');
    const tree = editingTree(page.locator('#mindmapHost'));
    const row = tree.getByRole('treeitem', {name: '前端开发', exact: true});
    const task = row.getByRole('checkbox');
    await expect(task).not.toBeChecked();
    await row.locator('.mindmap-title').click();
    await task.click();
    await expect(task).toBeChecked();
    await expect(row.locator('.mindmap-title')).toHaveCSS('text-decoration-line', 'line-through');
    await expect(tree).toBeFocused();
    await expect(tree.getByRole('textbox')).toHaveCount(0);
    await row.locator('.mindmap-title').click();
    await tree.getByRole('textbox').press('ControlOrMeta+Enter');
    await expect(task).toBeChecked();
    await listButton(page).click();
    await expect(task).toBeChecked();
    await task.click();
    await expect(task).not.toBeChecked();
    await page.locator('#mindmapReadonly').check();
    await expect(task).toBeDisabled();
    await row.click({button: 'right'});
    await expect(page.getByRole('menuitem', {name: '复制', exact: true})).toBeVisible();
    await expect(page.getByRole('menuitem', {name: '标记为已完成'})).toHaveCount(0);
    await page.keyboard.press('Escape');
    await tree.press('ControlOrMeta+Enter');
    await expect(task).not.toBeChecked();
});

test('keeps the last task menu item reachable by keyboard and pointer on short screens', async ({page}) => {
    await page.setViewportSize({width: 1000, height: 390});
    await page.locator('#mindmapExample').selectOption('tasks');
    await page.evaluate(() => (window as Demo).mindmapDemo.setTaskState('build', 'todo'));
    const target = node(page, '功能开发');
    await target.scrollIntoViewIfNeeded();
    await expect(target).toBeInViewport({ratio: 1});
    await target.locator('.mindmap-title').click({button: 'right'});
    const menu = page.getByRole('menu', {name: '节点操作'});
    const last = menu.getByRole('menuitem', {name: '删除', exact: true});
    await expect(menu.getByRole('menuitem', {name: '编辑标题'})).toBeFocused();
    await expect(menu).toBeInViewport({ratio: 0.99});
    await page.keyboard.press('End');
    await expect(last).toBeFocused();
    await expect(last).toBeInViewport({ratio: 0.99});
    await menu.getByRole('menuitem', {name: '标记为已完成'}).click();
    await expect(target.getByRole('checkbox')).toBeChecked();
    await expect(menu).toHaveCount(0);
});

test('previews Markdown task states, imports the list and downloads the edited checkboxes', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const before = await data(page);
    const picker = page.waitForEvent('filechooser');
    await mapAction(page, '导入', 'Markdown');
    await (await picker).setFiles({
        name: '版本.md', mimeType: 'text/markdown',
        buffer: Buffer.from('# 发布计划\n- [X] 需求确认\n- [ ] 上线\n  - [ ] 观察指标\n- 备注'),
    });
    const dialog = page.getByRole('dialog', {name: '导入 Markdown'});
    await expect(dialog.getByRole('listitem')).toHaveText(['发布计划', '需求确认', '上线', '观察指标', '备注']);
    await expect(dialog.getByRole('checkbox')).toHaveCount(3);
    const done = dialog.getByRole('checkbox', {name: '已完成 · 需求确认'});
    await expect(done).toBeChecked();
    await expect(done).toBeDisabled();
    await expect(dialog.getByRole('checkbox', {name: '未完成 · 上线'})).not.toBeChecked();
    expect(await data(page)).toEqual(before);
    await dialog.getByRole('combobox').selectOption('replace');
    await dialog.getByRole('button', {name: '确认替换'}).click();
    await expect(node(page, '发布计划').getByRole('progressbar')).toHaveText('1/3');
    await node(page, '上线').getByRole('checkbox').click();
    await expect(node(page, '发布计划').getByRole('progressbar')).toHaveText('2/3');
    await expect(node(page, '上线').getByRole('progressbar')).toHaveText('0/1');
    await mapAction(page, '导出', 'Markdown');
    const preview = page.getByRole('dialog', {name: '导出预览'});
    const source = preview.getByRole('textbox', {name: 'Markdown 源码'});
    const expected = '# 发布计划\n- [x] 需求确认\n- [x] 上线\n  - [ ] 观察指标\n- 备注';
    await expect(source).toHaveValue('- 发布计划\n  - [x] 需求确认\n  - [x] 上线\n    - [ ] 观察指标\n  - 备注');
    await preview.getByRole('combobox', {name: 'Markdown 格式'}).selectOption('heading');
    await expect(source).toHaveValue(expected);
    const pending = page.waitForEvent('download');
    await preview.getByRole('button', {name: '下载 .md'}).click();
    const download = await pending;
    expect(await readFile(await download.path(), 'utf8')).toBe(expected);
    await host.getByRole('tree').press('ControlOrMeta+z');
    await host.getByRole('tree').press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
});

test('pastes Markdown tasks as siblings in outline view and copies their states back from the menu', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const transfer = await clipboard(page);
    const source = '- [ ] 打包\n  - [x] 检查清单\n- [x] 发布';
    await transfer.evaluate((clip, text) => clip.setData('text/plain', text), source);
    const before = await data(page);
    await listButton(page).click();
    const row = (name: string) => editingTree(host).getByRole('treeitem', {name, exact: true});
    await row('任务看板').locator('.mindmap-title').click();
    await page.keyboard.press('ControlOrMeta+Shift+v');
    await expect(row('打包').getByRole('checkbox')).not.toBeChecked();
    await expect(row('检查清单').getByRole('checkbox')).toBeChecked();
    await expect(row('发布').getByRole('checkbox')).toBeChecked();
    await expect(row('打包')).toHaveAttribute('aria-selected', 'true');
    await row('发布').click({modifiers: ['Shift']});
    await row('打包').click({button: 'right'});
    const received = await page.evaluateHandle(() => {
        const texts: string[] = [];
        Object.defineProperty(navigator, 'clipboard', {value: {writeText: (text: string) => texts.push(text)}});
        return texts;
    });
    await page.getByRole('menuitem', {name: '复制为 Markdown'}).click();
    await expect(host.locator('.mindmap-notice')).toHaveText('已复制 Markdown');
    expect(await received.jsonValue()).toEqual([source]);
    await editingTree(host).press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await received.dispose();
    await transfer.dispose();
});

test('copies a pending checklist in tree order from folded and overlapping branches in either view', async ({page}) => {
    await page.locator('#mindmapExample').selectOption('tasks');
    const host = page.locator('#mindmapHost');
    const row = (name: string) => editingTree(host).getByRole('treeitem', {name, exact: true});
    const copy = page.getByRole('menuitem', {name: '复制待办清单'});
    const received = await page.evaluateHandle(() => {
        const texts: string[] = [];
        Object.defineProperty(navigator, 'clipboard', {value: {
            async writeText(text: string) {
                if (texts.length === 2) {
                    throw new Error('Denied');
                }
                texts.push(text);
            },
        }});
        return texts;
    });
    await row('功能开发').locator('.mindmap-toggle').click();
    const before = await data(page);
    await row('功能开发').locator('.mindmap-title').click({button: 'right'});
    await copy.click();
    const build = '- 功能开发\n  - [ ] 前端开发\n  - [ ] 联调测试';
    await expect(host.locator('.mindmap-notice')).toHaveText('已复制待办清单');
    expect(await received.jsonValue()).toEqual([build]);
    await expect(row('功能开发')).toHaveAttribute('aria-expanded', 'false');
    await page.locator('#mindmapReadonly').check();
    await listButton(page).click();
    await row('产品设计').locator('.mindmap-title').click({button: 'right'});
    await expect(page.getByRole('menuitem', {name: '复制为 Markdown'})).toBeVisible();
    await expect(copy).toHaveCount(0);
    await page.keyboard.press('Escape');
    await row('回归测试').locator('.mindmap-title').click();
    for (const name of ['测试发布', '功能开发']) {
        await row(name).locator('.mindmap-title').click({modifiers: ['ControlOrMeta']});
    }
    await row('功能开发').locator('.mindmap-title').click({button: 'right'});
    await copy.click();
    await expect.poll(() => received.jsonValue()).toEqual([build, build + '\n- 测试发布\n  - [ ] 回归测试']);
    await row('回归测试').locator('.mindmap-title').click({button: 'right'});
    await copy.click();
    await expect(host.locator('.mindmap-notice')).toHaveText('无法复制待办清单，请检查剪贴板权限');
    expect(await data(page)).toEqual(before);
    await received.dispose();
});

test('imports a Markdown file after preview, appending once at the selected fold and restoring it on undo', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const before = await data(page);
    await node(page, '后续迭代').click();
    const preview = page.getByRole('dialog', {name: '导入 Markdown'});
    const choose = async () => {
        const picker = page.waitForEvent('filechooser');
        await mapAction(page, '导入', 'Markdown');
        await (await picker).setFiles({
            name: '计划.MD', mimeType: 'text/markdown',
            buffer: Buffer.from('\uFEFF# 版本计划\r\n- 发版<br>说明\r\n  - <img src=x>\r\n# 复盘'),
        });
        await expect(preview.getByRole('listitem')).toHaveText(['版本计划', '发版 说明', '<img src=x>', '复盘']);
        await expect(preview.locator('img')).toHaveCount(0);
        await expect(preview.getByRole('combobox')).toHaveValue('append');
        await expect(preview.locator('option:checked')).toHaveText('追加到「后续迭代」');
    };
    await choose();
    expect(await data(page)).toEqual(before);
    await page.keyboard.press('Escape');
    await expect(preview).toHaveCount(0);
    await expect(host.getByRole('tree')).toBeFocused();
    expect(await data(page)).toEqual(before);
    await choose();
    await preview.getByRole('button', {name: '导入', exact: true}).click();
    await expect(preview).toHaveCount(0);
    await expect(host.getByRole('treeitem', {selected: true})).toHaveAccessibleName('版本计划');
    await expect(host.getByRole('tree')).toBeFocused();
    expect((await data(page)).children![4].children!.slice(-2)).toMatchObject([
        {text: '版本计划', children: [{text: '发版\n说明', children: [{text: '<img src=x>'}]}]}, {text: '复盘'},
    ]);
    await expect(host.locator('.mindmap-notice')).toContainText('已导入 4 个节点');
    await host.getByRole('status').getByRole('button', {name: '撤销'}).click();
    expect(await data(page)).toEqual(before);
    await expect(node(page, '后续迭代')).toHaveAttribute('aria-selected', 'true');
    await expect(historyButton(page, '撤销')).toBeDisabled();
});

test('drops Markdown onto the outline and previews the new root before an explicit whole-map replacement', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await listButton(page).click();
    const before = await data(page);
    const tree = editingTree(host);
    const drop = (type: string) => tree.evaluate((el, eventType) => {
        const transfer = new DataTransfer();
        transfer.items.add(new File(['- 审核\n  - 交互\n- 发布'], '迭代 1.2.markdown', {type: 'text/markdown'}));
        return el.dispatchEvent(new DragEvent(eventType, {dataTransfer: transfer, bubbles: true, cancelable: true}));
    }, type);
    const hint = host.getByText('松开以预览 Markdown');
    expect(await drop('dragover')).toBe(false);
    await expect(hint).toBeVisible();
    await drop('dragleave');
    await expect(hint).toBeHidden();
    await drop('dragover');
    expect(await drop('drop')).toBe(false);
    await expect(hint).toBeHidden();
    const preview = host.getByRole('dialog', {name: '导入 Markdown'});
    await expect(preview.getByRole('listitem')).toHaveCount(3);
    await preview.getByRole('combobox').selectOption('replace');
    await expect(preview.getByRole('listitem')).toHaveText(['迭代 1.2', '审核', '交互', '发布']);
    await expect(preview.getByRole('listitem').nth(2)).toHaveAttribute('aria-level', '3');
    expect(await data(page)).toEqual(before);
    await preview.getByRole('button', {name: '确认替换'}).click();
    await expect(tree.getByRole('treeitem')).toHaveCount(4);
    await expect(tree.getByRole('treeitem', {selected: true})).toHaveAccessibleName('迭代 1.2');
    const imported = await data(page);
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await historyButton(page, '重做').click();
    expect(await data(page)).toEqual(imported);
    await page.locator('#mindmapReadonly').check();
    await host.getByRole('button', {name: '功能菜单'}).click();
    const menu = page.getByRole('menu', {name: '功能菜单'});
    await expect(menu.getByRole('menuitem')).toHaveText(['布局', '主题', '显示设置', '复制', '导出', '快捷键?']);
    await page.keyboard.press('Escape');
    expect(await drop('drop')).toBe(false);
    await expect(preview).toHaveCount(0);
});

test('rejects invalid Markdown files and discards pending previews without a write', async ({page}) => {
    const before = await data(page);
    const host = page.locator('#mindmapHost');
    const input = host.locator('input[type=file]');
    const preview = host.getByRole('dialog', {name: '导入 Markdown'});
    const pick = (name: string, buffer: Buffer) => input.setInputFiles({name, mimeType: 'text/plain', buffer});
    await pick('notes.txt', Buffer.from('notes'));
    await expect(host.locator('.mindmap-notice')).toContainText('.md');
    await expect(preview).toHaveCount(0);
    await pick('blank.md', Buffer.from(' \n'));
    await expect(preview.getByRole('alert')).toHaveText('文件中没有可导入的节点');
    await preview.getByRole('button', {name: '取消'}).click();
    await pick('binary.md', Buffer.from([0xff, 0, 0x9e]));
    await expect(preview.getByRole('alert')).toContainText('无法读取');
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
        const map = (window as Demo).mindmapDemo;
        map.openImportPreview(new File(['- first'], 'earlier.md'));
        map.openImportPreview(new File(['- task\n'.repeat(1000)], 'current.md'));
    });
    await expect(preview.getByRole('status')).toHaveText('1000 个节点');
    await expect(preview.getByRole('listitem')).toHaveCount(100);
    await preview.getByRole('button', {name: '显示更多'}).click();
    await expect(preview.getByRole('listitem')).toHaveCount(200);
    await page.evaluate(() => (window as Demo).mindmapDemo.render({beforeChange: () => false}));
    await preview.getByRole('button', {name: '导入', exact: true}).click();
    await expect(preview.getByRole('alert')).toContainText('导入未生效');
    await page.evaluate(() => (window as Demo).mindmapDemo.render({readonly: true}));
    await expect(preview).toHaveCount(0);
    expect(await data(page)).toEqual(before);
    await expect(historyButton(page, '撤销')).toBeDisabled();
});

test('previews, copies and downloads the same Markdown for the map and a folded branch', async ({page}) => {
    await page.locator('#mindmapReadonly').check();
    const before = await data(page);
    const received = await page.evaluateHandle(() => {
        const texts: string[] = [];
        Object.defineProperty(navigator, 'clipboard', {value: {writeText: (text: string) => texts.push(text)}});
        return texts;
    });
    const preview = page.getByRole('dialog', {name: '导出预览'});
    const source = preview.getByRole('textbox', {name: 'Markdown 源码'});
    const format = preview.getByRole('combobox', {name: 'Markdown 格式'});
    await mapAction(page, '导出', 'Markdown');
    await expect(format).toHaveValue('list');
    await expect(source).not.toBeEditable();
    await expect(source).toHaveValue(/^- 新项目开发\n {2}- 产品设计[\s\S]+ {4}- 批量修改负责人$/);
    await source.press('Escape');
    await expect(page.locator('#mindmapHost').getByRole('tree')).toBeFocused();
    await node(page, '后续迭代').click({button: 'right'});
    await page.getByRole('menuitem', {name: '导出 Markdown'}).click();
    await expect(source).toHaveValue('- 后续迭代\n  - 日历视图\n  - 批量修改负责人');
    await format.selectOption('heading');
    const text = '# 后续迭代\n## 日历视图\n## 批量修改负责人';
    await expect(source).toHaveValue(text);
    await preview.getByRole('button', {name: '复制为 Markdown'}).click();
    await expect(preview.getByRole('status')).toHaveText('已复制 Markdown');
    expect(await received.jsonValue()).toEqual([text]);
    const downloading = page.waitForEvent('download');
    await preview.getByRole('button', {name: '下载 .md'}).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe('mindmap.md');
    expect(await readFile(await download.path(), 'utf8')).toBe(text);
    await expect(preview).toHaveCount(0);
    await expect(page.locator('.mindmap-notice')).toHaveText('已导出 Markdown');
    expect(await data(page)).toEqual(before);
    await received.dispose();
});

test('copies Markdown for a readonly selection in tree order, including folded descendants only once', async ({page}) => {
    await page.locator('#mindmapReadonly').check();
    const before = await data(page);
    const received = await page.evaluateHandle(() => {
        const texts: string[] = [];
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {
            async writeText(text: string) {
                if (texts.length === 2) {
                    throw new Error('Denied');
                }
                texts.push(text);
            },
        }});
        return texts;
    });
    const copy = async (target: Locator) => {
        await target.click({button: 'right'});
        await page.getByRole('menuitem', {name: '复制为 Markdown'}).click();
    };
    const backlog = node(page, '后续迭代');
    await copy(backlog);
    await expect(page.locator('.mindmap-notice')).toHaveText('已复制 Markdown');
    const folded = '- 后续迭代\n  - 日历视图\n  - 批量修改负责人';
    expect(await received.jsonValue()).toEqual([folded]);
    await node(page, '待办').click({modifiers: ['ControlOrMeta']});
    await node(page, '任务看板').click({modifiers: ['ControlOrMeta']});
    await copy(backlog);
    expect(await received.jsonValue()).toEqual([folded, '- 任务看板\n  - 待办\n  - 进行中\n  - 已完成\n' + folded]);
    await copy(backlog);
    await expect(page.locator('.mindmap-notice')).toHaveText('无法复制 Markdown，请检查剪贴板权限');
    await expect(backlog).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#mindmapHost .mindmap-node.is-selected')).toHaveCount(3);
    expect(await data(page)).toEqual(before);
});

test('pastes Markdown as children or siblings and keeps Markdown literal in the title editor', async ({page}) => {
    const clip = await clipboard(page);
    const source = '## 设计\n- 原型设计\n  1. 线框图\n## 实现\n* 前端';
    await clip.evaluate((transfer, text) => transfer.setData('text/plain', text), source);
    const before = await data(page);
    const expected = [{text: '设计', children: [{text: '原型设计', children: [{text: '线框图'}]}]}, {text: '实现', children: [{text: '前端'}]}];
    const target = node(page, '产品设计');
    await target.click();
    await page.keyboard.press('ControlOrMeta+v');
    await expect(node(page, '设计')).toHaveAttribute('aria-selected', 'true');
    expect((await data(page)).children![0].children!.slice(-2)).toMatchObject(expected);
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await page.keyboard.press('ControlOrMeta+Shift+v');
    await expect(node(page, '设计')).toHaveAttribute('data-side', 'left');
    expect((await data(page)).children!.slice(1, 3)).toMatchObject(expected);
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await target.click();
    const editor = page.locator('#mindmapHost textarea');
    await expect(editor).toBeFocused();
    expect(await editor.evaluate(el => el.dispatchEvent(new ClipboardEvent('paste', {bubbles: true, cancelable: true})))).toBe(true);
    await editor.fill(source);
    await editor.press('ControlOrMeta+Enter');
    expect((await data(page)).children![0]).toEqual({...before.children![0], text: source});
});

test('pastes a plain outline below a left sibling with the modified paste shortcut', async ({page}) => {
    const transfer = await clipboard(page);
    await transfer.evaluate(clip => clip.setData('text/plain', '研究\n\t竞品\n  用户\n交付'));
    const before = await data(page);
    const host = page.locator('#mindmapHost');
    const anchor = node(page, '产品设计');
    await anchor.click();
    await page.keyboard.press('ControlOrMeta+Shift+v');
    await expect(node(page, '研究')).toHaveAttribute('aria-selected', 'true');
    const saved = await data(page);
    expect(saved.children!.slice(1, 3)).toMatchObject([
        {text: '研究', side: 'left', children: [{text: '竞品'}, {text: '用户'}]},
        {text: '交付', side: 'left'},
    ]);
    expect(saved.children![0]).toEqual(before.children![0]);
    expect(saved.children!.slice(3)).toEqual(before.children!.slice(1));
    await checkConnection(node(page, '新项目开发'), node(page, '交付'));
    await checkConnection(node(page, '研究'), node(page, '用户'));
    await expect(host.locator('.mindmap-node.is-selected')).toHaveCount(1);
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await expect(anchor).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ControlOrMeta+Shift+z');
    expect(await data(page)).toEqual(saved);
    await page.keyboard.press('ControlOrMeta+z');
    await page.keyboard.press('ControlOrMeta+v');
    expect((await data(page)).children![0].children!.slice(-2).map(n => n.text)).toEqual(['研究', '交付']);
});

test('copies a folded branch across sides from the menu and cuts siblings past the anchor', async ({page}) => {
    await clipboard(page);
    const before = await data(page);
    await node(page, '后续迭代').click();
    await page.keyboard.press('ControlOrMeta+c');
    await node(page, '产品设计').click({button: 'right'});
    await page.getByRole('menuitem', {name: '粘贴为同级节点'}).click();
    const copy = page.locator('#mindmapHost .mindmap-node.is-selected');
    await expect(copy).toHaveAttribute('data-side', 'left');
    await expect(copy).toHaveAttribute('aria-expanded', 'false');
    const saved = await data(page);
    expect(saved.children![1]).toMatchObject({text: '后续迭代', side: 'left', children: [{text: '日历视图'}, {text: '批量修改负责人'}]});
    expect(saved.children![1].id).not.toBe('backlog');
    expect(saved.children![1].children![0].id).not.toBe('calendar');
    expect(saved.children!.at(-1)).toEqual(before.children!.at(-1));
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);

    await node(page, '进行中').click();
    await node(page, '待办').click({modifiers: ['ControlOrMeta']});
    await page.keyboard.press('ControlOrMeta+x');
    const anchor = node(page, '已完成');
    await anchor.click();
    await page.keyboard.press('ControlOrMeta+Shift+v');
    await expect(page.locator('#mindmapHost .mindmap-node.is-selected')).toHaveCount(2);
    const [first, second, third] = before.children![0].children![0].children!;
    expect((await data(page)).children![0].children![0].children).toEqual([third, first, second]);
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await expect(anchor).toHaveAttribute('aria-selected', 'true');
});

test('pastes a newly merged multiline branch without clipboard permission and undoes each edit', async ({page}) => {
    const transfer = await clipboard(page);
    await page.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', {value: {
            async readText() {
                throw new DOMException('Denied', 'NotAllowedError');
            },
        }});
    });
    const host = page.locator('#mindmapHost');
    const selected = host.locator('.mindmap-node.is-selected');
    const original = await data(page);
    await node(page, '需求分析').click();
    await page.keyboard.press('Shift+Enter');
    const editor = host.getByRole('textbox');
    await editor.fill('调研\n复盘');
    await editor.press('ControlOrMeta+Enter');
    const inserted = await data(page);
    await selected.click({button: 'right'});
    await page.getByRole('menuitem', {name: '拆分为同级节点'}).click();
    const split = await data(page);
    await node(page, '复盘').click({modifiers: ['Shift']});
    await node(page, '调研').click({button: 'right'});
    await page.getByRole('menuitem', {name: '合并节点'}).click();
    expect(await data(page)).toEqual(inserted);
    await page.keyboard.press('ControlOrMeta+c');
    expect(await transfer.evaluate(clip => clip.getData('text/plain'))).toBe('调研 复盘');
    await node(page, '功能开发').click();
    await page.keyboard.press('ControlOrMeta+Shift+v');
    await expect(selected).toHaveAccessibleName('调研 复盘');
    const pasted = await data(page);
    expect(pasted.children![4]).toMatchObject({text: '调研\n复盘', side: 'right'});
    expect(pasted.children![4].id).not.toBe(inserted.children![1].id);
    for (const expected of [inserted, split, inserted, original]) {
        await page.keyboard.press('ControlOrMeta+z');
        expect(await data(page)).toEqual(expected);
    }
    for (const expected of [inserted, split, inserted, pasted]) {
        await page.keyboard.press('ControlOrMeta+Shift+z');
        expect(await data(page)).toEqual(expected);
    }
});

test('copies, cancels and cuts complete branches with native clipboard shortcuts', async ({page}) => {
    const transfer = await clipboard(page);
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    const branch = node(page, '任务看板');
    const target = node(page, '后续迭代');
    const before = await data(page);
    const original = await branch.getAttribute('data-id');
    await branch.click();
    await page.keyboard.press('ControlOrMeta+c');
    await expect.poll(() => transfer.evaluate(clip => clip.getData('text/plain'))).toBe('任务看板\n\t待办\n\t进行中\n\t已完成');
    await target.click();
    await page.keyboard.press('ControlOrMeta+v');
    await expect(branch).toHaveCount(2);
    const pasted = host.locator('.mindmap-node.is-selected');
    await expect(pasted).toHaveText('任务看板');
    await expect(pasted).not.toHaveAttribute('data-id', original!);
    await expect(pasted).toHaveAttribute('data-side', 'right');
    await expect(target).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(branch).toHaveCount(1);
    expect(await data(page)).toEqual(before);

    await branch.click();
    await page.keyboard.press('ControlOrMeta+x');
    await expect(tree.locator('.is-cut')).toHaveCount(4);
    expect(await data(page)).toEqual(before);
    await page.keyboard.press('Escape');
    await expect(tree.locator('.is-cut')).toHaveCount(0);
    await expect(branch).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ControlOrMeta+x');
    await target.click();
    await page.keyboard.press('ControlOrMeta+v');
    await expect(branch).toHaveAttribute('data-id', original!);
    await expect(branch).toHaveAttribute('data-side', 'right');
    await expect(branch).toHaveAttribute('aria-selected', 'true');
    await expect(tree.locator('.is-cut')).toHaveCount(0);
    await expect(tree).toBeFocused();
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 3 次');
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await transfer.dispose();
});

test('pastes an external outline into a folded branch and undoes the whole insertion in one step', async ({page}) => {
    const transfer = await clipboard(page);
    await transfer.evaluate((clip) => {
        clip.setData('text/plain', '设计阶段\r\n    原型设计\n    交互设计\n\n技术开发\n\t前端开发\n\t后端开发');
    });
    const before = await data(page);
    const target = node(page, '后续迭代');
    const first = node(page, '设计阶段');
    const second = node(page, '技术开发');
    await target.click();
    await page.keyboard.press('ControlOrMeta+v');
    await expect(target).toHaveAttribute('aria-expanded', 'true');
    await expect(first).toHaveAttribute('aria-selected', 'true');
    await expect(first).toBeInViewport({ratio: 1});
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    await checkConnection(target, first);
    await checkConnection(first, node(page, '交互设计'));
    await checkConnection(second, node(page, '后端开发'));
    const after = await data(page);
    expect(after.children![4].children!.slice(2)).toMatchObject([
        {text: '设计阶段', children: [{text: '原型设计'}, {text: '交互设计'}]},
        {text: '技术开发', children: [{text: '前端开发'}, {text: '后端开发'}]},
    ]);
    await page.keyboard.press('ControlOrMeta+z');
    await expect(first).toHaveCount(0);
    await expect(target).toHaveAttribute('aria-selected', 'true');
    await expect(target).toHaveAttribute('aria-expanded', 'false');
    expect(await data(page)).toEqual(before);
    await page.keyboard.press('ControlOrMeta+Shift+z');
    await expect(first).toHaveAttribute('aria-selected', 'true');
    expect(await data(page)).toEqual(after);
    await transfer.dispose();
});

test('focuses a selected branch, scopes search and returns to the exact panned and zoomed view', async ({page, browserName}) => {
    await page.setViewportSize({width: 1440, height: 1000});
    const host = page.locator('#mindmapHost');
    await host.scrollIntoViewIfNeeded();
    const tree = host.getByRole('tree');
    const panel = host.locator('.mindmap-controls');
    const panelWidth = (await panel.boundingBox())!.width;
    const branch = node(page, '产品设计');
    const child = node(page, '任务看板');
    const transform = () => tree.locator('.mindmap-stage').evaluate(el => el.style.transform);
    const before = await data(page);
    await host.getByRole('button', {name: '缩小'}).click();
    const frame = (await tree.boundingBox())!;
    await page.mouse.move(frame.x + 40, frame.y + 60);
    await page.mouse.down();
    await page.mouse.move(frame.x + 110, frame.y + 90, {steps: 6});
    await page.mouse.up();
    await branch.click();
    const origin = await transform();
    expect(origin).toContain('scale(0.8)');
    const position = await center(branch);
    await panel.getByRole('button', {name: '聚焦分支'}).click();
    await expect(tree).toBeFocused();
    await expect(tree.getByRole('treeitem')).toHaveCount(6);
    await expect(tree.locator('.mindmap-edge')).toHaveCount(5);
    await expect(branch).toHaveAttribute('aria-level', '1');
    await expect(child).toHaveAttribute('data-side', 'left');
    await expect(panel.locator('.mindmap-percent')).toHaveText('100%');
    expect((await panel.boundingBox())!.width).toBe(panelWidth);
    await checkConnection(branch, child);
    await checkConnection(child, node(page, '进行中'));
    const back = panel.getByRole('button', {name: '返回全图'});
    await expect(back).toBeVisible();
    if (browserName === 'chromium') {
        await host.screenshot({path: 'test-results/mindmap-evidence/focus.png', animations: 'disabled'});
    }
    await page.keyboard.press('ControlOrMeta+f');
    const input = host.getByRole('searchbox');
    await input.fill('任务');
    await expect(host.getByRole('status')).toHaveText('1 / 2');
    await input.press('Escape');
    await expect(back).toBeVisible();
    await startDrag(page, branch, child);
    await expect(tree.locator('.is-dragging, .is-target')).toHaveCount(0);
    await page.mouse.up();
    await back.click();
    await expect(tree).toBeFocused();
    await expect(branch).toHaveAttribute('aria-selected', 'true');
    await expect(tree.getByRole('treeitem')).toHaveCount(21);
    await expect.poll(transform).toBe(origin);
    await expect.poll(() => center(branch)).toEqual(position);
    await checkConnection(node(page, '新项目开发'), branch);
    expect(await data(page)).toEqual(before);
    await expect(historyButton(page, '撤销')).toBeDisabled();
});

test('edits and moves an outline in a focused folded branch, then undoes in the full map', async ({page}) => {
    const transfer = await clipboard(page);
    await transfer.evaluate(clip => clip.setData('text/plain', '设计评审\n\t文案\n交互走查'));
    const before = await data(page);
    const branch = node(page, '后续迭代');
    const first = node(page, '设计评审');
    const last = node(page, '交互走查');
    await branch.click();
    await page.keyboard.press('Alt+Enter');
    await expect(branch).toHaveAttribute('aria-level', '1');
    await page.keyboard.press('ControlOrMeta+v');
    await expect(first).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Alt+ArrowRight');
    await expect(last).toHaveAttribute('aria-level', '3');
    await checkConnection(first, last);
    await page.keyboard.press('ControlOrMeta+c');
    await first.click();
    await page.keyboard.press('ControlOrMeta+v');
    await expect(last).toHaveCount(2);
    await page.keyboard.press('Escape');
    await expect(branch).toHaveAttribute('aria-expanded', 'false');
    await expect(last).toHaveCount(0);
    const saved = await data(page);
    expect(saved.children![4].children!.slice(2)).toMatchObject([
        {text: '设计评审', children: [{text: '文案'}, {text: '交互走查'}, {text: '交互走查'}]},
    ]);
    expect(saved.children![4].children![2].side).toBeUndefined();
    for (let i = 0; i < 3; i++) {
        await page.keyboard.press('ControlOrMeta+z');
    }
    expect(await data(page)).toEqual(before);
    await expect(branch).toHaveAttribute('aria-selected', 'true');
    await expect(historyButton(page, '撤销')).toBeDisabled();
    await transfer.dispose();
});

test('fits a focused subtree on a narrow readonly map and restores folds with Escape', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await host.evaluate((el) => {
        el.style.width = '320px';
        el.style.height = '420px';
    });
    await page.locator('#mindmapExample').selectOption('folded');
    await page.locator('#mindmapReadonly').check();
    const before = await data(page);
    await page.evaluate(id => (window as Demo).mindmapDemo.selectNode(id), before.children![8].id);
    await page.keyboard.press('Alt+Enter');
    await expect(host.getByRole('treeitem')).toHaveCount(111);
    await expect(host.locator('.mindmap-edge')).toHaveCount(110);
    await expect.poll(() => fitsCanvas(host)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(host.getByRole('treeitem')).toHaveCount(10);
    await expect(node(page, '项目 9')).toHaveAttribute('aria-expanded', 'false');
    await expect(node(page, '项目 9')).toHaveAttribute('aria-selected', 'true');
    expect(await data(page)).toEqual(before);
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
});

test('finds titles from the focused canvas, wraps results and returns to the previous view', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    const input = host.getByRole('searchbox', {name: '搜索节点'});
    const branch = node(page, '产品设计');
    const before = await data(page);
    await branch.click();
    await host.getByRole('button', {name: '缩小'}).click();
    await tree.focus();
    const start = await center(branch);
    await page.keyboard.press('Control+f');
    await expect(input).toBeFocused();
    await input.fill('任务');
    await expect(host.getByRole('status')).toHaveText('1 / 3');
    await expect(host.locator('[data-match]')).toHaveCount(3);
    await expect(node(page, '任务看板')).toHaveAttribute('data-match', 'current');
    const audit = await new AxeBuilder({page}).include('#mindmapHost .mindmap-search').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(audit.violations).toEqual([]);
    await input.press('Shift+Enter');
    await expect(node(page, '分配任务时')).toHaveAttribute('data-match', 'current');
    await host.getByRole('button', {name: '下一个结果'}).click();
    await expect(input).toBeFocused();
    await expect(node(page, '任务看板')).toHaveAttribute('data-match', 'current');
    await input.press('Enter');
    await expect(node(page, '任务详情页')).toHaveAttribute('data-match', 'current');
    await expect(branch).toHaveAttribute('aria-selected', 'true');
    await input.fill('日历视图');
    const hidden = node(page, '日历视图');
    await expect(hidden).toHaveAttribute('data-match', 'current');
    await expect.poll(async () => {
        const [item, canvas] = await Promise.all([center(hidden), center(tree)]);
        return Math.hypot(canvas.x - item.x, canvas.y - item.y);
    }).toBeLessThan(1.5);
    await expect(host.locator('.mindmap-percent')).toHaveText('100%');
    expect(await data(page)).toEqual(before);
    await input.press('Escape');
    await expect(tree).toBeFocused();
    await expect(hidden).toHaveCount(0);
    await expect(host.locator('[data-match], .mindmap-search')).toHaveCount(0);
    await expect.poll(() => center(branch)).toEqual(start);
    await expect(historyButton(page, '撤销')).toBeDisabled();
    await page.keyboard.press('Meta+f');
    await expect(input).toBeFocused();
    await input.fill('not in this map');
    await expect(host.getByRole('status')).toHaveText('无匹配节点');
    await expect(host.getByRole('button', {name: '上一个结果'})).toBeDisabled();
    await host.getByRole('button', {name: '关闭搜索'}).click();
    await expect(input).toHaveCount(0);
    await expect(tree).toBeFocused();
});

test('replaces only a selected branch in the outline and undoes once after switching views', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const tree = editingTree(host);
    const before = await data(page);
    await listButton(page).click();
    await tree.getByRole('treeitem', {name: '产品设计'}).click();
    await tree.press('ControlOrMeta+f');
    const panel = host.getByRole('search');
    const query = panel.getByRole('searchbox');
    await query.fill('任务');
    await expect(panel.getByRole('status')).toHaveText('1 / 3');
    await panel.getByRole('button', {name: '查找与替换'}).click();
    const value = panel.getByRole('textbox', {name: '替换为'});
    await expect(value).toBeFocused();
    await value.fill('事项');
    await panel.getByRole('checkbox', {name: '仅在「产品设计」分支'}).check();
    await expect(panel.getByRole('status')).toHaveText('1 / 2');
    const audit = await new AxeBuilder({page}).include('#mindmapHost .mindmap-search').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(audit.violations).toEqual([]);
    await panel.getByRole('button', {name: '全部替换'}).click();
    await expect(panel.getByRole('button', {name: '全部替换'})).toBeDisabled();
    await expect(tree.getByRole('treeitem', {name: '事项看板'})).toBeVisible();
    await expect(tree.getByRole('treeitem', {name: '事项详情页'})).toBeVisible();
    await expect(tree.getByRole('treeitem', {name: '分配任务时'})).toBeVisible();
    await expect(host.locator('.mindmap-notice')).toContainText('已替换 2 处');
    await listButton(page).click();
    await expect(value).toHaveValue('事项');
    await query.press('Escape');
    await tree.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await expect(historyButton(page, '撤销')).toBeDisabled();
});

test('replaces one literal occurrence and skips inserted text on a narrow folded map', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await host.evaluate((el) => {
        el.style.width = '280px';
        el.style.height = '415px';
        (window as Demo).mindmapDemo.setData({id: 'r', text: 'Root', children: [
            {id: 'a', text: 'Fold', collapsed: true, children: [{id: 'x', text: 'a.a / A.a'}]},
            {id: 'b', text: 'A.a locked', readonly: true},
        ]});
    });
    await host.scrollIntoViewIfNeeded();
    const original = await data(page);
    const tree = host.getByRole('tree');
    await tree.press('ControlOrMeta+f');
    const panel = host.getByRole('search');
    await panel.getByRole('searchbox').fill('a.a');
    await panel.getByRole('button', {name: '查找与替换'}).click();
    const replacement = panel.getByRole('textbox');
    await expect(panel.getByRole('status')).toHaveText('1 / 2');
    await replacement.fill('a.a+');
    await replacement.press('Enter');
    await expect(panel.getByRole('status')).toHaveText('2 / 2');
    await expect(host.locator('[data-match=current]')).toHaveAccessibleName('a.a+ / A.a');
    await replacement.fill('$1');
    await panel.getByRole('button', {name: '替换', exact: true}).click();
    await expect(host.locator('[data-match=current]')).toHaveAccessibleName('a.a+ / $1');
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await replacement.press('Escape');
    await expect(tree.getByRole('treeitem')).toHaveCount(3);
    const changed = (await data(page)).children!;
    expect(changed[0].collapsed).toBe(true);
    expect(changed[1]).toEqual(original.children![1]);
    expect(await page.evaluate(() => !CSS.highlights?.has('zui-mindmap-hit'))).toBe(true);
    await tree.press('ControlOrMeta+z');
    await tree.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(original);
    await page.locator('#mindmapReadonly').check();
    await tree.press('ControlOrMeta+f');
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('button', {name: '查找与替换'})).toHaveCount(0);
});

test('locates folded results in a narrow thousand-node map without persisting the search path', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await host.evaluate((element) => {
        element.style.width = '280px';
        element.style.height = '360px';
    });
    await page.locator('#mindmapExample').selectOption('folded');
    await page.locator('#mindmapReadonly').check();
    await expect(host.locator('.mindmap-node')).toHaveCount(10);
    const before = await data(page);
    await host.getByRole('button', {name: '搜索节点'}).click();
    const input = host.getByRole('searchbox');
    await expect(input).toBeFocused();
    await input.fill('任务 9.10.10');
    const target = node(page, '任务 9.10.10');
    await expect(target).toBeInViewport({ratio: 1});
    await expect(host.locator('.mindmap-node')).toHaveCount(120);
    await expect(target).toHaveAttribute('data-match', 'current');
    await expect(host.getByRole('status')).toHaveText('1 / 1');
    const rect = (await host.boundingBox())!;
    const panel = (await host.getByRole('search').boundingBox())!;
    expect(panel.x).toBeGreaterThan(rect.x);
    expect(panel.x + panel.width).toBeLessThan(rect.x + rect.width);
    expect((await center(target)).y).toBeGreaterThan(panel.y + panel.height);
    expect(await data(page)).toEqual(before);
    await input.fill('');
    await expect(host.locator('.mindmap-node')).toHaveCount(10);
    await input.press('Escape');
    await page.evaluate(() => {
        const map = (window as Demo).mindmapDemo;
        map.setZoom(4);
        map.openSearch('任务 9.10.10');
    });
    await expect(target).toBeInViewport({ratio: 1});
    const box = (await target.boundingBox())!;
    const controls = (await host.locator('.mindmap-controls').boundingBox())!;
    expect(box.y + box.height).toBeLessThan(controls.y);
    expect(box.y).toBeGreaterThan(panel.y + panel.height);
    await input.press('Escape');
    await expect(host.locator('.mindmap-percent')).toHaveText('400%');
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
});

test('undoes a branch deletion from the notice and replays it using canvas shortcuts', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    const branch = node(page, '任务看板');
    const before = await data(page);
    const origin = await center(branch);
    await branch.click();
    await page.keyboard.press('Delete');
    await expect(branch).toHaveCount(0);
    await expect(host.getByRole('status')).toContainText('已删除 4 个节点');
    await host.getByRole('status').getByRole('button', {name: '撤销'}).click();
    await expect(tree).toBeFocused();
    await expect(branch).toHaveAttribute('aria-selected', 'true');
    await expect(host.getByRole('status')).toHaveCount(0);
    expect(await data(page)).toEqual(before);
    await expect.poll(() => center(branch)).toEqual(origin);
    await page.keyboard.press('Control+Shift+z');
    await expect(branch).toHaveCount(0);
    await page.keyboard.press('Meta+z');
    await expect(branch).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Meta+Shift+z');
    await expect(branch).toHaveCount(0);
    await page.keyboard.press('Control+z');
    expect(await data(page)).toEqual(before);
    await expect(host.getByRole('status')).toHaveCount(0);
});

test('keeps the toolbar history buttons in sync across edits, readonly mode and reload', async ({page}) => {
    const undo = historyButton(page, '撤销');
    const redo = historyButton(page, '重做');
    const readonly = page.locator('#mindmapReadonly');
    const branch = node(page, '后续迭代');
    await expect(undo).toBeDisabled();
    await expect(redo).toBeDisabled();
    await branch.locator('.mindmap-toggle').click();
    await expect(undo).toBeEnabled();
    await readonly.check();
    await expect(undo).toBeDisabled();
    await readonly.uncheck();
    await undo.click();
    await expect(branch).toHaveAttribute('aria-expanded', 'false');
    await expect(undo).toBeDisabled();
    await redo.click();
    await expect(branch).toHaveAttribute('aria-expanded', 'true');
    await page.locator('#mindmapRestore').click();
    await expect(undo).toBeDisabled();
    await expect(redo).toBeDisabled();
});

async function between(above: Locator, below: Locator) {
    const a = (await above.boundingBox())!;
    const b = (await below.boundingBox())!;
    return {x: (a.x + a.width / 2 + b.x + b.width / 2) / 2, y: (a.y + a.height + b.y) / 2};
}

test('inserts a sibling from the gap on either side, including compact zoomed leaves', async ({page, browserName}, testInfo) => {
    await page.setViewportSize({width: 1500, height: 1000});
    const host = page.locator('#mindmapHost');
    const button = host.locator('.mindmap-insert');
    const editor = host.getByRole('textbox');
    const before = await data(page);
    for (const [a, b, side] of [
        ['产品设计', '需求分析', 'left'],
        ['功能开发', '测试发布', 'right'],
        ['访谈团队成员', '确定首版范围', 'left'],
        ['回归测试', '小范围试用', 'right'],
    ]) {
        if (a === '访谈团队成员') {
            await mapAction(page, '显示设置', '紧凑', 'menuitemradio');
            await host.getByRole('button', {name: '放大'}).click();
        }
        const above = node(page, a);
        const below = node(page, b);
        const point = await between(above, below);
        await page.mouse.move(point.x - 8, point.y);
        await expect(button).toHaveAccessibleName(`添加同级节点 · ${a} / ${b}`);
        await expect(button).toBeVisible();
        await page.mouse.move(point.x, point.y, {steps: 10});
        await expect(button).toBeVisible();
        if (browserName === 'chromium') {
            await page.screenshot({path: testInfo.outputPath(`gap-${a}.png`), clip: {x: point.x - 180, y: point.y - 115, width: 360, height: 230}});
        }
        expect((await center(button)).y).toBeCloseTo(point.y, 0);
        expect(await between(above, below)).toEqual(point);
        expect(await data(page)).toEqual(before);
        // The circle extends above and below a compact gap. Its whole surface should be clickable.
        await page.mouse.click(point.x, point.y + 5);
        await expect(editor).toBeFocused();
        await expect(button).toHaveCount(0);
        await editor.fill('插入项');
        await editor.press('Control+Enter');
        const added = node(page, '插入项');
        await expect(added).toHaveAttribute('data-side', side);
        await expect(added).toHaveAttribute('aria-level', (await above.getAttribute('aria-level'))!);
        expect((await center(added)).y).toBeGreaterThan((await center(above)).y);
        expect((await center(added)).y).toBeLessThan((await center(below)).y);
        await page.keyboard.press('ControlOrMeta+z');
        expect(await data(page)).toEqual(before);
    }
});

test('continues a multiline insertion from the line in a single-sided layout and cancels only the empty draft', async ({page}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    const host = page.locator('#mindmapHost');
    const editor = host.getByRole('textbox');
    const before = await data(page);
    await mapAction(page, '布局', '右侧');
    await expect(node(page, '需求分析')).toHaveAttribute('data-side', 'right');
    await host.scrollIntoViewIfNeeded();
    const point = await between(node(page, '需求分析'), node(page, '功能开发'));
    await page.mouse.move(point.x - 20, point.y);
    await expect(host.locator('.mindmap-insert')).toBeVisible();
    await page.mouse.click(point.x - 20, point.y);
    await expect(editor).toBeFocused();
    await editor.fill('方案');
    await editor.press('End');
    await editor.press('Shift+Enter');
    await page.keyboard.insertText('评审');
    await editor.press('Enter');
    await expect(editor).toHaveValue('分支主题');
    await editor.press('Escape');
    await expect(editor).toHaveCount(0);
    const saved = await data(page);
    expect(saved.children!.map(child => child.text)).toEqual(['产品设计', '需求分析', '方案\n评审', '功能开发', '测试发布', '后续迭代']);
    expect(saved.children![2].side).toBe('left');
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await page.keyboard.press('ControlOrMeta+Shift+z');
    expect(await data(page)).toEqual(saved);
});

test('drags quick add into a live child slot and edits exactly the previewed node', async ({page}, testInfo) => {
    await page.setViewportSize({width: 1440, height: 1000});
    const host = page.locator('#mindmapHost');
    await host.scrollIntoViewIfNeeded();
    const parent = node(page, '产品设计');
    const first = node(page, '任务看板');
    const last = node(page, '任务详情页');
    const before = await data(page);
    await parent.click();
    const add = parent.locator('.mindmap-add');
    const a = await center(first);
    const b = await center(last);
    await startDrag(page, add, {x: a.x, y: a.y - 50});
    const draft = host.locator('.mindmap-draft:visible');
    await expect(draft).toHaveText('子主题');
    expect((await center(draft)).y).toBeLessThan((await center(first)).y);
    await page.mouse.move(a.x, (a.y + b.y) / 2, {steps: 6});
    await expect.poll(async () => (await center(draft)).y).toBeGreaterThan((await center(first)).y);
    const preview = await center(draft);
    expect(preview.y).toBeLessThan((await center(last)).y);
    expect((await center(last)).y).toBeGreaterThan(b.y);
    await checkConnection(parent, draft);
    await expect(host.getByRole('treeitem')).toHaveCount(21);
    await expect(historyButton(page, '撤销')).toBeDisabled();
    expect(await data(page)).toEqual(before);
    if (testInfo.project.name === 'chromium') {
        await host.screenshot({path: testInfo.outputPath('child-slot.png')});
    }
    await page.mouse.up();
    const editor = host.getByRole('textbox');
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('子主题');
    await expect(draft).toHaveCount(0);
    const created = host.locator('.mindmap-node.is-editing');
    await checkConnection(parent, created);
    const final = await center(created);
    expect(Math.abs(final.x - preview.x)).toBeLessThan(1);
    expect(Math.abs(final.y - preview.y)).toBeLessThan(1);
    await editor.fill('工作台');
    await editor.press('ControlOrMeta+Enter');
    const saved = await data(page);
    expect(saved.children![0].children!.map(n => n.text)).toEqual(['任务看板', '工作台', '任务详情页']);
    expect(saved.children!.slice(1)).toEqual(before.children!.slice(1));
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await expect(parent).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ControlOrMeta+Shift+z');
    expect(await data(page)).toEqual(saved);
});

test('switches a new root branch across sides at reduced zoom and respects the painted slot', async ({page}) => {
    await mapAction(page, '主题', '森林');
    await mapAction(page, '显示设置', '紧凑', 'menuitemradio');
    await page.evaluate(() => (window as Demo).mindmapDemo.setZoom(0.8));
    const host = page.locator('#mindmapHost');
    const root = node(page, '新项目开发');
    const before = await data(page);
    await root.click();
    const a = await center(node(page, '产品设计'));
    const b = await center(node(page, '功能开发'));
    await startDrag(page, root.locator('.mindmap-add'), {x: a.x, y: a.y - 60});
    const preview = host.locator('.mindmap-draft:visible');
    await expect(preview).toHaveText('分支主题');
    await checkConnection(root, preview);
    const origin = await center(root);
    expect((await center(preview)).x).toBeLessThan(origin.x);
    await page.mouse.move(b.x, b.y - 65, {steps: 6});
    await expect.poll(async () => (await center(preview)).x).toBeGreaterThan(origin.x);
    await checkConnection(root, preview);
    const slot = await preview.boundingBox();
    expect(await data(page)).toEqual(before);
    await page.mouse.up();
    const editor = host.getByRole('textbox');
    await expect(editor).toHaveValue('分支主题');
    const created = host.locator('.mindmap-node.is-editing');
    await checkConnection(root, created);
    const final = (await created.boundingBox())!;
    for (const key of ['x', 'y', 'width', 'height'] as const) {
        expect(Math.abs(final[key] - slot![key])).toBeLessThan(1);
    }
    const saved = await data(page);
    expect(saved.children![2]).toMatchObject({side: 'right', text: '分支主题'});
    expect(saved.children!.filter((_, i) => i !== 2)).toEqual(before.children);
    await editor.press('Escape');
    expect(await data(page)).toEqual(before);
    await expect(historyButton(page, '撤销')).toBeDisabled();
});

test('continues a quick add drag while the previous title is saved and measured', async ({page}) => {
    await page.emulateMedia({reducedMotion: 'no-preference'});
    const host = page.locator('#mindmapHost');
    const editor = host.getByRole('textbox');
    const parent = node(page, '功能开发');
    const before = await data(page);
    await node(page, '按负责人筛选').dblclick();
    await editor.fill('按负责人和状态筛选');
    await parent.hover();
    const last = await center(node(page, '消息提醒'));
    await startDrag(page, parent.locator('.mindmap-add'), {x: last.x, y: last.y + 55});
    const preview = host.locator('.mindmap-draft:visible');
    await expect(preview).toHaveText('子主题');
    await checkConnection(parent, preview);
    await page.mouse.up();
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('子主题');
    expect((await data(page)).children![2].children!.map(n => n.text)).toEqual(['拖拽排序', '按负责人和状态筛选', '消息提醒', '子主题']);
    await editor.press('Escape');
    await expect(node(page, '按负责人和状态筛选')).toBeVisible();
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
});

test('keeps quick add attached to a focused branch or leaf when dragging across the center', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const root = node(page, '产品设计');
    const leaf = node(page, '任务详情页');
    const before = await data(page);
    await root.click();
    await page.keyboard.press('Alt+Enter');
    await expect(root).toHaveAttribute('aria-level', '1');
    await page.emulateMedia({reducedMotion: 'no-preference'});
    const origin = await center(root);
    for (const parent of [root, leaf]) {
        await parent.hover();
        const add = parent.locator('.mindmap-add');
        await expect(add).toBeVisible();
        await startDrag(page, add, {x: origin.x + 110, y: origin.y + 145});
        const preview = host.locator('.mindmap-draft:visible');
        await expect(preview).toHaveText('子主题');
        await checkConnection(parent, preview);
        const slot = await center(preview);
        expect(slot.x).toBeLessThan((await center(parent)).x);
        await page.mouse.up();
        const editor = host.getByRole('textbox');
        await expect(editor).toBeFocused();
        const created = host.locator('.mindmap-node.is-editing');
        await checkConnection(parent, created);
        await expect(created).toHaveAttribute('aria-level', parent === root ? '2' : '3');
        const position = await center(created);
        expect(Math.abs(position.x - slot.x)).toBeLessThan(1);
        expect(Math.abs(position.y - slot.y)).toBeLessThan(1);
        const branch = (await data(page)).children![0];
        expect((parent === root ? branch : branch.children![1]).children!.at(-1)!.text).toBe('子主题');
        await editor.press('Escape');
        expect(await data(page)).toEqual(before);
    }
});

test('reveals folded children for quick add, cancels without effects and inserts before the first child', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const parent = node(page, '后续迭代');
    const first = node(page, '日历视图');
    const preview = host.locator('.mindmap-draft:visible');
    const before = await data(page);
    await parent.click();
    for (const release of ['escape', 'outside', 'insert']) {
        const point = await center(parent);
        await startDrag(page, parent.locator('.mindmap-add'), {x: point.x + 140, y: point.y - 90});
        await expect(first).toBeVisible();
        await expect(preview).toHaveText('子主题');
        await checkConnection(parent, preview);
        expect((await center(preview)).y).toBeLessThan((await center(first)).y);
        expect(await data(page)).toEqual(before);
        await expect(historyButton(page, '撤销')).toBeDisabled();
        if (release === 'escape') {
            await page.keyboard.press('Escape');
        } else if (release === 'outside') {
            await page.mouse.move((await host.boundingBox())!.x - 5, point.y);
            await expect(preview).toHaveCount(0);
        }
        await page.mouse.up();
        await expect(preview).toHaveCount(0);
        await expect(host.locator('.mindmap-drop-edge')).not.toHaveAttribute('d', /./);
        if (release === 'insert') {
            const editor = host.getByRole('textbox');
            await expect(editor).toBeFocused();
            await editor.fill('待评审');
            await editor.press('ControlOrMeta+Enter');
            expect((await data(page)).children!.at(-1)!.children!.map(n => n.text)).toEqual(['待评审', '日历视图', '批量修改负责人']);
            await page.keyboard.press('ControlOrMeta+z');
        }
        await expect(parent).toHaveAttribute('aria-expanded', 'false');
        await expect(parent).toHaveAttribute('aria-selected', 'true');
        await expect(host.getByRole('textbox')).toHaveCount(0);
        await expect(first).toHaveCount(0);
        await expect(historyButton(page, '撤销')).toBeDisabled();
        expect(await data(page)).toEqual(before);
    }
});

test('reaches quick add on hover on both sides without moving the nodes or toggling the branch', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 1000});
    await mapAction(page, '显示设置', '紧凑', 'menuitemradio');
    const host = page.locator('#mindmapHost');
    await host.scrollIntoViewIfNeeded();
    const before = await data(page);
    for (const name of ['任务详情页', '后续迭代', '任务看板', '需求分析', '新项目开发']) {
        const target = node(page, name);
        const add = target.locator('.mindmap-add');
        await page.mouse.move(5, 5);
        await expect(add).toBeHidden();
        const origin = await center(target);
        await target.hover();
        await expect(add).toBeVisible();
        expect(await center(target)).toEqual(origin);
        const point = await center(add);
        expect(point.x < origin.x).toBe(name !== '后续迭代');
        const toggle = target.locator('.mindmap-toggle');
        if (await toggle.isVisible()) {
            const box = (await toggle.boundingBox())!;
            expect((await add.boundingBox())!.y).toBeGreaterThanOrEqual(box.y + box.height);
        }
        await page.mouse.move(point.x, point.y, {steps: 32});
        await expect(add).toBeVisible();
        await page.mouse.click(point.x, point.y);
        const editor = host.getByRole('textbox');
        await expect(editor).toBeFocused();
        await expect(editor).toHaveValue(name === '新项目开发' ? '分支主题' : '子主题');
        await checkConnection(target, host.locator('.mindmap-node.is-editing'));
        await editor.press('Escape');
        await expect(host.getByRole('tree')).toBeFocused();
        expect(await data(page)).toEqual(before);
        await expect(historyButton(page, '撤销')).toBeDisabled();
        await expect(historyButton(page, '重做')).toBeDisabled();
    }
    const leaf = node(page, '小范围试用');
    await leaf.click();
    await page.mouse.move(5, 5);
    await expect(leaf.locator('.mindmap-add')).toBeVisible();
    await page.locator('#mindmapReadonly').check();
    await expect(host.locator('.mindmap-add')).toHaveCount(0);
});

/** Measure the painted endpoints, including any CSS translation on the SVG path. */
async function checkConnection(parent: Locator, child: Locator, directlyAbove = false) {
    const parentId = await parent.getAttribute('data-id');
    await expect.poll(() => child.evaluate((element, {id, above}) => {
        const stage = element.closest('.mindmap-stage')!;
        const owner = stage.querySelector(`.mindmap-node[data-id="${id}"]`)!.getBoundingClientRect();
        const box = element.getBoundingClientRect();
        const edge = stage.querySelector<SVGPathElement>(element.classList.contains('mindmap-draft') ? '.mindmap-drop-edge' : `.mindmap-edge[data-id="${element.getAttribute('data-id')}"]`)!;
        const matrix = edge.getScreenCTM()!;
        const start = edge.getPointAtLength(0).matrixTransform(matrix);
        const end = edge.getPointAtLength(edge.getTotalLength()).matrixTransform(matrix);
        if (above || (box.left < owner.right && box.right > owner.left)) {
            const joint = (owner.left * box.width + box.left * owner.width + owner.width * box.width) / (owner.width + box.width);
            const upward = above || box.top < owner.top;
            return Math.max(
                Math.abs(start.x - joint), Math.abs(start.y - (upward ? owner.top : owner.bottom)),
                Math.abs(end.x - joint), Math.abs(end.y - (upward ? box.bottom : box.top)),
            );
        }
        const left = box.right < owner.left;
        return Math.max(
            Math.abs(start.x - (left ? owner.left : owner.right)),
            Math.abs(start.y - (owner.top + owner.height / 2)),
            Math.abs(end.x - (left ? box.right : box.left)),
            Math.abs(end.y - (box.top + box.height / 2)),
        );
    }, {id: parentId, above: directlyAbove})).toBeLessThan(1.5);
}

test('moves branches with Alt and arrows in visual order on both sides and keeps the whole branch connected', async ({page}) => {
    await page.emulateMedia({reducedMotion: 'no-preference'});
    await page.setViewportSize({width: 1440, height: 1000});
    const host = page.locator('#mindmapHost');
    await host.scrollIntoViewIfNeeded();
    const before = await data(page);
    const root = node(page, '新项目开发');
    const source = node(page, '测试发布');
    const sibling = node(page, '功能开发');
    const child = node(page, '回归测试');
    const left = node(page, '需求分析');
    const other = node(page, '产品设计');
    const tree = host.getByRole('tree');
    await source.click();
    const moved = await source.evaluateHandle((element) => {
        const changes: string[] = [];
        const observer = new MutationObserver(() => {
            if (element.style.translate) {
                changes.push(element.style.translate);
                observer.disconnect();
            }
        });
        observer.observe(element, {attributes: true, attributeFilter: ['style']});
        return changes;
    });
    await page.keyboard.press('Alt+ArrowUp');
    await expect.poll(async () => (await center(source)).y - (await center(sibling)).y).toBeLessThan(0);
    expect(await moved.jsonValue()).toHaveLength(1);
    await moved.dispose();
    await checkConnection(root, source);
    await checkConnection(source, child);
    await page.keyboard.press('Alt+ArrowDown');
    await page.keyboard.press('Alt+ArrowRight');
    await expect(source).toHaveAttribute('data-depth', '2');
    await expect(source).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => source.evaluate(el => el.style.translate)).toBe('');
    await checkConnection(sibling, source);
    await checkConnection(source, child);
    await page.keyboard.press('Alt+ArrowLeft');
    await expect(source).toHaveAttribute('data-depth', '1');
    await expect(source).toHaveAttribute('data-side', 'right');
    await checkConnection(root, source);
    await left.click();
    await page.keyboard.press('Alt+ArrowLeft');
    await expect(left).toHaveAttribute('data-depth', '2');
    await checkConnection(other, left);
    await page.keyboard.press('Alt+ArrowRight');
    await expect(left).toHaveAttribute('data-depth', '1');
    await expect(left).toHaveAttribute('data-side', 'left');
    await expect(left).toHaveAttribute('aria-selected', 'true');
    await expect(tree).toBeFocused();
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 6 次');
    expect(await data(page)).toEqual(before);
});

test('slides a sibling subtree into its final position before committing the order once', async ({page, browserName}) => {
    await page.emulateMedia({reducedMotion: 'no-preference'});
    await page.setViewportSize({width: 1440, height: 1000});
    const host = page.locator('#mindmapHost');
    await host.scrollIntoViewIfNeeded();
    const source = node(page, '测试发布');
    const sibling = node(page, '功能开发');
    const child = node(page, '拖拽排序');
    const other = node(page, '后续迭代');
    const start = await center(source);
    const original = await center(sibling);
    const originalChild = await center(child);
    const fixed = await center(other);
    const branchColor = (locator: Locator) => locator.evaluate(el => getComputedStyle(el).getPropertyValue('--mindmap-color'));
    const colors = await Promise.all([source, sibling, child].map(branchColor));
    const before = await data(page);
    const shift = 3 * ((await center(node(page, '小范围试用'))).y - (await center(node(page, '回归测试'))).y);
    const frames = await sibling.evaluateHandle((element) => {
        const positions: number[] = [];
        let frame = 0;
        const sample = () => {
            positions.push(element.getBoundingClientRect().top);
            frame = requestAnimationFrame(sample);
        };
        sample();
        document.addEventListener('mouseup', () => cancelAnimationFrame(frame), {once: true});
        return positions;
    });
    await startDrag(page, source, {x: start.x + 44, y: original.y - 140});
    await expect(host.locator('.mindmap-drop')).toBeVisible();
    await expect.poll(async () => (await center(sibling)).y).toBeCloseTo(original.y + shift, 0);
    const sample = await frames.jsonValue();
    expect(sample.some(top => top > sample[0] + 1 && top < sample[0] + shift - 1)).toBe(true);
    const preview = await center(sibling);
    const slot = await center(host.locator('.mindmap-drop'));
    expect((await center(child)).y).toBeCloseTo(originalChild.y + shift, 0);
    expect(await center(other)).toEqual(fixed);
    await checkConnection(node(page, '新项目开发'), sibling);
    await checkConnection(sibling, child);
    expect(await data(page)).toEqual(before);
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
    if (browserName === 'chromium') {
        await host.screenshot({path: 'test-results/mindmap-evidence/reorder.png'});
    }
    await page.mouse.up();
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    await expect.poll(async () => (await center(source)).y).toBeCloseTo(slot.y, 0);
    expect((await center(source)).x).toBeCloseTo(slot.x, 0);
    await checkConnection(node(page, '新项目开发'), source);
    expect((await center(sibling)).y).toBeCloseTo(preview.y, 0);
    expect(await Promise.all([source, sibling, child].map(branchColor))).toEqual(colors);
    expect((await data(page)).children!.slice(2).map(item => item.text)).toEqual(['测试发布', '功能开发', '后续迭代']);
});

test('pans under a stationary drag, keeps the branch attached and drops beyond the original view', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await host.evaluate((element) => {
        element.style.height = '360px';
        (window as Demo).mindmapDemo.setData({
            text: 'Root',
            children: Array.from({length: 19}, (_, index) => ({id: String(index), text: `Task ${index}`, side: 'right'})),
        });
        (window as Demo).mindmapDemo.setZoom(1.2);
    });
    const root = node(page, 'Root');
    const source = node(page, 'Task 9');
    const last = node(page, 'Task 18');
    await expect(source).toBeInViewport();
    await expect(last).not.toBeInViewport();
    const frame = (await host.getByRole('tree').boundingBox())!;
    const point = {x: frame.x + frame.width - 90, y: frame.y + frame.height - 5};
    const origin = await center(root);
    const before = await data(page);
    await startDrag(page, source, point);
    await expect.poll(async () => (await center(root)).y).toBeLessThan(origin.y - 75);
    const position = await center(source);
    expect(Math.abs(position.y - point.y)).toBeLessThan(2);
    expect(Math.abs(position.x - point.x)).toBeLessThan(2);
    await checkConnection(root, source);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect.poll(() => center(root)).toEqual(origin);
    expect(await data(page)).toEqual(before);

    await startDrag(page, source, point);
    await expect.poll(async () => (await center(last)).y).toBeLessThan(point.y - 85);
    await page.mouse.move(point.x, point.y - 60);
    await expect(host.locator('.mindmap-drop')).toBeVisible();
    expect(await data(page)).toEqual(before);
    await page.mouse.up();
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    expect((await data(page)).children!.at(-1)!.id).toBe('9');
    await expect(source).toBeInViewport();
    await page.keyboard.press('Control+z');
    expect(await data(page)).toEqual(before);
});

test('keeps the parent edge attached while reordering a branch and restores it on cancellation', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 1000});
    const host = page.locator('#mindmapHost');
    await host.scrollIntoViewIfNeeded();
    const root = node(page, '新项目开发');
    const branch = node(page, '测试发布');
    const child = node(page, '回归测试');
    const start = await center(branch);
    const above = await center(node(page, '功能开发'));
    const before = await data(page);
    await startDrag(page, branch, {x: start.x + 44, y: above.y - 140});
    await expect(branch).toHaveClass(/is-dragging/);
    await expect.poll(async () => (await center(node(page, '功能开发'))).y).toBeGreaterThan(above.y + 100);
    await checkConnection(root, branch);
    await checkConnection(branch, child);
    const origin = await center(root);
    await page.mouse.move(origin.x, origin.y - 160, {steps: 5});
    await checkConnection(root, branch, true);
    await checkConnection(branch, child);
    await page.mouse.move(start.x + 88, start.y + 36, {steps: 5});
    await checkConnection(root, branch);
    await checkConnection(branch, child);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(branch).not.toHaveClass(/is-dragging/);
    expect(await center(branch)).toEqual(start);
    expect(await center(node(page, '功能开发'))).toEqual(above);
    await checkConnection(root, branch);
    await page.evaluate(() => {
        (window as Demo).mindmapDemo.render({beforeChange: () => false});
    });
    await startDrag(page, branch, {x: start.x, y: above.y - 140});
    await expect(branch).toHaveClass(/is-dragging/);
    await checkConnection(root, branch);
    await page.mouse.up();
    await expect(branch).not.toHaveClass(/is-dragging/);
    expect(await center(branch)).toEqual(start);
    expect(await center(node(page, '功能开发'))).toEqual(above);
    await checkConnection(root, branch);
    expect(await data(page)).toEqual(before);
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
});

for (const zoom of [0.2, 1, 4]) {
    test(`moves the same four nodes across branches exactly once at ${zoom * 100}%`, async ({page}) => {
        if (zoom === 4) {
            await page.setViewportSize({width: 2800, height: 1200});
            await page.locator('#mindmapHost').evaluate((element) => {
                Object.assign(element.style, {position: 'fixed', inset: '80px 30px 30px', height: 'auto', zIndex: '100'});
            });
        }
        const map = page.locator('#mindmapHost');
        await page.evaluate(value => (window as Demo).mindmapDemo.setZoom(value), zoom);
        await expect(map.locator('.mindmap-percent')).toHaveText(`${zoom * 100}%`);
        const before = await data(page);
        const board = before.children![0].children![0];
        const source = node(page, '任务看板');
        const target = node(page, '功能开发');
        await startDrag(page, source, target);
        await expect(target).toHaveClass(/is-target/);
        await checkConnection(node(page, '产品设计'), source);
        await checkConnection(source, node(page, '待办'));
        expect(await data(page)).toEqual(before);
        await page.mouse.up();
        await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
        await expect(source).toHaveAttribute('data-side', 'right');
        await checkConnection(target, source);
        const after = await data(page);
        expect(after.children![0].children).toHaveLength(1);
        expect(after.children![2].children).toHaveLength(4);
        expect(after.children![2].children![3]).toEqual(board);
        await expect(map.locator('.mindmap-edge')).toHaveCount(20);
        await expect(map.locator('.is-dragging, .is-target, .mindmap-editor')).toHaveCount(0);
        if (zoom === 1) {
            const overview = (await map.locator('.mindmap-minimap').boundingBox())!;
            for (const item of await map.locator('.mindmap-node').all()) {
                const box = (await item.boundingBox())!;
                expect(box.y + box.height <= overview.y || box.x >= overview.x + overview.width || box.x + box.width <= overview.x).toBe(true);
            }
        }
    });
}

test('round trips persisted expansion but does not save readonly browsing', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const expand = page.getByRole('button', {name: '展开 后续迭代'});
    const save = page.getByRole('button', {name: '保存快照'});
    const load = page.getByRole('button', {name: '载入快照'});
    await page.getByLabel('只读', {exact: true}).check();
    await expand.click();
    await expect(host.locator('.mindmap-node')).toHaveCount(23);
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
    await save.click();
    await load.click();
    await expect(host.locator('.mindmap-node')).toHaveCount(21);
    await page.getByLabel('只读', {exact: true}).uncheck();
    await expand.click();
    await save.click();
    await page.getByRole('button', {name: '折叠 后续迭代'}).click();
    await expect(host.locator('.mindmap-node')).toHaveCount(21);
    await load.click();
    await expect(host.locator('.mindmap-node')).toHaveCount(23);
    await expect(node(page, '日历视图')).toBeVisible();
});

test('cancels the trailing placeholder and undoes creation and the initial title together', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const editor = host.getByRole('textbox');
    const branch = node(page, '后续迭代');
    const original = await data(page);
    await branch.click();
    await page.keyboard.press('Tab');
    await editor.fill('用户反馈');
    await editor.press('Enter');
    await expect(editor).toHaveValue('子主题');
    await editor.press('Escape');
    await expect(host.locator('.mindmap-editor')).toHaveCount(0);
    await expect(node(page, '用户反馈')).toHaveAttribute('aria-selected', 'true');
    await expect(node(page, '子主题')).toHaveCount(0);
    const added = await data(page);
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(original);
    await expect(branch).toHaveAttribute('aria-expanded', 'false');
    await expect(branch).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Tab');
    await editor.press('Escape');
    await page.keyboard.press('ControlOrMeta+Shift+z');
    expect(await data(page)).toEqual(added);
    await expect(node(page, '用户反馈')).toHaveAttribute('aria-selected', 'true');
});

test('continues entry across siblings and children and stops on a normal rename', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const editor = host.getByRole('textbox');
    await node(page, '需求分析').click();
    await page.keyboard.press('Enter');
    await editor.fill('范围');
    await editor.press('Enter');
    await expect(editor).toHaveValue('分支主题');
    await expect(editor).toBeFocused();
    await page.keyboard.type('Plan');
    await editor.press('Tab');
    await expect(editor).toHaveValue('子主题');
    await expect(editor).toBeFocused();
    await editor.fill('排期');
    await editor.press('Meta+Enter');
    await expect(host.getByRole('tree')).toBeFocused();
    await expect(node(page, '排期')).toHaveAttribute('aria-selected', 'true');
    expect((await data(page)).children!.slice(2, 4)).toMatchObject([
        {text: '范围', side: 'left'}, {text: 'Plan', side: 'left', children: [{text: '排期'}]},
    ]);
    await node(page, '排期').click();
    await editor.fill('里程碑');
    await editor.press('Enter');
    await expect(editor).toHaveCount(0);
    await expect(node(page, '里程碑')).toHaveAttribute('aria-selected', 'true');
});

test('edits with the keyboard, preserves focus, and isolates custom controls', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    await node(page, '新项目开发').click();
    await page.keyboard.press('ArrowLeft');
    await expect(node(page, '产品设计')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Tab');
    const editor = host.getByRole('textbox');
    await expect(editor).toBeFocused();
    expect(await editor.evaluate((input: HTMLTextAreaElement) => input.value.length === input.selectionEnd && input.selectionStart === 0)).toBe(true);
    await editor.fill('优化看板');
    await editor.press('Control+Enter');
    await expect(tree).toBeFocused();
    await expect(node(page, '优化看板')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 2 次');
    await page.keyboard.press('Delete');
    await expect(node(page, '优化看板')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Tab');
    await expect(tree).not.toBeFocused();
    const custom = page.locator('#mindmapCustom');
    await custom.getByRole('button', {name: '进行中'}).click();
    await expect(custom.getByRole('button', {name: '已完成'})).toHaveCount(2);
    await expect(custom.locator('.is-selected')).toHaveCount(0);
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 3 次');
});

test('cancels protected drops, subtrees, Escape and blur; recovers before destroying in a drag', async ({page}) => {
    const source = node(page, '任务看板');
    const target = node(page, '功能开发');
    const before = await data(page);
    for (const invalid of ['进行中', '产品设计', '任务看板']) {
        await startDrag(page, source, node(page, invalid));
        await page.mouse.up();
        expect(await data(page)).toEqual(before);
    }
    await startDrag(page, source, target);
    await expect(target).toHaveClass(/is-target/);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    expect(await data(page)).toEqual(before);
    await startDrag(page, source, target);
    await expect(target).toHaveClass(/is-target/);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.mouse.up();
    expect(await data(page)).toEqual(before);
    await startDrag(page, source, target);
    await expect(target).toHaveClass(/is-target/);
    await page.evaluate(() => (window as Demo).mindmapDemo.destroy());
    await page.mouse.up();
    await expect(page.locator('#mindmapHost')).toBeEmpty();
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
});

test('temporarily opens folded branches on hover, restores them on exit or Escape and keeps the source under the pointer', async ({page, browserName}) => {
    const host = page.locator('#mindmapHost');
    const target = node(page, '后续迭代');
    const child = node(page, '日历视图');
    const source = node(page, '回归测试');
    const root = node(page, '新项目开发');
    const before = await data(page);
    const point = await center(target);
    await startDrag(page, source, point);
    await expect(child).toBeVisible();
    await expect(target).toHaveAttribute('aria-expanded', 'true');
    await expect(source).toHaveClass(/is-dragging/);
    expect(Math.abs((await center(source)).y - point.y)).toBeLessThan(2);
    await checkConnection(node(page, '测试发布'), source);
    expect(await data(page)).toEqual(before);
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
    if (browserName === 'chromium') {
        await host.screenshot({path: 'test-results/mindmap-evidence/hover.png'});
    }
    const away = await center(root);
    await page.mouse.move(away.x, away.y);
    await expect(child).toHaveCount(0);
    await page.mouse.move(point.x, point.y);
    await expect(child).toBeVisible();
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(child).toHaveCount(0);
    await expect(target).toHaveAttribute('aria-expanded', 'false');
    await expect(host.locator('.is-dragging, .is-target')).toHaveCount(0);
    expect(await data(page)).toEqual(before);
    expect(await page.evaluate(() => (window as Demo).mindmapDemo.canUndo())).toBe(false);
});

test('reveals nested targets through the gaps and undoes their expansion with the insertion', async ({page}) => {
    await page.evaluate(() => (window as Demo).mindmapDemo.setData({id: 'r', text: 'Root', children: [
        {id: 'a', text: 'A', side: 'left'},
        {id: 'b', text: 'B', side: 'right', collapsed: true, children: [
            {id: 'c', text: 'C', collapsed: true, children: [{id: 'd', text: 'D'}]},
        ]},
    ]}));
    const source = node(page, 'A');
    const b = node(page, 'B');
    const c = node(page, 'C');
    const d = node(page, 'D');
    const before = await data(page);
    await startDrag(page, source, b);
    await expect(c).toBeVisible();
    const middle = await center(c);
    await page.mouse.move(middle.x, middle.y, {steps: 8});
    await expect(d).toBeVisible();
    const point = await rim(d, 'top');
    await page.mouse.move(point.x, point.y, {steps: 8});
    await expect(page.locator('#mindmapHost .mindmap-drop-edge')).toHaveAttribute('d', /^M/);
    expect(await data(page)).toEqual(before);
    await page.mouse.up();
    const result = await data(page);
    expect(result.children![0].collapsed).toBe(false);
    const parent = result.children![0].children![0];
    expect(parent.collapsed).toBe(false);
    expect(parent.children!.map(child => child.id)).toEqual(['a', 'd']);
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(c).toHaveCount(0);
    expect(await data(page)).toEqual(before);
    await page.keyboard.press('ControlOrMeta+Shift+z');
    await expect(d).toBeVisible();
    expect(await data(page)).toEqual(result);
});

test('inserts at the top or bottom of a node across branches with a live, stable preview', async ({page, browserName}) => {
    await page.setViewportSize({width: 1440, height: 1000});
    await page.emulateMedia({reducedMotion: 'no-preference'});
    const host = page.locator('#mindmapHost');
    await host.scrollIntoViewIfNeeded();
    const from = node(page, '产品设计');
    const source = node(page, '任务详情页');
    const parent = node(page, '功能开发');
    const target = node(page, '按负责人筛选');
    const marker = host.locator('.mindmap-drop');
    const guide = host.locator('.mindmap-drop-edge');
    const original = await data(page);
    for (const edge of ['top', 'bottom'] as const) {
        const point = await rim(target, edge);
        await startDrag(page, source, point);
        await expect(marker).toBeVisible();
        await expect(guide).toHaveAttribute('d', /^M/);
        await expect(host.locator('.is-target')).toHaveCount(0);
        const slot = await center(marker);
        await expect.poll(async () => ((await center(target)).y - slot.y) * (edge === 'top' ? 1 : -1)).toBeGreaterThan(30);
        await checkConnection(from, source);
        await checkConnection(parent, target);
        await checkConnection(node(page, '新项目开发'), parent);
        await page.mouse.move(slot.x + 1, slot.y);
        await expect(marker).toBeVisible();
        expect(await center(marker)).toEqual(slot);
        expect(await data(page)).toEqual(original);
        if (browserName === 'chromium' && edge === 'top') {
            await host.screenshot({path: 'test-results/mindmap-evidence/insert.png'});
        }
        await page.mouse.up();
        await expect(guide).not.toHaveAttribute('d');
        const children = (await data(page)).children![2].children!.map(n => n.text);
        expect(children.indexOf('任务详情页')).toBe(edge === 'top' ? 1 : 2);
        await expect.poll(async () => (await center(source)).y).toBeCloseTo(slot.y, 0);
        await expect.poll(async () => (await center(source)).x).toBeCloseTo(slot.x, 0);
        await checkConnection(parent, source);
        await page.keyboard.press('ControlOrMeta+z');
        expect(await data(page)).toEqual(original);
    }
});

test('inserts a mixed selection before a left-side sibling in one guarded edit', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const one = node(page, '回归测试');
    const two = node(page, '拖拽排序');
    const target = node(page, '确定首版范围');
    const parent = node(page, '需求分析');
    const before = await data(page);
    await one.click();
    await two.click({modifiers: ['ControlOrMeta']});
    await page.evaluate(() => (window as Demo).mindmapDemo.setZoom(0.8));
    for (const cancel of [true, false]) {
        await startDrag(page, two, await rim(target, 'top'));
        await expect(host.locator('.mindmap-drop-edge')).toHaveAttribute('d', /^M/);
        await expect(host.locator('.mindmap-node.is-dragging')).toHaveCount(2);
        if (cancel) {
            await page.keyboard.press('Escape');
        }
        await page.mouse.up();
        await expect(host.locator('.mindmap-drop')).toBeHidden();
        if (cancel) {
            expect(await data(page)).toEqual(before);
            await expect(page.locator('#mindmapStatus')).toBeEmpty();
        }
    }
    expect((await data(page)).children![1].children!.map(n => n.text)).toEqual(['访谈团队成员', '拖拽排序', '回归测试', '确定首版范围']);
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    await checkConnection(parent, one);
    await checkConnection(parent, two);
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
});

test('sorts siblings on the background, switches sides and expands a drop target', async ({page}) => {
    const first = node(page, '待办');
    const original = await center(first);
    const next = node(page, '进行中');
    const last = await center(node(page, '已完成'));
    await startDrag(page, first, {x: last.x + 30, y: last.y + 26});
    await expect(first).toHaveClass(/is-dragging/);
    await checkConnection(node(page, '任务看板'), first);
    expect((await center(next)).y).toBeCloseTo(original.y, 0);
    expect((await center(page.locator('#mindmapHost .mindmap-drop'))).y).toBeCloseTo(last.y, 0);
    await checkConnection(node(page, '任务看板'), next);
    await page.mouse.move(original.x, original.y);
    await expect(next).toHaveClass(/is-target/);
    await page.mouse.move(last.x, last.y);
    await expect(page.locator('#mindmapHost .mindmap-drop')).toBeVisible();
    await expect(page.locator('#mindmapHost .is-target')).toHaveCount(0);
    await page.mouse.up();
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    expect((await data(page)).children![0].children![0].children?.map(child => child.text)).toEqual(['进行中', '已完成', '待办']);
    const right = await center(node(page, '功能开发'));
    const left = await center(node(page, '产品设计'));
    await startDrag(page, node(page, '需求分析'), {x: right.x - 25, y: right.y - 74});
    await expect(node(page, '需求分析')).toHaveClass(/is-dragging/);
    await checkConnection(node(page, '新项目开发'), node(page, '需求分析'));
    const leftPreview = await center(node(page, '产品设计'));
    const rightPreview = await center(node(page, '功能开发'));
    expect(leftPreview.y).toBeGreaterThan(left.y);
    expect(rightPreview.y).toBeGreaterThan(right.y);
    const slot = await center(page.locator('#mindmapHost .mindmap-drop'));
    await page.mouse.up();
    await expect(node(page, '需求分析')).toHaveAttribute('data-side', 'right');
    expect((await center(node(page, '需求分析'))).y).toBeCloseTo(slot.y, 0);
    expect((await center(node(page, '需求分析'))).x).toBeCloseTo(slot.x, 0);
    expect((await center(node(page, '产品设计'))).y).toBeCloseTo(leftPreview.y, 0);
    expect((await center(node(page, '功能开发'))).y).toBeCloseTo(rightPreview.y, 0);
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 2 次');
    await startDrag(page, node(page, '任务详情页'), node(page, '后续迭代'));
    await page.mouse.up();
    await expect(node(page, '后续迭代')).toHaveAttribute('aria-expanded', 'true');
    await expect(node(page, '任务详情页')).toHaveAttribute('data-side', 'right');
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 3 次');
});

test('commits the visible slot when a displaced descendant slides under a stationary pointer', async ({page}) => {
    const source = node(page, '后续迭代');
    const start = await center(source);
    const sibling = await center(node(page, '功能开发'));
    const child = node(page, '拖拽排序');
    const point = {x: (await center(child)).x, y: sibling.y - 3};
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(point.x, point.y);
    const marker = page.locator('#mindmapHost .mindmap-drop');
    await expect(marker).toBeVisible();
    const slot = await center(marker);
    const shifted = (await child.boundingBox())!;
    expect(point.y).toBeGreaterThan(shifted.y);
    expect(point.y).toBeLessThan(shifted.y + shifted.height);
    await page.mouse.up();
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    expect((await data(page)).children![2].id).toBe('backlog');
    expect((await center(source)).y).toBeCloseTo(slot.y, 0);
});

test('switches mindmap themes in place with connected branches and a matching overview', async ({page, browserName}) => {
    await page.setViewportSize({width: 1440, height: 1000});
    const custom = page.getByLabel('自定义暖橙主题');
    const host = page.locator('#mindmapHost');
    const canvas = host.locator('.mindmap');
    const root = node(page, '新项目开发');
    const branch = node(page, '产品设计');
    const child = node(page, '任务看板');
    const initial = await data(page);
    const initialStyle = await canvas.evaluate(el => getComputedStyle(el).backgroundColor);
    const styles = new Set<string>();
    const themes = {ink: '水墨', forest: '森林', candy: '糖果', midnight: '午夜', custom: null, default: '默认主题'};
    for (const [theme, label] of Object.entries(themes)) {
        if (label === null) {
            await custom.check();
        } else {
            await mapAction(page, '主题', label);
            await expect(custom).not.toBeChecked();
        }
        await expect(canvas).toHaveAttribute('data-mindmap-theme', theme === 'custom' ? 'forest' : theme);
        await checkConnection(root, branch);
        await checkConnection(branch, child);
        const color = await branch.evaluate(el => el.style.getPropertyValue('--mindmap-color'));
        expect(await child.evaluate(el => el.style.getPropertyValue('--mindmap-color'))).toBe(color);
        await expect(host.locator(`.mindmap-minimap path[fill="${color}"]`)).toHaveCount(1);
        await expect(host.locator(`.mindmap-edge[stroke="${color}"]`).first()).toBeAttached();
        styles.add(await canvas.evaluate(el => getComputedStyle(el).backgroundColor));
        if (browserName === 'chromium' && theme !== 'default') {
            const [background, ...strokes] = await canvas.evaluate(el => [
                getComputedStyle(el).backgroundColor,
                ...Array.from(el.querySelectorAll('.mindmap-edge[data-depth="1"]'), edge => getComputedStyle(edge).stroke),
            ].map(value => value.match(/\d+/g)!.map(Number)));
            for (const stroke of strokes) {
                expect(contrastRatio(stroke, background), `${theme} branch ${stroke}`).toBeGreaterThanOrEqual(3);
            }
            await host.screenshot({path: `test-results/mindmap-evidence/theme-${theme}.png`});
            const result = await new AxeBuilder({page}).include('#mindmapHost').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
            expect(result.violations.map(({id, nodes}) => ({theme, id, issue: nodes[0].failureSummary}))).toEqual([]);
        }
    }
    expect(styles.size).toBe(6);
    await expect(canvas).toHaveCSS('background-color', initialStyle);
    await expect(branch).toHaveCSS('border-top-width', '2px');
    await expect(child).toHaveCSS('box-shadow', 'none');
    expect(await data(page)).toEqual(initial);
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
});

test('keeps the themed editor aligned and the draft, selection and viewport intact', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const branch = node(page, '产品设计');
    const editor = host.locator('.mindmap-editor');
    await mapAction(page, '显示设置', '紧凑', 'menuitemradio');
    await host.getByRole('button', {name: '放大'}).click();
    await branch.dblclick();
    const view = await host.locator('.mindmap-stage').getAttribute('style');
    await editor.fill('修改中');
    await page.evaluate(() => (window as Demo).mindmapDemo.render({theme: {
        base: 'midnight', branch: {padding: '10px 16px', borderWidth: 4, borderRadius: 12, fontSize: 18},
        branchWidth: 6, lineWidth: 2.5,
    }}));
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('修改中');
    await expect(branch).toHaveAttribute('aria-selected', 'true');
    await expect(host.locator('.mindmap-stage')).toHaveAttribute('style', view!);
    await expect(node(page, '待办')).toHaveCSS('padding-left', '6px');
    await expect(branch).toHaveCSS('border-left-width', '4px');
    await expect(host.locator('.mindmap-edge[data-depth="1"]').first()).toHaveCSS('stroke-width', '6px');
    await expect(host.locator('.mindmap-edge[data-depth="2"]').first()).toHaveCSS('stroke-width', '2.5px');
    await checkConnection(node(page, '新项目开发'), branch);
    await checkConnection(branch, node(page, '任务看板'));
    await expect.poll(() => branch.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const draft = el.querySelector('.mindmap-edit-box')!.getBoundingClientRect();
        return Math.max(...(['left', 'right', 'top', 'bottom'] as const).map(key => Math.abs(box[key] - draft[key])));
    })).toBeLessThan(1.5);
    await editor.press('Enter');
    await mapAction(page, '主题', '森林');
    await expect(node(page, '修改中')).toHaveAttribute('aria-selected', 'true');
    await historyButton(page, '撤销').click();
    await expect(branch).toBeVisible();
    await expect(host.locator('.mindmap-percent')).toHaveText('120%');
});

test('switches layout direction, reorders across saved sides and restores the original directions', async ({page}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    const host = page.locator('#mindmapHost');
    const root = node(page, '新项目开发');
    const feature = node(page, '功能开发');
    const analysis = node(page, '需求分析');
    const original = await data(page);
    await expect(analysis).toHaveAttribute('data-side', 'left');
    await expect(feature).toHaveAttribute('data-side', 'right');
    for (const side of ['left', 'right']) {
        await mapAction(page, '布局', side === 'left' ? '左侧' : '右侧');
        await expect(host.locator(`.mindmap-node[data-side="${side}"]`)).toHaveCount(20);
        await page.evaluate(() => (window as Demo).mindmapDemo.fit());
        await expect.poll(() => fitsCanvas(host)).toBe(true);
        const x = (await center(root)).x;
        expect(((await center(feature)).x - x) * (side === 'left' ? -1 : 1)).toBeGreaterThan(0);
        expect((await center(feature)).y).toBeGreaterThan((await center(analysis)).y);
        await checkConnection(root, feature);
        await checkConnection(root, analysis);
        expect(await data(page)).toEqual(original);
    }
    await root.click({button: 'right'});
    await expect(page.getByText('自动平衡左右分支', {exact: true})).toHaveCount(0);
    await page.keyboard.press('Escape');
    await startDrag(page, analysis, await rim(feature, 'bottom'));
    await expect(host.locator('.mindmap-drop')).toBeVisible();
    await page.mouse.up();
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    expect((await data(page)).children!.slice(1, 3)).toEqual([original.children![2], original.children![1]]);
    await mapAction(page, '布局', '双侧自动');
    await expect(analysis).toHaveAttribute('data-side', 'left');
    await expect(feature).toHaveAttribute('data-side', 'right');
    await historyButton(page, '撤销').click();
    expect(await data(page)).toEqual(original);
});

test('anchors the active selection throughout reflow after zoom and pan, including readonly expansion', async ({page}) => {
    await page.emulateMedia({reducedMotion: 'no-preference'});
    const host = page.locator('#mindmapHost');
    const original = await data(page);
    const active = node(page, '功能开发');
    await node(page, '需求分析').click();
    await active.click({modifiers: ['ControlOrMeta']});
    await host.getByRole('button', {name: '放大'}).click();
    await host.getByRole('tree').dispatchEvent('wheel', {deltaX: 30, deltaY: 18, deltaMode: 0, cancelable: true});
    await expect(active).toHaveAttribute('aria-selected', 'true');
    const drift = await active.evaluate(async (el) => {
        const map = (window as Demo).mindmapDemo;
        const stage = el.closest('.mindmap-stage')!;
        const center = () => {
            const box = el.getBoundingClientRect();
            return [box.x + box.width / 2, box.y + box.height / 2];
        };
        const [x, y] = center();
        let error = 0;
        for (const run of [
            () => map.render({density: 'compact'}),
            () => map.render({layout: 'left'}),
            () => map.render({hSpace: 80, vSpace: 12, readonly: true}),
            () => map.toggleNode('backlog', false),
            () => map.render({layout: 'both', animation: false}),
            () => map.collapseAll(),
            () => map.render({readonly: false, animation: true}),
        ]) {
            run();
            for (let i = 0; i < 60; i++) {
                await new Promise(requestAnimationFrame);
                const [nextX, nextY] = center();
                error = Math.max(error, Math.abs(x - nextX), Math.abs(y - nextY));
                if (i && !stage.querySelector('.mindmap-node[style*="translate:"]')) {
                    break;
                }
            }
        }
        return error;
    });
    expect(drift).toBeLessThan(1);
    await expect(host.locator('.mindmap-percent')).toHaveText('120%');
    await expect(host.locator('.mindmap-node.is-selected')).toHaveCount(2);
    await expect(host.getByRole('treeitem')).toHaveCount(21);
    await checkConnection(node(page, '新项目开发'), active);
    expect(await data(page)).toEqual(original);
});

test('anchors the surviving ancestor and centers a single-sided document when nothing is selected', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const root = node(page, '新项目开发');
    const branch = node(page, '功能开发');
    await node(page, '分配任务时').click();
    const before = await center(branch);
    await page.evaluate(() => (window as Demo).mindmapDemo.collapseAll());
    await expect(branch).toHaveAttribute('aria-selected', 'true');
    expect(await center(branch)).toEqual(before);
    await page.evaluate(() => {
        const map = (window as Demo).mindmapDemo;
        map.selectNode(null);
        map.render({layout: 'right'});
        map.setData(map.getData()!);
    });
    for (const side of ['right', 'left']) {
        await mapAction(page, '布局', side === 'left' ? '左侧' : '右侧');
        await expect(branch).toHaveAttribute('data-side', side);
        const middle = await host.evaluate((el) => {
            const boxes = [...el.querySelectorAll('.mindmap-node')].map(node => node.getBoundingClientRect());
            return (Math.min(...boxes.map(box => box.left)) + Math.max(...boxes.map(box => box.right))) / 2;
        });
        expect(middle).toBeCloseTo((await center(host)).x, 0);
    }
    await host.evaluate((el) => {
        el.style.width = '280px';
    });
    await mapAction(page, '布局', '右侧');
    await expect(root).toBeInViewport({ratio: 1});
    expect((await root.boundingBox())!.x).toBeGreaterThanOrEqual((await host.boundingBox())!.x + 23);
});

test('animates the measured layout and keeps moving edges attached, including on readonly folds', async ({page}) => {
    await page.emulateMedia({reducedMotion: 'no-preference'});
    const host = page.locator('#mindmapHost');
    const original = await data(page);
    const samples = await host.evaluate(async (element) => {
        const map = (window as Demo).mindmapDemo;
        // The last branch stays level when its own span grows. The first branch makes room.
        const branch = element.querySelector<HTMLElement>('.mindmap-node[data-depth="1"][data-side="right"]')!;
        const edge = element.querySelector<SVGPathElement>(`.mindmap-edge[data-id="${branch.dataset.id}"]`)!;
        const transition = async (run: () => void) => {
            let frames = 0;
            let maxError = 0;
            let copies = 0;
            let inert = true;
            run();
            for (let i = 0; i < 60; i++) {
                await new Promise(requestAnimationFrame);
                const layer = element.querySelector<HTMLElement>('.mindmap-leaving');
                if (layer) {
                    copies = layer.querySelectorAll('.mindmap-node').length;
                    inert &&= layer.inert && layer.getAttribute('aria-hidden') === 'true' && !layer.querySelector('[id], [data-id], [name], [role=treeitem]');
                }
                if (!branch.style.translate && !layer) {
                    break;
                }
                frames++;
                const box = branch.getBoundingClientRect();
                const end = edge.getPointAtLength(edge.getTotalLength()).matrixTransform(edge.getScreenCTM()!);
                maxError = Math.max(maxError, Math.abs(end.x - box.left), Math.abs(end.y - (box.top + box.bottom) / 2));
            }
            return {frames, maxError, copies, inert};
        };
        const spacing = await transition(() => map.render({density: 'compact', readonly: true}));
        const expand = await transition(() => map.toggleNode('backlog', false));
        const fold = await transition(() => map.toggleNode('backlog', true));
        const disabled = await transition(() => map.render({density: 'medium', animation: false}));
        return {spacing, expand, fold, disabled};
    });
    for (const sample of [samples.spacing, samples.expand, samples.fold]) {
        expect(sample.frames, JSON.stringify(samples)).toBeGreaterThan(0);
        expect(sample.maxError).toBeLessThan(1.5);
    }
    expect(samples.fold).toMatchObject({copies: 2, inert: true});
    expect(samples.disabled.frames).toBe(0);
    await expect(host.locator('.mindmap-leaving, [style*="translate:"]')).toHaveCount(0);
    await page.emulateMedia({reducedMotion: 'reduce'});
    const direct = await page.evaluate(async () => {
        (window as Demo).mindmapDemo.render({animation: true, layout: 'left'});
        await new Promise(requestAnimationFrame);
        return document.querySelectorAll('#mindmapHost .mindmap-node[style*="translate:"]').length;
    });
    expect(direct).toBe(0);
    expect(await data(page)).toEqual(original);
});

test('switches layout density without resetting edits, selection or zoom', async ({page}) => {
    const density = page.locator('#mindmapHost .mindmap');
    const host = page.locator('#mindmapHost');
    const branch = node(page, '功能开发');
    const child = node(page, '拖拽排序');
    await expect(density).toHaveAttribute('data-mindmap-density', 'medium');
    await host.getByRole('button', {name: '展开 后续迭代'}).click();
    await branch.click();
    await host.getByRole('button', {name: '放大'}).click();
    const before = await data(page);
    const overview = host.locator('.mindmap-minimap path[fill="none"]').first();
    const normal = await overview.getAttribute('d');
    for (const [mode, x, y, padding] of [
        ['compact', 36, 6, '3px 6px'],
        ['spacious', 68, 14, '7px 10px'],
        ['medium', 60, 8, '5px 9px'],
    ] as const) {
        await mapAction(page, '显示设置', {compact: '紧凑', medium: '中等', spacious: '宽松'}[mode], 'menuitemradio');
        await expect(density).toHaveAttribute('data-mindmap-density', mode);
        await expect(child).toHaveCSS('padding', padding);
        await checkConnection(branch, child);
        const [parent, first, second] = await Promise.all([branch, child, node(page, '按负责人筛选')].map(el => el.boundingBox()));
        expect(Math.abs(first!.x - parent!.x - parent!.width - x * 1.2)).toBeLessThan(1);
        expect(Math.abs(second!.y - first!.y - first!.height - y * 1.2)).toBeLessThan(1);
        expect((await overview.getAttribute('d')) === normal).toBe(mode === 'medium');
    }
    await expect(branch).toHaveAttribute('aria-selected', 'true');
    await expect(host.locator('.mindmap-percent')).toHaveText('120%');
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    expect(await data(page)).toEqual(before);
});

test('switches visible levels from the compact toolbar, including focused and readonly maps', async ({page, browserName}) => {
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    const more = host.getByRole('button', {name: '更多操作'});
    const popup = page.getByRole('menu', {name: '更多操作'});
    const select = async (name: string, count: number) => {
        await more.click();
        await expect(more).toHaveAttribute('aria-expanded', 'true');
        await popup.getByRole('menuitem', {name}).click();
        await expect(popup).toHaveCount(0);
        await expect(more).toHaveAttribute('aria-expanded', 'false');
        await expect(tree.getByRole('treeitem')).toHaveCount(count);
    };
    const before = await data(page);
    await more.click();
    await expect(popup).toBeVisible();
    await expect(popup.getByRole('menuitem')).toHaveCount(8);
    const menu = (await popup.boundingBox())!;
    expect(menu.y + menu.height).toBeLessThanOrEqual((await more.boundingBox())!.y + 1);
    if (browserName === 'chromium') {
        await host.screenshot({path: 'test-results/mindmap-evidence/levels.png', animations: 'disabled'});
    }
    await more.click();
    await expect(popup).toHaveCount(0);
    await select('展开到第 1 层', 6);
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(tree.getByRole('treeitem')).toHaveCount(21);
    expect(await data(page)).toEqual(before);
    await select('展开到第 2 层', 18);
    await expect(node(page, '任务看板')).toHaveAttribute('aria-expanded', 'false');
    await select('展开到第 3 层', 23);
    await checkConnection(node(page, '任务看板'), node(page, '进行中'));
    await node(page, '产品设计').click();
    await page.keyboard.press('Alt+Enter');
    await select('全部折叠', 3);
    await select('全部展开', 6);
    await page.keyboard.press('Escape');
    await expect(tree.getByRole('treeitem')).toHaveCount(23);
    await page.locator('#mindmapExample').selectOption('folded');
    await page.locator('#mindmapReadonly').check();
    const folded = await data(page);
    await select('展开到第 2 层', 100);
    await select('全部展开', 1000);
    await select('全部折叠', 10);
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
    expect(await data(page)).toEqual(folded);
});

test('fits hidden descendant counts on both sides and updates them when a branch changes', async ({page, browserName}) => {
    const host = page.locator('#mindmapHost');
    const badge = host.getByRole('button', {name: '展开 后续迭代'});
    await expect(badge).toHaveText('+2');
    await expect(badge).toHaveAccessibleDescription('已隐藏 2 个节点');
    await page.evaluate(() => (window as Demo).mindmapDemo.removeNode('calendar'));
    await expect(badge).toHaveText('+1');
    await page.evaluate(() => (window as Demo).mindmapDemo.undo());
    await expect(badge).toHaveText('+2');
    await page.locator('#mindmapExample').selectOption('folded');
    await host.evaluate((el) => {
        el.style.width = '432px';
        el.style.height = '410px';
    });
    await canvasAction(page, '适应画布');
    await expect.poll(() => fitsCanvas(host)).toBe(true);
    await expect(host.locator('.mindmap-toggle')).toHaveText(Array(9).fill('+110'));
    for (const side of ['left', 'right']) {
        const branch = host.locator(`.mindmap-node[data-side="${side}"]`).first();
        const box = (await branch.boundingBox())!;
        const pill = (await branch.locator('.mindmap-toggle').boundingBox())!;
        expect(side === 'left' ? pill.x + pill.width < box.x : pill.x > box.x + box.width).toBe(true);
    }
    if (browserName === 'chromium') {
        await host.screenshot({path: 'test-results/mindmap-evidence/counts.png', animations: 'disabled'});
    }
    await host.getByRole('button', {name: '展开 项目 1', exact: true}).click();
    await expect(host.locator('.mindmap-node')).toHaveCount(120);
});

test('stacks the minimap above the zoom toolbar and supports either control on its own', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const panel = host.locator('.mindmap-controls');
    const minimap = panel.locator('.mindmap-minimap');
    const toolbar = panel.getByRole('group', {name: '缩放'});
    const toolbarOption = page.getByLabel('工具栏', {exact: true});
    const buttons = toolbar.getByRole('button');
    const percent = buttons.nth(1);
    await expect(toolbar.getByRole('slider')).toHaveCount(0);
    await expect(buttons.first()).toHaveAccessibleName('缩小');
    await expect(percent).toHaveAccessibleName('恢复 100%');
    await expect(buttons.nth(2)).toHaveAccessibleName('放大');
    await expect(buttons).toHaveCount(4);
    await expect(buttons.last()).toHaveAccessibleName('更多操作');
    await canvasAction(page, '隐藏缩略图');
    await expect(minimap).toHaveCount(0);
    await canvasAction(page, '显示缩略图');
    await expect(minimap).toBeVisible();
    const panelWidth = (await panel.boundingBox())!.width;
    expect(panelWidth).toBeLessThanOrEqual(160);
    await buttons.first().click();
    await expect(percent).toHaveText('80%');
    for (const zoom of [4, 0.2]) {
        await page.evaluate(value => (window as Demo).mindmapDemo.setZoom(value), zoom);
        await expect(percent).toHaveText(`${zoom * 100}%`);
        expect((await panel.boundingBox())!.width).toBe(panelWidth);
    }
    await percent.click();
    await expect(percent).toHaveText('100%');
    for (const width of ['100%', '190px']) {
        await host.evaluate((el, value) => {
            el.style.width = value;
            el.style.height = '520px';
        }, width);
        const top = (await minimap.boundingBox())!;
        const bottom = (await toolbar.boundingBox())!;
        const lastLeaf = (await node(page, '确定首版范围').boundingBox())!;
        expect(lastLeaf.y + lastLeaf.height).toBeLessThanOrEqual(top.y);
        expect(top.x).toBeCloseTo(bottom.x, 0);
        expect(top.width).toBeCloseTo(bottom.width, 0);
        expect(top.y + top.height).toBeCloseTo(bottom.y, 0);
        expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    await toolbar.getByRole('button', {name: '放大'}).click();
    await canvasAction(page, '隐藏缩略图');
    await expect(minimap).toHaveCount(0);
    await expect(toolbar).toHaveCSS('border-top-width', '0px');
    await expect(percent).toHaveText('120%');
    await toolbarOption.uncheck();
    await expect(panel).toHaveCount(0);
    await page.evaluate(() => (window as Demo).mindmapDemo.setMinimap(true));
    await expect(minimap).toBeVisible();
    await expect(toolbar).toHaveCount(0);
    await toolbarOption.check();
    await expect(percent).toHaveText('120%');
});

test('fits measured visible nodes above or beside the controls, including the full 1000-node example', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const fits = () => fitsCanvas(host);
    await host.evaluate((el) => {
        el.style.width = '510px';
        el.style.height = '380px';
    });
    const branch = node(page, '后续迭代');
    await branch.click();
    await page.keyboard.press('Shift+Digit1');
    await expect.poll(fits).toBe(true);
    await expect(branch).toHaveAttribute('aria-selected', 'true');
    await expect(branch).toHaveAttribute('aria-expanded', 'false');
    await page.locator('#mindmapExample').selectOption('large');
    await expect(host.locator('.mindmap-node')).toHaveCount(1000);
    await page.locator('#mindmapReadonly').check();
    await canvasAction(page, '适应画布');
    await expect.poll(fits).toBe(true);
    const percent = parseFloat((await host.locator('.mindmap-percent').textContent())!);
    expect(percent).toBeGreaterThan(0);
    expect(percent).toBeLessThan(20);
    await expect(host.getByRole('button', {name: '缩小'})).toBeDisabled();
    expect(await page.evaluate(() => (window as Demo).mindmapDemo.fit())).toBe(false);
    await host.getByRole('button', {name: '放大'}).click();
    await expect.poll(fits).toBe(false);
    await canvasAction(page, '隐藏缩略图');
    await page.locator('#mindmapToolbar').uncheck();
    await page.evaluate(() => {
        const map = (window as Demo).mindmapDemo;
        map.setData({id: 'r', text: 'Root', children: [{text: 'One long branch'.repeat(8), side: 'right'}]});
        map.fit();
    });
    await expect.poll(fits).toBe(true);
    const layout = await host.locator('.mindmap-node').evaluateAll(els => els.map(el => el.getBoundingClientRect().toJSON()));
    expect((layout[0].left + layout[1].right) / 2).toBeCloseTo((await center(host)).x, 0);
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
});

test('continuously fits changed content, controls and container dimensions after a hidden start', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const enabled = () => page.evaluate(() => (window as Demo).mindmapDemo.isAutoFit());
    const fits = () => fitsCanvas(host);
    const percent = async () => parseFloat((await host.locator('.mindmap-percent').textContent())!);
    expect(await enabled()).toBe(false);
    await host.evaluate((el) => {
        el.style.display = 'none';
        el.style.width = '460px';
        el.style.height = '350px';
    });
    await page.evaluate(() => (window as Demo).mindmapDemo.setAutoFit(true));
    await expect.poll(enabled).toBe(true);
    await host.evaluate((el) => {
        el.style.display = '';
    });
    await expect.poll(fits).toBe(true);
    const narrow = await percent();
    expect(narrow).toBeLessThan(60);
    await host.evaluate((el) => {
        el.style.width = '820px';
        el.style.height = '520px';
    });
    await expect.poll(percent).toBeGreaterThan(narrow);
    await expect.poll(fits).toBe(true);
    await mapAction(page, '布局', '左侧');
    await mapAction(page, '显示设置', '宽松', 'menuitemradio');
    await expect.poll(fits).toBe(true);
    await page.evaluate(() => (window as Demo).mindmapDemo.updateNode('backlog', {text: '下一阶段的改进计划'.repeat(8)}));
    await expect.poll(fits).toBe(true);
    await page.evaluate(() => (window as Demo).mindmapDemo.collapseAll());
    await expect(host.getByRole('treeitem')).toHaveCount(6);
    await expect.poll(fits).toBe(true);
    await page.locator('#mindmapExample').selectOption('large');
    await expect(host.getByRole('treeitem')).toHaveCount(1000);
    await expect.poll(fits).toBe(true);
    await expect.poll(percent).toBeLessThan(20);
    await page.locator('#mindmapExample').selectOption('folded');
    await expect(host.getByRole('treeitem')).toHaveCount(10);
    await expect.poll(percent).toBeGreaterThan(20);
    await canvasAction(page, '隐藏缩略图');
    await page.locator('#mindmapToolbar').uncheck();
    await expect.poll(fits).toBe(true);
    await page.locator('#mindmapToolbar').check();
    await canvasAction(page, '显示缩略图');
    await expect.poll(fits).toBe(true);
    expect(await page.evaluate(() => (window as Demo).mindmapDemo.fit())).toBe(false);
    expect(await enabled()).toBe(true);
});

test('leaves continuous fit only for manual viewport changes and resumes on request', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    const enabled = () => page.evaluate(() => (window as Demo).mindmapDemo.isAutoFit());
    const original = await data(page);
    const enable = async () => {
        await mapAction(page, '显示设置', '持续适应画布', 'menuitemcheckbox');
        await expect.poll(enabled).toBe(true);
        await expect.poll(() => fitsCanvas(host)).toBe(true);
    };
    await enable();
    await node(page, '功能开发').click();
    await tree.press('Shift+Digit1');
    expect(await enabled()).toBe(true);
    await page.evaluate(() => (window as Demo).mindmapDemo.openSearch('日历视图'));
    await expect(node(page, '日历视图')).toBeInViewport();
    expect(await enabled()).toBe(true);
    await page.evaluate(() => (window as Demo).mindmapDemo.closeSearch());
    await expect(node(page, '日历视图')).toHaveCount(0);
    await expect.poll(() => fitsCanvas(host)).toBe(true);
    await page.evaluate(() => (window as Demo).mindmapDemo.focusBranch('backlog'));
    await expect(host.getByRole('treeitem')).toHaveCount(3);
    await expect.poll(() => fitsCanvas(host)).toBe(true);
    await page.evaluate(() => (window as Demo).mindmapDemo.exitFocus());
    await expect(host.getByRole('treeitem')).toHaveCount(21);
    expect(await enabled()).toBe(true);
    const pan = async (target: Locator) => {
        await target.scrollIntoViewIfNeeded();
        const box = (await target.boundingBox())!;
        await page.mouse.move(box.x + 30, box.y + 28);
        await page.mouse.down();
        await page.mouse.move(box.x + 46, box.y + 37, {steps: 3});
        await page.mouse.up();
    };
    const frame = (await tree.boundingBox())!;
    for (const gesture of [
        () => host.getByRole('button', {name: '放大'}).click(),
        () => tree.dispatchEvent('wheel', {deltaX: 12, deltaY: -2, deltaMode: 0, cancelable: true}),
        () => tree.dispatchEvent('wheel', {ctrlKey: true, deltaY: -100, clientX: frame.x + 200, clientY: frame.y + 180, cancelable: true}),
        () => pan(tree),
        () => pan(host.locator('.mindmap-minimap')),
    ]) {
        await gesture();
        expect(await enabled()).toBe(false);
        await canvasAction(page, '适应画布');
        expect(await enabled()).toBe(false);
        await enable();
    }
    expect(await data(page)).toEqual(original);
    await startDrag(page, node(page, '待办'), node(page, '任务详情页'));
    await expect(node(page, '任务详情页')).toHaveClass(/is-target/);
    await page.mouse.up();
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
    expect(await enabled()).toBe(true);
    await expect.poll(() => fitsCanvas(host)).toBe(true);
});

test('animates continuous fit and layout on the same frames without detaching edges', async ({page}) => {
    await page.emulateMedia({reducedMotion: 'no-preference'});
    const host = page.locator('#mindmapHost');
    await host.evaluate((el) => {
        el.style.width = '480px';
        el.style.height = '390px';
    });
    await mapAction(page, '显示设置', '持续适应画布', 'menuitemcheckbox');
    await expect.poll(() => fitsCanvas(host)).toBe(true);
    const result = await host.evaluate(async (el) => {
        const map = (window as Demo).mindmapDemo;
        const stage = el.querySelector<HTMLElement>('.mindmap-stage')!;
        const branch = stage.querySelector<HTMLElement>('.mindmap-node[data-id="backlog"]')!;
        const edge = stage.querySelector<SVGPathElement>('.mindmap-edge[data-id="backlog"]')!;
        const initial = branch.getBoundingClientRect().width;
        map.collapseAll();
        let maxError = 0;
        const widths: number[] = [];
        for (let i = 0; i < 60; i++) {
            await new Promise(requestAnimationFrame);
            const box = branch.getBoundingClientRect();
            const end = edge.getPointAtLength(edge.getTotalLength()).matrixTransform(edge.getScreenCTM()!);
            widths.push(box.width);
            maxError = Math.max(maxError, Math.abs(end.x - box.left), Math.abs(end.y - (box.top + box.bottom) / 2));
            if (i && !stage.style.scale) {
                break;
            }
        }
        return {initial, widths, maxError, scale: stage.style.scale, offset: stage.style.translate};
    });
    expect(result.widths.some(width => width > result.initial + 0.1 && width < result.widths.at(-1)! - 0.1)).toBe(true);
    expect(result.maxError).toBeLessThan(1.5);
    expect(result.scale).toBe('');
    expect(result.offset).toBe('');
    await expect.poll(() => fitsCanvas(host)).toBe(true);
});

test('keeps the outer branch between its fitted positions while folding a thousand nodes', async ({page}) => {
    await page.emulateMedia({reducedMotion: 'no-preference'});
    const host = page.locator('#mindmapHost');
    await host.evaluate((el) => {
        el.style.width = '480px';
        el.style.height = '390px';
    });
    await mapAction(page, '显示设置', '持续适应画布', 'menuitemcheckbox');
    await mapAction(page, '布局', '右侧');
    await page.locator('#mindmapExample').selectOption('large');
    await expect(host.getByRole('treeitem')).toHaveCount(1000);
    await expect.poll(() => fitsCanvas(host)).toBe(true);
    const ranges = await host.evaluate(async (el) => {
        const map = (window as Demo).mindmapDemo;
        const stage = el.querySelector<HTMLElement>('.mindmap-stage')!;
        const last = [...stage.querySelectorAll<HTMLElement>('.mindmap-node[data-depth="1"]')].at(-1)!;
        const centerY = () => {
            const box = last.getBoundingClientRect();
            return box.top + box.height / 2;
        };
        const paths: number[][] = [];
        for (const run of [() => map.collapseAll(), () => map.expandAll()]) {
            const path = [centerY()];
            run();
            for (let i = 0; i < 60; i++) {
                await new Promise(requestAnimationFrame);
                path.push(centerY());
                if (i && !stage.style.scale) {
                    break;
                }
            }
            paths.push(path);
        }
        return paths;
    });
    for (const path of ranges) {
        const end = path.at(-1)!;
        expect(Math.min(...path)).toBeGreaterThanOrEqual(Math.min(path[0], end) - 1);
        expect(Math.max(...path)).toBeLessThanOrEqual(Math.max(path[0], end) + 1);
    }
    await expect.poll(() => fitsCanvas(host)).toBe(true);
});

test('pans on horizontal, diagonal and fine vertical wheel gestures without scrolling or editing', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 1000});
    const host = page.locator('#mindmapHost');
    await host.scrollIntoViewIfNeeded();
    const root = node(page, '新项目开发');
    await root.click();
    await page.evaluate(() => {
        (window as Demo).mindmapDemo.render({zoom: 2, readonly: true, wheelZoom: false});
    });
    await expect(host.locator('.mindmap-percent')).toHaveText('200%');
    const position = () => root.evaluate((element) => {
        const frame = element.closest('.mindmap-viewport')!.getBoundingClientRect();
        const node = element.getBoundingClientRect();
        return {x: node.left - frame.left, y: node.top - frame.top};
    });
    const origin = await position();
    const frame = (await host.boundingBox())!;
    const before = await data(page);
    const scroll = await page.evaluate(() => window.scrollY);
    const minimap = host.locator('.mindmap-frame');
    const start = await minimap.boundingBox();
    await page.mouse.move(frame.x + 60, frame.y + 60);
    await page.mouse.wheel(32, 0);
    await expect.poll(async () => (await position()).x).toBeCloseTo(origin.x - 32, 0);
    await page.mouse.wheel(-12, -16);
    await expect.poll(async () => (await position()).y).toBeCloseTo(origin.y + 16, 0);
    await page.mouse.wheel(0, 20);
    await expect.poll(async () => (await position()).y).toBeCloseTo(origin.y - 4, 0);
    expect((await position()).x).toBeCloseTo(origin.x - 20, 0);
    expect(await minimap.boundingBox()).not.toEqual(start);
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
    await expect(root).toHaveAttribute('aria-selected', 'true');
    await expect(host.locator('.mindmap-percent')).toHaveText('200%');
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
    expect(await data(page)).toEqual(before);
    await page.evaluate(() => {
        (window as Demo).mindmapDemo.render({trackpadPan: false});
    });
    await page.mouse.wheel(0, 20);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scroll);
});

test('anchors modified wheel zoom on a panned branch and keeps ordinary page scrolling available', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 1000});
    const host = page.locator('#mindmapHost');
    await host.scrollIntoViewIfNeeded();
    const frame = (await host.boundingBox())!;
    const branch = node(page, '测试发布');
    const before = await data(page);
    await page.mouse.move(frame.x + 60, frame.y + 60);
    await page.mouse.down();
    await page.mouse.move(frame.x + 115, frame.y + 90, {steps: 6});
    await page.mouse.up();
    await branch.click();
    const rect = (await branch.boundingBox())!;
    const point = {x: Math.round(rect.x + 17), y: Math.round(rect.y + 12)};
    const originalFrame = await host.locator('.mindmap-frame').boundingBox();
    const wheel = (deltaY: number, key: 'ctrlKey' | 'metaKey') => branch.evaluate((el, arg) => {
        const event = new WheelEvent('wheel', {
            clientX: arg.point.x, clientY: arg.point.y, [arg.key]: true, deltaY: arg.deltaY, bubbles: true, cancelable: true,
        });
        el.dispatchEvent(event);
        return event.defaultPrevented;
    }, {point, key, deltaY});
    const percent = host.locator('.mindmap-percent');
    expect(await wheel(-100, 'ctrlKey')).toBe(true);
    await expect(percent).toHaveText('120%');
    const enlarged = (await branch.boundingBox())!;
    expect(enlarged.width).toBeCloseTo(rect.width * 1.2, 0);
    expect(enlarged.x + (point.x - rect.x) * 1.2).toBeCloseTo(point.x, 0);
    expect(enlarged.y + (point.y - rect.y) * 1.2).toBeCloseTo(point.y, 0);
    expect(await host.locator('.mindmap-frame').boundingBox()).not.toEqual(originalFrame);
    expect(await wheel(100, 'metaKey')).toBe(true);
    await expect(percent).toHaveText('100%');
    await expect.poll(() => branch.boundingBox()).toEqual(rect);
    await expect(branch).toHaveAttribute('aria-selected', 'true');
    await expect(host.getByRole('tree')).toBeFocused();
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
    expect(await data(page)).toEqual(before);
    const scroll = await page.evaluate(() => window.scrollY);
    await page.mouse.move(point.x, point.y);
    await page.mouse.wheel(0, 100);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scroll);
    await expect(percent).toHaveText('100%');
});

test('zooms a readonly canvas under the mouse with the toolbar hidden', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await page.locator('#mindmapReadonly').check();
    await page.locator('#mindmapToolbar').uncheck();
    const title = node(page, '功能开发');
    const origin = await center(title);
    const start = (await title.boundingBox())!;
    await page.mouse.move(origin.x, origin.y);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -100);
    await page.keyboard.up('Control');
    await expect.poll(async () => (await title.boundingBox())!.width).toBeGreaterThan(start.width);
    const after = await center(title);
    expect(Math.abs(after.x - origin.x)).toBeLessThan(1);
    expect(Math.abs(after.y - origin.y)).toBeLessThan(1);
    await expect(host.locator('.mindmap-toolbar')).toHaveCount(0);
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
});

test('pans at screen speed and reverses the minimap transform without changing data', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const root = node(page, '新项目开发');
    const frame = (await host.boundingBox())!;
    const before = await center(root);
    await host.getByRole('button', {name: '放大'}).click();
    await expect(host.locator('.mindmap-percent')).toHaveText('120%');
    await page.mouse.move(frame.x + 40, frame.y + 40);
    await page.mouse.down();
    await page.mouse.move(frame.x + 80, frame.y + 60, {steps: 6});
    await page.mouse.up();
    await expect.poll(async () => Math.round((await center(root)).x - before.x)).toBe(40);
    const mini = host.locator('.mindmap-frame');
    const miniCenter = await center(mini);
    await startDrag(page, mini, {x: miniCenter.x + 18, y: miniCenter.y});
    await page.mouse.up();
    await expect.poll(async () => (await center(root)).x).toBeLessThan(before.x);
    await canvasAction(page, '居中');
    await expect.poll(async () => Math.round((await center(root)).x)).toEqual(Math.round(before.x));
    await expect(host.locator('.mindmap-percent')).toHaveText('120%');
    await host.getByRole('button', {name: '恢复 100%'}).click();
    await expect(host.locator('.mindmap-percent')).toHaveText('100%');
    await page.getByLabel('工具栏', {exact: true}).uncheck();
    await page.evaluate(() => (window as Demo).mindmapDemo.zoomOut());
    await expect(host.locator('.mindmap-stage')).toHaveAttribute('style', /scale\(0\.8\)/);
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
});

test('measures mixed heights again after a hidden host is revealed and content changes size', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await host.evaluate((element) => {
        element.style.display = 'none';
        (window as Demo).mindmapDemo.setData({text: 'root', children: [
            {id: 'a', text: 'first', side: 'right', caption: 'caption'},
            {id: 'b', text: 'second', side: 'right'},
        ]});
    });
    await expect(host.locator('.mindmap-node')).toHaveCount(3);
    await host.evaluate((element) => {
        element.style.display = '';
        element.style.width = '75%';
    });
    const first = node(page, 'first');
    const second = node(page, 'second');
    await first.locator('.mindmap-caption').evaluate((el) => {
        el.style.height = '135px';
    });
    await expect.poll(async () => {
        const firstBox = (await first.boundingBox())!;
        return Math.round((await second.boundingBox())!.y - firstBox.y - firstBox.height);
    }).toBe(8);
    const root = await center(node(page, 'root'));
    expect(Math.abs(root.x - (await center(host)).x)).toBeLessThan(1);
    await expect(host.locator('.mindmap-edge')).toHaveCount(2);
});

test('inserts a line break at the caret and reflows a multiline branch only after commit', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const editor = host.getByRole('textbox');
    const branch = host.locator('.mindmap-node.is-selected');
    const child = node(page, '待办');
    const before = await data(page);
    await node(page, '任务看板').dblclick();
    const origin = (await branch.boundingBox())!;
    await editor.press('ArrowRight');
    await editor.press('ArrowLeft');
    await editor.press('ArrowLeft');
    await editor.press('Shift+Enter');
    await expect(editor).toHaveValue('任务\n看板');
    await expect(editor).toBeFocused();
    expect(await editor.evaluate((el: HTMLTextAreaElement) => el.selectionStart)).toBe(3);
    expect((await editor.boundingBox())!.height).toBeGreaterThan(origin.height);
    expect(await branch.boundingBox()).toEqual(origin);
    expect(await data(page)).toEqual(before);
    await editor.press('Enter');
    await expect(editor).toHaveCount(0);
    await expect.poll(async () => (await branch.boundingBox())!.height).toBeGreaterThan(origin.height);
    await checkConnection(branch, child);
    const saved = await data(page);
    expect(saved.children![0].children![0].text).toBe('任务\n看板');
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(before);
    await page.keyboard.press('ControlOrMeta+Shift+z');
    expect(await data(page)).toEqual(saved);
    await page.keyboard.press('Tab');
    await editor.fill('第一行');
    await editor.press('Shift+Enter');
    await expect(editor).toHaveValue('第一行\n');
    await page.keyboard.insertText('第二行');
    await editor.press('Enter');
    await expect(editor).toHaveValue('子主题');
    await editor.press('Escape');
    expect((await data(page)).children![0].children![0].children!.at(-1)!.text).toBe('第一行\n第二行');
    await page.keyboard.press('ControlOrMeta+z');
    expect(await data(page)).toEqual(saved);
});

test('keeps node and branch geometry stable until an edited title is committed', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const editor = host.getByRole('textbox');
    const geometry = () => host.locator('.mindmap-node, .mindmap-toggle').evaluateAll(elements => elements.map((element) => {
        const {x, y, width, height} = element.getBoundingClientRect();
        return [x, y, width, height];
    }));
    for (const name of ['待办', '任务看板', '新项目开发']) {
        const target = node(page, name);
        await target.click();
        const before = await geometry();
        await target.click();
        await expect(editor).toBeFocused();
        expect(await geometry()).toEqual(before);
        await editor.fill('改成更长的任务标题以检查输入时的布局');
        await editor.press('ArrowLeft');
        expect(await geometry()).toEqual(before);
        await editor.press('Escape');
        await expect(editor).toHaveCount(0);
        expect(await geometry()).toEqual(before);
    }
    await mapAction(page, '显示设置', '紧凑', 'menuitemradio');
    await host.getByRole('button', {name: '放大'}).click();
    const branch = node(page, '任务看板');
    await branch.click();
    const compact = await geometry();
    await branch.click();
    await expect(editor).toBeFocused();
    expect(await geometry()).toEqual(compact);
    await editor.fill('项目任务看板');
    await editor.press('Enter');
    await checkConnection(node(page, '项目任务看板'), node(page, '待办'));
    expect(await geometry()).not.toEqual(compact);
});

test('grows the title editor outwards, wraps the whole draft and shrinks to the original size', async ({page}) => {
    await page.setViewportSize({width: 1500, height: 980});
    const host = page.locator('#mindmapHost');
    await host.scrollIntoViewIfNeeded();
    const editor = host.getByRole('textbox');
    const box = host.locator('.mindmap-edit-box');
    const before = await data(page);
    const fits = () => editor.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1);
    for (const [name, anchor] of [['任务看板', 1], ['功能开发', 0], ['新项目开发', 0.5]] as const) {
        const target = node(page, name);
        const origin = (await target.boundingBox())!;
        const expectOriginalSize = async () => {
            const current = (await box.boundingBox())!;
            expect(current.width).toBe(origin.width);
            expect(current.height).toBe(origin.height);
            // WebKit rounds transformed coordinates to fractional device pixels.
            expect(current.x).toBeCloseTo(origin.x, 0);
            expect(current.y).toBeCloseTo(origin.y, 0);
        };
        await target.dblclick();
        await expect(editor).toBeFocused();
        await expectOriginalSize();
        await editor.fill('首版任务看板功能');
        const wider = (await box.boundingBox())!;
        expect(wider.width).toBeGreaterThan(origin.width);
        expect(wider.x + wider.width * anchor).toBeCloseTo(origin.x + origin.width * anchor, 0);
        expect(wider.height).toBeCloseTo(origin.height, 0);
        expect(await fits()).toBe(true);
        await editor.fill('小范围试用与反馈整理，新增功能测试的发布说明，填写文档，并提供后续支持');
        const wrapped = (await box.boundingBox())!;
        expect(wrapped.width).toBeLessThanOrEqual(280);
        expect(wrapped.height).toBeGreaterThan(wider.height);
        expect(await fits()).toBe(true);
        await editor.fill('LongTitle'.repeat(18));
        expect(await fits()).toBe(true);
        await editor.fill('短');
        await expectOriginalSize();
        await editor.press('Escape');
        expect(await data(page)).toEqual(before);
    }
});

test('keeps the draft visible near a zoomed viewport edge and leaves the rest of the graph still', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await mapAction(page, '显示设置', '紧凑', 'menuitemradio');
    await page.evaluate(() => (window as Demo).mindmapDemo.setZoom(2));
    await page.evaluate(() => {
        const map = (window as Demo).mindmapDemo;
        map.editNode(map.getData()!.children![0].children![0].children![0].id);
    });
    const editor = host.getByRole('textbox');
    await expect(editor).toBeFocused();
    const root = node(page, '新项目开发');
    const original = await root.boundingBox();
    const frame = (await host.boundingBox())!;
    const text = '靠近画布边缘的长标题'.repeat(8);
    await editor.fill(text);
    const box = (await editor.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(frame.x);
    expect(box.y).toBeGreaterThanOrEqual(frame.y);
    expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width);
    expect(box.y + box.height).toBeLessThanOrEqual(frame.y + frame.height);
    expect(await root.boundingBox()).toEqual(original);
    await editor.press('Enter');
    await expect(node(page, text)).toHaveAttribute('aria-selected', 'true');
    await expect.poll(async () => (await node(page, text).boundingBox())!.x).toBeGreaterThanOrEqual(frame.x);
    await page.keyboard.press('Control+z');
    await expect(node(page, '待办')).toHaveAttribute('aria-selected', 'true');
});

test('settles the edited branch with attached edges and skips motion when requested', async ({page}) => {
    await page.setViewportSize({width: 1440, height: 1000});
    const host = page.locator('#mindmapHost');
    const child = node(page, '待办');
    for (const reduced of [false, true]) {
        await page.emulateMedia({reducedMotion: reduced ? 'reduce' : 'no-preference'});
        const parent = node(page, '任务看板');
        await parent.dblclick();
        const editor = host.getByRole('textbox');
        await editor.fill('迭代任务看板');
        const original = await center(child);
        const frames = await child.evaluateHandle((element) => {
            const positions: number[] = [];
            const edge = element.closest('.mindmap-stage')!.querySelector<SVGPathElement>(`.mindmap-edge[data-id="${element.getAttribute('data-id')}"]`)!;
            const errors: number[] = [];
            let frame = 0;
            const sample = () => {
                const box = element.getBoundingClientRect();
                const end = edge.getPointAtLength(edge.getTotalLength()).matrixTransform(edge.getScreenCTM()!);
                positions.push(box.x + box.width / 2);
                errors.push(Math.abs(end.x - box.right));
                frame = requestAnimationFrame(sample);
            };
            sample();
            return {positions, errors, stop: () => cancelAnimationFrame(frame)};
        });
        await editor.press('Enter');
        await expect.poll(async () => (await center(child)).x).toBeLessThan(original.x - 10);
        await expect.poll(() => child.evaluate(element => (element as HTMLElement).style.translate)).toBe('');
        const final = await center(child);
        const {positions, errors} = await frames.evaluate((sample) => {
            sample.stop();
            return {positions: sample.positions, errors: sample.errors};
        });
        expect(positions.some(x => x < original.x - 0.5 && x > final.x + 0.5)).toBe(!reduced);
        expect(Math.max(...errors)).toBeLessThan(1.5);
        await checkConnection(node(page, '迭代任务看板'), child);
        await page.keyboard.press('Control+z');
        await expect.poll(() => center(child)).toEqual(original);
    }
});

test('preserves the size of wrapped titles, captions and custom content during editing', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const text = '需要换行显示的长标题'.repeat(4);
    await page.evaluate((title) => {
        (window as Demo).mindmapDemo.setData({text: title, caption: '节点说明'});
    }, text);
    const root = node(page, text);
    await root.click();
    const before = await root.boundingBox();
    await root.click();
    await expect(host.getByRole('textbox')).toHaveValue(text);
    expect(await host.locator('.is-editing').boundingBox()).toEqual(before);
    await host.getByRole('textbox').press('Escape');

    const custom = page.locator('#mindmapCustom');
    const branch = custom.locator('.mindmap-node').filter({hasText: '功能开发'});
    const button = custom.getByRole('button', {name: '已完成'});
    await branch.click({position: {x: 20, y: 20}});
    const customBefore = await branch.boundingBox();
    await branch.click({position: {x: 20, y: 20}});
    await expect(custom.getByRole('textbox')).toHaveValue('功能开发');
    expect(await custom.locator('.is-editing').boundingBox()).toEqual(customBefore);
    await expect(button).toBeHidden();
    await custom.getByRole('textbox').press('Escape');
    await expect(button).toBeVisible();
    expect(await branch.boundingBox()).toEqual(customBefore);
});

test('keeps the editor inside an empty node after clearing its title', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const root = host.locator('.mindmap-node[data-depth="0"]');
    const editor = host.getByRole('textbox');
    await root.click();
    await root.click();
    await editor.fill('');
    await editor.press('Enter');
    await expect(root.locator('.mindmap-title')).toBeEmpty();
    const before = await root.boundingBox();
    await root.click();
    await expect(editor).toBeFocused();
    await editor.fill('新');
    expect(await root.boundingBox()).toEqual(before);
    expect(await editor.boundingBox()).toEqual(before);
});

test('keeps keyboard editing and custom rendering aligned with real input focus', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await node(page, '任务看板').click();
    await page.keyboard.type('Board');
    const editor = host.getByRole('textbox');
    await expect(editor).toHaveValue('Board');
    await editor.press('Escape');
    await expect(node(page, '任务看板')).toHaveAttribute('aria-selected', 'true');
    await node(page, '任务看板').click();
    await editor.fill('事项看板');
    await editor.press('Enter');
    await expect(node(page, '事项看板')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
});

test('disabling node dragging keeps title editing and background panning available', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await page.evaluate(() => {
        (window as Demo).mindmapDemo.render({draggable: false});
    });
    const before = await data(page);
    await startDrag(page, node(page, '任务看板'), node(page, '功能开发'));
    await page.mouse.up();
    expect(await data(page)).toEqual(before);
    await expect(host.locator('.is-dragging')).toHaveCount(0);
    const viewport = host.getByRole('tree');
    await viewport.press('Escape');
    const root = node(page, '新项目开发');
    const initial = await center(root);
    const frame = (await viewport.boundingBox())!;
    await page.mouse.move(frame.x + 10, frame.y + 12);
    await page.mouse.down();
    await page.mouse.move(frame.x + 31, frame.y + 32, {steps: 4});
    await page.mouse.up();
    await expect.poll(async () => Math.round((await center(root)).x - initial.x)).toBe(21);
    await root.click();
    await root.click();
    await expect(host.getByRole('textbox')).toHaveValue('新项目开发');
});

test('shows the canvas focus ring for keyboard entry and clears it on pointer interaction', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const tree = host.getByRole('tree');
    await page.locator('#mindmapRestore').press('Tab');
    await expect(tree).toBeFocused();
    await expect(tree).not.toHaveCSS('box-shadow', 'none');

    const board = node(page, '任务看板');
    await board.click();
    await expect(board).toHaveAttribute('aria-selected', 'true');
    await expect(tree).toHaveCSS('box-shadow', 'none');
    await board.click();
    await expect(host.getByRole('textbox')).toBeFocused();
    await tree.click({position: {x: 40, y: 40}});
    await expect(tree).toBeFocused();
    await expect(tree).toHaveCSS('box-shadow', 'none');
    await expect(board).toHaveAttribute('aria-selected', 'false');

    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(tree).toBeFocused();
    await expect(tree).not.toHaveCSS('box-shadow', 'none');
});

test('keeps the title editor in view on narrow maps and moves keyboard focus out with Escape and Tab', async ({page}) => {
    const host = page.locator('#mindmapHost');
    await host.evaluate((element) => {
        element.style.width = '340px';
        const map = (window as Demo).mindmapDemo;
        map.editNode('backlog');
    });
    const input = host.getByRole('textbox');
    await expect(input).toBeFocused();
    const frame = (await host.boundingBox())!;
    const inView = async () => {
        const box = (await input.boundingBox())!;
        return box.x >= frame.x && box.x + box.width <= frame.x + frame.width;
    };
    await expect.poll(inView).toBe(true);
    await input.press('Escape');
    await page.keyboard.press('Space');
    await page.keyboard.type('a');
    await expect(input).toHaveValue('a');
    await expect.poll(inView).toBe(true);
    await input.press('Escape');
    await page.keyboard.press('Escape');
    await expect(host.getByRole('tree')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(host.locator('.mindmap-toolbar button').first()).toBeFocused();
});

test('exposes an accessible tree, named controls and readable titles in both themes', async ({page, browserName}) => {
    await page.setViewportSize({width: 1440, height: 1000});
    const host = page.locator('#mindmapHost');
    const root = host.getByRole('treeitem', {name: '新项目开发', exact: true});
    const branch = host.getByRole('treeitem', {name: '后续迭代', exact: true});
    await expect(root).toHaveAttribute('aria-level', '1');
    await expect(branch).toHaveAttribute('aria-expanded', 'false');
    await expect(host.getByRole('button', {name: '展开 后续迭代'})).toBeVisible();
    const issues = [];
    for (const theme of ['light', 'dark']) {
        if (theme === 'dark') {
            await page.locator('#themeToggle').click();
            await expect(page.locator('html')).toHaveClass(/dark/);
        }
        await host.scrollIntoViewIfNeeded();
        if (browserName === 'chromium') {
            await host.screenshot({path: `test-results/mindmap-evidence/${theme}.png`, animations: 'disabled'});
        }
        const result = await new AxeBuilder({page}).include('#mindmapHost').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        issues.push(...result.violations.map(({id, nodes}) => ({theme, id, details: nodes[0].failureSummary, target: nodes[0].target})));
    }
    expect(issues).toEqual([]);
});

test('uses scoped toggle and zoom shortcuts without opening a title draft', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const backlog = node(page, '后续迭代');
    await backlog.click();
    await page.keyboard.press('Shift+Equal');
    await expect(backlog).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('-');
    await expect(backlog).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Control+=');
    await expect(host.locator('.mindmap-percent')).toHaveText('120%');
    await page.keyboard.press('Control+0');
    await expect(host.locator('.mindmap-percent')).toHaveText('100%');
    await expect(host.getByRole('textbox')).toHaveCount(0);
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 2 次');
});

test('keeps Chinese composition in the editor until the final Enter commits the title', async ({page, browserName}) => {
    const host = page.locator('#mindmapHost');
    await node(page, '任务看板').dblclick();
    const editor = host.getByRole('textbox');
    await expect(editor).toBeFocused();
    if (browserName === 'chromium') {
        const session = await page.context().newCDPSession(page);
        await session.send('Input.imeSetComposition', {text: 'shixiang', selectionStart: 8, selectionEnd: 8});
        await editor.dispatchEvent('keydown', {key: 'Enter', code: 'Enter', isComposing: true});
        await expect(editor).toHaveValue('shixiang');
        await session.send('Input.insertText', {text: '事项看板'});
        await session.detach();
    } else {
        await editor.dispatchEvent('compositionstart');
        await editor.fill('shixiang');
        await editor.dispatchEvent('keydown', {key: 'Enter', code: 'Enter', isComposing: true});
        await expect(editor).toBeFocused();
        await editor.dispatchEvent('compositionend', {data: '事项看板'});
        await editor.fill('事项看板');
    }
    await expect(editor).toHaveValue('事项看板');
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
    await editor.press('Enter');
    await expect(node(page, '事项看板')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#mindmapStatus')).toHaveText('已编辑 1 次');
});

test('does not let an obsolete drag change a replacement document or its viewport', async ({page}) => {
    const host = page.locator('#mindmapHost');
    const before = await data(page);
    await startDrag(page, node(page, '任务看板'), node(page, '功能开发'));
    await expect(host.locator('.is-target')).toHaveCount(1);
    await page.evaluate(value => (window as Demo).mindmapDemo.setData(value), before);
    await page.mouse.up();
    await expect(host.locator('.is-dragging, .is-target')).toHaveCount(0);
    expect(await data(page)).toEqual(before);
    const frame = host.locator('.mindmap-frame');
    const point = await center(frame);
    await startDrag(page, frame, {x: point.x + 15, y: point.y});
    const stage = host.locator('.mindmap-stage');
    const offset = () => stage.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).e);
    await expect.poll(offset).not.toBe(0);
    await page.evaluate(value => (window as Demo).mindmapDemo.setData(value), before);
    await expect.poll(offset).toBe(0);
    await page.mouse.move(point.x + 30, point.y + 10);
    await page.mouse.up();
    await expect.poll(offset).toBe(0);
    await expect(page.locator('#mindmapStatus')).toBeEmpty();
});
