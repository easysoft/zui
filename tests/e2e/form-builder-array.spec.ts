import {expect, test} from '@playwright/test';

test('accepts or cancels a real handle drag while keeping the submitted contact order in sync', async ({page}) => {
    await page.goto('/form-builder/');
    const list = page.getByRole('list', {name: '联系人列表'});
    const names = list.getByRole('textbox', {name: /姓名/});
    await expect(names).toHaveCount(2);
    await expect.poll(() => list.evaluate(async (element, entry) => {
        const {Sortable} = await import(entry) as typeof import('@zui/sortable');
        return !!Sortable.get(element)?.module;
    }, '/lib/sortable/src/main.ts')).toBe(true);
    const host = page.locator('#formBuilderExample');
    await page.evaluate(async (entry) => {
        const {FormBuilder} = await import(entry) as typeof import('@zui/form-builder');
        const form = FormBuilder.get('#formBuilderExample')!;
        form.render({
            onFieldChange(path) {
                if (path === 'arrays.contacts') {
                    const {dataset} = form.element;
                    dataset.moves = String(Number(dataset.moves || 0) + 1);
                    return dataset.accept === 'true';
                }
            },
            onSubmit(_event, data) {
                form.element.dataset.submitted = JSON.stringify(data.arrays);
                return false;
            },
        });
    }, '/lib/form-builder/src/main.ts');

    const rows = list.locator('li');
    const drag = async () => {
        await list.scrollIntoViewIfNeeded();
        const start = (await rows.first().getByRole('button', {name: /移动/}).boundingBox())!;
        const end = (await rows.nth(1).boundingBox())!;
        const x = start.x + start.width / 2;
        await page.mouse.move(x, start.y + start.height / 2);
        await page.mouse.down();
        await page.mouse.move(x, end.y + end.height - 3, {steps: 18});
        await page.mouse.up();
    };
    const firstInput = await names.first().elementHandle();
    await drag();
    await expect(host).toHaveAttribute('data-moves', '1');
    await expect(names.first()).toHaveValue('林悦');
    await host.evaluate((element) => {
        element.dataset.accept = 'true';
    });
    await drag();
    await expect(host).toHaveAttribute('data-moves', '2');
    await expect(names.first()).toHaveValue('陈曦');
    expect(await names.nth(1).evaluate((element, previous) => element === previous, firstInput!)).toBe(true);
    await page.getByRole('button', {name: '提交', exact: true}).click();
    await expect(host).toHaveAttribute('data-submitted', /"name":"陈曦".*"name":"林悦"/);
    await firstInput?.dispose();
});
