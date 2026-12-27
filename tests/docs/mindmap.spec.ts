import {readFileSync} from 'node:fs';
import Path from 'node:path';
import {expect, test} from '@playwright/test';

import type {Mindmap, MindmapNode} from '@zui/mindmap';

const source = readFileSync(Path.resolve(import.meta.dirname, '../../lib/mindmap/docs/index.md'), 'utf8');
const examples = [...source.matchAll(/== HTML\n\n```html\n([\s\S]*?)\n```\n\n== JS\n\n```js\n([\s\S]*?)\n```/g)];
type DocsWindow = typeof window & {zui: {Mindmap: typeof Mindmap}};

for (const mode of ['preview', 'copied']) {
    test(`Mindmap ${mode} supports editing, readonly expansion and reloading a saved tree`, async ({page, baseURL}) => {
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        expect(examples).toHaveLength(2);
        if (mode === 'preview') {
            await page.goto('lib/data/mindmap/');
            await expect(page.locator('h1')).toHaveText('脑图');
            await expect(page.locator('.plugin-tabs')).toHaveCount(2);
        } else {
            const url = new URL('__mindmap_examples__.html', baseURL).href;
            await page.route(url, route => route.fulfill({
                contentType: 'text/html; charset=utf-8',
                body: `<!doctype html><html lang="zh-CN"><head><link rel="stylesheet" href="zui/zui.css"><script src="zui/zui.js"></script></head>
                    <body>${examples.map(([, html, js]) => `${html}<script>${js}</script>`).join('')}</body></html>`,
            }));
            await page.goto(url);
        }
        const host = page.locator('#projectMap');
        const board = host.locator('[data-id="board"].mindmap-node');
        await expect(host.getByRole('treeitem')).toHaveCount(8);
        await expect(host.locator('.mindmap-edge')).toHaveCount(7);
        const branch = host.locator('[data-id="build"]');
        const progress = branch.getByRole('progressbar');
        await expect(progress).toHaveText('1/2');
        await host.scrollIntoViewIfNeeded();
        await branch.locator('.mindmap-title').click({button: 'right'});
        await page.getByRole('menuitem', {name: '完成分支待办（1）'}).click();
        await expect(progress).toHaveText('2/2');
        await branch.locator('.mindmap-title').click({button: 'right'});
        await page.getByRole('menuitem', {name: '重开分支任务（2）'}).click();
        await expect(progress).toHaveText('0/2');
        await host.getByRole('status').getByRole('button', {name: '撤销'}).click();
        await expect(progress).toHaveText('2/2');
        await host.getByRole('tree').press('ControlOrMeta+z');
        await expect(progress).toHaveText('1/2');
        await board.click();
        await board.click();
        const editor = host.getByRole('textbox');
        await editor.fill('事项看板');
        await editor.press('Enter');
        await expect(board).toHaveText('事项看板');
        const views = host.getByRole('radiogroup', {name: '切换视图'});
        await expect(views.getByRole('radio', {name: '脑图'})).toBeChecked();
        await views.getByText('列表', {exact: true}).click();
        await expect(views.getByRole('radio', {name: '列表'})).toBeChecked();
        await expect(host.getByRole('tree', {name: '大纲'})).toBeVisible();
        await expect(host.getByRole('treeitem', {selected: true})).toHaveAccessibleName('事项看板');
        await views.getByText('脑图', {exact: true}).click();
        await expect(board).toHaveAttribute('aria-selected', 'true');
        const theme = page.getByRole('combobox', {name: '脑图主题'});
        await theme.selectOption('midnight');
        await expect(host.locator('.mindmap')).toHaveAttribute('data-mindmap-theme', 'midnight');
        const layout = page.getByRole('combobox', {name: '布局方向'});
        await expect(layout).toHaveValue('both');
        await layout.selectOption('right');
        await expect(host.locator('.mindmap-node[data-side="right"]')).toHaveCount(7);
        await layout.selectOption('both');
        await expect(board).toHaveAttribute('data-side', 'left');
        const autoFit = page.getByRole('checkbox', {name: '持续适应画布'});
        await expect(autoFit).not.toBeChecked();
        await autoFit.check();
        await expect.poll(() => page.evaluate(() => (window as DocsWindow).zui.Mindmap.get('#projectMap')!.isAutoFit())).toBe(true);
        await host.getByRole('button', {name: '放大'}).click();
        await expect(autoFit).not.toBeChecked();
        await host.getByRole('button', {name: '更多操作'}).click();
        await page.getByRole('menuitem', {name: '适应画布'}).click();
        await expect(autoFit).not.toBeChecked();
        const density = page.getByRole('combobox', {name: '布局密度'});
        await expect(density).toHaveValue('medium');
        await expect(board).toHaveCSS('padding-left', '9px');
        await density.selectOption('compact');
        await expect(board).toHaveCSS('padding-left', '6px');
        await expect(board).toHaveText('事项看板');
        const readonly = page.getByRole('checkbox', {name: '只读', exact: true});
        const task = host.getByRole('treeitem', {name: '消息提醒'}).getByRole('checkbox');
        await expect(task).not.toBeChecked();
        await expect(progress).toHaveText('1/2');
        await host.getByRole('button', {name: '查看未完成任务 · 功能开发'}).click();
        await expect(host.getByRole('treeitem')).toHaveCount(2);
        await expect(host.getByRole('treeitem', {selected: true})).toHaveAccessibleName('消息提醒');
        const copied = await page.evaluate(async () => {
            const texts: string[] = [];
            Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: (text: string) => texts.push(text)}});
            const ok = await (window as DocsWindow).zui.Mindmap.get('#projectMap')!.copyTodoList();
            return {ok, texts};
        });
        expect(copied).toEqual({ok: true, texts: ['- 功能开发\n  - [ ] 消息提醒']});
        await host.getByRole('tree').press('Escape');
        await expect(board).toHaveAttribute('aria-selected', 'true');
        // Scrolling the page closes popups. Bring the toolbar into view before opening one.
        await host.scrollIntoViewIfNeeded();
        await host.getByRole('button', {name: '筛选任务'}).click();
        await page.getByRole('menuitem', {name: '未完成'}).click();
        await expect(board).toHaveCount(0);
        await expect(task).toBeVisible();
        await host.getByRole('button', {name: /清除任务筛选/}).click();
        await expect(board).toBeVisible();
        await task.click();
        await expect(task).toBeChecked();
        await expect(progress).toHaveText('2/2');
        expect(await page.evaluate(() => (window as DocsWindow).zui.Mindmap.get('#projectMap')!.copyTodoList('build'))).toBe(false);
        await readonly.check();
        await expect(task).toBeDisabled();
        const importButton = page.getByRole('button', {name: '导入 Markdown', exact: true});
        await expect(importButton).toBeDisabled();
        await host.locator('[data-id="backlog"] .mindmap-toggle').click();
        await expect(host.getByText('日历视图')).toBeVisible();
        await theme.selectOption('forest');
        await density.selectOption('spacious');
        await expect(board).toHaveCSS('padding-left', '10px');
        await expect(board).toBeInViewport({ratio: 0.95});
        await expect(host.locator('.mindmap')).toHaveAttribute('data-mindmap-theme', 'forest');
        await expect(host.getByText('日历视图')).toBeVisible();
        await page.getByRole('button', {name: '导出 PNG', exact: true}).click();
        const preview = page.getByRole('dialog', {name: '导出预览'});
        await expect(preview.getByRole('img', {name: '新项目开发'})).toBeVisible();
        await preview.getByRole('checkbox', {name: '展开全部节点'}).check();
        const pending = page.waitForEvent('download');
        await preview.getByRole('button', {name: '下载 PNG'}).click();
        const download = await pending;
        expect(download.suggestedFilename()).toBe('mindmap.png');
        expect(await download.failure()).toBeNull();
        await expect(preview).toHaveCount(0);
        await page.getByRole('button', {name: '导出 Markdown', exact: true}).click();
        await preview.getByRole('combobox', {name: 'Markdown 格式'}).selectOption('heading');
        await expect(preview.getByRole('textbox', {name: 'Markdown 源码'})).toHaveValue(/^# 新项目开发\n## 产品设计\n### 事项看板[\s\S]+- \[x\] 消息提醒[\s\S]+### 日历视图/);
        await page.keyboard.press('Escape');
        await expect(preview).toHaveCount(0);
        await page.getByRole('button', {name: '导出数据', exact: true}).click();
        const saved = JSON.parse((await page.locator('#projectSnapshot').textContent())!) as MindmapNode;
        expect(saved.children?.[2]).toMatchObject({id: 'backlog', collapsed: true, children: [{id: 'calendar', text: '日历视图'}]});
        expect(saved.children?.[0].children?.[0].text).toBe('事项看板');
        await readonly.uncheck();
        await expect(host.getByText('日历视图')).toHaveCount(0);
        await host.getByRole('tree').press('Escape');
        await board.click();
        await expect(board).toHaveAttribute('aria-selected', 'true');
        await page.keyboard.press('Delete');
        await expect(board).toHaveCount(0);
        await page.getByRole('button', {name: '载入快照', exact: true}).click();
        await expect(board).toHaveText('事项看板');
        await board.click();
        const picker = page.waitForEvent('filechooser');
        await importButton.click();
        await (await picker).setFiles({name: '需求.md', mimeType: 'text/markdown', buffer: Buffer.from('# 排期\n- [ ] 首次发布')});
        const imported = page.getByRole('dialog', {name: '导入 Markdown'});
        await expect(imported.locator('option:checked')).toHaveText('追加到「事项看板」');
        await expect(imported.getByRole('checkbox', {name: '未完成 · 首次发布'})).toBeDisabled();
        await imported.getByRole('button', {name: '导入', exact: true}).click();
        await expect(host.getByRole('treeitem', {name: '首次发布'}).getByRole('checkbox')).not.toBeChecked();
        await host.getByRole('status').getByRole('button', {name: '撤销'}).click();
        await expect(host.getByRole('treeitem', {name: '首次发布'})).toHaveCount(0);
        const custom = page.locator('#statusMap');
        await expect(custom.locator('.label')).toHaveText(['已完成', '进行中']);
        const feature = custom.getByRole('treeitem', {name: /功能开发/});
        await feature.click();
        await feature.click();
        await expect(custom.getByRole('textbox')).toHaveValue('功能开发');
        await page.keyboard.press('Escape');
        await expect(custom.locator('.label')).toHaveCount(2);

        if (mode === 'preview') {
            const previous = await page.evaluateHandle(() => (window as DocsWindow).zui.Mindmap.get('#projectMap')!);
            await page.locator('.plugin-tabs').first().getByRole('tab', {name: 'HTML', exact: true}).click();
            await expect.poll(() => previous.evaluate(map => map.destroyed && !map.element.isConnected)).toBe(true);
            await previous.dispose();
            await page.locator('.plugin-tabs').first().getByRole('tab', {name: '示例', exact: true}).click();
            await expect(board).toHaveText('任务看板');
            await expect(theme).toHaveValue('default');
            await expect(density).toHaveValue('medium');
            await expect(page.getByRole('button', {name: '载入快照', exact: true})).toBeDisabled();
            const current = await page.evaluateHandle(() => (window as DocsWindow).zui.Mindmap.get('#statusMap')!);
            await page.locator('.VPSidebar a[href*="/virtualize/"]').first().click();
            await expect.poll(() => current.evaluate(map => map.destroyed && !map.element.isConnected)).toBe(true);
            await current.dispose();
        }
        expect(errors).toEqual([]);
    });
}

test('Mindmap preview uses the published styles at 120px with JavaScript disabled', async ({browser, baseURL, request}) => {
    const markup = await request.get(new URL('assets/mindmap/preview.html', baseURL).href);
    expect(markup.ok()).toBe(true);
    const html = await markup.text();
    const colors: string[] = [];
    for (const theme of ['light', 'dark'] as const) {
        const page = await browser.newPage({javaScriptEnabled: false, colorScheme: theme, viewport: {width: 120, height: 120}});
        try {
            const url = new URL('__mindmap_preview__.html', baseURL).href;
            await page.route(url, route => route.fulfill({
                contentType: 'text/html; charset=utf-8',
                body: `<!doctype html><html class="${theme}"><head><link rel="stylesheet" href="zui/zui.css"></head><body>${html}</body></html>`,
            }));
            await page.goto(url);
            const image = page.getByRole('img', {name: /脑图/});
            await expect(image).toBeVisible();
            expect(await image.boundingBox()).toEqual({x: 0, y: 0, width: 120, height: 120});
            colors.push(await image.evaluate(el => getComputedStyle(el).color));
            await expect(image.locator('.col span')).toHaveCount(5);
            for (const box of await image.locator('.col span').all()) {
                await expect(box).toBeVisible();
            }
            await image.screenshot({path: `test-results/mindmap-evidence/preview-${theme}.png`});
        } finally {
            await page.close();
        }
    }
    expect(colors[0]).not.toEqual(colors[1]);
});
