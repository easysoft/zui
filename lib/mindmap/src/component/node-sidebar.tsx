import {signal} from '@zui/core';
import {Component} from 'preact';
import {priorityKeys, priorityOptions} from '../i18n';
import {isWebLink} from '../model';

import type {ComponentChildren, JSX} from 'preact';
import type {Translate} from '../i18n';
import type {MindmapModel} from '../model';
import type {MindmapNode, MindmapNodePatch, MindmapPriorityFilter, MindmapTaskState} from '../types';

interface SidebarProps {
    children?: ComponentChildren;
    node?: MindmapNode;
    model: MindmapModel;
    count: number;
    pinned: boolean;
    readonly: boolean;
    translate: Translate;
    onChange: (patch: MindmapNodePatch) => boolean;
    onReferences: () => void;
    onJump: (id: string) => void;
    onPin: () => void;
    onClose: () => void;
}

type Field = 'text' | 'note' | 'link';

export class NodeSidebar extends Component<SidebarProps> {
    private _errors = {text: signal(''), note: signal(''), link: signal(''), taskState: signal(''), priority: signal('')};
    private _drafts: Partial<Record<Field, string>> = {};

    private _field(key: Field, node: MindmapNode) {
        const {translate, readonly, onChange} = this.props;
        const name = translate(key === 'text' ? 'title' : key);
        const initial = node[key] ?? '';
        const error = this._errors[key];
        const attrs = {
            'aria-label': name,
            'aria-invalid': !!error.value || undefined,
            value: readonly ? initial : this._drafts[key] ?? initial,
            readOnly: readonly,
            onInput: (event: JSX.TargetedEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                this._drafts[key] = event.currentTarget.value;
                error.value = '';
            },
            onKeyDown: (event: JSX.TargetedKeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                if (event.isComposing) {
                    return;
                }
                if (event.key === 'Escape') {
                    event.stopPropagation();
                    delete this._drafts[key];
                    event.currentTarget.value = initial;
                    error.value = '';
                } else if (event.key !== 'Enter' || (key !== 'link' && !event.ctrlKey && !event.metaKey)) {
                    return;
                }
                event.preventDefault();
                event.currentTarget.blur();
            },
            onBlur: (event: JSX.TargetedFocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                const value = event.currentTarget.value;
                if (readonly || value === initial.replace(/\r\n?/g, '\n')) {
                    delete this._drafts[key];
                    return;
                }
                const next = key === 'text' ? value : key === 'link' ? value.trim() || undefined : value.trim() ? value : undefined;
                if (key === 'link' && next && !isWebLink(next)) {
                    error.value = translate('invalidLink');
                } else if (next !== node[key] && !onChange({[key]: next})) {
                    error.value = translate('saveBlocked');
                } else {
                    delete this._drafts[key];
                    event.currentTarget.value = next ?? '';
                    error.value = '';
                }
            },
        };
        return (
            <div className="mindmap-sidebar-field">
                <div className="mindmap-sidebar-label">
                    {name}
                    {key === 'link' && node.link && (
                        <a href={node.link} target="_blank" rel="noopener noreferrer">
                            {translate('openLink')}
                            {' '}
                            ↗
                        </a>
                    )}
                </div>
                {key === 'link' ? <input {...attrs} type="url" placeholder="https://" /> : <textarea {...attrs} rows={key === 'text' ? 2 : 4} />}
                {error.value && <div role="alert">{error.value}</div>}
            </div>
        );
    }

    private _links(ids: string[], incoming: boolean) {
        const {model, translate, readonly, onReferences, onJump} = this.props;
        if (!ids.length && (incoming || readonly)) {
            return null;
        }
        return (
            <div className="mindmap-sidebar-field">
                <div className="mindmap-sidebar-label">
                    {translate(incoming ? 'backlinks' : 'references')}
                    {!incoming && !readonly && (
                        <button type="button" onClick={onReferences}>{translate(ids.length ? 'manageReferences' : 'addReference')}</button>
                    )}
                </div>
                {ids.map((id) => {
                    const target = model.nodes.get(id);
                    const title = target ? target.text || id : translate('missingTarget', [id]);
                    return (
                        <button key={id} type="button" className="mindmap-sidebar-ref" disabled={!target} title={title} onClick={() => onJump(id)}>
                            <span aria-hidden="true">{incoming ? '↵' : '↗'}</span>
                            <bdi>{title}</bdi>
                        </button>
                    );
                })}
            </div>
        );
    }

    render({children, node, model, count, readonly, pinned, translate, onChange, onPin, onClose}: SidebarProps) {
        const pin = translate(pinned ? 'unpinDetails' : 'pinDetails');
        const title = translate('nodeDetails');
        const error = this._errors.taskState;
        return (
            <aside
                className="mindmap-sidebar"
                aria-label={title}
                onKeyDown={(event) => {
                    if (event.key === 'Escape' && !event.isComposing) {
                        event.preventDefault();
                        onClose();
                    }
                }}
            >
                <div className="mindmap-sidebar-head">
                    <strong>{title}</strong>
                    <button type="button" aria-label={pin} title={pin} aria-pressed={pinned} onClick={onPin}>
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path d="m8 2 6 6-2 1-2.5 3.5-6-6L7 4zM6.5 9.5 2 14" />
                        </svg>
                    </button>
                    <button type="button" title={translate('close')} aria-label={translate('close')} onClick={onClose}>
                        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" /></svg>
                    </button>
                </div>
                <div className="mindmap-sidebar-body">
                    {node ? (
                        <>
                            {this._field('text', node)}
                            <div className="mindmap-sidebar-field">
                                <label className="mindmap-sidebar-label">
                                    {translate('taskStatus')}
                                    <select
                                        disabled={readonly}
                                        value={node.taskState ?? ''}
                                        onChange={({currentTarget}) => {
                                            const taskState = currentTarget.value as MindmapTaskState | '';
                                            if (!onChange({taskState: taskState || undefined})) {
                                                currentTarget.value = node.taskState ?? '';
                                                error.value = translate('saveBlocked');
                                            } else {
                                                error.value = '';
                                            }
                                        }}
                                    >
                                        <option value="">{translate('plainNode')}</option>
                                        <option value="todo">{translate('taskTodo')}</option>
                                        <option value="done">{translate('taskDone')}</option>
                                    </select>
                                </label>
                                {error.value && <div role="alert">{error.value}</div>}
                            </div>
                            {node.taskState && (
                                <div className="mindmap-sidebar-field">
                                    <label className="mindmap-sidebar-label">
                                        {translate('priority')}
                                        <select
                                            disabled={readonly}
                                            value={node.priority ?? 'unset'}
                                            onChange={({currentTarget}) => {
                                                const value = currentTarget.value as MindmapPriorityFilter;
                                                if (!onChange({priority: value === 'unset' ? undefined : value})) {
                                                    currentTarget.value = node.priority ?? 'unset';
                                                    this._errors.priority.value = translate('saveBlocked');
                                                } else {
                                                    this._errors.priority.value = '';
                                                }
                                            }}
                                        >
                                            {priorityOptions.map(value => <option key={value} value={value}>{translate(priorityKeys[value])}</option>)}
                                        </select>
                                    </label>
                                    {this._errors.priority.value && <div role="alert">{this._errors.priority.value}</div>}
                                </div>
                            )}
                            {children}
                            {(!readonly || node.note) && this._field('note', node)}
                            {(!readonly || node.link) && this._field('link', node)}
                            {this._links(node.references ?? [], false)}
                            {this._links(model.getBacklinks(node.id), true)}
                        </>
                    ) : (
                        <>
                            <span>{count ? translate('selectedCount', [count]) : translate('selectNode')}</span>
                            {children}
                        </>
                    )}
                </div>
            </aside>
        );
    }
}
