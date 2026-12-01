import {act, fireEvent, render, within} from '@testing-library/preact';
import {createRef} from 'preact';
import {describe, expect, it, vi} from 'vitest';
import {CheckList} from '@zui/checkbox/react';
import type {CheckListItem, CheckListProps} from '@zui/checkbox';
import {Picker} from '@zui/picker/react';
import {Segmented} from '@zui/segmented/react';
import type {PickerOptions} from '@zui/picker';

const refID = '#teams.test';

function Teams() {
    return (
        <datalist id={refID.slice(1)}>
            <option value="ops" label="Operations" disabled />
            <option value="ui,ux" label="Design" />
        </datalist>
    );
}

async function advancePicker() {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
    });
}

describe('datalist-backed form controls', () => {
    it('uses later options, item disabling and the existing controlled selection in each renderer', () => {
        const view = render(
            <div>
                <CheckList items={refID} checked={['ui,ux']} />
                <Segmented items={refID} value="ui,ux" />
                <Teams />
            </div>,
        );
        for (const role of ['checkbox', 'radio'] as const) {
            expect(view.getByRole(role, {name: 'Operations'})).toBeDisabled();
            expect(view.getByRole(role, {name: 'Design'})).toBeChecked();
        }
    });

    it('preserves the native Segmented selection across datalist and array sources', () => {
        const show = (items: '#teams' | string[]) => (
            <div>
                <Segmented items={items} />
                <datalist id="teams">
                    <option value="dev" label="Development" />
                    <option value="qa" label="Quality" />
                </datalist>
            </div>
        );
        const view = render(show('#teams'));
        fireEvent.click(view.getByRole('radio', {name: 'Quality'}));
        view.rerender(show(['dev', 'qa']));
        expect(view.getByRole('radio', {name: 'qa'})).toBeChecked();
        view.rerender(show('#teams'));
        expect(view.getByRole('radio', {name: 'Quality'})).toBeChecked();
    });

    it('ignores a stale CheckList load when returning to the same loader after a datalist', async () => {
        const requests: ((items: CheckListItem[]) => void)[] = [];
        const load = () => new Promise<CheckListItem[]>(resolve => requests.push(resolve));
        const show = (items: CheckListProps['items']) => (
            <div>
                <CheckList type="radio" items={items} />
                <Teams />
            </div>
        );
        const view = render(show(load));
        view.rerender(show(refID));
        expect(view.getByRole('radio', {name: 'Design'})).toBeEnabled();
        view.rerender(show(load));
        await act(async () => requests[1]([{value: 'fresh', text: 'New choice'}]));
        await act(async () => requests[0]([{value: 'stale', text: 'Old choice'}]));
        expect(view.getByRole('radio', {name: 'New choice'})).toBeEnabled();
        expect(view.queryByRole('radio', {name: 'Old choice'})).toBeNull();
    });

    it('keeps the Picker snapshot through local searches and refreshes it on demand or a source change', async () => {
        const picker = createRef<Picker>();
        const show = (items: PickerOptions['items']) => (
            <div>
                <Picker ref={picker} id="source-picker" items={items} multiple cache={false} defaultValue="ui,ux" />
                <Teams />
            </div>
        );
        const getByID = vi.spyOn(document, 'getElementById');
        const readCount = () => getByID.mock.calls.filter(([id]) => id === refID.slice(1)).length;
        const view = render(show(refID));
        await act(() => Promise.resolve());
        expect(picker.current!.state.selections).toEqual([expect.objectContaining({value: 'ui,ux', text: 'Design'})]);
        expect(readCount()).toBe(1);

        const option = view.container.querySelector('option[value="ui,ux"]')!;
        option.setAttribute('label', 'New design');
        const trigger = view.container.querySelector('#pick-source-picker')!;
        fireEvent.click(trigger);
        await advancePicker();
        fireEvent.input(trigger.querySelector('input[type="text"]')!, {target: {value: 'Operations'}});
        await advancePicker();
        expect(picker.current!.state.search).toBe('Operations');
        expect(picker.current!.state.items[1].text).toBe('Design');
        expect(readCount()).toBe(1);

        await act(() => {
            void picker.current!.update(true);
            return Promise.resolve();
        });
        expect(picker.current!.state.selections[0].text).toBe('New design');
        expect(readCount()).toBe(2);

        view.rerender(show([{value: 'ui,ux', text: 'Array label'}]));
        await advancePicker();
        await advancePicker();
        expect(picker.current!.state.selections[0].text).toBe('Array label');
        view.rerender(show(refID));
        await act(() => Promise.resolve());
        expect(picker.current!.state.selections[0].text).toBe('New design');
        expect(readCount()).toBe(3);
    });

    it.each(['array', 'datalist'])('selects nested datalist items and their group from a %s source', async (source) => {
        const picker = createRef<Picker>();
        const getByID = vi.spyOn(document, 'getElementById');
        const readCount = () => getByID.mock.calls.filter(([id]) => id === 'designers').length;
        const group = {value: 'team', text: 'Team', items: '#designers'};
        const view = render(
            <div>
                <Picker ref={picker} id="nested-picker" items={source === 'array' ? [group] : '#groups'} multiple defaultValue="ui,ux" />
                <datalist id="groups">
                    <option value="team" label="Team" {...{items: '#designers'}} />
                </datalist>
                <datalist id="designers">
                    <option value="ui,ux" label="Design" />
                    <option value="pm" label="Product" />
                </datalist>
            </div>,
        );
        await act(() => Promise.resolve());
        expect(picker.current!.state.selections[0]).toMatchObject({value: 'ui,ux', text: 'Design'});
        const trigger = view.container.querySelector('#pick-nested-picker')!;
        fireEvent.click(trigger);
        await advancePicker();
        const menu = within(document.querySelector<HTMLElement>('#pick-pop-nested-picker')!);
        fireEvent.click(menu.getByText('Design'));
        await advancePicker();
        expect(picker.current!.valueList).toEqual([]);
        fireEvent.click(menu.getByText('Team'));
        await advancePicker();
        expect(picker.current!.valueList).toEqual(['ui,ux', 'pm']);

        fireEvent.input(trigger.querySelector('input[type="text"]')!, {target: {value: 'Product'}});
        await advancePicker();
        expect(readCount()).toBe(1);
        view.container.querySelector('#designers option')!.setAttribute('label', 'Updated design');
        await act(() => {
            void picker.current!.update(true);
            return Promise.resolve();
        });
        expect(picker.current!.state.selections[0].text).toBe('Updated design');
        expect(readCount()).toBe(2);
    });

    it('cuts cycles in nested datalist references and reads a shared child list once per load', async () => {
        const picker = createRef<Picker>();
        const getByID = vi.spyOn(document, 'getElementById');
        render(
            <div>
                <Picker ref={picker} items="#parents" />
                <datalist id="parents">
                    <option value="a" {...{items: '#children'}} />
                    <option value="b" {...{items: '#children'}} />
                </datalist>
                <datalist id="children">
                    <option value="c" {...{items: '#parents'}} />
                </datalist>
            </div>,
        );
        await act(() => Promise.resolve());
        for (const parent of picker.current!.state.items) {
            expect(parent.items).toEqual([expect.objectContaining({value: 'c', items: []})]);
        }
        for (const ref of ['parents', 'children']) {
            expect(getByID.mock.calls.filter(([id]) => id === ref)).toHaveLength(1);
        }
    });

    it('replaces a pending Picker loader immediately and ignores its late result', async () => {
        const picker = createRef<Picker>();
        let finish!: (items: {value: string; text: string}[]) => void;
        const remote = vi.fn(() => new Promise<{value: string; text: string}[]>((resolve) => {
            finish = resolve;
        }));
        const show = (items: PickerOptions['items']) => (
            <div>
                <Picker ref={picker} items={items} defaultValue="ui,ux" searchDelay={1} />
                <Teams />
            </div>
        );
        const view = render(show(remote));
        for (let step = 0; step < 2; step++) {
            await advancePicker();
        }
        expect(remote).toHaveBeenCalledOnce();
        view.rerender(show(refID));
        await act(() => Promise.resolve());
        expect(picker.current!.state.selections[0].text).toBe('Design');
        await act(() => {
            finish([{value: 'ui,ux', text: 'Stale label'}]);
            return Promise.resolve();
        });
        expect(picker.current!.state.selections[0].text).toBe('Design');
        expect(picker.current!.state.loading).toBe(false);
    });
});
