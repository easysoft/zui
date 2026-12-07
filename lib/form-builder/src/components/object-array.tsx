import {Component, createRef} from 'preact';
import type {ComponentChild} from 'preact';
import {nextGid} from '@zui/core';
import {Button} from '@zui/button/react';
import {Collapsible} from '@zui/collapsible/react';
import {Sortable, type SortableEvent} from '@zui/sortable';
import {getLang} from '../i18n';
import type {ArraySchema, FieldSchemaInfo} from '../types';

type ObjectArrayProps = {
    path: string;
    schema: ArraySchema;
    rows: object[];
    getRowKey: (row: object) => number;
    infoGetter: (path: string) => FieldSchemaInfo | undefined;
    renderRow: (path: string) => ComponentChild;
    onChangeField: (path: string, rows: object[]) => void;
};

export class ObjectArray extends Component<ObjectArrayProps> {
    private _list = createRef<HTMLOListElement>();

    private _id = nextGid();

    private _sortable?: Sortable;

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

    render({schema, path, rows, getRowKey, infoGetter, renderRow, onChangeField}: ObjectArrayProps) {
        const name = schema.items?.title || schema.title;
        const locked = schema.readonly || schema.disabled;
        const addText = name ? getLang('addNamed', {name}) : getLang('addItem');
        const body = (
            <div className="form-builder-array-editor">
                <ol className="form-builder-array-list" ref={this._list} aria-label={schema.title || name}>
                    {rows.map((row, index) => {
                        const rowPath = `${path}[${index}]`;
                        const rowSchema = infoGetter(rowPath)?.schema;
                        const rowLocked = locked || rowSchema?.readonly || rowSchema?.disabled;
                        const args = {name: name || getLang('item')!, index: index + 1};
                        const moveText = getLang('moveItem', args);
                        const removeText = getLang('removeItem', args);
                        return (
                            <li key={getRowKey(row)} className="form-builder-array-row" data-index={index} hidden={rowSchema?.hidden}>
                                {renderRow(rowPath)}
                                <div className="form-builder-array-tools">
                                    <Button
                                        type="ghost"
                                        size="sm"
                                        icon={{className: 'i-move', 'aria-hidden': true}}
                                        hint={moveText}
                                        disabled={rowLocked || rows.length < 2}
                                        attrs={{'data-array-handle': this._id, 'aria-label': moveText, 'aria-keyshortcuts': 'ArrowUp ArrowDown', onKeyDown: this._handleMoveKey}}
                                    />
                                    <Button
                                        type="ghost"
                                        size="sm"
                                        icon={{className: 'i-trash', 'aria-hidden': true}}
                                        hint={removeText}
                                        attrs={{'aria-label': removeText}}
                                        disabled={rowLocked || (schema.min !== undefined && rows.length <= schema.min)}
                                        onClick={() => onChangeField(path, rows.filter((_, position) => position !== index))}
                                    />
                                </div>
                            </li>
                        );
                    })}
                </ol>
                <Button
                    type="default"
                    size="sm"
                    icon={{className: 'i-plus', 'aria-hidden': true}}
                    text={addText}
                    disabled={locked || (schema.max !== undefined && rows.length >= schema.max)}
                    onClick={() => onChangeField(path, [...rows, {}])}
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
