import {signal} from '@zui/core';
import {Component} from 'preact';
import {tagColors} from '../tags';

import type {Signal} from '@zui/core';
import type {Translate} from '../i18n';
import type {MindmapNode, MindmapTag} from '../types';

export interface TagEditorProps {
    selection: MindmapNode[];
    catalog: ReadonlyMap<string, MindmapTag>;
    active: string | null;
    open: Signal<boolean>;
    readonly: boolean;
    translate: Translate;
    onFilter: (name: string | null) => void;
    onSet: (tag: MindmapTag, present: boolean) => boolean;
    onUpdate: (name: string, tag: MindmapTag) => boolean;
}

export function TagChip({tag, active, translate, onFilter}: Pick<TagEditorProps, 'active' | 'translate'> & {tag: MindmapTag; onFilter?: TagEditorProps['onFilter']}) {
    const selected = tag.name === active;
    const label = translate(selected ? 'clearTagFilter' : 'filterTag', [tag.name]);
    return (
        <button
            className="mindmap-tag"
            type="button"
            style={{'--tag-color': tag.color}}
            data-tag={tag.name}
            title={label}
            aria-label={label}
            aria-pressed={selected}
            tabIndex={onFilter ? 0 : -1}
            onClick={onFilter ? () => onFilter(selected ? null : tag.name) : undefined}
        >
            {tag.name}
        </button>
    );
}

export class TagEditor extends Component<TagEditorProps> {
    private _query = signal('');
    private _color = signal(tagColors[0]);
    private _editing = signal<string | null>(null);
    private _error = signal('');

    private _edit = (tag?: MindmapTag) => {
        this._editing.value = tag?.name ?? null;
        this._query.value = tag?.name ?? '';
        this._color.value = tag?.color ?? tagColors[0];
        this._error.value = '';
    };

    private _apply(tag: MindmapTag, present: boolean) {
        if (this.props.onSet(tag, present)) {
            this._edit();
        } else {
            this._error.value = this.props.translate('saveBlocked');
        }
    }

    private _save = () => {
        const {catalog, onUpdate, translate} = this.props;
        const name = this._query.peek().trim();
        const editing = this._editing.peek();
        const tag = {name, color: this._color.peek()};
        if (!name) {
            return;
        }
        if (!editing) {
            this._apply(catalog.get(name) ?? tag, true);
        } else if (editing !== name && catalog.has(name)) {
            this._error.value = translate('duplicateTag');
        } else if ((editing === name && catalog.get(name)?.color === tag.color) || onUpdate(editing, tag)) {
            this._edit();
        } else {
            this._error.value = translate('saveBlocked');
        }
    };

    render({selection, catalog, open, active, readonly, onFilter, translate}: TagEditorProps) {
        const editable = readonly ? [] : selection.filter(node => !node.readonly);
        const selected = new Map<string, MindmapTag>();
        const counts = new Map<string, number>();
        for (const node of selection) {
            for (const tag of node.tags ?? []) {
                selected.set(tag.name, tag);
                if (!node.readonly) {
                    counts.set(tag.name, (counts.get(tag.name) ?? 0) + 1);
                }
            }
        }
        if (!editable.length && !selected.size) {
            return null;
        }
        const editing = this._editing.value;
        const query = this._query.value;
        const name = query.trim();
        const expanded = open.value && !!editable.length;
        const canAdd = name && counts.get(name) !== editable.length;
        return (
            <div className="mindmap-tag-editor">
                <div className="mindmap-sidebar-label">
                    {translate('tags')}
                    {!!editable.length && (
                        <button
                            type="button"
                            aria-expanded={expanded}
                            onClick={() => {
                                this._edit();
                                open.value = !open.value;
                            }}
                        >
                            {translate('manageTags')}
                        </button>
                    )}
                </div>
                {!!selected.size && (
                    <div className="mindmap-tags">
                        {[...selected.values()].map(tag => (
                            <span key={tag.name}>
                                <TagChip tag={tag} active={active} translate={translate} onFilter={onFilter} />
                                {!!editable.length && !!counts.get(tag.name) && (
                                    <button type="button" aria-label={translate('removeTag', [tag.name])} onClick={() => this._apply(tag, false)}>×</button>
                                )}
                            </span>
                        ))}
                    </div>
                )}
                {expanded && (
                    <div
                        className="mindmap-tag-picker"
                        onKeyDown={(event) => {
                            if (event.isComposing) {
                                return;
                            }
                            if (event.key === 'Escape') {
                                event.stopPropagation();
                                if (!editing) {
                                    open.value = false;
                                }
                                this._edit();
                            } else if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
                                event.preventDefault();
                                if (editing || canAdd) {
                                    this._save();
                                }
                            }
                        }}
                    >
                        {editing && <small>{translate('tagScope')}</small>}
                        <div className="mindmap-tag-create">
                            <input
                                autoFocus
                                type="text"
                                aria-label={translate('tagName')}
                                placeholder={translate('tagName')}
                                value={query}
                                onInput={({currentTarget}) => {
                                    this._query.value = currentTarget.value;
                                    this._error.value = '';
                                }}
                            />
                            <button type="button" disabled={editing ? !name : !canAdd} onClick={this._save}>
                                {translate(editing ? 'save' : 'addTag')}
                            </button>
                            {editing && <button type="button" onClick={() => this._edit()}>{translate('cancel')}</button>}
                        </div>
                        {(editing || !catalog.has(name)) && (
                            <div className="mindmap-tag-colors" role="group" aria-label={translate('tagColor')}>
                                {tagColors.map(color => (
                                    <button key={color} type="button" aria-label={color} aria-pressed={color === this._color.value} style={{'--tag-color': color}} onClick={() => {this._color.value = color;}} />
                                ))}
                            </div>
                        )}
                        {this._error.value && <div role="alert">{this._error.value}</div>}
                        {!editing && (
                            <div className="mindmap-tag-options">
                                {[...catalog.values()].filter(tag => tag.name.toLowerCase().includes(name.toLowerCase())).map((tag) => {
                                    const count = counts.get(tag.name);
                                    const all = count === editable.length;
                                    return (
                                        <div key={tag.name}>
                                            <button
                                                type="button"
                                                role="checkbox"
                                                aria-checked={all || (count ? 'mixed' : false)}
                                                aria-label={tag.name}
                                                onClick={() => this._apply(tag, !all)}
                                            >
                                                <span style={{'--tag-color': tag.color}}>{all ? '✓' : count ? '−' : ''}</span>
                                                <bdi>{tag.name}</bdi>
                                            </button>
                                            <button type="button" aria-label={translate('editTag', [tag.name])} title={translate('editTag', [tag.name])} onClick={() => this._edit(tag)}>
                                                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m2 14 1-4 8-8 3 3-8 8zM9 4l3 3" /></svg>
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
                {!expanded && this._error.value && <div role="alert">{this._error.value}</div>}
            </div>
        );
    }
}
