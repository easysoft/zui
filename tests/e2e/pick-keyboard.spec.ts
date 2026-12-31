import {expect, test} from '@playwright/test';

import type {Page} from '@playwright/test';

async function mountPickers(page: Page) {
    await page.goto('/picker/');
    await page.locator('#libPage.is-loaded').waitFor();
    await page.evaluate(async ({pickPath, pickerPath, colorPath, datePath}) => {
        const {Pick} = await import(pickPath) as typeof import('@zui/pick');
        const {Picker} = await import(pickerPath) as typeof import('@zui/picker');
        const {ColorPicker} = await import(colorPath) as typeof import('@zui/color-picker');
        const {DatePicker, TimePicker} = await import(datePath) as typeof import('@zui/datetime-picker');
        document.body.innerHTML = `<form style="margin:40px;min-height:200vh">
            <button type="button">Start</button><div id="pick-host"></div><div id="search-host"></div>
            <div id="list-host"></div><div id="disabled-host"></div><div id="readonly-host"></div>
            <div id="scroller" style="margin-top:40px;height:120px;width:240px;overflow:auto">
                <div style="height:320px;padding:8px"><div id="color-host"></div></div>
            </div>
            <div id="date-host"></div><div id="time-host"></div><button type="button">End</button><div id="multi-host"></div>
        </form>`;
        const form = document.querySelector('form')!;
        form.onsubmit = (event) => {
            event.preventDefault();
            form.dataset.submitted = 'true';
        };
        new Pick('#pick-host', {
            id: 'base',
            name: 'base',
            defaultValue: 'One',
            popHeader: {html: '<button type="button" data-pick-value="Two">Two</button>'},
            popFooter: {html: '<input class="form-control" style="--form-control-focus: rgb(12, 34, 56)">'},
        });
        const items = ['Apple', 'Pear'].map(text => ({text, value: text}));
        new Picker('#search-host', {id: 'search', name: 'fruit', items, placeholder: 'Select fruit'});
        new Picker('#list-host', {id: 'list', name: 'fixed', items, search: false, placeholder: 'Select option'});
        new Picker('#disabled-host', {id: 'disabled', items, disabled: true});
        new Picker('#readonly-host', {id: 'readonly', items, readonly: true, defaultValue: 'Apple'});
        const color = new ColorPicker('#color-host', {id: 'color', name: 'ink', colors: ['#112233', '#445566'], hint: 'Ink', tagName: 'button'});
        document.addEventListener('dispose-color', () => color.destroy(), {once: true});
        new DatePicker('#date-host', {id: 'date'});
        new TimePicker('#time-host', {id: 'time'});
        new Picker('#multi-host', {id: 'multi', items, multiple: true, defaultValue: 'Apple', placeholder: 'Select fruit'});
    }, {pickPath: '/lib/pick/src/main.ts', pickerPath: '/lib/picker/src/main.ts', colorPath: '/lib/color-picker/src/main.ts', datePath: '/lib/datetime-picker/src/main.ts'});
}

test('public pickers open, submit selected values, cancel and restore focus using only the keyboard', async ({page}) => {
    await mountPickers(page);
    await page.getByRole('button', {name: 'Start'}).focus();
    await page.keyboard.press('Tab');
    const base = page.locator('#pick-base');
    await expect(base).toBeFocused();
    await page.keyboard.press('Space');
    const option = page.getByRole('button', {name: 'Two'});
    await expect(option).toBeFocused();
    await expect(base).toHaveAttribute('aria-controls', 'pick-pop-base');
    await page.keyboard.press('Enter');
    await expect(base).toBeFocused();
    await expect(base).toHaveAttribute('aria-expanded', 'false');

    await page.keyboard.press('Tab');
    const search = page.locator('#pick-search');
    await expect(search).toBeFocused();
    await page.keyboard.press('ArrowDown');
    const input = search.getByRole('textbox');
    await expect(input).toBeFocused();
    await input.dispatchEvent('compositionstart');
    await input.dispatchEvent('keydown', {key: 'Enter', code: 'Enter', isComposing: true});
    await expect(search).toHaveAttribute('aria-expanded', 'true');
    await input.dispatchEvent('compositionend');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(search).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(input).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(search).toBeFocused();
    // A populated single picker also exposes its clear button.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const list = page.locator('#pick-list');
    await expect(list).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('link', {name: 'Apple', exact: true})).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(list).toBeFocused();

    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const readonly = page.locator('#pick-readonly');
    await expect(readonly).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(readonly).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Tab');
    const color = page.getByRole('button', {name: 'Ink'});
    await expect(color).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.getByRole('button', {name: '#112233'})).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(color).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', {name: '#112233'})).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await expect(color).toBeFocused();
    expect(await page.locator('form').evaluate(form => Object.fromEntries(new FormData(form as HTMLFormElement)))).toEqual({base: 'Two', fruit: 'Pear', fixed: 'Pear', ink: '#445566'});
    await expect(page.locator('form')).not.toHaveAttribute('data-submitted', 'true');
    // The calendar and clock already have an editable input as their tab stop.
    await page.keyboard.press('Tab');
    await expect(page.locator('#date-picker-date')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#time-picker-time')).toBeFocused();
});

test('pick preserves focus styles supplied by the application and form controls', async ({page}) => {
    await mountPickers(page);
    await page.addStyleTag({content: ':where(button, [role="button"]):focus-visible {outline: 3px dashed currentColor;}'});
    await page.getByRole('button', {name: 'Start'}).press('Tab');
    const trigger = page.locator('#pick-base');
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveCSS('outline-style', 'dashed');
    await page.keyboard.press('Enter');
    const pop = page.locator('#pick-pop-base');
    const option = pop.getByRole('button');
    await expect(option).toBeFocused();
    await expect(option).toHaveCSS('outline-style', 'dashed');
    await page.keyboard.press('Tab');
    const input = pop.getByRole('textbox');
    await expect(input).toBeFocused();
    await expect(input).toHaveCSS('outline-color', 'rgb(12, 34, 56)');
    await expect(input).toHaveCSS('outline-width', '1px');
    await expect(input).toHaveCSS('outline-offset', '0px');
});

test('multiple selections preserve the search, escape and remove-button interactions', async ({page}) => {
    await mountPickers(page);
    await page.getByRole('button', {name: 'End'}).focus();
    await page.keyboard.press('Tab');
    const multi = page.locator('#pick-multi');
    await expect(multi).toBeFocused();
    await page.keyboard.press('Enter');
    const search = multi.getByRole('textbox');
    await expect(search).toBeFocused();
    await search.fill('Pear');
    await expect(page.locator('#pick-pop-multi .item')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(search).toHaveValue('');
    await expect(search).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(multi).toBeFocused();
    await page.keyboard.press('Tab');
    const remove = multi.getByRole('button', {name: /Apple/});
    await expect(remove).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(multi).toContainText('Select fruit');
    await expect(multi).toBeFocused();
    await expect(page.locator('#pick-pop-multi')).toHaveCount(0);
});

test('an open popover follows its trigger back into view after page and container scrolling', async ({page}) => {
    await mountPickers(page);
    const color = page.locator('#pick-color');
    const pop = page.locator('#pick-pop-color');
    await color.click();
    await expect(pop).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(pop).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(pop).toBeVisible();
    await page.locator('#scroller').evaluate(element => element.scrollTo(0, element.scrollHeight));
    await expect(pop).toBeHidden();
    await page.locator('#scroller').evaluate(element => element.scrollTo(0, 0));
    await expect(pop).toBeVisible();
    await pop.getByRole('button', {name: '#445566'}).click();
    await expect(page.locator('input[name="ink"]')).toHaveValue('#445566');
    await expect(pop).toHaveCount(0);
    await color.click();
    await expect(pop).toBeVisible();
    const outside = page.getByRole('button', {name: 'End'});
    await outside.click();
    await expect(pop).toHaveCount(0);
    await expect(outside).toBeFocused();
    await color.click();
    await expect(pop).toBeVisible();
    await page.evaluate(() => document.dispatchEvent(new Event('dispose-color')));
    await page.locator('#scroller').evaluate(element => element.scrollTo(0, 100));
    await expect(pop).toHaveCount(0);
    await expect(color).toHaveCount(0);
});
