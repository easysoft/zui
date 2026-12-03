import {ComponentChildren, createRef} from 'preact';
import {CustomContent, classes, getLang} from '@zui/core';
import {PickTrigger} from '@zui/pick/react';
import {formatString} from '@zui/helpers';
import {PickerSearch} from './picker-search';
import {PickerSelectProps, PickerState} from '../types';
import '@zui/css-icons';

export class PickerSingleSelect extends PickTrigger<PickerState, PickerSelectProps> {
    get searchBox() {
        return this._search.current;
    }

    protected _search = createRef<PickerSearch>();

    protected _handleDeselectClick = (event: MouseEvent) => {
        if (this.props.disabled) {
            return;
        }
        if (!event.detail) {
            document.getElementById(`pick-${this.props.id}`)?.focus({preventScroll: true});
        }
        this.props.onClear();
        event.stopPropagation();
    };

    protected _handleSearch = (search: string) => {
        this.props.changeState({search});
    };

    protected _handleSearchClear = () => {
        this.props.togglePop(true, {search: ''});
    };

    protected _getSearchPlaceholder() {
        const {searchHint, state: {value, selections}} = this.props;
        let placeholder = searchHint;
        if (placeholder === undefined) {
            const selection = selections.find(x => x.value === value);
            if (selection && typeof selection.text === 'string') {
                placeholder = selection.text;
            }
        }
        return placeholder;
    }

    protected _handleClick(event: MouseEvent): void {
        super._handleClick(event);
        if (!this.props.disabled && !this.props.readonly) {
            this._search.current?.focus();
        }
    }

    protected _getClass(props: PickerSelectProps) {
        return classes(
            super._getClass(props),
            props.search ? '' : 'picker-no-search',
            'picker-select picker-select-single form-control',
        );
    }

    protected _renderSearch(props: PickerSelectProps) {
        const {state: {search}, hotkeys} = props;
        return (
            <PickerSearch
                ref={this._search}
                id={props.id}
                defaultSearch={search}
                onSearch={this._handleSearch}
                onClear={this._handleSearchClear}
                placeholder={this._getSearchPlaceholder()}
                hotkeys={hotkeys}
            />
        );
    }

    protected _renderTrigger(props: PickerSelectProps) {
        const {children, state: {selections = [], value, open}, placeholder, search, disabled, readonly, clearable, display, caretClass} = props;

        const [selection] = selections;
        const showSearch = open && search;
        let view: ComponentChildren;
        if (showSearch) {
            view = this._renderSearch(props);
        } else if (selection || (placeholder === undefined && display)) {
            const {text} = selection || {text: '', value: ''};
            if (typeof display === 'function') {
                view = <CustomContent content={display.call(this, value, selections)} />;
            } else if (typeof display === 'string') {
                view = formatString(display, selection);
            } else {
                view = (
                    <CustomContent content={text} />
                );
            }
            view = (
                <span key="main" className="picker-single-selection" title={typeof text === 'string' ? text : undefined}>
                    {view}
                </span>
            );
        } else {
            view = <span key="main" className="picker-select-placeholder">{placeholder}</span>;
        }
        const deselectBtnView = (clearable && !showSearch && !readonly) ? (
            <button key="deselect" type="button" className="btn picker-deselect-btn size-xs square ghost" disabled={disabled} aria-label={getLang('pickerClear', 'Clear selection')} onClick={this._handleDeselectClick}><span className="close"></span></button>
        ) : null;
        const caret = showSearch ? null : <span key="caret" className={classes('caret flex-none', caretClass)}></span>;
        return [
            view,
            children,
            deselectBtnView,
            caret,
        ];
    }
}
