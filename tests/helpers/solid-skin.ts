import {expect} from '@playwright/test';

import type {Locator} from '@playwright/test';

export function contrastRatio(foreground: number[], background: number[]) {
    const luminance = (color: number[]) => color.slice(0, 3).map((channel) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    const fg = luminance(foreground);
    const bg = luminance(background);
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
}

export async function expectSolidSkin(element: Locator, brandHex: string) {
    const brand = [1, 3, 5].map(start => parseInt(brandHex.slice(start, start + 2), 16));
    await expect.poll(() => element.evaluate(node => getComputedStyle(node).getPropertyValue('--skin-solid-rgb').split(',').map(Number))).toEqual(brand);
    const [ink, fill] = await element.evaluate((node) => {
        const style = getComputedStyle(node);
        const context = document.createElement('canvas').getContext('2d')!;
        return [style.color, style.backgroundColor].map((color) => {
            context.fillStyle = color;
            context.fillRect(0, 0, 1, 1);
            return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
        });
    });
    expect(contrastRatio(ink, fill)).toBeGreaterThanOrEqual(4.5);
    if (ink.every(channel => channel === 0) || contrastRatio(ink, brand) >= 5.85) expect(fill).toEqual(brand);
}
