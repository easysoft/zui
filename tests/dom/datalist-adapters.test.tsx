import {act, fireEvent, render, within} from '@testing-library/preact';
import {createRef} from 'preact';
import {describe, expect, it, vi} from 'vitest';
import {DatePickerMenu} from '@zui/datetime-picker/react';
import {Dropdown} from '@zui/dropdown';
import {DTable} from '@zui/dtable/react';
import {actions} from '@zui/dtable/src/plugins/actions';
import {contextmenu, type DTableContextMenu} from '@zui/dtable/src/plugins/contextmenu';
import {ResponsiveNavHelper} from '@zui/responsive-nav';
import {flushAnimationFrame} from '../setup/dom';

describe('datalist adapters', () => {
    it('dispatches date picker shortcuts from a later datalist', () => {
        const onChange = vi.fn();
        const {container} = render(
            <div>
                <DatePickerMenu actions="#shortcuts" onChange={onChange} />
                <datalist id="shortcuts"><option value="launch" label="Launch" data-set-date="2026-10-01" /></datalist>
            </div>,
        );
        const footer = container.querySelector<HTMLElement>('.date-picker-menu-footer')!;
        fireEvent.click(within(footer).getByText('Launch'));
        expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-10-01');
    });

    it('merges referenced submenus into the responsive overflow menu', async () => {
        const {container} = render(
            <div>
                <nav><li className="is-rsh-more">More</li></nav>
                <datalist id="overflow"><option value="first" label="First" /></datalist>
            </div>,
        );
        const nav = new ResponsiveNavHelper(container.querySelector('nav')!, {
            watch: [],
            getContainerSize: () => 100,
            getItemSize: () => 20,
            getMoreItem: () => ({text: 'More', items: '#overflow'}),
            mergeDropdown: true,
        });
        await flushAnimationFrame();
        expect(nav.getMoreItems()).toEqual([{value: 'first', text: 'First'}]);
        nav.render({mergeDropdown: false});
        expect(nav.getMoreItems()).toEqual([{text: 'More', items: '#overflow'}]);
    });

    it('resolves DTable cell and header context menus from their own references', () => {
        const ref = createRef<DTableContextMenu>();
        const {container} = render(
            <div>
                <DTable
                    ref={ref}
                    width={400}
                    data={['alpha']}
                    cols={[{name: 'id'}]}
                    plugins={[contextmenu]}
                    contextmenu={{cell: '#cell', header: () => '#header'}}
                />
                <datalist id="cell"><option value="open" label="Open row" /></datalist>
                <datalist id="header"><option value="sort" label="Sort column" /></datalist>
            </div>,
        );
        const table = ref.current!;
        for (const [rowID, label] of [['alpha', 'Open row'], ['HEADER', 'Sort column']]) {
            const element = container.querySelector<HTMLElement>(`[data-row="${rowID}"][data-col="id"]`)!;
            const info = {colName: 'id', rowID, target: element, cellElement: element};
            expect(table.getContextMenuItems(new MouseEvent('contextmenu'), info)?.[0].text).toBe(label);
        }
    });

    it.each([false, true])('loads action menu items when opened and binds the current row (nested options: %s)', async (nested) => {
        const lookup = vi.spyOn(document, 'getElementById');
        const {getAllByText} = render(
            <div>
                <DTable
                    width={400}
                    cols={[{
                        name: 'actions',
                        type: 'actions',
                        width: 200,
                        actions: [{text: 'More', type: 'dropdown', ...(nested ? {dropdown: {items: '#commands'}} : {items: '#commands'})}],
                        actionsMap: {edit: {url: '/edit/{id}'}},
                    }]}
                    data={[{id: 'first'}, {id: 'second'}]}
                    plugins={[actions]}
                />
                <datalist id="commands"><option value="edit" label="Edit row" {...(nested ? {url: '/edit/{id}'} : {name: 'edit'})} /></datalist>
            </div>,
        );
        await flushAnimationFrame();
        expect(lookup).not.toHaveBeenCalledWith('commands');
        const button = getAllByText('More')[1].closest<HTMLElement>('[data-toggle="dropdown"]')!;
        const dropdown = Dropdown.get(button)!;
        act(() => dropdown.show());
        await act(async () => flushAnimationFrame());
        await act(async () => flushAnimationFrame());
        const link = within(dropdown.target!).getByText('Edit row').closest('a');
        expect(link).toHaveAttribute('href', '/edit/second');
        expect(dropdown.menu!.getItems()[0].data).toEqual({row: 'second', col: 'actions'});
        expect(lookup.mock.calls.filter(([id]) => id === 'commands')).toHaveLength(1);
    });
});
