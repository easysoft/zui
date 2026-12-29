import {expect, test} from '@playwright/test';
import type {Page} from '@playwright/test';
import type {DTableOptions} from '@zui/dtable';

type TableProfile = [hostId: string, remember: NonNullable<DTableOptions['remember']>, id?: string];

async function mountTables(page: Page, tables: TableProfile[]) {
    // The playground handles Vite's initial dependency optimization and loads the checkbox styles.
    await page.locator('#datatableExample .dtable-header, main > [data-testid] .dtable-header').first().waitFor({timeout: 60_000});
    await page.evaluate(async ({mainPath, tables}) => {
        const {DTable} = await import(mainPath) as typeof import('@zui/dtable');
        for (const host of document.querySelectorAll<HTMLElement>('main > [data-testid]')) {
            DTable.get(host)?.destroy();
        }
        const panel = document.createElement('main');
        document.body.replaceChildren(panel);
        for (const [hostId, remember, id] of tables) {
            const host = document.createElement('div');
            host.id = hostId;
            host.dataset.testid = hostId || 'anonymous';
            panel.append(host);
            new DTable(host, {
                id, parent: panel,
                width: 320, height: 150, rowHeight: 30, plugins: ['checkable', 'remember'],
                remember, 'aria-label': hostId || 'anonymous',
                cols: [{name: 'id', title: '编号', width: 90, checkbox: true, fixed: 'left'}, {name: 'name', title: '任务', width: 450}],
                data: Array.from({length: 30}, (_, i) => ({id: String(i + 1), name: '任务 ' + (i + 1)})),
            });
        }
    }, {mainPath: '/lib/dtable/src/main.ts', tables});
}

const row = (page: Page, host: string, id: number) => page.getByTestId(host).locator(`[data-col="id"][data-row="${id}"]`);

test('clears memory on reload and restores only local records in a new tab', async ({context, page}) => {
    test.setTimeout(90_000);
    const tables: TableProfile[] = [
        ['local', {key: 'A', storage: 'local'}], ['other', {key: 'B', storage: 'local'}],
        ['session', {key: 'A', storage: 'session'}], ['memory', 'A'],
    ];
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/dtable/');
    await mountTables(page, tables);
    await row(page, 'local', 3).locator('label').click();
    await row(page, 'other', 1).locator('label').click();
    await row(page, 'session', 2).locator('label').click();
    await row(page, 'memory', 1).locator('label').click();
    await expect(row(page, 'memory', 1).getByRole('checkbox')).toBeChecked();
    const table = page.getByRole('table', {name: 'local'});
    await table.press('ArrowDown');
    await table.press('ArrowRight');
    await page.reload();
    await mountTables(page, tables);

    async function checkLocalTables(tab: Page) {
        await expect(tab.locator('#local .dtable')).toHaveClass(/dtable-scrolled-down/);
        await expect(tab.locator('#local .dtable')).toHaveClass(/dtable-scrolled-right/);
        await expect(row(tab, 'local', 1)).toHaveCount(0);
        await expect(row(tab, 'local', 3).getByRole('checkbox')).toBeChecked();
        await expect(row(tab, 'other', 1).getByRole('checkbox')).toBeChecked();
        await expect(row(tab, 'other', 3).getByRole('checkbox')).not.toBeChecked();
    }
    await checkLocalTables(page);
    await expect(row(page, 'session', 2).getByRole('checkbox')).toBeChecked();
    await expect(row(page, 'session', 3).getByRole('checkbox')).not.toBeChecked();
    await expect(page.getByTestId('memory').getByRole('checkbox', {checked: true})).toHaveCount(0);

    const independent = await context.newPage();
    independent.on('pageerror', error => errors.push(error.message));
    await independent.goto('/dtable/');
    await mountTables(independent, tables);
    await checkLocalTables(independent);
    await expect(row(independent, 'session', 2).getByRole('checkbox')).not.toBeChecked();
    await expect(independent.locator('vite-error-overlay')).toHaveCount(0);
    expect(errors).toEqual([]);
});

test('uses the configured table ID, the mount ID, then the page URL for automatic keys', async ({page}) => {
    await page.goto('/dtable/?view=tasks');
    await mountTables(page, [['task-host', true, 'tasks'], ['', true]]);
    await row(page, 'task-host', 2).locator('label').click();
    await row(page, 'anonymous', 3).locator('label').click();

    const tables: TableProfile[] = [['tasks', true], ['', true]];
    await mountTables(page, tables);
    await expect(row(page, 'tasks', 2).getByRole('checkbox')).toBeChecked();
    await expect(row(page, 'anonymous', 3).getByRole('checkbox')).toBeChecked();

    await page.evaluate(() => history.replaceState({}, '', '/dtable/?view=issues'));
    await mountTables(page, tables);
    await expect(row(page, 'tasks', 2).getByRole('checkbox')).toBeChecked();
    await expect(row(page, 'anonymous', 3).getByRole('checkbox')).not.toBeChecked();

    await page.reload();
    await mountTables(page, tables);
    await expect(row(page, 'tasks', 2).getByRole('checkbox')).not.toBeChecked();
});
