import {expect, test} from '@playwright/test';

test('scrolls the component list with its vertical track and follows native scrolling', async ({page}) => {
    await page.goto('/scrollbar/');
    const example = page.locator('#scrollbarExample');
    const list = example.getByRole('list', {name: '组件目录'});
    const track = example.locator('.scrollbar');
    const thumb = track.locator('.scrollbar-bar');
    await expect(thumb).toBeVisible();
    const fits = await example.evaluate((element) => {
        const host = element.getBoundingClientRect();
        const rail = element.querySelector('.scrollbar')!.getBoundingClientRect();
        return rail.top >= host.top && rail.bottom <= host.bottom;
    });
    expect(fits).toBe(true);

    const scrollTop = () => list.evaluate(el => el.scrollTop);
    await expect.poll(scrollTop).toBe(160);
    await track.click({position: {x: 1, y: 1}});
    await expect.poll(scrollTop).toBe(0);
    await expect(list.getByText('按钮', {exact: true})).toBeInViewport();
    await expect(thumb).toHaveCSS('top', '0px');

    await list.hover();
    await page.mouse.wheel(0, 120);
    await expect.poll(scrollTop).toBeGreaterThan(0);
    await expect.poll(() => thumb.evaluate((el: HTMLElement) => el.offsetTop)).toBeGreaterThan(0);
    const bottom = await track.evaluate(el => el.clientHeight - 1);
    await thumb.dragTo(track, {targetPosition: {x: 4, y: bottom}});
    await expect(list.getByText('数据表格')).toBeInViewport();
    await expect.poll(() => list.evaluate(el => el.scrollTop + el.clientHeight)).toBe(await list.evaluate(el => el.scrollHeight));

    await list.focus();
    await list.press('Home');
    await expect.poll(scrollTop).toBe(0);
    await expect(thumb).toHaveCSS('top', '0px');
});
