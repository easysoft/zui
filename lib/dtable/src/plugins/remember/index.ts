import {debounce} from '@zui/core';
import {Store} from '@zui/store';
import {getInitialNestedState, getInitialPager} from '../../helpers/initial-state';
import {definePlugin} from '../../helpers/shared-plugins';

import type {PagerInfo} from '@zui/pager';
import type {DTable} from '../../components/dtable';
import type {DTableLayout, DTableOptions, DTablePlugin, DTableWithPlugin} from '../../types';
import type {DTableCheckableTypes} from '../checkable';
import type {DTableNestedTypes} from '../nested';
import type {DTablePagerTypes} from '../pager';
import type {ColSortBy, DTableSortTypes} from '../sort';
import type {DTableRememberOptions, DTableRememberField} from './options';

export type {DTableRememberOptions, DTableRememberField} from './options';

export interface DTableRememberTypes {
    options: Pick<DTableOptions, 'remember'>;
    data: {rememberMemory?: TableMemory};
}

type Dependencies = [DTableCheckableTypes, DTableNestedTypes, DTablePagerTypes, DTableSortTypes];
type RememberTable = DTableWithPlugin<DTableRememberTypes, Dependencies>;

const allFields: readonly DTableRememberField[] = ['scroll', 'checkedRows', 'sortBy', 'pager', 'nestedState'];
const fieldPlugins = {checkedRows: 'checkable', sortBy: 'sort', pager: 'pager', nestedState: 'nested'};
const pageRecords = new Map<string, unknown>();

function isRecord(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isRowIDList(value: unknown): value is string[] {
    return Array.isArray(value) && value.every(id => typeof id === 'string');
}

function isSortBy(value: unknown): value is ColSortBy[] {
    return Array.isArray(value) && value.every(item => isRecord(item) && typeof item.name === 'string' && (item.order === 'asc' || item.order === 'desc'));
}

function createMemoryStore(key: string) {
    // The sort plugin edits its array in place. Other fields already use detached snapshots.
    const snapshot = (field: DTableRememberField, value: unknown) => field === 'sortBy' && isSortBy(value) ? value.map(item => ({...item})) : value;
    return {
        type: 'memory' as const,
        get(field: DTableRememberField) {
            return snapshot(field, pageRecords.get(`${key}:${field}`));
        },
        set(field: DTableRememberField, value: unknown) {
            pageRecords.set(`${key}:${field}`, snapshot(field, value));
        },
    };
}

function isPositiveInteger(value: unknown): value is number {
    return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isScrollPosition(value: unknown): value is {scrollLeft: number; scrollTop: number} {
    return isRecord(value) && Number.isFinite(value.scrollLeft) && Number.isFinite(value.scrollTop);
}

function hasRows(data: RememberTable['options']['data']): boolean {
    return typeof data === 'number' ? data > 0 : !!data?.length;
}

function rowMap(ids: string[]): Record<string, true> {
    const rows: Record<string, true> = Object.create(null);
    for (const id of ids) {
        rows[id] = true;
    }
    return rows;
}

/** Keep the original reference when a layout change leaves all IDs eligible. */
function filterRows<T extends boolean>(rows: Record<string, T>, keep: (id: string) => boolean): Record<string, T> {
    let result = rows;
    for (const id of Object.keys(rows)) {
        if (!keep(id)) {
            if (result === rows) {
                result = {...rows};
            }
            delete result[id];
        }
    }
    return result;
}

class TableMemory {
    readonly store: Store | ReturnType<typeof createMemoryStore>;

    /** Last observed state references, also identifying the fields owned by this profile. */
    private readonly fields = new Map<DTableRememberField, unknown>();

    private scrollLeft = 0;

    private scrollTop = 0;

    private scrollDirty = false;

    private saveScroll = debounce(() => this.flushScroll(), 150);

    private checkLayout = true;

    private collapseWhenLoaded = false;

    constructor(readonly key: string, storage: NonNullable<DTableRememberOptions['storage']>) {
        this.store = storage === 'memory' ? createMemoryStore(key) : new Store(`DTableRemember:${key}`, storage);
    }

    flushScroll() {
        this.saveScroll.cancel();
        if (this.scrollDirty) {
            this.store.set('scroll', {scrollLeft: this.scrollLeft, scrollTop: this.scrollTop});
            this.scrollDirty = false;
        }
    }

    private restore(table: RememberTable, field: DTableRememberField, value: unknown) {
        const {state, options} = table;
        switch (field) {
            case 'scroll': {
                const position = isScrollPosition(value) ? value : {scrollLeft: 0, scrollTop: 0};
                state.scrollLeft = this.scrollLeft = Math.max(0, position.scrollLeft);
                state.scrollTop = this.scrollTop = Math.max(0, position.scrollTop);
                break;
            }
            case 'checkedRows':
                state.checkedRows = rowMap(isRowIDList(value) ? value : options.checkedRows ?? []);
                break;
            case 'sortBy': {
                const initial = options.sortBy;
                state.sortBy = isSortBy(value) ? value : (Array.isArray(initial) ? [...initial] : initial ? [initial] : []);
                break;
            }
            case 'pager': {
                const pager = getInitialPager(options);
                if (pager && isRecord(value) && isPositiveInteger(value.page) && isPositiveInteger(value.recPerPage)) {
                    Object.assign(pager, {page: value.page, recPerPage: value.recPerPage});
                }
                state.pager = pager;
                break;
            }
            case 'nestedState': {
                const saved = isRowIDList(value);
                this.collapseWhenLoaded = !saved && options.defaultNestedState === true && !hasRows(options.data);
                state.nestedState = saved ? rowMap(value) : getInitialNestedState(options, options.defaultNestedState);
                break;
            }
        }
    }

    configure(table: RememberTable, config: DTableRememberOptions, previous?: TableMemory) {
        const {options} = table;
        for (const field of allFields) {
            const available = field === 'scroll' || (table.getPlugin(fieldPlugins[field]) && (field !== 'pager' || options.localPager));
            if (!available || (config.fields && !config.fields.includes(field))) {
                if (this.fields.has(field)) {
                    this.observe(table.state, [field]);
                    if (field === 'scroll') {
                        this.flushScroll();
                    }
                    this.fields.delete(field);
                }
                if (available && previous?.fields.has(field)) {
                    this.restore(table, field, undefined);
                }
            } else if (!this.fields.has(field)) {
                this.restore(table, field, this.store.get(field));
                this.fields.set(field, table.state[field]);
            }
        }
        if (this.fields.has('nestedState') && this.collapseWhenLoaded && hasRows(options.data)) {
            table.state.nestedState = getInitialNestedState(options, true);
            this.collapseWhenLoaded = false;
        }
        this.checkLayout = true;
    }

    reconcile(table: RememberTable, layout: DTableLayout) {
        const {state, options} = table;
        // Keep the target while waiting for data or a measurable viewport.
        if (this.fields.has('scroll') && layout.width > 0 && layout.rowsHeight > 0 && layout.cols.list.length && layout.allRows.length) {
            state.scrollLeft = layout.scrollLeft;
            state.scrollTop = layout.scrollTop;
        }
        if (!this.checkLayout) {
            return;
        }
        this.checkLayout = false;
        if (this.fields.has('sortBy') && layout.cols.list.length && state.sortBy?.length) {
            const orders = state.sortBy.filter(({name}) => layout.cols.map[name]?.setting?.sort);
            if (orders.length !== state.sortBy.length) {
                state.sortBy = orders;
            }
        }
        if (!layout.allRows.length) {
            return;
        }
        // Use all rows so folded children and rows on other local pages keep their identity.
        let ids: Set<string> | undefined;
        const rowExists = (id: string) => {
            ids ??= new Set(layout.allRows.map(row => row.id));
            return ids.has(id);
        };
        if (this.fields.has('checkedRows')) {
            state.checkedRows = filterRows(state.checkedRows, (id) => {
                if (!rowExists(id)) {
                    return false;
                }
                const allowed = options.canRowCheckable ? options.canRowCheckable.call(table, id) : true;
                return allowed === true || (allowed === 'disabled' && !!options.allowCheckDisabled);
            });
        }
        if (this.fields.has('nestedState')) {
            const {nestedMap, nestedMapComplete} = table.data;
            // A node can have children outside the rows passed to the nested plugin.
            state.nestedState = filterRows(state.nestedState, id => rowExists(id) && (!nestedMapComplete || !!nestedMap.get(id)?.children));
        }
    }

    observe(state: RememberTable['state'], fields: Iterable<DTableRememberField> = this.fields.keys()) {
        for (const field of fields) {
            const previous = this.fields.get(field);
            if (field === 'scroll') {
                const {scrollLeft, scrollTop} = state;
                if (scrollLeft !== this.scrollLeft || scrollTop !== this.scrollTop) {
                    this.scrollLeft = scrollLeft;
                    this.scrollTop = scrollTop;
                    this.scrollDirty = true;
                    this.saveScroll();
                }
            } else if (state[field] !== previous) {
                this.fields.set(field, state[field]);
                if (field === 'checkedRows' || field === 'nestedState') {
                    const rows = state[field];
                    this.store.set(field, Object.keys(rows).filter(id => rows[id]));
                } else if (field === 'sortBy') {
                    this.store.set(field, state.sortBy ?? []);
                } else if (state.pager) {
                    const {page, recPerPage} = state.pager;
                    const lastPager = previous as PagerInfo | undefined;
                    if (!lastPager || lastPager.page !== page || lastPager.recPerPage !== recPerPage) {
                        this.store.set(field, {page, recPerPage});
                    }
                }
            }
        }
    }
}

function flushPending(this: DTable) {
    const table = this as RememberTable;
    const memory = table.data.rememberMemory;
    if (memory) {
        // The last interaction can still be queued when a route synchronously unmounts the table.
        // A null updater reads Preact's pending state without scheduling another render.
        let latest = table.state;
        table.setState((state) => {
            latest = state as RememberTable['state'];
            return null;
        });
        memory.observe(latest);
        memory.flushScroll();
    }
}

const rememberPlugin: DTablePlugin<DTableRememberTypes, Dependencies> = {
    name: 'remember',
    when(this: DTable, options) {
        // A plugin depending on remember can supply the key in its own options hook.
        let {remember} = options;
        if (remember === true) {
            const {mountElement} = this.props;
            remember = options.id?.trim() || mountElement?.id.trim() || (mountElement?.ownerDocument ?? globalThis.document)?.URL;
        }
        const config = typeof remember === 'string' ? {key: remember} : remember;
        options.remember = config;
        return !!config && typeof config.key === 'string' && !!config.key.trim();
    },
    beforeLayout(options) {
        const config = options.remember as DTableRememberOptions;
        const storage = config.storage ?? 'memory';
        let memory = this.data.rememberMemory;
        let previous: TableMemory | undefined;
        if (!memory || memory.key !== config.key || memory.store.type !== storage) {
            previous = memory;
            // Preact may commit the last interaction and new props in a single render.
            previous?.observe(this.state);
            previous?.flushScroll();
            memory = this.data.rememberMemory = new TableMemory(config.key, storage);
        }
        memory.configure(this, config, previous);
    },
    beforeRender(layout) {
        this.data.rememberMemory?.reconcile(this, layout);
    },
    afterRender() {
        this.data.rememberMemory?.observe(this.state);
    },
    onMounted() {
        this.on('pagehide', flushPending, 'window');
    },
    onUnmounted() {
        this.off('pagehide', flushPending, 'window');
        flushPending.call(this);
        delete this.data.rememberMemory;
    },
};

export const remember = definePlugin(rememberPlugin);
