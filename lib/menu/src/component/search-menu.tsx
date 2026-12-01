import {$, classes, mergeProps} from '@zui/core';
import {formatString} from '@zui/helpers';
import {SearchBox} from '@zui/search-box/react';
import {Menu} from './menu';

import {type ComponentChild, type ComponentChildren, type RenderableProps} from 'preact';
import type {ClassNameLike} from '@zui/core';
import type {Item, ItemKey} from '@zui/common-list';
import type {ListItemsSetting, NestedItem, NestedListItem, NestedListProps} from '@zui/list';
import type {SearchBoxOptions} from '@zui/search-box';
import type {SearchMenuOptions, SearchMenuState} from '../types';

export class SearchMenu<T extends SearchMenuOptions = SearchMenuOptions> extends Menu<T, SearchMenuState> {
    static inheritNestedProps = [...Menu.inheritNestedProps, 'isItemMatch', 'search', 'underlineKeys', 'nestedSearch'];

    static defaultProps: Partial<SearchMenuOptions> = {
        ...Menu.defaultProps,
        defaultNestedShow: true,
        wrap: true,
        nestedSearch: true,
        underlineKeys: true,
        limit: 200,
    };

    protected declare _searchKeys: string[];

    protected declare _matchedParents: Set<string>;

    protected declare _showCount: number;

    protected declare _composingSearch?: HTMLInputElement;

    protected declare _searchLimitContext?: unknown[];

    constructor(props: T) {
        super(props);
        (this.state as SearchMenuState).search = props.search ?? props.defaultSearch;
        this._searchKeys = (this.constructor as typeof SearchMenu).getSearchKeys(this.state.search);
        this._isNestedItemMatch = this._isNestedItemMatch.bind(this);
    }

    componentWillUpdate(nextProps: Readonly<T>): void {
        if (this.isRoot) {
            if (nextProps.search !== undefined && nextProps.search !== this.props.search) {
                this._searchKeys = (this.constructor as typeof SearchMenu).getSearchKeys(nextProps.search);
            }
        }
    }

    componentDidMount(): void {
        super.componentDidMount();
        this._updateMatchedParents();
    }

    componentDidUpdate(): void {
        super.componentDidUpdate();
        this._updateMatchedParents();
    }

    setItems(items?: Item[], error?: Error) {
        const updated = super.setItems(items, error);
        // A lazy branch can finish loading after the root collected its matching ancestors.
        if (!this.isRoot && this.props.nestedSearch && this.props.search) {
            this._refreshRoot();
        }
        return updated;
    }

    isExpanded(keyPath: string): boolean {
        if (this.props.expandOnSearch && this._searchKeys.length) {
            return true;
        }
        return super.isExpanded(keyPath);
    }

    protected _updateMatchedParents(): void {
        if (!this.isRoot) {
            return;
        }
        const $element = $(this.element);
        let hasMatchedChild = false;
        $element.find('.item.is-nested.is-not-match').each((_, element) => {
            const matched = this._matchedParents.has(element.getAttribute('z-key-path') || '');
            element.classList.toggle('has-match-child', matched);
            hasMatchedChild ||= matched;
        });
        $element.parent().toggleClass('no-match-child', !!this._searchKeys?.length && !hasMatchedChild && !$element.children('.item').not('.is-not-match').length && !$element.children('.list-show-more').length);
    }

    protected _handleSearchChange = (search: string) => {
        const searchKeys = (this.constructor as typeof SearchMenu).getSearchKeys(search);
        this._searchKeys = searchKeys;
        this.setState({search: searchKeys.join(' ')});
    };

    protected _isItemMatch(props: RenderableProps<T>, item: NestedItem, index: number, parentKey: ItemKey | undefined) {
        const {isItemMatch, nestedSearch} = props;
        const isMatch = isItemMatch ? isItemMatch.call(this, item, this._searchKeys, index, parentKey) : (this.constructor as typeof SearchMenu).isItemMatch(item, this._searchKeys, props.searchProps);
        if ((nestedSearch && this.isRoot) && isMatch && parentKey !== undefined) {
            let key = '';
            String(parentKey).split(':').forEach((x) => {
                key += `${key.length ? ':' : ''}${x}`;
                this._matchedParents.add(key);
            });
        }
        return isMatch;
    }

    protected _isNestedItemMatch(item: NestedItem, _searchKeys: string[], index: number, parentKey: ItemKey | undefined): boolean {
        return this._isItemMatch(this.props, item, index, parentKey);
    }

    protected _getNestedProps(props: RenderableProps<T>, items: ListItemsSetting, item: NestedItem, expanded: boolean): NestedListProps<NestedListItem> {
        const nestedProps = super._getNestedProps(props, items, item, expanded) as SearchMenuOptions;
        if (this.isRoot && props.nestedSearch) {
            nestedProps.isItemMatch = this._isNestedItemMatch;
            nestedProps.search = this._searchKeys.join(' ');
        } else if (!props.nestedSearch) {
            mergeProps(nestedProps as Record<string, unknown>, {search: undefined, defaultSearch: undefined}, item.listProps);
        }
        return nestedProps;
    }

    protected _getItem(props: RenderableProps<T>, item: NestedItem, index: number): NestedItem | false {
        const finalItem = super._getItem(props, item, index);
        if (!finalItem) {
            return finalItem;
        }
        if (this.isRoot && this.props.limit && this._showCount >= this.props.limit) {
            return false;
        }
        finalItem.hidden = !this._isItemMatch(props, item, index, props.parentKey);
        if (!finalItem.hidden) {
            this._showCount++;
        }
        return finalItem;
    }

    protected _prepareAllItems(): boolean {
        return true;
    }

    protected _getItemsLimitContext(props: RenderableProps<T>): unknown {
        const context = [super._getItemsLimitContext(props), props.search ?? this._searchKeys.join(' '), props.limit, props.nestedSearch, props.isItemMatch, props.searchProps];
        if (!this._searchLimitContext || context.some((value, index) => value !== this._searchLimitContext![index])) {
            this._searchLimitContext = context;
        }
        return this._searchLimitContext;
    }

    protected _hasMatchedDescendant(props: RenderableProps<T>, item: NestedItem, parentKey = String(item._keyPath)): boolean {
        const {items, listProps} = item;
        if (!items) {
            return false;
        }
        // These branches need their own instance to resolve data or customized child props.
        // Keep the ancestor eligible without preparing children or triggering a lazy fetch.
        if (!Array.isArray(items) || props.getItem || props.getItems || listProps) {
            return true;
        }
        return items.some((child, index) => {
            if (!child) {
                return false;
            }
            if (this._isItemMatch(props, child, index, parentKey)) {
                return true;
            }
            const key = String((props.itemKey ? child[props.itemKey] : child.key) ?? (child.key ?? index));
            return this._hasMatchedDescendant(props, child, `${parentKey}:${key}`);
        });
    }

    protected _isItemVisible(props: RenderableProps<T>, item: NestedItem): boolean {
        return !item.hidden || (!!props.nestedSearch && this._hasMatchedDescendant(props, item));
    }

    protected _renderItem(props: RenderableProps<T>, item: Item, index: number): ComponentChildren {
        if (item.hidden && !this._hasNestedItems) {
            return null;
        }
        item.className = [item.className, item.hidden ? 'is-not-match' : ''];
        if (!item.hidden && props.underlineKeys && this._searchKeys.length) {
            ['text', 'title', 'subtitle', 'content'].forEach((key) => {
                if (typeof item[key] === 'string') {
                    item[key] = (this.constructor as typeof SearchMenu).underlineKeys(this._searchKeys, [item[key] as string]);
                }
            });
        }
        return super._renderItem(props, item, index);
    }

    protected _getWrapClass(props: RenderableProps<T>): ClassNameLike {
        const isSearchMode = this.isRoot && this._searchKeys.length;
        return classes(super._getWrapClass(props), 'search-menu', props.searchBox ? `search-menu-on-${props.searchPlacement || 'top'}` : '', isSearchMode ? 'is-search-mode' : '', isSearchMode && props.expandOnSearch ? 'no-toggle-on-search' : '');
    }

    protected _getWrapperProps(props: RenderableProps<T>): Record<string, unknown> {
        const wrapProps = super._getWrapperProps(props);
        if (this.isHoverTrigger) {
            ['onFocusIn', 'onCompositionStart', 'onCompositionEnd'].forEach((name) => {
                const handler = (wrapProps[name] ?? wrapProps[name.toLowerCase()]) as ((event: FocusEvent | CompositionEvent) => void) | undefined;
                delete wrapProps[name];
                // Composition events have no corresponding DOM on* property.
                wrapProps[name.toLowerCase()] = (event: FocusEvent | CompositionEvent) => {
                    this._handleSearchInteraction(event);
                    handler?.(event);
                };
            });
        }
        return wrapProps;
    }

    protected _handleSearchInteraction = (event: FocusEvent | CompositionEvent) => {
        const input = event.target;
        if (!(input instanceof HTMLInputElement) || !input.closest('.search-box')) {
            return;
        }
        if (event.type === 'compositionend') {
            this._composingSearch = undefined;
        } else {
            if (event.type === 'compositionstart') {
                this._composingSearch = input;
            }
            // Focus and composition events bubble through every ancestor menu.
            this._clearHoverTimer();
        }
    };

    protected _handleHover(event: MouseEvent) {
        if (event.type === 'mouseleave') {
            const wrapper = this.element?.parentElement;
            const input = this._composingSearch && wrapper?.contains(this._composingSearch)
                ? this._composingSearch
                : wrapper?.ownerDocument.activeElement;
            if (input instanceof HTMLInputElement && input.closest('.search-box') && wrapper?.contains(input)) {
                // Native IME candidate windows can move the pointer outside the menu.
                this._clearHoverTimer();
                return;
            }
        }
        super._handleHover(event);
    }

    protected _getSearchBoxProps(props: RenderableProps<T>): SearchBoxOptions {
        const {searchBox} = props;
        const searchOptions: SearchBoxOptions = {
            compact: true,
            className: 'not-nested-toggle',
            onChange: this._handleSearchChange,
        };
        if (typeof searchBox === 'object') {
            mergeProps(searchOptions, searchBox);
        }
        if (props.search !== undefined) {
            searchOptions.value = this._searchKeys.join(' ');
            searchOptions.disabled = true;
        }
        return searchOptions;
    }

    protected _renderSearchBox(props: RenderableProps<T>): ComponentChildren {
        const searchBoxOptions = this._getSearchBoxProps(props);
        return <SearchBox key="search" {...searchBoxOptions} />;
    }

    protected _renderWrapperHeader(props: RenderableProps<T>): ComponentChildren {
        const hasHeader = props.header;
        const {noMatchHint, searchBox, searchPlacement, nestedSearch, headerClass} = props;
        const hasTopSearchBox = (!nestedSearch || this.isRoot) && searchBox && searchPlacement !== 'bottom';
        if (!hasHeader && !hasTopSearchBox && !noMatchHint) {
            return null;
        }
        return [
            noMatchHint ? <div key="noMatchHint" className="search-menu-no-match-hint">{noMatchHint}</div> : null,
            (hasHeader || hasTopSearchBox) ? (
                <header key="header" className={classes('search-menu-header', headerClass)}>
                    {hasHeader ? super._renderWrapperHeader(props) : null}
                    {hasTopSearchBox ? this._renderSearchBox(props) : null}
                </header>
            ) : null,
        ];
    }

    protected _renderWrapperFooter(props: RenderableProps<T>): ComponentChildren {
        const hasFooter = props.footer;
        const {searchBox, searchPlacement, nestedSearch, footerClass, exceedLimitHint, limit} = props;
        const hasBottomSearchBox = (!nestedSearch || this.isRoot) && searchBox && searchPlacement === 'bottom';
        const hasExceedLimitHint = exceedLimitHint && limit && this._items.length > limit;
        if (!hasFooter && !hasBottomSearchBox && !hasExceedLimitHint) {
            return null;
        }
        return (
            <footer key="footer" className={classes('search-menu-footer', footerClass)}>
                {hasExceedLimitHint ? <div className="search-menu-exceed-limit-hint">{formatString(exceedLimitHint, this._items.length - limit)}</div> : null}
                {hasFooter ? super._renderWrapperFooter(props) : null}
                {hasBottomSearchBox ? this._renderSearchBox(props) : null}
            </footer>
        );
    }

    protected _beforeRender(props: RenderableProps<T>): void | undefined {
        if (this.isRoot) {
            this._matchedParents = new Set();
            this._showCount = 0;
        }
        return super._beforeRender(props);
    }

    /**
     * Check whether item is matched.
     *
     * @param item          Item to match.
     * @param searchKeys    Search keys.
     * @returns Whether item is matched.
     */
    static isItemMatch(item: Item, searchKeys: string[], searchProps: (string | ((item: Item) => string | undefined))[] = ['keys', 'text', 'title', 'subtitle']) {
        if (!searchKeys.length) {
            return true;
        }
        return searchKeys.every(searchKey => searchProps.some((propSetting) => {
            const propValue = typeof propSetting === 'function' ? propSetting(item) : item[propSetting];
            return typeof propValue === 'string' && propValue.length && propValue.toLowerCase().includes(searchKey);
        }));
    }

    /**
     * Convert search string to search keys.
     *
     * @param search    Search string.
     * @returns Search keys array.
     */
    static getSearchKeys(search = ''): string[] {
        return $.unique((search).toLowerCase().split(' ').filter(x => x.length)) as string[];
    }

    static underlineKeys(searchKeys: string[], text: string[], className = 'is-match-keys'): ComponentChild[] {
        return searchKeys.reduce<ComponentChild[]>((result, key) => {
            return [...result].reduce<ComponentChild[]>((list, span) => {
                if (typeof span !== 'string') {
                    list.push(span);
                    return list;
                }
                const parts = span.toLowerCase().split(key);
                if (parts.length === 1) {
                    list.push(span);
                    return list;
                }
                let start = 0;
                parts.forEach((part, index) => {
                    if (index) {
                        list.push(<span class={className}>{span.substring(start, start + key.length)}</span>);
                        start += key.length;
                    }
                    list.push(span.substring(start, start + part.length));
                    start += part.length;
                });
                return list;
            }, []);
        }, text);
    }
}
