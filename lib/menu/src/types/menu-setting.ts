import type {dom} from '@zui/core';
import type {MenuItemOptions} from './menu-item-options';
import type {MenuOptions} from './menu-options';

type MenuSettingValue = MenuItemOptions[] | MenuOptions | dom.DatalistRef;

export type MenuSetting<T extends unknown[] = []> = MenuSettingValue | ((...args: T) => MenuSettingValue);
