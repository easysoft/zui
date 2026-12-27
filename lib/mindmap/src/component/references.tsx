import {signal} from '@zui/core';
import {Component, render} from 'preact';
import {createPreview} from './preview';
import {MatchList} from './search';

import type {Translate} from '../i18n';
import type {MindmapModel} from '../model';
import type {MindmapNode} from '../types';

interface ReferenceOptions {
    listId: string;
    node: MindmapNode;
    model: MindmapModel;
    sources?: string[];
    translate: Translate;
    onJump: (id: string) => void;
    onChange?: (ids: string[]) => boolean;
    onClose: () => void;
}

class ReferencePicker extends Component<ReferenceOptions & {targets: string[]}> {
    private _matches = signal<string[] | null>(null);
    private _index = signal(0);
    private _blocked = signal(false);

    private _filter = (value: string) => {
        const {targets, model} = this.props;
        const query = value.trim().toLowerCase();
        this._index.value = 0;
        this._matches.value = query ? targets.filter(id => model.nodes.get(id)!.text.toLowerCase().includes(query)) : null;
    };

    private _change = (ids: string[]) => {
        if (!this.props.onChange?.(ids)) {
            this._blocked.value = true;
        }
    };

    render({listId, node, model, targets, sources, translate, onJump, onChange}: ReferencePicker['props']) {
        const references = node.references ?? [];
        const current = !sources && !!references.length && !this._matches.value;
        const ids = this._matches.value ?? targets;
        const index = this._index.value;
        const label = translate(sources ? 'findSource' : 'findTarget');
        const path = (id: string) => model.path(id).map(item => item.text.trim() || item.id);
        const choose = (i = index) => {
            if (current || !ids[i]) {
                return;
            }
            if (sources) {
                onJump(ids[i]);
            } else {
                this._change([...references, ids[i]]);
            }
        };
        const hasOptions = !current && !!ids.length;
        return (
            <div className="mindmap-references-body">
                {!!targets.length && (
                    <input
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
                            if (event.isComposing || event.keyCode === 229 || !hasOptions) {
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
                )}
                {current ? (
                    <div className="mindmap-reference-targets">
                        {references.map((id) => {
                            const names = path(id);
                            const title = names.pop() ?? translate('missingTarget', [id]);
                            return (
                                <div key={id} className="mindmap-reference-row">
                                    <button type="button" disabled={!model.nodes.has(id)} onClick={() => onJump(id)} title={[...names, title].join(' › ')}>
                                        <span>{title}</span>
                                        {!!names.length && <small><bdi>{names.join(' › ')}</bdi></small>}
                                    </button>
                                    {onChange && (
                                        <button
                                            type="button"
                                            className="mindmap-detail-remove"
                                            aria-label={translate('removeReference', [title])}
                                            title={translate('removeReference', [title])}
                                            onClick={() => this._change(references.filter(key => key !== id))}
                                        >
                                            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                ) : hasOptions ? (
                    <MatchList listId={listId} ids={ids} index={index} label={label} resultPath={path} onGoTo={choose} />
                ) : <div className="mindmap-references-empty" role="status">{translate(targets.length ? 'noResults' : 'noTargets')}</div>}
                {this._blocked.value && <div className="mindmap-detail-error" role="alert">{translate('saveBlocked')}</div>}
            </div>
        );
    }
}

export function showReferences(host: HTMLElement, options: ReferenceOptions) {
    const {node, model, sources, translate, onClose, onChange} = options;
    const title = translate(sources ? 'backlinks' : !onChange ? 'references' : node.references?.length ? 'manageReferences' : 'addReference');
    const {dialog, heading, close} = createPreview(translate, title, node.text, onClose, translate('close'));
    dialog.classList.add('mindmap-detail');
    render(
        <>
            {heading}
            <ReferencePicker {...options} targets={sources ?? (onChange ? model.referenceTargets(node) : [])} />
        </>,
        dialog,
    );
    host.append(dialog);
    dialog.showModal();
    dialog.querySelector<HTMLElement>('input, .mindmap-reference-row button:enabled')?.focus({preventScroll: true});
    return close;
}
