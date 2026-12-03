import {expect, test} from '@playwright/test';

test('read the installation guide while the ZUI runtime is downloading', async ({page}) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    let release!: () => void;
    const download = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route('**/zui/zui.js*', async (route) => {
        await download;
        await route.continue();
    });
    try {
        await page.goto('guide/start/#下载使用', {waitUntil: 'commit'});
        await expect(page.locator('.vp-doc h1')).toHaveText('快速上手');
        await expect(page.getByRole('link', {name: '下载本站构建', exact: true})).toBeInViewport();
        expect(await page.evaluate(() => 'zui' in window)).toBe(false);
    } finally {
        release();
    }
    await page.waitForLoadState('load');
    await page.waitForFunction(() => 'zui' in window);
    expect(errors).toEqual([]);
});
