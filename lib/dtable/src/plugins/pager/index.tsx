import type {PagerInfo, PagerOptions} from '@zui/pager';
import type {ToolbarItemOptions} from '@zui/toolbar';
import {Pager} from '@zui/pager/react';
import {definePlugin} from '../../helpers/shared-plugins';
import {getInitialPager} from '../../helpers/initial-state';
import {remembersField} from '../remember/options';

import type {DTablePlugin, DTableWithPlugin} from '../../types/plugin';

export interface DTablePagerTypes {
    options: Partial<{
        footPager: PagerOptions;
        localPager: PagerInfo | boolean;
    }>;
    state: {
        pager?: PagerInfo;
    };
}

export type DTablePager = DTableWithPlugin<DTablePagerTypes>;

const pagerPlugin: DTablePlugin<DTablePagerTypes> = {
    name: 'pager',
    state() {
        return {pager: getInitialPager(this.props)};
    },
    footer: {
        pager() {
            const {footPager} = this.options;
            const {localPager} = this.options;
            if (footPager) {
                const defaultItems: ToolbarItemOptions[] = [
                    {
                        type: 'link',
                        page: 'first',
                        icon: {className: 'i-first-page', 'aria-hidden': true},
                    },
                    {
                        type: 'link',
                        page: 'prev',
                        icon: {className: 'chevron-left', 'aria-hidden': true},
                    },
                    {
                        type: 'info',
                        text: '{page}/{pageTotal}',
                    },
                    {
                        type: 'link',
                        page: 'next',
                        icon: {className: 'chevron-right', 'aria-hidden': true},
                    },
                    {
                        type: 'link',
                        page: 'last',
                        icon: {className: 'i-last-page', 'aria-hidden': true},
                    },
                ];
                const items = Array.isArray(footPager.items) ? footPager.items as ToolbarItemOptions[] : defaultItems;
                let pagerOptions: PagerOptions = {
                    ...footPager,
                    items: items.map((item) => {
                        return item.type === 'size-menu' && item.caret === undefined ? {...item, caret: 'up'} : {...item};
                    }),
                };
                if (this.options.localPager) {
                    const onChangePageInfo = pagerOptions.onChangePageInfo;
                    const remembered = remembersField(this, 'pager');
                    pagerOptions = {
                        ...pagerOptions,
                        ...(typeof localPager === 'object' ? localPager : null),
                        ...this.state.pager,
                        recTotal: remembered && this.state.pager ? this.state.pager.recTotal : this.layout.allRows.length,
                        useState: !remembered,
                        onChangePageInfo: (newPager, event) => {
                            onChangePageInfo?.(newPager, event);
                            this.update({
                                dirtyType: 'layout',
                                state: (prevState) => {
                                    const pager = {...(prevState as unknown as DTablePagerTypes['state']).pager, ...newPager};
                                    return {pager};
                                },
                            });
                        },
                    };
                }
                return [<Pager {...pagerOptions} />];
            }
            return [];
        },
    },
    onAddRows(rows) {
        const {localPager} = this.options;
        if (localPager) {
            const {page = 1, recPerPage = 20} = {
                ...(typeof localPager === 'object' ? localPager : null),
                ...this.state.pager,
            };
            const actualRecPerPage = Number.isFinite(recPerPage) ? Math.max(1, Math.floor(recPerPage)) : 20;
            const pageTotal = Math.max(1, Math.ceil(rows.length / actualRecPerPage));
            const actualPage = Number.isFinite(page) ? Math.max(1, Math.min(Math.floor(page), pageTotal)) : 1;
            if (remembersField(this, 'pager')) {
                // Keep a saved page while waiting for rows. The footer derives its totals from this slice.
                this.state.pager = {page: rows.length ? actualPage : page, recPerPage: actualRecPerPage, recTotal: rows.length, pageTotal: rows.length ? pageTotal : 0};
            }
            const start = (actualPage - 1) * actualRecPerPage;
            const end = Math.min(actualPage * actualRecPerPage, rows.length);
            return rows.slice(start, end);
        }
    },
};

export const pager = definePlugin(pagerPlugin);
