import {signal} from '@zui/core';
import {Component, render} from 'preact';
import {createPreview} from './preview';
import {MatchList} from './search';

import type {Translate} from '../i18n';
import type {MindmapModel, NodeReference} from '../model';
import type {MindmapNode} from '../types';

interface ReferenceOptions {
    listId: string;
    node: MindmapNode;
    model: MindmapModel;
    sources?: string[];
    broken?: NodeReference[];
    translate: Translate;
    onJump: (id: string) => void;
    onChange?: (source: MindmapNode, ids: string[]) => boolean;
    onClose: () => void;
}

class ReferencePicker extends Component<ReferenceOptions & {targets: string[]}> {
    private _matches = signal<string[] | null>(null);
    private _index = signal(0);
    private _blocked = signal(false);
    private _chosen = signal<ReadonlySet<string> | null>(null);
    private _repair = signal<(NodeReference & {targets: string[]}) | null>(null);

    private _replace = (link?: NodeReference) => {
        this._matches.value = null;
        this._index.value = 0;
        this._blocked.value = false;
        this._repair.value = link ? {
            ...link,
            targets: this.props.broken ? this.props.model.referenceTargets(link.source) : this.props.targets,
        } : null;
    };

    private _focus = (element: HTMLElement | null) => element?.focus({preventScroll: true});

    private _filter = (value: string) => {
        const {model} = this.props;
        const targets = this._repair.value?.targets ?? this.props.targets;
        const query = value.trim().toLowerCase();
        this._index.value = 0;
        this._matches.value = query ? targets.filter(id => model.nodes.get(id)!.text.toLowerCase().includes(query)) : null;
    };

    private _change = (source: MindmapNode, ids: string[]) => {
        if (!this.props.onChange?.(source, ids)) {
            this._blocked.value = true;
        }
    };

    private _path = (id: string) => this.props.model.path(id).map(item => item.text.trim() || item.id);

    private _row = ({source, target}: NodeReference) => {
        const {model, broken, onJump, onChange, translate} = this.props;
        const missing = !model.nodes.has(target);
        const editable = onChange && !source.readonly;
        const id = broken ? source.id : target;
        const names = this._path(id);
        const title = names.pop() ?? translate('missingTarget', [target]);
        const remove = missing ? translate('removeBroken', [target]) : translate('removeReference', [title]);
        return (
            <div key={JSON.stringify([source.id, target])} className="mindmap-reference-row">
                <button type="button" disabled={!broken && missing} onClick={() => onJump(id)} title={[...names, title].join(' › ')}>
                    <span>{title}</span>
                    {!!names.length && <small><bdi>{names.join(' › ')}</bdi></small>}
                    {broken && <small><bdi>{translate('missingTarget', [target])}</bdi></small>}
                </button>
                {editable && missing && (
                    <button type="button" className="mindmap-reference-repair" onClick={() => this._replace({source, target})}>
                        {translate('repairReference')}
                    </button>
                )}
                {editable && (
                    <button
                        type="button"
                        className="mindmap-detail-remove"
                        aria-label={remove}
                        title={remove}
                        onClick={() => this._change(source, source.references!.filter(key => key !== target))}
                    >
                        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
                    </button>
                )}
            </div>
        );
    };

    render({listId, node, sources, broken, translate, onJump}: ReferencePicker['props']) {
        const repair = this._repair.value;
        const targets = repair?.targets ?? this.props.targets;
        const references = node.references ?? [];
        const chosen = this._chosen.value;
        const current = !chosen && !repair && !sources && !this._matches.value && (!!broken || !!references.length);
        const ids = this._matches.value ?? targets;
        const index = this._index.value;
        const label = translate(repair ? 'findReplacement' : sources ? 'findSource' : 'findTarget');
        const confirm = () => {
            if (chosen?.size) {
                this._change(node, [...references, ...chosen]);
            }
        };
        const choose = (i = index) => {
            if (current || !ids[i]) {
                return;
            }
            if (sources) {
                onJump(ids[i]);
            } else if (repair) {
                const {source, target} = repair;
                this._change(source, source.references!.map(id => id === target ? ids[i] : id));
            } else if (chosen) {
                const next = new Set(chosen);
                if (!next.delete(ids[i])) {
                    next.add(ids[i]);
                }
                this._index.value = i;
                this._blocked.value = false;
                this._chosen.value = next;
            } else {
                this._change(node, [...references, ids[i]]);
            }
        };
        const hasOptions = !current && !!ids.length;
        return (
            <div className="mindmap-references-body">
                {repair && (
                    <div className="mindmap-reference-replacing">
                        <span>{`${repair.source.text || repair.source.id} · ${translate('missingTarget', [repair.target])}`}</span>
                        <button type="button" ref={!targets.length ? this._focus : undefined} onClick={() => this._replace()}>{translate('cancel')}</button>
                    </div>
                )}
                {!!targets.length && (
                    <div className="mindmap-reference-search">
                        <input
                            key={repair ? 'repair' : 'search'}
                            ref={this._focus}
                            className="mindmap-detail-input"
                            type="search"
                            aria-label={label}
                            placeholder={label}
                            autoComplete="off"
                            aria-controls={hasOptions ? listId : undefined}
                            aria-activedescendant={hasOptions ? `${listId}-${index}` : undefined}
                            aria-autocomplete="list"
                            onInput={(event) => {
                                if (!event.isComposing) {
                                    this._filter(event.currentTarget.value);
                                }
                            }}
                            onCompositionEnd={event => this._filter(event.currentTarget.value)}
                            onKeyDown={(event) => {
                                if (event.isComposing || event.keyCode === 229) {
                                    return;
                                }
                                if (chosen && event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                                    event.preventDefault();
                                    confirm();
                                    return;
                                }
                                if (!hasOptions) {
                                    return;
                                }
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    choose();
                                } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                                    event.preventDefault();
                                    this._index.value = (index + (event.key === 'ArrowDown' ? 1 : -1) + ids.length) % ids.length;
                                }
                            }}
                        />
                        {!repair && !sources && targets.length > 1 && (
                            <button
                                type="button"
                                aria-pressed={!!chosen}
                                onClick={(event) => {
                                    this._chosen.value = chosen ? null : new Set();
                                    this._blocked.value = false;
                                    event.currentTarget.parentElement!.querySelector('input')?.focus({preventScroll: true});
                                }}
                            >
                                {translate('multiSelect')}
                            </button>
                        )}
                    </div>
                )}
                {current ? (
                    <div className="mindmap-reference-targets">
                        {broken ? broken.map(this._row) : references.map(target => this._row({source: node, target}))}
                    </div>
                ) : hasOptions ? (
                    <MatchList listId={listId} ids={ids} index={index} label={label} resultPath={this._path} onGoTo={choose} selected={chosen ?? undefined} />
                ) : <div className="mindmap-references-empty" role="status">{translate(targets.length ? 'noResults' : 'noTargets')}</div>}
                {this._blocked.value && <div className="mindmap-detail-error" role="alert">{translate('saveBlocked')}</div>}
                {chosen && (
                    <div className="mindmap-export-footer">
                        <span role="status">{translate('selectedCount', [chosen.size])}</span>
                        <button
                            type="button"
                            disabled={!chosen.size}
                            onClick={() => {
                                this._chosen.value = new Set();
                                this._blocked.value = false;
                            }}
                        >
                            {translate('clearSelection')}
                        </button>
                        <button type="button" disabled={!chosen.size} onClick={confirm} title="Ctrl / ⌘ + Enter">{translate('addReferences')}</button>
                    </div>
                )}
            </div>
        );
    }
}

interface RemovalOptions extends Pick<ReferenceOptions, 'model' | 'translate' | 'onJump' | 'onClose'> {
    affected: NodeReference[];
    caption: string;
    keepChildren: boolean;
    onConfirm: () => boolean;
}

export function showRemovalImpact(host: HTMLElement, {model, affected, caption, keepChildren, translate, onJump, onConfirm, onClose}: RemovalOptions) {
    const title = translate('removalImpact', [affected.length]);
    const pair = ({source, target}: NodeReference) => `${source.text || source.id} → ${model.nodes.get(target)?.text || target}`;
    if (!window.HTMLDialogElement?.prototype.showModal) {
        if (window.confirm([title, ...affected.map(pair)].join('\n'))) {
            onConfirm();
        }
        return;
    }
    const {dialog, heading, close} = createPreview(translate, title, caption, onClose, translate('close'));
    dialog.classList.add('mindmap-detail', 'mindmap-removal');
    const confirm = () => {
        if (!onConfirm()) {
            dialog.querySelector('[role="alert"]')!.textContent = translate('removeBlocked');
        }
    };
    render(
        <>
            {heading}
            <div className="mindmap-reference-targets">
                {affected.map((link) => {
                    const {id, text} = link.source;
                    const path = model.path(id).slice(0, -1).map(item => item.text || item.id).join(' › ');
                    return (
                        <div key={JSON.stringify([id, link.target])} className="mindmap-reference-row">
                            <button type="button" onClick={() => onJump(id)} title={translate('jumpTo', [text || id])}>
                                <span>{pair(link)}</span>
                                {path && <small><bdi>{path}</bdi></small>}
                            </button>
                        </div>
                    );
                })}
            </div>
            <div className="mindmap-detail-error" role="alert" />
            <div className="mindmap-export-footer">
                <span />
                <button type="button" onClick={() => close()}>{translate('cancel')}</button>
                <button type="button" onClick={confirm}>{translate(keepChildren ? 'keepChildren' : 'confirmRemove')}</button>
            </div>
        </>,
        dialog,
    );
    host.append(dialog);
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>('.mindmap-export-footer button')?.focus({preventScroll: true});
    return close;
}

export function showReferences(host: HTMLElement, options: ReferenceOptions) {
    const {node, model, sources, broken, translate, onClose, onChange} = options;
    const title = broken ? translate('brokenCount', [broken.length])
        : translate(sources ? 'backlinks' : !onChange ? 'references' : node.references?.length ? 'manageReferences' : 'addReference');
    const {dialog, heading, close} = createPreview(translate, title, node.text, onClose, translate('close'));
    dialog.classList.add('mindmap-detail');
    render(
        <>
            {heading}
            <ReferencePicker {...options} targets={sources ?? (onChange && !broken ? model.referenceTargets(node) : [])} />
        </>,
        dialog,
    );
    host.append(dialog);
    dialog.showModal();
    dialog.querySelector<HTMLElement>('input, .mindmap-reference-row button:enabled')?.focus({preventScroll: true});
    return close;
}
