import type {PagerInfo} from '@zui/pager';
import type {DTableOptions} from '../types/options';

export function getInitialPager(options: DTableOptions): PagerInfo | undefined {
    if (!options.localPager) {
        return;
    }
    const {page = 1, recTotal = 0, recPerPage = 20, pageTotal = 1} = (options.footPager || {}) as Partial<PagerInfo>;
    return {page, recTotal, recPerPage, pageTotal, ...(typeof options.localPager === 'object' ? options.localPager : null)};
}

export function getInitialNestedState(options: DTableOptions, setting?: boolean | Record<string, boolean>): Record<string, boolean> {
    if (setting !== true) {
        return setting ? {...setting} : {};
    }
    const {data, rowKey = 'id'} = options;
    const collapsed: Record<string, boolean> = Object.create(null);
    if (typeof data === 'number') {
        for (let i = 0; i < data; i++) {
            collapsed[i] = true;
        }
    } else if (Array.isArray(data)) {
        for (const row of data) {
            collapsed[typeof row === 'string' ? row : String(row[rowKey] ?? '')] = true;
        }
    }
    return collapsed;
}
