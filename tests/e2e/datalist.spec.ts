import {expect, test} from '@playwright/test';

test('List and Picker share a page datalist through their vanilla entry points', async ({page}) => {
    await page.goto('/list/');
    await page.locator('#libPage.is-loaded').waitFor();
    await page.evaluate(async ([listPath, pickerPath]) => {
        const [{List}, {Picker}] = await Promise.all([
            import(listPath) as Promise<typeof import('@zui/list')>,
            import(pickerPath) as Promise<typeof import('@zui/picker')>,
        ]);
        document.body.innerHTML = `
            <ul id="team-list"></ul><div id="team-picker"></div>
            <datalist id="form:teams">
                <option value="dev" label="研发" data-code="001"></option>
                <option value="qa" label="测试" disabled></option>
            </datalist>`;
        new List('#team-list', {items: '#form:teams', itemKey: 'value'});
        new Picker('#team-picker', {items: '#form:teams', defaultValue: 'dev'});
    }, ['/lib/list/src/main.ts', '/lib/picker/src/main.ts']);

    await expect(page.locator('#team-list [z-key="dev"]')).toContainText('研发');
    await expect(page.locator('#team-list [z-key="qa"] .listitem')).toHaveClass(/disabled/);
    await expect(page.locator('#team-picker')).toContainText('研发');
});
