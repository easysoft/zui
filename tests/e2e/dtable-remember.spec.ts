import {expect, test} from '@playwright/test';
import type {Page} from '@playwright/test';

async function mountTables(page: Page) {
    // The playground handles Vite's initial dependency optimization and loads the checkbox styles.
    await page.locator('#datatableExample .dtable-header').first().waitFor({timeout: 60_000});
    await page.evaluate(async (mainPath) => {
        const {DTable} = await import(mainPath) as typeof import('@zui/dtable');
        const panel = document.createElement('main');
        document.body.replaceChildren(panel);
        for (const [id, key, storage] of [['local', 'A', 'local'], ['other', 'B', 'local'], ['session', 'A', 'session']] as const) {
            const host = document.createElement('div');
            host.id = id;
            panel.append(host);
            new DTable(host, {
                width: 320, height: 150, rowHeight: 30, plugins: ['checkable', 'remember'],
                remember: {key, storage}, 'aria-label': id,
                cols: [{name: 'id', title: '编号', width: 90, checkbox: true, fixed: 'left'}, {name: 'name', title: '任务', width: 450}],
                data: Array.from({length: 30}, (_, i) => ({id: String(i + 1), name: '任务 ' + (i + 1)})),
            });
        }
    }, '/lib/dtable/src/main.ts');
}

const row = (page: Page, host: string, id: number) => page.locator(`#${host} [data-col="id"][data-row="${id}"]`);

test('remembers independent tables and restores only local records in a new tab', async ({context, page}) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/dtable/');
    await mountTables(page);
    await row(page, 'local', 3).locator('label').click();
    await row(page, 'other', 1).locator('label').click();
    await row(page, 'session', 2).locator('label').click();
    const table = page.getByRole('table', {name: 'local'});
    await table.press('ArrowDown');
    await table.press('ArrowRight');
    await page.reload();
    await mountTables(page);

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

    const independent = await context.newPage();
    independent.on('pageerror', error => errors.push(error.message));
    await independent.goto('/dtable/');
    await mountTables(independent);
    await checkLocalTables(independent);
    await expect(row(independent, 'session', 2).getByRole('checkbox')).not.toBeChecked();
    await expect(independent.locator('vite-error-overlay')).toHaveCount(0);
    expect(errors).toEqual([]);
});
