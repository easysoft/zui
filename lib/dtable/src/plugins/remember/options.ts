import type {StoreType} from '@zui/store';
import type {DTable} from '../../components/dtable';

export type DTableRememberField = 'scroll' | 'checkedRows' | 'sortBy' | 'pager' | 'nestedState';

export interface DTableRememberOptions {
    key: string;
    storage?: StoreType | 'memory';
    fields?: readonly DTableRememberField[];
}

/** Used by plugins that also own persistence or have an internally stateful control. */
export function remembersField(table: DTable, field: DTableRememberField): boolean {
    const config = table.options.remember;
    return !!config && typeof config === 'object' && !!table.getPlugin('remember') && (!config.fields || config.fields.includes(field));
}
