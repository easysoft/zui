import {expect, test} from '@playwright/test';

import type {Locator, Page} from '@playwright/test';

const examples = {
    Draggable: ['#draggableBasic', '#draggableTarget', '#draggableHandle'],
    Moveable: ['#moveableBasic', '#moveableHandle'],
    Resizable: ['#resizableBasic', '#resizableLimit'],
};
type DndName = keyof typeof examples;
type DndInstance = {destroyed: boolean; element: HTMLElement};
type DndWindow = Window & {zui: Record<DndName, {get(selector: string): DndInstance | undefined}>};

async function dragBy(page: Page, handle: Locator, x: number, y: number) {
    await handle.evaluate(element => element.scrollIntoView({block: 'center', behavior: 'instant'}));
    await handle.hover();
    const box = (await handle.boundingBox())!;
    const fromX = box.x + box.width / 2;
    const fromY = box.y + box.height / 2;
    await page.mouse.move(fromX, fromY);
    await page.mouse.down();
    await page.mouse.move(fromX + x, fromY + y, {steps: 6});
    await page.mouse.up();
}

async function exercise(page: Page, name: DndName) {
    if (name === 'Draggable') {
        const tasks = page.locator('#draggableBasic li');
        await tasks.nth(1).dragTo(tasks.first());
        await expect(tasks.first()).toHaveText('确认交付范围');
        const file = page.getByText('需求说明.pdf', {exact: true});
        const target = page.locator('#draggableDropZone');
        await file.dragTo(target);
        await expect(target).toContainText('需求说明.pdf');
        const tickets = page.locator('#draggableHandle li');
        await tickets.nth(1).locator('.drag-handle').dragTo(tickets.first());
        await expect(tickets.first()).toContainText('附件在线预览');
    } else if (name === 'Moveable') {
        const note = page.locator('#moveableBasic [moveable]').first();
        await dragBy(page, note, 40, 20);
        await expect(note).toHaveCSS('left', '56px');
        await dragBy(page, page.locator('#moveableHandle .move-handle'), 40, 20);
        await expect(page.locator('#moveableHandle [moveable]')).toHaveCSS('left', '64px');
    } else {
        for (const selector of examples.Resizable) {
            const panel = page.locator(selector);
            await expect(panel.locator('[z-dir]')).toHaveCount(8);
            await dragBy(page, panel.locator('[z-dir="se"]'), 30, 20);
            await expect(panel).toHaveCSS('width', '170px');
            await expect(panel).toHaveCSS('height', '120px');
        }
    }
}

for (const name of Object.keys(examples) as DndName[]) {
    test(`${name} rebinds all demos after a tab switch and releases them on navigation`, async ({page}) => {
        await page.goto(`lib/interaction/dnd/${name.toLowerCase()}.html`);
        for (const [index, selector] of examples[name].entries()) {
            await page.waitForFunction(({name, selector}) => !!(window as unknown as DndWindow).zui?.[name].get(selector), {name, selector});
            const previous = await page.evaluateHandle(({name, selector}) => (window as unknown as DndWindow).zui[name].get(selector)!, {name, selector});
            const tabs = page.locator('.plugin-tabs').nth(index);
            await tabs.getByRole('tab', {name: 'HTML', exact: true}).click();
            await expect.poll(() => previous.evaluate(instance => instance.destroyed && !instance.element.isConnected)).toBe(true);
            await previous.dispose();
            await tabs.getByRole('tab', {name: '示例', exact: true}).click();
        }

        await exercise(page, name);
        const active = await page.evaluateHandle(({name, selectors}) => selectors.map(selector => (window as unknown as DndWindow).zui[name].get(selector)!), {name, selectors: examples[name]});
        await page.locator('.VPNavBarMenu').getByRole('link', {name: '文档', exact: true}).click();
        await expect(page).toHaveURL(/\/guide\/start\/$/);
        await expect.poll(() => active.evaluate(instances => instances.every(instance => instance.destroyed && !instance.element.isConnected))).toBe(true);
        await active.dispose();
    });
}
