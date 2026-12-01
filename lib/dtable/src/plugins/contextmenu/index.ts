import {$, dom} from '@zui/core';
import {ContextMenu} from '@zui/contextmenu';
import {definePlugin} from '../../helpers/shared-plugins';
import './style.css';

import type {ListitemProps} from '@zui/list';
import type {DTablePointerInfo} from '../../types/dtable';
import type {DTableWithPlugin, DTablePlugin} from '../../types/plugin';

type DTableContextMenuItems = ListitemProps[] | dom.DatalistRef;
type DTableContextMenuSetting = DTableContextMenuItems | ((this: DTableContextMenu, event: MouseEvent, info: DTablePointerInfo) => DTableContextMenuItems | undefined);

export interface DTableContextMenuTypes {
    options: {
        contextmenu?: DTableContextMenuSetting | {
            cell?: DTableContextMenuSetting;
            header?: DTableContextMenuSetting;
        };
    };
    data: {
        contextmenu: ContextMenu;
    };
    methods: {
        getContextMenuItems: (this: DTableContextMenu, event: MouseEvent, info: DTablePointerInfo) => ListitemProps[] | undefined;
    };
}

export type DTableContextMenu = DTableWithPlugin<DTableContextMenuTypes>;

const contextmenuPlugin: DTablePlugin<DTableContextMenuTypes> = {
    name: 'contextmenu',
    when: options => !!options.contextmenu,
    events: {
        contextmenu(event) {
            const info = this.getPointerInfo(event);
            if (!info) {
                return;
            }
            const items = this.getContextMenuItems(event, info);
            if (!items || !items.length) {
                return;
            }
            event.preventDefault();
            const $cell = $(info.cellElement).addClass('has-contextmenu-show');
            info.cellElement.classList.add('active');
            ContextMenu.show({items, key: `dtable-ctx-${this.id}`, triggerEvent: event, hideOthers: true, onHide() {
                $cell.removeClass('has-contextmenu-show');
            }} as Parameters<typeof ContextMenu.show>[0]);
        },
    },
    methods: {
        getContextMenuItems(event: MouseEvent, info: DTablePointerInfo) {
            const {contextmenu} = this.options;
            const setting = contextmenu && typeof contextmenu === 'object' && !Array.isArray(contextmenu)
                ? contextmenu[info.rowID === 'HEADER' ? 'header' : 'cell']
                : contextmenu;
            const items = typeof setting === 'function' ? setting.call(this, event, info) : setting;
            return dom.isDatalistRef(items) ? dom.getDatalistItems(items, info.cellElement.ownerDocument) : items;
        },
    },
};

export const contextmenu = definePlugin(contextmenuPlugin);
