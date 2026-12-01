import AxeBuilder from '@axe-core/playwright';
import {expect, test} from '@playwright/test';
import {readFileSync} from 'node:fs';

import type {Page} from '@playwright/test';

function captureCopies(page: Page) {
    return page.addInitScript(() => {
        const calls: string[] = [];
        Object.assign(window, {copyCalls: calls});
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async (text: string) => {
            calls.push(text);
        }}});
    });
}

for (const colorScheme of ['light', 'dark'] as const) {
    test(`hero demo and install section stay readable in ${colorScheme}`, async ({page}) => {
        await page.emulateMedia({colorScheme, reducedMotion: 'reduce'});
        await page.goto('./');
        for (const selector of ['.home-hero', '.home-showcase']) {
            await page.locator(selector).scrollIntoViewIfNeeded();
            // Demo results show ZUI's unmodified default skins, whose contrast belongs to the framework.
            const result = await new AxeBuilder({page}).include(selector).exclude('.home-demo-result > .btn').exclude('.home-stage-canvas').withRules(['color-contrast']).analyze();
            expect(result.violations, `${selector} text must meet the contrast ratio`).toEqual([]);
        }
    });
}

test('hero demo runs its code and applies site-wide theme presets', async ({page}) => {
    await page.goto('./');
    await expect(page.getByRole('link', {name: '浏览组件', exact: true})).toHaveAttribute('href', /\/lib\/components\/$/);
    await expect(page.locator('[data-demo="message"][data-depth="0"] code')).toContainText('zui.Messager.show(\'你好，ZUI！\')');

    await page.getByRole('group', {name: '运行效果'}).getByRole('button', {name: '显示消息', exact: true}).click();
    await expect(page.locator('.messager').filter({hasText: '你好，ZUI！'})).toBeVisible();

    const themes = page.getByRole('group', {name: '主题', exact: true});
    await expect(themes.getByRole('button', {name: '应用ZUI 蓝主题'})).toHaveAttribute('aria-pressed', 'true');
    await themes.getByRole('button', {name: '应用落日橙主题'}).click();
    await expect(themes.getByRole('button', {name: '应用落日橙主题'})).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('zui-docs-theme-v1')!).settings.preset)).toBe('sunset');
    await expect(page.locator('.home-feature-theme')).toHaveCSS('border-radius', '0px');

    await page.getByRole('button', {name: '主题', exact: true}).click();
    await expect(page.getByRole('region', {name: '主题设置'}).getByRole('button', {name: /落日橙/})).toHaveAttribute('aria-pressed', 'true');
});

test('the hero deck promotes a back card and its examples run from the displayed HTML', async ({page}) => {
    await page.goto('./');
    const deck = page.locator('.home-demo-deck');
    const front = deck.locator('[data-depth="0"]');
    const result = front.locator('.home-demo-result');
    await expect(deck.locator('.home-demo-card')).toHaveCount(4);
    const backFaces = deck.locator('.home-demo[inert]');
    await expect(backFaces).toHaveCount(3);
    for (const face of await backFaces.all()) {
        await expect(face).toBeVisible();
        await expect(face).toHaveCSS('opacity', '1');
        await expect(face.locator('.home-demo-result > *').first()).toBeVisible();
    }
    const initialHeight = await deck.evaluate(element => element.clientHeight);
    const checklist = deck.locator('[data-demo="release-checklist"] .home-demo');
    const readPreview = () => checklist.locator('.home-demo-preview').evaluate(element => ({
        width: element.clientWidth, height: element.clientHeight, text: element.textContent,
    }));
    const before = await readPreview();
    await deck.getByRole('button', {name: '查看发布清单'}).click({position: {x: 12, y: 16}});
    await expect(front).toHaveAttribute('data-demo', 'release-checklist');
    expect(await readPreview()).toEqual(before);
    const finish = result.getByRole('button', {name: '完成检查'});
    await expect(finish).toBeDisabled();
    await result.getByRole('checkbox', {name: '校对文档'}).check();
    await result.getByRole('checkbox', {name: '运行测试'}).check();
    await finish.click();
    await expect(page.locator('.messager').filter({hasText: '已通过发布检查'})).toBeVisible();

    await deck.getByRole('button', {name: '查看成员检索'}).press('Enter');
    await expect(front).toHaveAttribute('data-demo', 'member-search');
    const search = result.getByPlaceholder('搜索姓名或职能');
    await search.fill('设计');
    expect(await deck.evaluate(element => element.clientHeight)).toBe(initialHeight);
    await expect(result.getByText('陈晨', {exact: true})).toBeHidden();
    await result.getByText('林悦', {exact: true}).click();
    await expect(page.locator('.messager').filter({hasText: 'lin.yue@example.com'})).toBeVisible();
    await search.fill('无匹配');
    await expect(result.getByText('未找到成员', {exact: true})).toBeVisible();

    await page.clock.setFixedTime(new Date('2026-12-01T12:00:00Z'));
    await deck.getByRole('button', {name: '查看评审预约'}).press('Space');
    await expect(front).toHaveAttribute('data-demo', 'review-booking');
    const date = result.getByRole('textbox', {name: '评审日期'});
    const confirm = result.getByRole('button', {name: '确认预约'});
    await confirm.click();
    await expect(page.locator('.messager').filter({hasText: '请选择评审日期'})).toBeVisible();
    await expect(page.locator('.messager').filter({hasText: '已预约'})).toHaveCount(0);
    await expect(date).toBeFocused();
    await page.locator('.date-picker-menu [data-date="2026-12-10"] button').click();
    await expect(date).toHaveValue('2026-12-10');
    await result.getByText('14:00', {exact: true}).click();
    await expect(result.getByRole('radio', {name: '14:00'})).toBeChecked();
    await confirm.click();
    await expect(page.locator('.messager').filter({hasText: '已预约 2026-12-10 14:00'})).toBeVisible();
    await deck.getByRole('button', {name: '查看发布清单'}).press('Enter');
    await expect(finish).toBeEnabled();
});

test('reduced-motion users can switch the deck and copy each complete HTML example', async ({page}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await captureCopies(page);
    await page.goto('./');
    const deck = page.locator('.home-demo-deck');
    const front = deck.locator('[data-depth="0"]');
    for (const [title, slug] of [['发布清单', 'release-checklist'], ['成员检索', 'member-search'], ['评审预约', 'review-booking'], ['消息提示', 'message']]) {
        const source = readFileSync(`docs/_/.vitepress/theme/home-demo-examples/${slug}.html`, 'utf8').trimEnd();
        expect(source).not.toMatch(/zui\/zui\.(?:css|js)/);
        await deck.getByRole('button', {name: `查看${title}`}).press('Enter');
        await expect(front).toHaveAttribute('data-demo', slug);
        expect(await deck.evaluate(element => element.getAnimations({subtree: true}).length)).toBe(0);
        expect((await front.locator('code').textContent())?.trimEnd()).toBe(source);
        await front.getByRole('button', {name: /^复制/}).click();
        await expect.poll(() => page.evaluate(() => (window as unknown as {copyCalls: string[]}).copyCalls.at(-1))).toBe(source);
    }
    await expect(front.getByRole('button', {name: '显示消息'})).toBeVisible();
});

test('install tabs switch by keyboard and copy the visible code', async ({page}) => {
    await captureCopies(page);
    await page.goto('./');
    const tabs = page.getByRole('tablist', {name: '接入方式'});
    const download = tabs.getByRole('tab', {name: '下载构建'});
    await expect(download).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.home-install').getByRole('tabpanel')).toHaveCount(1);
    await expect(page.getByRole('link', {name: /^下载 zui-.+\.zip$/})).toHaveAttribute('href', /\/zui-[\d.]+\.zip$/);

    await download.focus();
    await page.keyboard.press('ArrowRight');
    const cdn = tabs.getByRole('tab', {name: 'CDN'});
    await expect(cdn).toBeFocused();
    await expect(cdn).toHaveAttribute('aria-selected', 'true');
    await expect(download).toHaveAttribute('tabindex', '-1');
    await page.keyboard.press('End');
    const npm = tabs.getByRole('tab', {name: 'npm'});
    await expect(npm).toBeFocused();
    const panel = page.getByRole('tabpanel', {name: 'npm'});
    await expect(panel).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(download).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(npm).toBeFocused();

    const copy = panel.getByRole('button', {name: '复制入口模块'});
    await copy.click();
    await expect(panel.getByRole('status').last()).toHaveText('已复制入口模块');
    const copied = await page.evaluate(() => (window as unknown as {copyCalls: string[]}).copyCalls);
    expect(copied).toEqual([await panel.locator('.home-code').last().locator('code').textContent().then(text => text!.trimEnd())]);
    expect(copied[0]).toContain('import \'zui/css\';');
    for (const button of await page.locator('.home-code-body button.copy').all()) await expect(button).toBeHidden();
});

test('home install code and share metadata stay available without JavaScript', async ({browser, baseURL}) => {
    const context = await browser.newContext({javaScriptEnabled: false});
    const page = await context.newPage();
    try {
        await page.goto(baseURL!);
        await expect(page.getByRole('tablist')).toHaveCount(0);
        for (const label of ['下载构建', 'CDN', 'npm 安装', '入口模块']) {
            await expect(page.locator('.home-code-label', {hasText: label}).first()).toBeVisible();
        }
        await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
        const image = await page.locator('meta[property="og:image"]').getAttribute('content');
        expect(image).toMatch(/^https:\/\/.+\/og-image\.png$/);
        await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', image!);
        const response = await page.request.get(new URL('og-image.png', baseURL).href);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toBe('image/png');
    } finally {
        await context.close();
    }
});
