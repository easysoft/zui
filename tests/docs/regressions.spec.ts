import {readFileSync} from 'node:fs';
import Path from 'node:path';
import {expect, test as baseTest} from '@playwright/test';

import type {Page} from '@playwright/test';

type TableInstance = {
    element: HTMLElement;
    destroyed: boolean;
    options: {plugins?: string[]; getCellSpan?: unknown};
};
type RegressionWindow = Window & {
    zui: {
        DTable: {getAll: () => TableInstance[]; get: (selector: string) => TableInstance};
        Dashboard: new (selector: string, options: Record<string, unknown>) => unknown;
    };
    docsRegression?: {previous: TableInstance[]};
};

const test = baseTest.extend({
    page: async ({page, baseURL}, use) => {
        const errors: string[] = [];
        const origin = new URL(baseURL!).origin;
        page.on('pageerror', error => errors.push(error.message));
        page.on('response', (response) => {
            if (response.url().startsWith(origin) && response.status() >= 400) {
                errors.push(`${response.status()} ${response.url()}`);
            }
        });
        page.on('requestfailed', (request) => {
            const error = request.failure()?.errorText;
            if (request.url().startsWith(origin) && error !== 'net::ERR_ABORTED') {
                errors.push(`${error} ${request.url()}`);
            }
        });
        await use(page);
        expect(errors, 'Page errors and failed same-origin resources').toEqual([]);
    },
});

test('component covers navigate from the preview and stay usable with extension layout styles', async ({page}) => {
    await page.setViewportSize({width: 320, height: 844});
    await page.goto('lib/previews.html');
    // Some extension bundles style their own containers and append their name to the site title.
    await page.addStyleTag({content: '.container { min-width: 1200px; }'});
    await page.locator('.VPNavBarTitle .title > span:last-child').evaluate((title) => {
        title.textContent = 'ZUI 3 + example-extension';
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await expect(page.locator('.VPNavBarHamburger')).toBeInViewport({ratio: 1});

    const cover = page.locator('.component-cover-gallery figure').first();
    await expect(cover.getByRole('link', {name: '按钮'})).toHaveCount(1);
    await cover.click();
    await expect(page.locator('h1')).toHaveText('按钮');
});

test('checkbox examples show a focus outline for keyboard navigation', async ({page}) => {
    await page.goto('lib/forms/checkbox/');
    const checkbox = page.getByRole('checkbox', {name: '接收项目动态'});
    await checkbox.click();
    await expect(checkbox).toBeChecked();
    await expect(checkbox).toHaveCSS('outline-style', 'none');

    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(checkbox).toBeFocused();
    await expect(checkbox).not.toHaveCSS('outline-style', 'none');
    await expect(checkbox).not.toHaveCSS('outline-color', 'rgba(0, 0, 0, 0)');
    await checkbox.press('Space');
    await expect(checkbox).not.toBeChecked();
});

test('API tables keep names and selectable types readable while scrolling by keyboard', async ({page}) => {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto('lib/forms/segmented/');
    const table = page.getByRole('group', {name: '参数表'}).first();
    const name = table.getByRole('rowheader', {name: 'items', exact: true});
    const row = table.getByRole('row').filter({has: page.getByRole('rowheader', {name: 'items', exact: true})});
    const type = row.getByRole('cell').first();
    const union = '(string | number | SegmentedItem)[] | DatalistRef';
    await expect(type).toHaveText(union);
    expect(await type.evaluate((element) => {
        const selection = window.getSelection()!;
        selection.selectAllChildren(element);
        const text = selection.toString();
        selection.removeAllRanges();
        return text;
    })).toBe(union);
    expect(await table.evaluate(el => el.scrollWidth === el.clientWidth)).toBe(true);

    await page.setViewportSize({width: 320, height: 844});
    await table.focus();
    const initialX = (await name.boundingBox())!.x;
    const initialTypeX = (await type.boundingBox())!.x;
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => table.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    expect((await type.boundingBox())!.x).toBeLessThan(initialTypeX);
    expect((await name.boundingBox())!.x).toBeCloseTo(initialX, 0);
    await expect(table).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('API row headers distinguish required values from options with defaults', async ({page}) => {
    await page.goto('lib/controls/time-span/');
    const props = page.getByRole('group', {name: '参数表'}).first();
    await expect(props.getByRole('rowheader', {name: 'time 必需', exact: true})).toBeVisible();
    await expect(props.getByRole('rowheader', {name: 'format', exact: true})).toBeVisible();
    await page.goto('lib/forms/datetime-picker/time.html');
    const name = page.getByRole('rowheader', {name: 'minuteStep', exact: true});
    const row = page.getByRole('row').filter({has: name});
    await expect(row.getByRole('cell').nth(1)).toHaveText('5');
});

async function switchTablePage(page: Page, title: string) {
    await page.evaluate(() => {
        const target = window as unknown as RegressionWindow;
        target.docsRegression = {previous: target.zui.DTable.getAll()};
    });
    await page.locator('.VPSidebar').getByRole('link', {name: title, exact: true}).click();
    await expect(page.locator('h1')).toHaveText(title);
    await expect.poll(() => page.evaluate(() => {
        const target = window as unknown as RegressionWindow;
        // Keeping this object proves navigation stayed in the same document.
        return !!target.docsRegression && target.docsRegression.previous.length > 0
            && target.docsRegression.previous.every(instance => instance.destroyed && !instance.element.isConnected)
            && target.zui.DTable.getAll().every(instance => instance.element.isConnected);
    }), {message: 'Client-side navigation must destroy every previous DTable instance'}).toBe(true);
}

async function checkTableTabs(page: Page, examples: [string, string?][]) {
    for (const [id, initialStatus] of examples) {
        const table = page.locator(`#${id}`);
        const tabIndex = await table.evaluate(element => [...document.querySelectorAll('.plugin-tabs')].indexOf(element.closest('.plugin-tabs')!));
        const tabs = page.locator('.plugin-tabs').nth(tabIndex);
        const previous = await page.evaluateHandle(id => (window as unknown as RegressionWindow).zui.DTable.get(`#${id}`), id);
        await tabs.getByRole('tab', {name: '完整代码', exact: true}).click();
        await expect.poll(() => previous.evaluate(instance => instance.destroyed && !instance.element.isConnected)).toBe(true);
        await previous.dispose();
        await expect(table).toHaveCount(0);
        await tabs.getByRole('tab', {name: '示例', exact: true}).click();
        await expect(table.locator('.dtable-cell').first()).toBeVisible();
        if (initialStatus) {
            await expect(page.locator(`#${id}-status`)).toHaveText(initialStatus);
        }
        await expect.poll(() => page.evaluate(id => (window as unknown as RegressionWindow).zui.DTable.getAll().filter(instance => instance.element.id === id).length, id)).toBe(1);
    }
}

test('F04: DTable and plugin examples release instances on tab and page changes', async ({page}) => {
    await page.goto('lib/data/dtable/');
    for (let visit = 0; visit < 2; visit++) {
        const basic = page.locator('#dtable-basic');
        await basic.scrollIntoViewIfNeeded();
        await expect(basic).toContainText('客户服务门户');
        const checkable = page.locator('#dtable-checkable');
        await checkable.locator('.dtable-body [data-row="1"][data-col="project"]').click({position: {x: 150, y: 15}});
        await expect(page.locator('#dtable-checkable-status')).toHaveText('已选行：1');
        const checkAll = checkable.locator('.dtable-header').getByRole('checkbox');
        await checkAll.press('Space');
        await expect(page.locator('#dtable-checkable-status')).toHaveText('已选行：1、2、3、4、5');
        await checkAll.press('Space');
        await expect(page.locator('#dtable-checkable-status')).toHaveText('已选行：无');

        const nested = page.locator('#dtable-nested');
        const parentToggle = nested.locator('[data-row="1"] .dtable-nested-toggle');
        await parentToggle.click();
        await expect(page.locator('#dtable-nested-status')).toHaveText('已折叠父行：1');
        await expect(nested.locator('.dtable-body [data-row="2"]')).toHaveCount(0);
        await parentToggle.click();
        await expect(page.locator('#dtable-nested-status')).toHaveText('所有父行已展开');

        const renderCell = page.locator('#dtable-render-cell');
        await expect(renderCell.locator('.i-edit').first()).toBeVisible();
        const close = renderCell.getByRole('button', {name: '关闭', exact: true});
        await expect(close).toHaveAttribute('title', '关闭');
        await close.press('Enter');
        await expect(page.locator('#dtable-render-cell-status')).toHaveText('第 1 行：关闭');

        await checkTableTabs(page, [
            ['dtable-checkable', '已选行：无'],
            ['dtable-nested', '所有父行已展开'],
            ['dtable-render-cell', '请点击操作按钮'],
        ]);

        await switchTablePage(page, '数据表格插件');
        const pluginBasic = page.locator('#dtable-plugin-basic');
        await pluginBasic.locator('.dtable-body [data-row="1"]').getByRole('checkbox').press('Space');
        await expect(page.locator('#dtable-plugin-basic-status')).toHaveText('已选行：1');
        await expect(pluginBasic.locator('.dtable-footer')).toContainText('已选择 1 项');
        await expect(page.locator('#dtable-plugin-custom')).toContainText('已完成');
        await expect(page.locator('#dtable-plugin-header-group .dtable-header')).toHaveCSS('height', '70px');
        const pager = page.locator('#dtable-plugin-pager');
        await pager.locator('.dtable-footer [z-go-to-page="2"]').first().click();
        await expect(pager.locator('.dtable-body')).toHaveText('验收测试');
        await expect(pager.locator('.dtable-footer')).toContainText('2/2');

        const cellspan = page.locator('#dtable-cellspan');
        await cellspan.scrollIntoViewIfNeeded();
        await expect(cellspan).toContainText('客户服务门户');
        const merged = cellspan.locator('.dtable-cell[data-row="2"][data-col="progress"]');
        const options = await page.evaluate(() => {
            const table = (window as unknown as RegressionWindow).zui.DTable.get('#dtable-cellspan');
            return {plugins: table.options.plugins, getCellSpan: typeof table.options.getCellSpan};
        });
        expect(options.plugins).toContain('cellspan');
        expect(options.getCellSpan).toBe('function');
        const rowHeight = await cellspan.locator('.dtable-cell[data-row="1"][data-col="progress"]').evaluate(element => element.getBoundingClientRect().height);
        await expect(merged).toHaveCSS('height', `${rowHeight * 2}px`);
        await expect(cellspan.locator('.dtable-body [data-row="1"][data-col="project"]')).toHaveAttribute('aria-rowspan', '2');
        await expect(cellspan.locator('.dtable-cell[data-row="3"][data-col="progress"]')).toBeHidden();
        await expect(cellspan.locator('.dtable-cell[data-col="manager"]')).toHaveCount(0);
        const sortable = page.locator('#dtable-sortable');
        await sortable.scrollIntoViewIfNeeded();
        const source = sortable.locator('.dtable-body [data-row="1"][data-col="id"]');
        await source.hover();
        const sourceBox = await source.boundingBox();
        const targetBox = await sortable.locator('.dtable-body [data-row="3"][data-col="id"]').boundingBox();
        await page.mouse.move(sourceBox!.x + sourceBox!.width / 2, sourceBox!.y + sourceBox!.height / 2);
        await page.mouse.down();
        await page.mouse.move(targetBox!.x + targetBox!.width / 2, targetBox!.y + targetBox!.height / 2, {steps: 15});
        await page.mouse.up();
        await expect(page.locator('#dtable-sortable-status')).toHaveText('当前顺序：2 → 3 → 1 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11 → 12');
        await expect(sortable.locator('.dtable-body [data-col="id"]').first()).toHaveText('2');
        expect(await page.evaluate(() => (window as unknown as RegressionWindow).zui.DTable.get('#dtable-sortable').options.plugins)).toContain('sortable');
        await checkTableTabs(page, [
            ['dtable-plugin-basic', '已选行：无'],
            ['dtable-plugin-custom'],
            ['dtable-plugin-pager'],
            ['dtable-cellspan'],
            ['dtable-sortable', '当前顺序：1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11 → 12'],
            ['dtable-plugin-header-group'],
        ]);
        await expect(pager.locator('.dtable-footer')).toContainText('1/2');
        await switchTablePage(page, '数据表格');
    }
    await page.locator('#dtable-basic').scrollIntoViewIfNeeded();
    await expect(page.locator('#dtable-basic')).toContainText('客户服务门户');
    await page.locator('.VPSidebar').getByRole('heading', {name: '导航与菜单', exact: true}).click();
    await switchTablePage(page, '树形菜单');
    await expect.poll(() => page.evaluate(() => (window as unknown as RegressionWindow).zui.DTable.getAll().length)).toBe(0);
});

async function expectDashboardExampleLayout(page: Page) {
    const blocks = page.locator('#dashboardExample .dashboard-block');
    await expect(blocks).toHaveCount(6);
    const [pending, progress, acceptance, release, team, notice] = await blocks.evaluateAll(elements => elements.map((element) => {
        const {left, top, right, bottom} = element.getBoundingClientRect();
        return {left, top, right, bottom};
    }));
    expect(progress.top).toBe(pending.top);
    expect(acceptance.top).toBe(pending.top);
    expect(progress.left).toBeGreaterThan(pending.right);
    expect(acceptance.left).toBeGreaterThan(progress.right);
    expect(release.top).toBeGreaterThan(pending.bottom);
    expect(team.top).toBe(release.top);
    expect(release.right).toBeCloseTo(progress.right, 0);
    expect(team.left).toBeCloseTo(acceptance.left, 0);
    expect(notice.top).toBeGreaterThan(release.bottom);
    expect(notice.left).toBe(pending.left);
    expect(notice.right).toBeCloseTo(acceptance.right, 0);

    for (const block of await blocks.all()) {
        const title = block.locator('.dashboard-block-title');
        const body = block.locator('.dashboard-block-body');
        await expect(title).not.toBeEmpty();
        await expect(body).not.toBeEmpty();
        const headerBox = await block.locator('.dashboard-block-header').boundingBox();
        const bodyBox = await body.boundingBox();
        expect(bodyBox!.y, await title.innerText()).toBeGreaterThanOrEqual(headerBox!.y + headerBox!.height - 1);
        expect(bodyBox!.height).toBeGreaterThan(0);
        expect(await body.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
        await expect(body).toHaveCSS('overflow-y', 'auto');
    }
}

for (const width of [1280, 390]) {
    test(`F06: Dashboard preview and copied HTML preserve multi-column, text and full-panel layouts at ${width}px`, async ({page, baseURL}) => {
        await page.setViewportSize({width, height: 900});
        await page.goto('lib/interaction/dashboard/');
        await expectDashboardExampleLayout(page);
        await page.getByRole('tab', {name: 'HTML', exact: true}).click();
        const snippet = page.locator('.language-html').first();
        const code = await snippet.locator('pre code').innerText();
        const source = readFileSync(Path.resolve(import.meta.dirname, '../../lib/dashboard/docs/index.md'), 'utf8');
        expect(code.trim(), 'The published copyable code must match its source').toBe(source.match(/```html\n([\s\S]*?)\n```/)?.[1].trim());
        await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
        await snippet.locator('button.copy').click();
        await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(code);

        const url = new URL('__dashboard_example__.html', baseURL).href;
        await page.route(url, route => route.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="zui/zui.css"><script src="zui/zui.js"></script></head><body>${code}</body></html>`,
        }));
        await page.goto(url);
        await expectDashboardExampleLayout(page);
        expect(await page.locator('script[src]').evaluateAll(nodes => nodes.map(node => (node as HTMLScriptElement).src))).toEqual([new URL('zui/zui.js', baseURL).href]);
        expect(await page.locator('link[rel="stylesheet"]').evaluateAll(nodes => nodes.map(node => (node as HTMLLinkElement).href))).toEqual([new URL('zui/zui.css', baseURL).href]);

        // Exercise the full-panel content contract described below the copied example.
        await page.evaluate(() => {
            const element = document.createElement('div');
            element.id = 'dashboardPanel';
            document.body.append(element);
            new (window as unknown as RegressionWindow).zui.Dashboard('#dashboardPanel', {
                grid: 1,
                blocks: [{id: 'panel', size: 'xs', content: {html: `<div class="panel"><div class="panel-heading"><div class="panel-title">完整面板</div></div><div class="panel-body">${'<p>面板中的详细内容</p>'.repeat(30)}</div></div>`}}],
            });
        });
        const panelBlock = page.locator('#dashboardPanel .dashboard-block');
        await panelBlock.scrollIntoViewIfNeeded();
        const panel = panelBlock.locator('.panel');
        await expect(panel).toBeVisible();
        await expect(panelBlock.locator('.dashboard-block-title')).toBeEmpty();
        const panelBox = (await panel.boundingBox())!;
        const blockBox = (await panelBlock.boundingBox())!;
        for (const dimension of ['x', 'y', 'width', 'height'] as const) {
            expect(panelBox[dimension], `Full panel ${dimension}`).toBeCloseTo(blockBox[dimension], 0);
        }
        const headingBox = (await panel.locator('.panel-heading').boundingBox())!;
        const bodyBox = (await panel.locator('.panel-body').boundingBox())!;
        expect(bodyBox.y).toBeGreaterThanOrEqual(headingBox.y + headingBox.height - 1);
        expect(await panel.locator('.panel-body').evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
        await expect(panel.locator('.panel-body')).toHaveCSS('overflow-y', 'auto');
    });
}

for (const kind of ['date', 'datetime']) {
    test(`date shortcuts fill the ${kind} picker from the menu and footer`, async ({page}) => {
        await page.goto(`lib/forms/datetime-picker/${kind}.html`);
        const fixedTime = await page.evaluate(() => new Date(2026, 8, 14, 15, 30).getTime());
        await page.clock.setFixedTime(fixedTime);
        // Shortcuts calculate their dates when the component initializes.
        await page.reload();

        const time = kind === 'datetime' ? ' 15:30' : '';
        for (const [section, label, expected] of [['menu', '一周之后', '2026-09-21'], ['actions', '一个月', '2026-10-14']]) {
            const input = page.locator(`[data-doc-example="${kind}-${section}"] input`).first();
            await input.click();
            await page.getByText(label, {exact: true}).click();
            await expect(input).toHaveValue(`${expected}${time}`);
            await page.locator('h1').click();
        }
    });
}
