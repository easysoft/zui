import {classes, $, createRef, CustomContent, ComponentChildren, getLang, toCssSize} from '@zui/core';
import {formatString} from '@zui/helpers';
import '@zui/css-icons';
import {PickTrigger, EVENT_PICK} from '@zui/pick/react';
import {PickerItemBasic, PickerSelectProps, PickerState} from '../types';
import {PickerSearch} from './picker-search';

export class PickerMultiSelect extends PickTrigger<PickerState, PickerSelectProps> {
    get searchBox() {
        return this._search.current;
    }

    protected _search = createRef<PickerSearch>();

    protected _handleDeselectClick = (event: MouseEvent) => {
        const {onDeselect, state: {selections}} = this.props;
        const value = $(event.target as HTMLElement).closest('.picker-deselect-btn').attr('data-value');
        if (onDeselect && selections.length && typeof value === 'string') {
            if (!event.detail) {
                document.getElementById(`pick-${this.props.id}`)?.focus({preventScroll: true});
            }
            onDeselect(value);
        }
        event.stopPropagation();
    };

    protected _handleSearch = (search: string) => {
        this.props.changeState({search});
    };

    protected _handleSearchClear = () => {
        this.props.togglePop(true, {search: ''} as Partial<PickerState>);
    };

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
            'picker-select picker-select-multi form-control',
        );
    }

    protected _renderSelection = (selection: PickerItemBasic) => {
        const {text} = selection;
        const label = typeof text === 'string' ? text : selection.value;
        return (
            <div className="picker-multi-selection" key={selection.value} title={typeof text === 'string' ? text : undefined}>
                <span className="text"><CustomContent content={text} /></span>
                {(this.props.disabled || this.props.readonly) ? null : <button type="button" className="picker-deselect-btn btn size-xs ghost" aria-label={getLang('pickerRemove', [label], `Remove ${label}`)} onClick={this._handleDeselectClick} data-value={selection.value}><span className="close"></span></button>}
            </div>
        );
    };

    protected _renderSearch(props: PickerSelectProps) {
        const {state: {search}, searchHint, hotkeys} = props;
        return (
            <PickerSearch
                inline
                id={props.id}
                ref={this._search}
                defaultSearch={search}
                onSearch={this._handleSearch}
                onClear={this._handleSearchClear}
                placeholder={searchHint}
                hotkeys={hotkeys}
            />
        );
    }

    protected _renderTrigger(props: PickerSelectProps) {
        const {state: {selections = [], open, value}, search, placeholder, display, valueList, children, caretClass, maxHeight} = this.props;
        const showSearch = open && search;
        let view: ComponentChildren;
        const noSelections = !showSearch && !selections.length;
        const getSelectionsStyle = () => {
            if (maxHeight) {
                return {maxHeight: toCssSize(maxHeight), overflowY: 'auto'};
            }
            return undefined;
        };
        if (display && (!noSelections || placeholder === undefined)) {
            if (typeof display === 'function') {
                view = display.call(this, valueList, selections);
            } else if (typeof display === 'string') {
                view = formatString(display, {value, values: valueList, count: valueList.length});
            }
            view = <div key="selections" className="picker-multi-selections" style={getSelectionsStyle()}>{view}</div>;
        } else if (noSelections) {
            view = <span key="selections" className="picker-select-placeholder">{placeholder}</span>;
        } else {
            view = (
                <div key="selections" className="picker-multi-selections" style={getSelectionsStyle()}>
                    {selections.map(this._renderSelection)}
                    {showSearch ? this._renderSearch(props) : null}
                </div>
            );
        }
        return [
            view,
            children,
            <div key="caret" className="picker-multi-caret"><span className={classes('caret', caretClass)}></span></div>,
        ];
    }

    protected _renderValue(props: PickerSelectProps) {
        const {name, state: {value = ''}, disabled, id, valueList, emptyValue, onRenderValue} = props;
        if (onRenderValue) {
            return onRenderValue(valueList, props);
        }
        if (name) {
            if (this.hasInput) {
                $(document.getElementById(id)).val(value);
            } else {
                const values = valueList.length ? valueList : [emptyValue];
                return (
                    <select id={id} multiple className="pick-value" name={name.endsWith('[]') ? name : `${name}[]`} disabled={disabled} style={{display: 'none'}}>
                        {values.map(x => <option key={x} value={x}>{x}</option>)}
                    </select>
                );
            }
        }
        return null;
    }

    componentDidMount() {
        super.componentDidMount();
        const {id, valueList, emptyValue} = this.props;
        $(document.getElementById(id)).val(valueList.length ? valueList : [emptyValue]);
    }

    componentDidUpdate(previousProps: PickerSelectProps): void {
        const {id, state, name, valueList, emptyValue} = this.props;
        if (name && previousProps.state.value !== state.value) {
            const $select = $(document.getElementById(id)).val(valueList.length ? valueList : [emptyValue]);
            if (this._skipTriggerChange !== state.value) {
                $select.trigger('change', EVENT_PICK);
            }
            this._skipTriggerChange = false;
        }
    }
}
