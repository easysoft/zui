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

test('home theme presets become actionable when the home page hydrates', async ({page}) => {
    await page.setViewportSize({width: 390, height: 900});
    await page.emulateMedia({colorScheme: 'dark', reducedMotion: 'reduce'});
    let release!: () => void;
    const download = new Promise<void>((resolve) => {
        release = resolve;
    });
    const homeChunk = '**/assets/index.md.*.lean.js';
    const requested = page.waitForRequest(homeChunk);
    await page.route(homeChunk, async (route) => {
        await download;
        await route.continue();
    });
    const forest = page.getByRole('group', {name: '主题'}).getByRole('button', {name: '应用森林绿主题'});
    try {
        await page.goto('./', {waitUntil: 'commit'});
        await requested;
        await expect(forest).toBeDisabled();
        await expect(page.getByRole('heading', {level: 1})).toBeVisible();
        await expect(page.getByRole('link', {name: '快速开始', exact: true}).first()).toHaveAttribute('href', /guide\/start\//);
    } finally {
        release();
    }
    await expect(forest).toBeEnabled();
    await forest.click();
    await expect(forest).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.home-demo-result > .btn.primary')).toHaveCSS('--color-primary-500', '#35644b');
});
