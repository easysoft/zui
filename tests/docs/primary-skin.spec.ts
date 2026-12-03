import {expect, test} from '@playwright/test';
import {contrastRatio, expectSolidSkin} from '../helpers/solid-skin';

import type {Locator} from '@playwright/test';

async function expectStandardPrimary(element: Locator) {
    await expect(element).toBeVisible();
    await expectSolidSkin(element, '#3b82f6');
    await expect(element).toHaveCSS('color', 'rgb(255, 255, 255)');
}

test('solid skins fall back to legacy theme foregrounds when on-color tokens are absent', async ({page}) => {
    await page.goto('lib/controls/button/');
    await page.evaluate(() => {
        const tokens = ['primary', 'secondary', 'success', 'warning', 'danger', 'important', 'special',
            ...[50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(shade => `gray-${shade}`)];
        for (const token of tokens) document.documentElement.style.setProperty(`--color-on-${token}-rgb`, 'initial');
        document.documentElement.style.setProperty('--color-fore-in-dark-rgb', '250, 250, 250');
        document.documentElement.style.setProperty('--color-fore-rgb', '30, 41, 59');
    });
    for (const skin of ['primary', 'secondary', 'success', 'warning', 'danger', 'important', 'special', 'gray-400', 'gray-600']) {
        await expect(page.locator(`.example .btn.capitalize.${skin}`)).toHaveCSS('color', 'rgb(250, 250, 250)');
    }
    for (const skin of ['gray-50', 'gray-100', 'gray-200', 'gray-300']) {
        await expect(page.locator(`.example .btn.capitalize.${skin}`)).toHaveCSS('color', 'rgb(30, 41, 59)');
    }
});

for (const mode of ['light', 'dark'] as const) {
    for (const width of [390, 1453]) {
        test(`primary skins keep the standard appearance in ${mode} at ${width}px`, async ({page}) => {
            await page.setViewportSize({width, height: 900});
            await page.emulateMedia({colorScheme: mode, reducedMotion: 'reduce'});
            await page.goto('lib/controls/button/');
            const referenceFont = await page.getByRole('button', {name: '发布文章', exact: true}).evaluate(button => getComputedStyle(button).font);
            await page.goto('./');
            const message = page.locator('.home-demo-result > .btn.primary');
            await expectStandardPrimary(message);
            await expect(message).toHaveCSS('font', referenceFont);
            await message.focus();
            await page.keyboard.press('Enter');
            await expect(page.locator('.messager').filter({hasText: 'Hello ZUI 3!'})).toBeVisible();

            const themes = page.getByRole('group', {name: '主题', exact: true});
            await themes.getByRole('button', {name: '应用森林绿主题'}).click();
            await expectSolidSkin(message, '#35644b');
            await themes.getByRole('button', {name: '应用ZUI 蓝主题'}).click();
            await expectStandardPrimary(message);
            await page.reload();
            await expectStandardPrimary(message);

            await page.getByRole('tab', {name: '样式组合', exact: true}).click();
            const result = page.locator('.home-playground-result');
            await expectStandardPrimary(result.locator('.btn.primary'));
            await expectStandardPrimary(result.locator('.avatar.primary'));

            await page.goto('guide/start/');
            await expectStandardPrimary(page.getByRole('link', {name: '下载本站构建', exact: true}));
            await page.goto('utilities/skin/utilities/solid.html');
            await expectStandardPrimary(page.getByRole('button', {name: 'Primary Button', exact: true}));
        });
    }
}

for (const mode of ['light', 'dark'] as const) {
    for (const legacy of [false, true]) {
        test(`semantic buttons and labels retain readable pixels in ${mode} with ${legacy ? 'legacy blending' : 'relative colors'}`, async ({page}, info) => {
            await page.emulateMedia({colorScheme: mode});
            await page.goto('utilities/skin/utilities/solid.html');
            const stylesheet = await page.locator('#zui-stylesheet').evaluate(element => (element as HTMLLinkElement).href);
            await page.setContent(`<html class="${mode}"><body style="background:var(--color-canvas);padding:10px"><main></main></body></html>`);
            const css = await (await page.request.get(stylesheet)).text();
            await page.addStyleTag({content: css});
            if (legacy) {
                // Run the shipped fallback in current engines without changing the declarations under test.
                const count = await page.evaluate(() => {
                    const sheet = document.styleSheets[0];
                    let matched = 0;
                    for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
                        const rule = sheet.cssRules[i];
                        if (!(rule instanceof CSSSupportsRule) || !rule.conditionText.includes('xyz-d65')) continue;
                        if (rule.conditionText.startsWith('not')) {
                            for (const inner of [...rule.cssRules]) sheet.insertRule(inner.cssText, i + 1);
                        }
                        sheet.deleteRule(i);
                        matched++;
                    }
                    return matched;
                });
                expect(count).toBe(2);
            }
            const cases = [
                ...['primary', 'secondary', 'success', 'warning', 'danger', 'important', 'special'].map(skin => ({skin, brand: '', ink: ''})),
                {skin: 'primary', brand: '251,251,254', ink: '0,0,0'},
                {skin: 'primary', brand: '251,251,254', ink: '255,255,255'},
                {skin: 'primary', brand: '0,255,0', ink: '255,255,255'},
                {skin: 'primary', brand: '0,0,255', ink: '255,255,255'},
            ];
            await page.evaluate((skins) => {
                const main = document.querySelector('main')!;
                for (const {skin, brand, ink} of skins) {
                    const row = main.appendChild(document.createElement('div'));
                    if (brand) {
                        row.style.setProperty('--color-primary-500-rgb', brand);
                        row.style.setProperty('--color-on-primary-rgb', ink);
                    }
                    for (const kind of ['btn', 'label', 'disabled']) {
                        const node = document.createElement(kind === 'label' ? 'span' : 'button');
                        node.className = `${kind === 'label' ? 'label' : 'btn'} ${skin}`;
                        if (kind === 'disabled') node.setAttribute('disabled', '');
                        node.style.cssText = 'width:100px;height:32px;margin:2px';
                        node.textContent = skin;
                        const marker = node.appendChild(document.createElement('i'));
                        marker.style.cssText = 'display:inline-block;flex:none;background:currentColor;width:4px;height:4px';
                        row.appendChild(node);
                    }
                }
            }, cases);
            const scene = page.locator('main');
            const sample = async () => {
                const png = await scene.screenshot({animations: 'disabled'});
                return scene.evaluate(async (main, image) => {
                    const img = new Image();
                    img.src = `data:image/png;base64,${image}`;
                    await img.decode();
                    const ctx = document.createElement('canvas').getContext('2d')!;
                    ctx.canvas.width = img.width;
                    ctx.canvas.height = img.height;
                    ctx.drawImage(img, 0, 0);
                    const origin = main.getBoundingClientRect();
                    return [...main.children].map(row => [...row.children].map((node) => {
                        const marker = node.firstElementChild!.getBoundingClientRect();
                        const x = Math.round(marker.left - origin.left + 2);
                        const y = Math.round(marker.top - origin.top + 2);
                        const left = Math.round(node.getBoundingClientRect().left - origin.left + 5);
                        const read = (at: number) => [...ctx.getImageData(at, y, 1, 1).data].slice(0, 3);
                        return {ink: read(x), fill: read(left)};
                    }));
                }, png.toString('base64'));
            };
            const rows = await sample();
            for (const [index, colors] of rows.entries()) {
                for (const {ink, fill} of colors) expect(contrastRatio(ink, fill), JSON.stringify({skin: cases[index], ink, fill})).toBeGreaterThanOrEqual(4.5);
            }
            expect(rows[7][0].fill).toEqual([251, 251, 254]);
            expect(rows[10][0].fill).toEqual([0, 0, 255]);
            for (const index of [0, 2, 7, 8, 9]) {
                await scene.locator(':scope > div').nth(index).locator('button').first().hover();
                await page.getByRole('main').evaluate(main => Promise.all(main.getAnimations({subtree: true}).map(animation => animation.finished)));
                const {ink, fill} = (await sample())[index][0];
                expect(contrastRatio(ink, fill), JSON.stringify({hover: cases[index], ink, fill})).toBeGreaterThanOrEqual(4.5);
            }
            await info.attach('实际渲染颜色', {body: JSON.stringify({mode, legacy, cases, rows}), contentType: 'application/json'});
        });
    }
}
