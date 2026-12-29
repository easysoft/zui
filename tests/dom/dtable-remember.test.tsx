import {act, fireEvent, render} from '@testing-library/preact';
import {createRef} from 'preact';
import {describe, expect, it, vi} from 'vitest';
import {DTable, type DTableOptions} from '@zui/dtable/react';
import {checkable, nested, pager, remember, sort} from '@zui/dtable/plugins';
import {Store} from '@zui/store';

import type {DTableCheckable, DTableNested, DTablePager, DTableSort} from '@zui/dtable/plugins';

const sessionA = {key: 'A', storage: 'session'} as const;
const data = Array.from({length: 32}, (_, i) => ({uid: `r${i + 1}`, rank: i + 1, parent: i === 1 ? 'r1' : undefined}));
const cols = [
    {name: 'uid', title: 'ID', checkbox: true, nestedToggle: true, sort: true, width: 240},
    {name: 'rank', title: 'Rank', sort: 'number', width: 240},
];

function mountTable(overrides: Partial<DTableOptions> = {}) {
    const ref = createRef<DTableCheckable & DTableNested & DTablePager & DTableSort>();
    let options: DTableOptions = {
        width: 240, height: 120, rowHeight: 20, rowKey: 'uid', data, cols,
        plugins: [remember, sort, checkable, nested, pager], remember: sessionA,
        checkable: true, nested: true, noNestedCheck: true, sort: true, multiSort: true,
        localPager: true, footPager: {recPerPage: 8, items: [{type: 'info', text: '{page}/{pageTotal}'}, {type: 'link', page: 'next', text: 'Next'}]},
        footer: ['pager'], ...overrides,
    };
    const view = render(<DTable {...options} ref={ref} />);
    return {
        ...view,
        table: ref.current!,
        check(ids: string | string[], checked = true) {
            act(() => {
                ref.current!.toggleCheckRows(ids, checked);
            });
        },
        scroll(position: {scrollTop?: number; scrollLeft?: number}) {
            act(() => {
                ref.current!.scroll(position);
            });
        },
        change(next: Partial<DTableOptions>) {
            options = {...options, ...next};
            view.rerender(<DTable {...options} ref={ref} />);
        },
    };
}

describe('DTable remember', () => {
    it.each(['plugin-key', true, {key: 'plugin-object'}])('defaults to memory when a dependent plugin supplies remember=%j', (setting) => {
        const options: Partial<DTableOptions> = {
            id: 'plugin-id',
            remember: undefined,
            plugins: [{
                name: 'taskList',
                plugins: [checkable, nested, remember],
                options: () => ({remember: setting}),
            }],
            footer: undefined,
            preserveNested: true,
        };
        const first = mountTable(options);
        first.check('r5');
        first.scroll({scrollTop: 60, scrollLeft: 40});
        act(() => first.table.toggleRow('r1', true));
        first.unmount();

        const restored = mountTable(options);
        expect(restored.table.getChecks()).toEqual(['r5']);
        expect(restored.table.layout).toMatchObject({scrollTop: 60, scrollLeft: 40});
        expect(restored.table.getNestedRowInfo('r1').state).toBe('collapsed');
        expect(sessionStorage.length).toBe(0);
        expect(localStorage.length).toBe(0);
    });

    it('uses the configured ID as the automatic key and flushes changes when it switches', () => {
        const view = mountTable({id: 'tasks', remember: true});
        view.check('r5');
        view.scroll({scrollTop: 40});
        view.change({id: 'issues'});
        expect(view.table.getChecks()).toEqual([]);
        expect(view.table.layout.scrollTop).toBe(0);
        view.check('r7');
        view.change({remember: 'tasks'});
        expect(view.table.getChecks()).toEqual(['r5']);
        expect(view.table.layout.scrollTop).toBe(40);
        view.change({remember: true});
        expect(view.table.getChecks()).toEqual(['r7']);
    });

    it('uses the complete page URL across mounts when there is no table ID', () => {
        window.history.replaceState({}, '', '/projects?tab=tasks#mine');
        const parent = document.createElement('div');
        parent.id = 'layout';
        const options = {parent, remember: true};
        const first = mountTable(options);
        first.check('r6');
        first.unmount();
        expect(sessionStorage.length).toBe(0);
        window.history.replaceState({}, '', '/projects?tab=tasks#all');
        const second = mountTable(options);
        expect(second.table.getChecks()).toEqual([]);
        window.history.replaceState({}, '', '/projects?tab=tasks#mine');
        second.change({});
        expect(second.table.getChecks()).toEqual(['r6']);
    });

    it.each(['', '   ', {key: '   '}])('starts only after replacing invalid remember setting %j with a nonempty key', (setting) => {
        const view = mountTable({plugins: [remember], remember: setting, sort: false, footer: undefined});
        view.scroll({scrollTop: 60});
        window.dispatchEvent(new Event('pagehide'));
        expect(sessionStorage.length).toBe(0);
        expect(localStorage.length).toBe(0);
        view.change({remember: {key: 'solo', storage: 'session'}});
        view.scroll({scrollTop: 35, scrollLeft: 25});
        view.unmount();
        expect(new Store('DTableRemember:solo', 'session').getAll()).toEqual({scroll: {scrollTop: 35, scrollLeft: 25}});
        expect(localStorage.length).toBe(0);
    });

    it('switches profiles in place, restoring the rendered page, tree, checks, ordered sorts and both axes', () => {
        const onInteraction = vi.fn();
        const view = mountTable({onCheckChange: onInteraction, onScroll: onInteraction, onNestedChange: onInteraction});
        const {table, container} = view;
        fireEvent.click(container.querySelector('[data-col="rank"] .dtable-sort-link')!);
        fireEvent.click(container.querySelector('[data-col="uid"] .dtable-sort-link')!);
        view.check(['r2', 'r19']);
        act(() => table.toggleRow('r1', true));
        fireEvent.click(view.getByText('Next'));
        view.scroll({scrollLeft: 60, scrollTop: 40});
        const pageRows = table.layout.rows.map(row => row.id);
        expect(table.state.sortBy?.map(order => order.name)).toEqual(['uid', 'rank']);
        expect(view.getByText('2/4')).toBeInTheDocument();
        onInteraction.mockClear();

        view.change({remember: {...sessionA, key: 'B'}, checkedRows: ['r5']});
        expect(table.layout).toMatchObject({scrollLeft: 0, scrollTop: 0});
        expect(table.getChecks()).toEqual(['r5']);
        expect(table.state.sortBy).toEqual([]);
        expect(table.state.nestedState).toEqual({});
        expect(view.getByText('1/4')).toBeInTheDocument();
        expect(new Store('DTableRemember:A', 'session').get('scroll')).toEqual({scrollLeft: 60, scrollTop: 40});

        view.change({remember: sessionA});
        expect(table.layout).toMatchObject({scrollLeft: 60, scrollTop: 40});
        expect(table.getChecks()).toEqual(['r2', 'r19']);
        expect(table.state.sortBy).toEqual([{name: 'uid', order: 'asc'}, {name: 'rank', order: 'asc'}]);
        expect(table.getNestedRowInfo('r1').state).toBe('collapsed');
        expect(table.layout.rows.map(row => row.id)).toEqual(pageRows);
        expect(view.getByText('2/4')).toBeInTheDocument();
        expect(onInteraction).not.toHaveBeenCalled();
    });

    it('restores memory records by key across mounts without writing to browser storage', () => {
        const config = {key: 'memory-tasks', storage: 'memory'} as const;
        const first = mountTable({remember: config.key});
        fireEvent.click(first.container.querySelector('[data-col="rank"] .dtable-sort-link')!);
        first.check('r5');
        act(() => first.table.toggleRow('r1', true));
        fireEvent.click(first.getByText('Next'));
        first.scroll({scrollLeft: 60, scrollTop: 40});
        first.unmount();
        expect(sessionStorage.length).toBe(0);
        expect(localStorage.length).toBe(0);

        const restored = mountTable({remember: config});
        expect(restored.table.getChecks()).toEqual(['r5']);
        expect(restored.table.state.sortBy).toEqual([{name: 'rank', order: 'asc'}]);
        expect(restored.table.getNestedRowInfo('r1').state).toBe('collapsed');
        expect(restored.getByText('2/4')).toBeInTheDocument();
        expect(restored.table.layout).toMatchObject({scrollLeft: 60, scrollTop: 40});
        restored.change({remember: {...config, fields: ['checkedRows', 'scroll']}});
        fireEvent.click(restored.container.querySelector('[data-col="rank"] .dtable-sort-link')!);
        expect(restored.table.state.sortBy).toEqual([{name: 'rank', order: 'desc'}]);
        restored.change({remember: {...config, key: 'memory-issues'}});
        expect(restored.table.getChecks()).toEqual([]);
        expect(restored.table.layout).toMatchObject({scrollLeft: 0, scrollTop: 0});
        restored.change({remember: config});
        expect(restored.table.getChecks()).toEqual(['r5']);
        expect(restored.table.state.sortBy).toEqual([{name: 'rank', order: 'asc'}]);
    });

    it('keeps omitted fields intact and isolates storage modes for the same key', () => {
        const config = {...sessionA, fields: ['checkedRows', 'scroll'] as const};
        const view = mountTable({remember: config});
        view.check('r5');
        view.scroll({scrollTop: 40});
        view.change({remember: {...sessionA, fields: ['scroll']}});
        view.check('r6');
        view.change({remember: config});
        expect(view.table.getChecks()).toEqual(['r5']);
        view.change({remember: {...config, storage: 'local'}});
        expect(view.table.getChecks()).toEqual([]);
        expect(view.table.layout.scrollTop).toBe(0);
        view.check('r7');
        view.change({remember: {...config, storage: 'memory'}});
        expect(view.table.getChecks()).toEqual([]);
        view.check('r8');
        view.change({remember: sessionA});
        expect(view.table.getChecks()).toEqual(['r5']);
        expect(view.table.layout.scrollTop).toBe(40);
        view.change({remember: 'A'});
        expect(view.table.getChecks()).toEqual(['r8']);
        view.unmount();
        expect(new Store('DTableRemember:A', 'session').getAll()).toEqual({checkedRows: ['r5'], scroll: {scrollLeft: 0, scrollTop: 40}});
        expect(new Store('DTableRemember:A', 'local').getAll()).toEqual({checkedRows: ['r7']});
    });

    it('saves interactions and a profile switch batched into the same render under the outgoing key', () => {
        const view = mountTable();
        act(() => {
            view.table.toggleCheckRows('r6', true);
            view.table.scroll({scrollTop: 40});
            view.change({remember: {...sessionA, key: 'B'}});
        });
        expect(view.table.getChecks()).toEqual([]);
        expect(view.table.layout.scrollTop).toBe(0);
        view.change({remember: sessionA});
        expect(view.table.getChecks()).toEqual(['r6']);
        expect(view.table.layout.scrollTop).toBe(40);
    });

    it.each(['pagehide', 'unmount'])('saves pending interactions on %s before Preact renders again', (event) => {
        const view = mountTable();
        act(() => {
            view.table.toggleCheckRows('r6', true);
            view.table.scroll({scrollTop: 40});
            if (event === 'pagehide') {
                window.dispatchEvent(new Event('pagehide'));
            } else {
                view.unmount();
            }
            expect(new Store('DTableRemember:A', 'session').getAll()).toEqual({checkedRows: ['r6'], scroll: {scrollLeft: 0, scrollTop: 40}});
        });
    });

    it('keeps a collapsed parent when pagination puts its child on another page', () => {
        const store = new Store('DTableRemember:A', 'session');
        store.set('nestedState', ['r1']);
        const view = mountTable({plugins: [pager, nested, remember], localPager: {recPerPage: 1}});
        expect(view.table.layout.rows.map(row => row.id)).toEqual(['r1']);
        expect(store.get('nestedState')).toEqual(['r1']);
        view.change({localPager: false});
        expect(view.table.getNestedRowInfo('r1').state).toBe('collapsed');
        expect(view.table.layout.rows.some(row => row.id === 'r2')).toBe(false);
    });

    it('keeps a session toggle out of legacy storage when the business key changes in the same render', () => {
        const view = mountTable({id: 'legacy', preserveNested: true, remember: {key: 'A', storage: 'session'}});
        act(() => {
            view.table.toggleRow('r1', true);
            view.change({remember: {...sessionA, key: 'B', fields: ['scroll']}});
        });
        expect(new Store('DTableRemember:A', 'session').get('nestedState')).toEqual(['r1']);
        expect(new Store('DTable:legacy').get('nestedState')).toBeUndefined();
    });

    it('waits for rows and a measurable viewport, then reconciles eligibility, removed columns and shrinking data', () => {
        const store = new Store('DTableRemember:A', 'session');
        store.set('scroll', {scrollLeft: 75, scrollTop: 60});
        store.set('checkedRows', ['r2', 'r12', 'r17', 'r18', 'gone']);
        store.set('nestedState', ['r1', 'gone']);
        store.set('sortBy', [{name: 'gone', order: 'asc'}, {name: 'rank', order: 'desc'}]);
        store.set('pager', {page: 2, recPerPage: 10});
        const canRowCheckable = function (this: DTableCheckable, id: string) {
            expect(this.getRowInfo(id)).toBeDefined();
            return id === 'r17' ? false : id === 'r18' ? 'disabled' : true;
        };
        const view = mountTable({data: [], cols: [], height: 0, width: 0, canRowCheckable});
        view.change({data, cols});
        vi.advanceTimersByTime(150);
        expect(store.get('scroll')).toEqual({scrollLeft: 75, scrollTop: 60});
        view.change({height: 120, width: 240});
        expect(view.table.layout).toMatchObject({scrollLeft: 75, scrollTop: 60});
        expect(view.table.getChecks()).toEqual(['r2', 'r12']);
        expect(view.table.state.nestedState).toEqual({r1: true});
        expect(view.table.state.sortBy).toEqual([{name: 'rank', order: 'desc'}]);
        expect(view.table.state.pager).toEqual({page: 2, recPerPage: 10, recTotal: 31, pageTotal: 4});
        view.change({data: data.slice(0, 4), cols: [cols[0]]});
        expect(view.table.layout).toMatchObject({scrollLeft: 0, scrollTop: 0});
        expect(view.table.getChecks()).toEqual(['r2']);
        expect(view.table.state.sortBy).toEqual([]);
        expect(view.table.state.pager?.page).toBe(1);
        expect(view.getByText('1/1')).toBeInTheDocument();
    });

    it('honors valid empty records, falls back per malformed field and preserves the standalone nested store', () => {
        const legacy = new Store('DTable:legacy');
        legacy.set('nestedState', {r1: true});
        const store = new Store('DTableRemember:A', 'session');
        store.set('checkedRows', {bad: true});
        store.set('sortBy', []);
        store.set('nestedState', []);
        store.set('pager', {page: 'bad', recPerPage: 2});
        const onNestedChange = vi.fn();
        const view = mountTable({
            id: 'legacy', remember: {key: 'A', storage: 'session'}, preserveNested: true, defaultNestedState: true,
            checkedRows: ['r5'], sortBy: {name: 'rank', order: 'asc'}, onNestedChange,
        });
        expect(view.table.getChecks()).toEqual(['r5']);
        expect(view.table.state.nestedState).toEqual({});
        expect(view.table.state.sortBy).toEqual([]);
        expect(view.table.state.pager).toMatchObject({page: 1, recPerPage: 8});
        expect(onNestedChange).not.toHaveBeenCalled();
        view.check('r5', false);
        act(() => view.table.toggleRow('r1', true));
        act(() => view.table.toggleRow('r1', false));
        expect(store.get('nestedState')).toEqual([]);
        expect(legacy.get('nestedState')).toEqual({r1: true});
        view.unmount();
        const restored = mountTable({remember: {key: 'A', storage: 'session'}, checkedRows: ['r5']});
        expect(restored.table.getChecks()).toEqual([]);
        const oldTable = mountTable({id: 'legacy', remember: false, plugins: [nested], preserveNested: true});
        expect(oldTable.table.getNestedRowInfo('r1').state).toBe('collapsed');
        act(() => oldTable.table.toggleRow('r1', false));
        expect(legacy.get('nestedState')).toEqual({});
    });

    it('coalesces only coordinates and flushes the last position on pagehide, deactivation and unmount', () => {
        const view = mountTable();
        view.check('r1');
        const writes = vi.spyOn(window.sessionStorage, 'setItem');
        for (let position = 1; position <= 10; position++) {
            view.scroll({scrollLeft: position, scrollTop: position});
        }
        vi.advanceTimersByTime(149);
        expect(writes).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(writes.mock.calls).toEqual([['ZUI_STORE:DTableRemember:A:scroll', JSON.stringify({scrollLeft: 10, scrollTop: 10})]]);
        view.scroll({scrollLeft: 0, scrollTop: 0});
        window.dispatchEvent(new Event('pagehide'));
        expect(writes).toHaveBeenCalledTimes(2);
        expect(new Store('DTableRemember:A', 'session').get('scroll')).toEqual({scrollLeft: 0, scrollTop: 0});
        view.scroll({scrollTop: 20});
        view.change({remember: false});
        window.dispatchEvent(new Event('pagehide'));
        expect(writes).toHaveBeenCalledTimes(3);
        view.change({remember: sessionA});
        view.scroll({scrollTop: 30});
        view.unmount();
        vi.advanceTimersByTime(500);
        expect(writes).toHaveBeenCalledTimes(4);
        expect(new Store('DTableRemember:A', 'session').get('scroll')).toEqual({scrollLeft: 0, scrollTop: 30});
    });
});
