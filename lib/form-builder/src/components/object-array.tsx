import {Component, createRef} from 'preact';
import type {ComponentChild} from 'preact';
import {nextGid} from '@zui/core';
import {Button} from '@zui/button/react';
import {Collapsible} from '@zui/collapsible/react';
import {Sortable, type SortableEvent} from '@zui/sortable';
import {getLang} from '../i18n';
import {getObjectPropertyKeys} from '../helpers/field-data';
import type {ArraySchema, FieldSchemaInfo, ObjectSchema, TableFormProps} from '../types';

type ObjectArrayProps = {
    path: string;
    schema: ArraySchema;
    rows: object[];
    getRowKey: (row: object) => number;
    infoGetter: (path: string) => FieldSchemaInfo | undefined;
    errorsGetter: (path: string) => [string, string][];
    renderField: (path: string, layout: 'row' | 'cell') => ComponentChild;
    onChangeField: (path: string, rows: object[]) => void;
};

export class ObjectArray extends Component<ObjectArrayProps> {
    private _list = createRef<HTMLOListElement>();

    private _id = nextGid();

    private _sortable?: Sortable;

    private get _tableProps(): TableFormProps | undefined {
        const {schema} = this.props;
        return schema.widget === 'tableform' ? schema.props : undefined;
    }

    componentDidMount() {
        this._syncSortable();
    }

    componentDidUpdate() {
        this._syncSortable();
    }

    componentWillUnmount() {
        this._sortable?.destroy();
    }

    private _syncSortable() {
        const {rows, schema} = this.props;
        const list = this._list.current;
        const enabled = list && rows.length > 1 && !schema.readonly && !schema.disabled;
        if (this._sortable && (!enabled || this._sortable.element !== list)) {
            this._sortable.destroy();
            this._sortable = undefined;
        }
        if (enabled && !this._sortable) {
            this._sortable = new Sortable(list, {
                draggable: '> .form-builder-array-row',
                handle: `[data-array-handle="${this._id}"]:not(:disabled)`,
                animation: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : Sortable.DEFAULT.animation,
                onEnd: this._handleDrop,
            });
        }
    }

    private _move(from: number, to: number) {
        const {rows, path, schema, onChangeField} = this.props;
        if (schema.readonly || schema.disabled || from === to || to < 0 || to >= rows.length || !rows[from]) {
            return;
        }
        const next = [...rows];
        next.splice(to, 0, ...next.splice(from, 1));
        onChangeField(path, next);
    }

    private _handleDrop = ({from, item, oldIndex, newIndex}: SortableEvent) => {
        if (oldIndex === undefined || newIndex === undefined || oldIndex === newIndex) {
            return;
        }
        // Give Preact its original DOM back before applying (or vetoing) the data change.
        const reference = from.children[oldIndex + (newIndex < oldIndex ? 1 : 0)];
        from.insertBefore(item, reference || null);
        this._move(oldIndex, newIndex);
    };

    private _handleMoveKey = (event: KeyboardEvent) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') {
            return;
        }
        event.preventDefault();
        const handle = event.currentTarget as HTMLButtonElement;
        const index = Number(handle.closest('li')?.dataset.index);
        this._move(index, index + (event.key === 'ArrowUp' ? -1 : 1));
        queueMicrotask(() => handle.focus({preventScroll: true}));
    };

    private _remove(index: number) {
        const {path, rows, onChangeField} = this.props;
        onChangeField(path, rows.filter((_, position) => position !== index));
    }

    private _handleTableAction(event: MouseEvent, index: number, action: 'delete' | 'up' | 'down') {
        const button = event.currentTarget as HTMLButtonElement;
        const row = button.closest('tr')!;
        const neighbor = row.nextElementSibling || row.previousElementSibling;
        const editor = row.closest('.form-builder-array-editor');
        const focused = button === button.ownerDocument.activeElement;
        if (action === 'delete') {
            this._remove(index);
        } else {
            this._move(index, index + (action === 'up' ? -1 : 1));
        }
        if (focused) {
            queueMicrotask(() => {
                let target: HTMLButtonElement | null | undefined = button;
                if (!button.isConnected) {
                    target = neighbor?.querySelector(':scope > .form-builder-table-actions button:enabled');
                } else if (button.disabled) {
                    target = button.parentElement?.querySelector('[data-table-move]:enabled');
                }
                (target || editor?.querySelector<HTMLButtonElement>(':scope > button:enabled'))?.focus();
            });
        }
    }

    private _renderRow(row: object, index: number, columns?: string[]) {
        const {schema, path, rows, getRowKey, infoGetter, renderField, errorsGetter} = this.props;
        const rowPath = `${path}[${index}]`;
        const rowSchema = infoGetter(rowPath)?.schema;
        const locked = schema.readonly || schema.disabled || rowSchema?.readonly || rowSchema?.disabled;
        const name = schema.items?.title || schema.title || getLang('item')!;
        const args = {name, index: index + 1};
        const removeText = getLang('removeItem', args);
        const tableProps = this._tableProps;
        const remove = (
            <Button
                type="ghost"
                size="sm"
                icon={tableProps?.removeBtnIcon ?? 'i-trash'}
                hint={removeText}
                attrs={{'aria-label': removeText}}
                disabled={locked || (schema.min !== undefined && rows.length <= schema.min)}
                onClick={event => columns ? this._handleTableAction(event, index, 'delete') : this._remove(index)}
            />
        );
        if (columns) {
            const errors = errorsGetter(rowPath);
            return (
                <tr key={getRowKey(row)} z-key={rowPath} hidden={rowSchema?.hidden}>
                    {columns.map(key => <td key={key}>{renderField(`${rowPath}.${key}`, 'cell')}</td>)}
                    <td className="form-builder-table-actions">
                        <div className="form-builder-table-buttons">
                            {remove}
                            {(['up', 'down'] as const).map((direction) => {
                                const up = direction === 'up';
                                const text = getLang(up ? 'moveItemUp' : 'moveItemDown', args);
                                const icon = up ? tableProps?.moveUpBtnIcon : tableProps?.moveDownBtnIcon;
                                return (
                                    <Button
                                        key={direction}
                                        type="ghost"
                                        size="sm"
                                        icon={icon ?? `i-arrow-${direction}`}
                                        hint={text}
                                        attrs={{'aria-label': text, 'data-table-move': direction}}
                                        disabled={locked || (up ? index === 0 : index === rows.length - 1)}
                                        onClick={event => this._handleTableAction(event, index, direction)}
                                    />
                                );
                            })}
                        </div>
                        {errors.map(([code, message]) => <div key={code} className="form-item-error">{message}</div>)}
                    </td>
                </tr>
            );
        }
        const moveText = getLang('moveItem', args);
        return (
            <li key={getRowKey(row)} className="form-builder-array-row" data-index={index} hidden={rowSchema?.hidden}>
                {renderField(rowPath, 'row')}
                <div className="form-builder-array-tools">
                    <Button
                        type="ghost"
                        size="sm"
                        icon={{className: 'i-move', 'aria-hidden': true}}
                        hint={moveText}
                        disabled={locked || rows.length < 2}
                        attrs={{'data-array-handle': this._id, 'aria-label': moveText, 'aria-keyshortcuts': 'ArrowUp ArrowDown', onKeyDown: this._handleMoveKey}}
                    />
                    {remove}
                </div>
            </li>
        );
    }

    private _renderTable(items: ObjectSchema) {
        const {schema, path, rows, infoGetter} = this.props;
        const columns = getObjectPropertyKeys(items).filter(key => items.properties[key].hidden !== true);
        const label = schema.title || items.title || getLang('item');
        return (
            <div className="form-builder-table-scroll" role="region" aria-label={label} tabIndex={0}>
                <table className="table form-builder-table relative" aria-label={label}>
                    <thead>
                        <tr>
                            {columns.map((key) => {
                                const {title, type, required} = items.properties[key];
                                const inherited = required === undefined && type !== 'object';
                                const rule = inherited ? items.required : required;
                                const isRequired = typeof rule === 'string'
                                    ? rows.length > 0 && rows.every((_, index) => infoGetter(`${path}[${index}].${key}`)?.required)
                                    : rule === true || (inherited && Array.isArray(rule) && rule.includes(key));
                                const header = title?.startsWith('{{') ? infoGetter(`${path}[0].${key}`)?.schema.title : title;
                                return (
                                    <th key={key} scope="col">
                                        {header || key}
                                        {isRequired && <span className="form-builder-table-required" aria-hidden="true">*</span>}
                                    </th>
                                );
                            })}
                            <th scope="col" className="form-builder-table-actions">{getLang('actions')}</th>
                        </tr>
                    </thead>
                    <tbody>{rows.map((row, index) => this._renderRow(row, index, columns))}</tbody>
                </table>
            </div>
        );
    }

    render({schema, path, rows, onChangeField}: ObjectArrayProps) {
        const {items} = schema;
        const table = schema.widget === 'tableform' && items?.type === 'object';
        const name = items?.title || schema.title;
        const locked = schema.readonly || schema.disabled;
        const addText = name ? getLang('addNamed', {name}) : getLang('addItem');
        const {text = addText, icon = 'i-plus', onClick, ...addBtn} = this._tableProps?.addBtn ?? {};
        const addDisabled = locked || addBtn.disabled || addBtn.loading || (schema.max !== undefined && rows.length >= schema.max);
        const body = (
            <div className="form-builder-array-editor">
                {table ? this._renderTable(items) : (
                    <ol className="form-builder-array-list" ref={this._list} aria-label={schema.title || name}>
                        {rows.map((row, index) => this._renderRow(row, index))}
                    </ol>
                )}
                <Button
                    size="sm"
                    {...addBtn}
                    icon={icon}
                    text={text}
                    attrs={text ? addBtn.attrs : {'aria-label': addText, ...addBtn.attrs}}
                    disabled={addDisabled}
                    onClick={(event) => {
                        if (addDisabled) {
                            return;
                        }
                        onClick?.(event);
                        if (!event.defaultPrevented) {
                            onChangeField(path, [...rows, {}]);
                        }
                    }}
                />
            </div>
        );
        if (!schema.title && !schema.description && schema.collapsed !== true) {
            return body;
        }
        return (
            <Collapsible
                title={schema.title || name || getLang('item')}
                caption={schema.description}
                defaultCollapsed={schema.collapsed === true}
                disabled={schema.collapsed === 'disabled'}
                className="form-builder-collapsible"
            >
                {body}
            </Collapsible>
        );
    }
}
