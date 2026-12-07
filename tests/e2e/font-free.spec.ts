import {existsSync, readdirSync} from 'node:fs';
import {expect, test} from '@playwright/test';

const libraries = readdirSync('lib').filter(name => name !== 'icons'
    && existsSync(`lib/${name}/package.json`)
    && (existsSync(`lib/${name}/README.md`) || existsSync(`lib/${name}/dev.ts`)));

for (const name of libraries) {
    test(`${name} works without the optional icon font`, async ({page}) => {
        const iconRequests: string[] = [];
        const errors: string[] = [];
        await page.route(/\/lib\/icons\/|\/zenicon[^/]*\.(woff2?|ttf|eot|svg)/i, async (route) => {
            iconRequests.push(route.request().url());
            await route.abort();
        });
        page.on('pageerror', error => errors.push(error.message));
        const response = await page.goto(`/${name}/`);
        expect(response?.ok()).toBe(true);
        await page.locator('#libPage.is-loaded').waitFor();
        await page.evaluate(() => new Promise<void>((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }));
        expect(iconRequests).toEqual([]);
        expect(errors).toEqual([]);
        expect(await page.evaluate(() => [...document.fonts].filter(font => /zenicon/i.test(font.family)).length)).toBe(0);
        expect(await page.locator('#libPage .example-icon').evaluateAll(elements => elements
            .filter(element => getComputedStyle(element).maskImage === 'none')
            .map(element => element.className))).toEqual([]);
        // Calendar's event dot is drawn by its own CSS despite its legacy class name.
        expect(await page.locator('#libPage .icon').evaluateAll(elements => elements
            .flatMap(element => [...element.classList].filter(name => name.startsWith('icon-') && name !== 'icon-calendar-event-dot')))).toEqual([]);
    });
}

test('CSS and embedded SVG icons retain geometry, color and size without fonts', async ({page}) => {
    await page.goto('/css-icons/');
    await page.locator('#libPage.is-loaded').waitFor();
    const actionIcons = page.locator('#libPage .example').filter({has: page.locator('.i-arrow-up')});
    for (const size of [14, 24]) {
        await actionIcons.evaluate((element, value) => element.style.fontSize = `${value}px`, size);
        for (const name of [
            'i-plus', 'i-minus', 'i-check', 'i-edit', 'i-trash', 'i-info', 'i-first-page', 'i-last-page',
            'i-arrow-up', 'i-arrow-down', 'i-arrow-left', 'i-arrow-right', 'i-copy', 'i-menu', 'i-move',
        ]) {
            const icon = actionIcons.locator(`.${name}`);
            await expect(icon).toBeVisible();
            await expect(icon).toHaveCSS('width', `${size}px`);
            await expect(icon).toHaveCSS('height', `${size}px`);
            expect(await icon.evaluate(element => getComputedStyle(element, '::before').content)).toBe('""');
        }
    }
    await expect(actionIcons.locator('.i-arrow-left')).toHaveCSS('transform', 'matrix(0, -1, 1, 0, 0, 0)', {pseudo: 'before'});
    await expect(actionIcons.locator('.i-arrow-right')).toHaveCSS('transform', 'matrix(0, 1, -1, 0, 0, 0)', {pseudo: 'before'});
    await page.goto('/file-selector/');
    await page.locator('#libPage.is-loaded').waitFor();
    await expect(page.locator('#fileSelectorExample1 svg.file-icon').first()).toBeVisible();
    await expect(page.locator('#fileSelectorExample1 .i-edit').first()).toBeVisible();
    await expect(page.locator('#fileSelectorExample1 .i-trash').first()).toBeVisible();
});

test('CSS and SVG icons respect explicit font-size utilities', async ({page}) => {
    await page.goto('/css-icons/');
    await page.locator('#libPage.is-loaded').waitFor();
    await page.evaluate(() => {
        const container = document.createElement('div');
        container.id = 'sizedIcons';
        container.style.fontSize = '14px';
        container.innerHTML = '<i class="icon i-info text-lg"></i><svg class="icon text-2xl" viewBox="0 0 24 24"><path d="M2 2h20v20H2z" /></svg><span class="text-lg">Reference</span>';
        document.querySelector('#libPage')!.prepend(container);
    });
    const expectedSize = await page.locator('#sizedIcons span').evaluate(element => getComputedStyle(element).fontSize);
    await expect(page.locator('#sizedIcons .i-info')).toHaveCSS('font-size', expectedSize);
    await expect(page.locator('#sizedIcons svg')).toHaveCSS('width', '24px');
});

test('up and down arrows are centered in their context menu slots', async ({page}) => {
    await page.goto('/contextmenu/');
    await page.locator('#libPage.is-loaded #menuToggle1').click({button: 'right'});
    const centerOffsets: number[] = [];
    for (const name of ['i-arrow-up', 'i-arrow-down']) {
        const icon = page.locator(`.contextmenu .${name}`);
        const png = await icon.screenshot({
            animations: 'disabled',
            style: '.contextmenu .item-icon { background: white; color: black; opacity: 1; }',
        });
        const offsets = await page.evaluate(async (pngData) => {
            const image = new Image();
            image.src = `data:image/png;base64,${pngData}`;
            await image.decode();
            const context = document.createElement('canvas').getContext('2d')!;
            context.drawImage(image, 0, 0);
            // Sample both the arrowhead and the shaft, in either direction.
            return [0.3, 0.65].map((row) => {
                const {data} = context.getImageData(0, Math.floor(image.height * row), image.width, 1);
                let ink = 0;
                let weightedX = 0;
                for (let x = 0; x < image.width; x++) {
                    const weight = 255 - data[x * 4];
                    ink += weight;
                    weightedX += (x + 0.5) * weight;
                }
                return weightedX / ink - image.width / 2;
            });
        }, png.toString('base64'));
        centerOffsets.push(...offsets);
    }
    // A 1px stroke can snap to either pixel beside the center of an even-width slot.
    expect(Math.max(...centerOffsets.map(Math.abs))).toBeLessThan(0.6);
    expect(Math.max(...centerOffsets) - Math.min(...centerOffsets)).toBeLessThan(0.25);
});

test('CSS arrow bases stay on the panel edge as their size changes', async ({page}) => {
    await page.goto('/css-icons/');
    const arrow = page.locator('#libPage.is-loaded .arrow').first();
    for (const white of [false, true]) {
        for (const size of [5, 10, 16]) {
            const insets = await arrow.evaluate((element, {white, size}) => {
                const panel = element.parentElement!;
                panel.classList.toggle('white', white);
                panel.style.border = '1px solid';
                element.removeAttribute('style');
                element.style.setProperty('--arrow-size', `${size}px`);
                const edge = panel.getBoundingClientRect();
                return (['top', 'right', 'bottom', 'left'] as const).map((side) => {
                    element.setAttribute('class', `arrow arrow-${side}`);
                    const box = element.getBoundingClientRect();
                    const square = getComputedStyle(element, '::before');
                    const x = box.left + element.clientLeft + parseFloat(square.left) + parseFloat(square.width) / 2;
                    const y = box.top + element.clientTop + parseFloat(square.top) + parseFloat(square.height) / 2;
                    return {side, inset: {top: y - edge.top, right: edge.right - x, bottom: edge.bottom - y, left: x - edge.left}[side]};
                });
            }, {white, size});
            for (const {side, inset} of insets) {
                expect(inset, `${side} arrow at ${size}px (white: ${white})`).toBeCloseTo(white ? 0 : 1, 1);
            }
        }
    }
});

test('copy feedback shows CSS icons above the hidden original content', async ({page}) => {
    await page.goto('/copy-btn/');
    await page.locator('#libPage.is-loaded').waitFor();
    await page.evaluate(async () => {
        const path = '/lib/copy-btn/src/main.ts';
        const {CopyBtn} = await import(path) as typeof import('@zui/copy-btn');
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {write: async () => undefined, writeText: async () => undefined}});
        const button = document.createElement('button');
        button.id = 'fontFreeCopy';
        button.className = 'btn';
        button.innerHTML = '<span>复制</span>';
        document.querySelector('#libPage')!.prepend(button);
        const copy = new CopyBtn(button, {copy: 'ready', mode: 'overlay', copiedIcon: {className: 'i-check'}, duration: 60_000});
        await copy.copy();
    });
    await expect(page.locator('#fontFreeCopy .copied-overlay.i-check')).toBeVisible();
    await expect(page.locator('#fontFreeCopy')).toHaveText('复制已复制');
    await expect(page.locator('#fontFreeCopy > span').first()).toBeHidden();
});

test('CSS shapes still inherit size when the optional legacy stylesheet is loaded later', async ({page}) => {
    await page.goto('/css-icons/');
    await page.locator('#libPage.is-loaded').waitFor();
    await page.evaluate(async () => {
        const path = '/lib/icons/src/main.ts';
        await import(path);
        const container = document.createElement('div');
        container.id = 'mixedIcons';
        container.style.fontSize = '24px';
        container.innerHTML = '<i class="icon i-check"></i><i class="icon spinner"></i><i class="icon close"></i><i class="icon icon-user mini-control"></i>';
        document.querySelector('#libPage')!.prepend(container);
    });
    for (const shape of ['i-check', 'spinner', 'close']) {
        await expect(page.locator(`#mixedIcons .${shape}`)).toHaveCSS('width', '24px');
        await expect(page.locator(`#mixedIcons .${shape}`)).not.toHaveCSS('font-family', /ZenIcon/i);
        await expect(page.locator(`#mixedIcons .${shape}`)).toHaveCSS('min-width', '0px', {pseudo: 'before'});
    }
    await expect(page.locator('#mixedIcons .icon-user')).toHaveCSS('font-family', /ZenIcon/i);
});
