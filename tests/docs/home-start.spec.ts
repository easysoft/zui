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
            const result = await new AxeBuilder({page}).include(selector).exclude('.home-demo-result .btn').exclude('.home-stage-canvas').withRules(['color-contrast']).analyze();
            expect(result.violations, `${selector} text must meet the contrast ratio`).toEqual([]);
        }
    });
}

test('hero demo runs its code and applies site-wide theme presets', async ({page}) => {
    await page.goto('./');
    await expect(page.getByRole('link', {name: '浏览组件', exact: true})).toHaveAttribute('href', /\/lib\/components\/$/);
    await expect(page.locator('[data-demo="message"][data-depth="0"] code')).toContainText('zui.Messager.show(\'Hello ZUI 3!\')');

    await page.getByRole('group', {name: '运行效果'}).getByRole('button', {name: '点击这里'}).click();
    await expect(page.locator('.messager').filter({hasText: 'Hello ZUI 3!'})).toBeVisible();

    const themes = page.getByRole('group', {name: '主题', exact: true});
    await expect(themes.getByRole('link', {name: '自定义主题'}).locator('svg path')).toBeVisible();
    await expect(themes.getByRole('button', {name: '应用ZUI 蓝主题'})).toHaveAttribute('aria-pressed', 'true');
    await themes.getByRole('button', {name: '应用落日橙主题'}).click();
    await expect(themes.getByRole('button', {name: '应用落日橙主题'})).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('zui-docs-theme-v1')!).settings.preset)).toBe('sunset');
    await expect(page.locator('.home-feature-theme')).toHaveCSS('border-radius', '0px');

    await page.getByRole('button', {name: '主题', exact: true}).click();
    await expect(page.getByRole('region', {name: '主题设置'}).getByRole('button', {name: /落日橙/})).toHaveAttribute('aria-pressed', 'true');
});

test('the hero appearance button shows the current mode and shares it with navigation', async ({page}) => {
    await page.emulateMedia({colorScheme: 'light', reducedMotion: 'reduce'});
    await page.goto('./');
    const themes = page.getByRole('group', {name: '主题', exact: true});
    const toggle = themes.getByRole('button', {name: '深色模式', exact: true});
    const sun = toggle.locator('.vpi-sun');
    const moon = toggle.locator('.vpi-moon');
    await expect(sun).toBeVisible();
    await expect(moon).toBeHidden();

    await toggle.click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await page.reload();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(moon).toBeVisible();
    await expect(sun).toBeHidden();

    await toggle.press('Space');
    await expect(sun).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await toggle.press('Tab');
    await expect(themes.getByRole('link', {name: '自定义主题'})).toBeFocused();

    await page.getByRole('button', {name: '主题', exact: true}).click();
    const panel = page.getByRole('region', {name: '主题设置'});
    await expect(panel.getByRole('button', {name: '浅色', exact: true})).toHaveAttribute('aria-pressed', 'true');
    await panel.getByRole('button', {name: '深色', exact: true}).click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(moon).toBeVisible();
});

test('the hero deck rotates its cards and each example runs from the displayed HTML', async ({page}) => {
    await page.emulateMedia({reducedMotion: 'no-preference'});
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
    await expect(deck.locator('.home-demo-result script')).toHaveCount(0);
    await expect(front.locator('.home-demo-attr')).toHaveText(['zui-on-click']);
    await expect(deck.locator('[data-demo="dropdown"] .home-demo-attr')).toHaveText(['zui-create', 'zui-create-dropdown']);
    const initialHeight = await deck.evaluate(element => element.clientHeight);
    expect(initialHeight).toBe(await page.locator('.home-hero-copy').evaluate(element => element.clientHeight));
    const previewHeights = await deck.locator('.home-demo-preview').evaluateAll(nodes => nodes.map(node => node.clientHeight));
    expect(Math.max(...previewHeights)).toBeLessThanOrEqual(initialHeight / 2);

    const form = deck.locator('[data-demo="form"]');
    await form.locator('.home-demo-select').hover({position: {x: 12, y: 120}});
    await expect(form).toHaveClass(/\bis-peeked\b/);
    await expect(deck.locator('[data-demo="dropdown"]')).toHaveClass(/\bis-peeking\b/);
    await expect(deck.locator('[data-demo="dtable"]')).not.toHaveClass(/\bis-peeking\b/);
    await page.mouse.move(0, 0);
    await expect(deck.locator('.is-peeking')).toHaveCount(0);

    const table = deck.locator('[data-demo="dtable"]');
    const readPreview = () => table.locator('.home-demo-preview').evaluate(element => ({
        width: element.clientWidth, height: element.clientHeight, text: element.textContent,
    }));
    const before = await readPreview();
    await deck.getByRole('button', {name: '查看数据表格'}).click({position: {x: 12, y: 16}});
    await expect(front).toHaveAttribute('data-demo', 'dtable');
    await expect(table).toBeFocused();
    await expect(deck.locator('[data-demo="message"]')).toHaveAttribute('data-depth', '3');
    expect(await readPreview()).toEqual(before);
    await expect(result.locator('.dtable')).toHaveCount(1);
    await result.locator('.dtable-cell[data-row="2"][data-col="id"] .dtable-checkbox').click();
    await expect(result.locator('.dtable-cell[data-row="2"].is-checked')).toHaveCount(3);
    await expect(result.locator('.dtable-cell.is-checked')).toHaveCount(3);

    await deck.getByRole('button', {name: '查看表单'}).press('Enter');
    await expect(front).toHaveAttribute('data-demo', 'form');
    // A floating menu follows its moving card. Finish the card transition before
    // Playwright tries to scroll an option in that menu into a stable position.
    await form.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
    const readForm = () => result.locator('form').evaluate(element => Object.fromEntries(new FormData(element as HTMLFormElement)));
    expect(await readForm()).toEqual({owner: 'linyue', date: '', hours: '', color: '#0ea5e9'});
    const owner = result.locator('[zui-create="picker"]');
    await expect(owner).toHaveAttribute('data-items', '#taskOwners');
    await expect(result.locator('datalist#taskOwners option')).toHaveText(['林悦', '陈晨']);
    await owner.locator('.picker').click();
    const member = page.locator('.picker-menu').getByRole('link', {name: '陈晨', exact: true});
    await expect(member).toBeInViewport({ratio: 1});
    await member.click();
    const dateInput = result.locator('[zui-create="datePicker"] input[type="text"]');
    await dateInput.click();
    await page.getByRole('button', {name: '今天', exact: true}).click();
    await expect(dateInput).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
    await result.locator('input[name="hours"]').fill('16');
    await result.locator('[zui-create="colorPicker"] .color-picker').click();
    await page.locator('.color-picker-pop.in').getByRole('button', {name: '#22c55e', exact: true}).click();
    const expectedForm = {owner: 'chenchen', date: await dateInput.inputValue(), hours: '16', color: '#22c55e'};
    await expect.poll(readForm).toEqual(expectedForm);
    expect(await deck.evaluate(element => element.clientHeight)).toBe(initialHeight);

    await deck.getByRole('button', {name: '查看下拉菜单'}).press('Space');
    await expect(front).toHaveAttribute('data-demo', 'dropdown');
    await result.getByRole('button', {name: '文件操作'}).click();
    await page.getByRole('link', {name: '编辑', exact: true}).click();
    await expect(page.locator('.messager').filter({hasText: '已选择：编辑'})).toBeVisible();

    await front.focus();
    await page.keyboard.press('ArrowRight');
    await expect(front).toHaveAttribute('data-demo', 'message');
    await expect(front).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(front).toHaveAttribute('data-demo', 'form');
    await expect.poll(readForm).toEqual(expectedForm);
    await expect(form).toBeFocused();
});

for (const width of [1206, 390]) {
    test(`selecting any exposed hero card keeps the movement within the stack at ${width}px`, async ({page}) => {
        await page.setViewportSize({width, height: 900});
        await page.emulateMedia({reducedMotion: 'no-preference'});
        await page.goto('./');
        const deck = page.getByRole('group', {name: 'HTML 交互示例'});
        const position = width === 390 ? {x: 120, y: 12} : {x: 12, y: 120};
        // From the initial order these choices reach successively deeper cards.
        for (const title of ['数据表格', '下拉菜单', '表单']) {
            await deck.getByRole('button', {name: `查看${title}`}).click({position});
            const overflow = await deck.evaluate(async (element) => {
                const cards = Array.from(element.children);
                const stack = element.getBoundingClientRect();
                let peak = 0;
                do {
                    await new Promise<number>(resolve => requestAnimationFrame(resolve));
                    for (const card of cards) {
                        const {right, bottom} = card.getBoundingClientRect();
                        peak = Math.max(peak, right - stack.right, bottom - stack.bottom);
                    }
                } while (cards.some(card => card.getAnimations().length));
                return peak;
            });
            expect(overflow).toBeLessThanOrEqual(1);
            await expect(deck.locator('[data-depth="0"]')).toHaveAttribute('aria-label', title);
        }
    });
}

test('reduced-motion users can switch the deck and copy each complete HTML example', async ({page}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await captureCopies(page);
    await page.goto('./');
    const deck = page.locator('.home-demo-deck');
    const front = deck.locator('[data-depth="0"]');
    for (const [title, slug] of [['数据表格', 'dtable'], ['表单', 'form'], ['下拉菜单', 'dropdown'], ['消息提示', 'message']]) {
        const source = readFileSync(`docs/_/.vitepress/theme/home-demo-examples/${slug}.html`, 'utf8').trimEnd();
        expect(source).not.toMatch(/zui\/zui\.(?:css|js)/);
        await deck.getByRole('button', {name: `查看${title}`}).press('Enter');
        await expect(front).toHaveAttribute('data-demo', slug);
        expect(await deck.evaluate(element => element.getAnimations({subtree: true}).length)).toBe(0);
        expect((await front.locator('code').textContent())?.trimEnd()).toBe(source);
        await front.getByRole('button', {name: /^复制/}).click();
        await expect.poll(() => page.evaluate(() => (window as unknown as {copyCalls: string[]}).copyCalls.at(-1))).toBe(source);
    }
    await expect(front.getByRole('button', {name: '点击这里'})).toBeVisible();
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
    const cdnPanel = page.getByRole('tabpanel', {name: 'CDN'});
    const cdnCode = (await cdnPanel.locator('code').textContent())!.trimEnd();
    await expect(cdnPanel.getByRole('link', {name: /\.zip$/})).toHaveCount(0);
    await cdnPanel.getByRole('button', {name: '复制CDN'}).click();
    await expect(cdnPanel.getByRole('status')).toHaveText('已复制CDN');
    await expect(download).toHaveAttribute('tabindex', '-1');
    await cdn.press('End');
    const npm = tabs.getByRole('tab', {name: 'npm'});
    await expect(npm).toBeFocused();
    const panel = page.getByRole('tabpanel', {name: 'npm'});
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('link', {name: /\.zip$/})).toHaveCount(0);
    await page.keyboard.press('ArrowRight');
    await expect(download).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(npm).toBeFocused();

    const copy = panel.getByRole('button', {name: '复制入口模块'});
    await copy.click();
    await expect(panel.getByRole('status').last()).toHaveText('已复制入口模块');
    const copied = await page.evaluate(() => (window as unknown as {copyCalls: string[]}).copyCalls);
    expect(copied).toEqual([
        cdnCode,
        (await panel.locator('code').last().textContent())!.trimEnd(),
    ]);
    expect(copied[1]).toContain('import \'zui/css\';');
    for (const button of await page.locator('.home-code-body button.copy').all()) await expect(button).toBeHidden();
});

test('home install code and share metadata stay available without JavaScript', async ({browser, baseURL}) => {
    const context = await browser.newContext({javaScriptEnabled: false});
    const page = await context.newPage();
    try {
        await page.goto(baseURL!);
        const themes = page.getByRole('group', {name: '主题', exact: true});
        await expect(themes.locator('button:disabled')).toHaveCount(7);
        await expect(themes.getByRole('link', {name: '自定义主题'})).toHaveAttribute('href', /guide\/config\/theme\.html$/);
        await expect(page.getByRole('tablist')).toHaveCount(0);
        expect(await page.locator('.home-install-panel').evaluateAll(panels => panels.map(panel => panel.id))).toEqual(['home-install-download', 'home-install-cdn', 'home-install-npm']);
        const archive = page.locator('.home-install').getByRole('link', {name: /\.zip$/});
        await expect(archive).toHaveCount(1);
        await expect(page.locator('#home-install-download').getByRole('link', {name: /\.zip$/})).toBeVisible();
        const zip = await page.request.get((await archive.getAttribute('href'))!);
        expect(zip.ok()).toBe(true);
        expect((await zip.body()).subarray(0, 4)).toEqual(Buffer.from('504b0304', 'hex'));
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
