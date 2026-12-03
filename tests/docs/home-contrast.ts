import AxeBuilder from '@axe-core/playwright';
import {expect} from '@playwright/test';

import type {Page} from '@playwright/test';

export function contrastRatio(foreground: number[], background: number[]) {
    const luminance = (color: number[]) => color.slice(0, 3).map((channel) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    const fg = luminance(foreground);
    const bg = luminance(background);
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
}

export async function expectFeatureContrast(page: Page) {
    const result = await new AxeBuilder({page}).include('.home-feature').withRules(['color-contrast']).analyze();
    expect(result.violations, 'Card text must meet the applicable contrast ratio').toEqual([]);
    expect(result.incomplete, 'Card text contrast must be measurable').toEqual([]);

    const heading = page.locator('#home-features-title');
    // The fading glass behind the title is intentional. Measure the composited
    // background without the glyphs, which axe cannot resolve from the gradient.
    const background = await heading.screenshot({style: '#home-features-title { color: transparent !important; }'});
    const {foreground, backgrounds, required} = await heading.evaluate(async (element, png) => {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d')!;
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        const style = getComputedStyle(element);
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = style.color;
        context.fillRect(0, 0, 1, 1);
        const foreground = [...context.getImageData(0, 0, 1, 1).data];
        const colors = new Set<number>();
        for (let i = 0; i < pixels.length; i += 4) {
            colors.add((pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2]);
        }
        const backgrounds = [...colors].map(rgb => [rgb >>> 16, (rgb >>> 8) & 255, rgb & 255]);
        return {foreground, backgrounds, required: parseFloat(style.fontSize) >= 24 ? 3 : 4.5};
    }, background.toString('base64'));
    const minimum = Math.min(...backgrounds.map((bg) => {
        const fg = bg.map((channel, i) => channel + (foreground[i] - channel) * foreground[3] / 255);
        return contrastRatio(fg, bg);
    }));
    expect(minimum, 'Section heading must remain readable across its rendered backdrop').toBeGreaterThanOrEqual(required);
}
