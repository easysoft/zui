import {render} from 'preact';
import {isWebLink} from '../model';
import {createPreview} from './preview';

import type {ReadonlySignal} from '@zui/core';
import type {Translate} from '../i18n';
import type {MindmapModel, NoteHit} from '../model';
import type {MindmapNode} from '../types';

export type PreviewDetail = (button?: HTMLButtonElement, node?: MindmapNode, field?: 'note' | 'references' | 'backlinks') => void;

export interface DetailHint {
    origin?: string;
    incoming?: boolean;
    content: string | readonly string[];
    left: number;
    top?: number;
    bottom?: number;
}

interface PreviewProps {
    hint: ReadonlySignal<DetailHint | null>;
    model: MindmapModel;
    translate: Translate;
}

/** Outside the zoomed stage so hovering never changes a branch's layout. */
export function DetailPreview({hint, model, translate}: PreviewProps) {
    const value = hint.value;
    if (!value) {
        return null;
    }
    const {content, left, top, bottom} = value;
    const style = {left, top, bottom};
    if (typeof content === 'string') {
        return <div className="mindmap-note-preview" role="tooltip" style={style}>{content}</div>;
    }
    // Keep the warning visible even when the broken link is beyond the first two entries.
    const preview = content.slice(0, 2);
    const missing = content.length > 2 && content.find(id => !model.nodes.has(id));
    if (missing && !preview.includes(missing)) {
        preview[1] = missing;
    }
    return (
        <div className="mindmap-reference-preview" role="tooltip" style={style}>
            {preview.map((id) => {
                const target = model.nodes.get(id);
                if (!target) {
                    return <div key={id} className="mindmap-reference-summary">{translate('missingTarget', [id])}</div>;
                }
                const path = model.path(id).slice(0, -1).map(node => node.text.trim() || node.id).join(' › ');
                return (
                    <div key={id} className="mindmap-reference-summary">
                        <div>
                            <strong>{target.text.trim() || target.id}</strong>
                            {target.taskState && <span data-state={target.taskState}>{translate(target.taskState === 'done' ? 'taskDone' : 'taskTodo')}</span>}
                        </div>
                        {path && <small><bdi>{path}</bdi></small>}
                        {target.note && <p>{target.note.slice(0, 180)}</p>}
                    </div>
                );
            })}
            {content.length > 2 && <small>{translate('moreReferences', [content.length - 2])}</small>}
        </div>
    );
}

export function showNodeDetail(host: HTMLElement, node: MindmapNode, field: 'note' | 'link', translate: Translate, onClose: () => void, onSave?: (value?: string) => boolean, hit?: NoteHit) {
    const initial = node[field] ?? '';
    const link = field === 'link';
    const title = translate(link ? (initial ? 'editLink' : 'addLink') : !onSave ? 'viewNote' : initial ? 'editNote' : 'addNote');
    const {dialog, heading, close} = createPreview(translate, title, node.text, onClose, translate('close'));
    dialog.classList.add('mindmap-detail');
    const input = () => dialog.querySelector<HTMLTextAreaElement | HTMLInputElement>('.mindmap-detail-input')!;
    const save = (value: string) => {
        const next = value.trim() ? (link ? value.trim() : value) : undefined;
        const error = dialog.querySelector<HTMLElement>('[role="alert"]')!;
        if (link && (next || !initial) && !isWebLink(next)) {
            error.textContent = translate('invalidLink');
            input().setAttribute('aria-invalid', 'true');
            input().focus();
        } else if (next === node[field] || onSave?.(next)) {
            close(true);
        } else {
            error.textContent = translate('saveBlocked');
        }
    };
    render(
        <>
            {heading}
            {link ? (
                <input
                    className="mindmap-detail-input"
                    type="url"
                    aria-label={translate('link')}
                    placeholder="https://"
                    value={initial}
                    onInput={(event) => {
                        event.currentTarget.removeAttribute('aria-invalid');
                        dialog.querySelector<HTMLElement>('[role="alert"]')!.textContent = '';
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.isComposing) {
                            event.preventDefault();
                            save(event.currentTarget.value);
                        }
                    }}
                />
            ) : (
                <textarea
                    className="mindmap-detail-input"
                    aria-label={translate('note')}
                    readOnly={!onSave}
                    value={initial}
                    rows={6}
                    onKeyDown={(event) => {
                        if (onSave && event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.isComposing) {
                            event.preventDefault();
                            save(event.currentTarget.value);
                        }
                    }}
                />
            )}
            {onSave && (
                <>
                    <div className="mindmap-detail-error" role="alert" />
                    <div className="mindmap-export-footer">
                        {initial && <button type="button" className="mindmap-detail-remove" onClick={() => save('')}>{translate(link ? 'removeLink' : 'removeNote')}</button>}
                        <span />
                        <button type="button" onClick={() => close()}>{translate('cancel')}</button>
                        <button type="button" onClick={() => save(input().value)}>{translate('save')}</button>
                    </div>
                </>
            )}
        </>,
        dialog,
    );
    host.append(dialog);
    dialog.showModal();
    if (hit) {
        const control = input();
        // A textarea represents CRLF as one character, including in selection offsets.
        const start = initial.slice(0, hit.start).replace(/\r\n/g, '\n').length;
        control.setSelectionRange(start, start + hit.end - hit.start);
        control.focus({preventScroll: true});
    } else if (onSave) {
        const control = input();
        control.focus({preventScroll: true});
        if (link) {
            control.select();
        } else {
            control.setSelectionRange(initial.length, initial.length);
        }
    }
    return close;
}
