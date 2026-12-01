import {dom, mergeProps, type ClassNameLike} from '@zui/core';
import {List} from '@zui/list/react';
import {DropdownButton} from '@zui/dropdown/react';

import type {Item} from '@zui/common-list';
import type {Attributes, RenderableProps} from 'preact';
import type {NavOptions, NavSetting} from '../types';
import type {DropdownButtonOptions} from '@zui/dropdown/react';

export class Nav<T extends NavOptions = NavOptions> extends List<T> {
    static NAME = 'nav';

    static ItemComponents = {
        ...List.ItemComponents,
        dropdown: [List.ItemComponents.default, (item: Item) => {
            const {text, items, menu, props, className, innerClass} = item as Item & DropdownButtonOptions & {props: DropdownButtonOptions};
            return {
                className,
                children: <DropdownButton className={innerClass as string} type="ghost" text={text} items={items} menu={menu} {...props} />,
            };
        }],
    } as unknown as typeof List.ItemComponents;

    static defaultItemProps: Partial<Item> = {
        component: 'li',
        innerComponent: 'a',
    };

    protected _getClassName(props: RenderableProps<T>): ClassNameLike {
        const {type, stacked, justified} = props;
        return [super._getClassName(props), type ? `nav-${type}` : '', stacked ? 'nav-stacked' : '', justified ? 'nav-justified' : ''];
    }

    static render<T extends unknown[] = []>(this: unknown, setting: NavSetting<T> | undefined, args: T, defaultProps?: Partial<NavOptions> & Attributes, thisObject?: unknown) {
        let navOptions = typeof setting === 'function' ? setting.call(thisObject ?? this, ...args) : setting;
        if (!navOptions) {
            return;
        }
        if (Array.isArray(navOptions) || dom.isDatalistRef(navOptions)) {
            navOptions = {
                items: navOptions,
            };
        }
        if (defaultProps) {
            navOptions = mergeProps(defaultProps as Record<string, unknown>, navOptions);
        }
        return <Nav {...navOptions} />;
    }
}
