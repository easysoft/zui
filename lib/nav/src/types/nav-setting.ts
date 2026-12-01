import type {dom} from '@zui/core';
import type {NavItemOptions} from './nav-item-options';
import type {NavOptions} from './nav-options';

type NavSettingValue = NavItemOptions[] | NavOptions | dom.DatalistRef;

export type NavSetting<T extends unknown[] = []> = NavSettingValue | ((...args: T) => NavSettingValue);
