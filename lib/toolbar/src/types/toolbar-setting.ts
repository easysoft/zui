import type {dom} from '@zui/core';
import type {ToolbarItemOptions} from './toolbar-item-options';
import type {ToolbarOptions} from './toolbar-options';

type ToolbarSettingValue = ToolbarItemOptions[] | ToolbarOptions | dom.DatalistRef;

export type ToolbarSetting<T extends unknown[] = []> = ToolbarSettingValue | ((...args: T) => ToolbarSettingValue);
