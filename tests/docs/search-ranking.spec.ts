import {expect, test} from '@playwright/test';

test('exact component names open their main pages while method queries find sections', async ({page}) => {
    await page.goto('guide/start/');
    const trigger = page.getByRole('button', {name: '搜索文档'});
    await trigger.click();
    const input = page.locator('#localsearch-input');
    const first = page.locator('.VPLocalSearchBox .result').first();
    for (const [query, expected] of [
        ['Tooltip', '/lib/feedback/tooltip/#提示消息'],
        ['DTable', '/lib/data/dtable/#数据表格'],
        ['按钮', '/lib/controls/button/#按钮'],
        ['SearchBox', '/lib/forms/search-box/#搜索框'],
        ['search-box', '/lib/forms/search-box/#搜索框'],
        ['getCellValue', '/lib/data/dtable/#方法'],
    ]) {
        await input.fill(query);
        await expect.poll(async () => decodeURI(await first.getAttribute('href') ?? '')).toMatch(new RegExp(`${expected}$`));
    }
    await input.press('Enter');
    await expect(page.locator('main h1')).toHaveText('数据表格');
    await expect.poll(() => decodeURI(new URL(page.url()).hash)).toBe('#方法');
});
