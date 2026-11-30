import {expect, test} from '@playwright/test';

test('fades in the top edge during the dwell, holds it while scrolling and fades it out at the top', async ({page}) => {
    await page.goto('/scrollbar/');
    const panel = page.getByRole('region', {name: '边缘悬停滚动示例'});
    await panel.scrollIntoViewIfNeeded();
    const width = await panel.evaluate((element) => {
        element.scrollTop = 160;
        return element.clientWidth;
    });
    const hint = () => panel.evaluate((element) => {
        const edge = element.querySelector('.auto-scroll-hints > .is-top');
        return {alpha: edge ? Number(getComputedStyle(edge).opacity) : 0, top: element.scrollTop};
    });
    await panel.hover({position: {x: width / 2, y: 2}});
    await expect.poll(async () => {
        const {alpha, top} = await hint();
        return alpha > 0 && alpha < 1 && top === 160;
    }, {intervals: [30, 50]}).toBe(true);
    await expect.poll(async () => {
        const {alpha, top} = await hint();
        return alpha === 1 && top > 0 && top < 160;
    }, {intervals: [30, 50]}).toBe(true);
    await expect.poll(hint).toEqual({alpha: 0, top: 0});
    await expect(panel).not.toHaveAttribute('data-auto-scroll-edges');
});

test('shrinking content during diagonal scrolling releases the horizontal scroll range', async ({page}) => {
    await page.goto('/scrollbar/');
    const panel = page.getByRole('region', {name: '边缘悬停滚动示例'});
    await panel.scrollIntoViewIfNeeded();
    const point = await panel.evaluate((element) => {
        const content = element.querySelector('table')!;
        content.replaceChildren();
        content.style.cssText = 'display:block;width:1600px;height:5000px';
        element.scrollTo(500, 100);
        return {x: element.clientWidth - 2, y: element.clientHeight - 2};
    });
    await panel.hover({position: point});
    await expect.poll(() => panel.evaluate(element => element.scrollLeft)).toBeGreaterThan(500);
    const top = await panel.evaluate((element) => {
        element.querySelector('table')!.style.width = '40px';
        return element.scrollTop;
    });
    await expect.poll(() => panel.evaluate(element => [element.scrollWidth - element.clientWidth, element.scrollLeft])).toEqual([0, 0]);
    await expect(panel).toHaveAttribute('data-auto-scroll-edges', 'bottom');
    await expect.poll(() => panel.evaluate(element => element.scrollTop)).toBeGreaterThan(top);
});

test('only hints toward available content at the physical edges of an RTL scroller', async ({page}) => {
    await page.goto('/scrollbar/');
    const panel = page.getByRole('region', {name: '边缘悬停滚动示例'});
    await panel.scrollIntoViewIfNeeded();
    const {width, height} = await panel.evaluate((element) => {
        element.setAttribute('dir', 'rtl');
        element.scrollLeft = 0;
        return {width: element.clientWidth, height: element.clientHeight};
    });
    await panel.hover({position: {x: width - 2, y: height / 2}});
    await expect(panel).not.toHaveAttribute('data-auto-scroll-edges');
    await panel.hover({position: {x: 2, y: height / 2}});
    await expect(panel).toHaveAttribute('data-auto-scroll-edges', 'left');
    await expect.poll(() => panel.evaluate(element => element.scrollLeft)).toBeLessThan(0);
});

test('hidden scrollbars preserve four-way hover, wheel and keyboard scrolling', async ({page}) => {
    await page.goto('/scrollbar/');
    const panel = page.getByRole('region', {name: '边缘悬停滚动示例'});
    await expect(panel).toBeVisible();
    const scrollLeft = () => panel.evaluate(element => element.scrollLeft);
    const scrollTop = () => panel.evaluate(element => element.scrollTop);
    const {width, height, gutterX, gutterY} = await panel.evaluate((element: HTMLElement) => {
        const style = getComputedStyle(element);
        return {
            width: element.clientWidth,
            height: element.clientHeight,
            gutterX: element.offsetWidth - element.clientWidth - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth),
            gutterY: element.offsetHeight - element.clientHeight - parseFloat(style.borderTopWidth) - parseFloat(style.borderBottomWidth),
        };
    });
    expect([gutterX, gutterY]).toEqual([0, 0]);
    await expect(panel).toHaveCSS('scrollbar-width', 'none');
    await panel.hover({position: {x: width - 2, y: height / 2}});
    await expect.poll(scrollLeft).toBeGreaterThan(15);
    const right = await scrollLeft();
    await panel.hover({position: {x: 2, y: height / 2}});
    await expect.poll(scrollLeft).toBeLessThan(right);
    await panel.hover({position: {x: width / 2, y: height - 2}});
    await expect.poll(scrollTop).toBeGreaterThan(15);
    const bottom = await scrollTop();
    await panel.hover({position: {x: width / 2, y: 2}});
    await expect.poll(scrollTop).toBeLessThan(bottom);

    await panel.hover();
    await panel.evaluate(element => element.scrollTo(0, 0));
    await page.mouse.wheel(0, 40);
    await expect.poll(scrollTop).toBeGreaterThan(0);
    await panel.focus();
    await panel.press('End');
    await expect.poll(scrollTop).toBeGreaterThan(60);
});
