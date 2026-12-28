import {render} from 'preact';
import {isWebLink} from '../model';
import {createPreview} from './preview';

import type {ReadonlySignal} from '@zui/core';
import type {Translate} from '../i18n';
import type {NoteHit} from '../model';
import type {MindmapNode} from '../types';

export interface NoteHint {
    text: string;
    left: number;
    top?: number;
    bottom?: number;
}

/** Outside the zoomed stage so long notes never change a branch's layout. */
export function NotePreview({hint}: {hint: ReadonlySignal<NoteHint | null>}) {
    const value = hint.value;
    if (!value) {
        return null;
    }
    const {text, left, top, bottom} = value;
    return <div className="mindmap-note-preview" role="tooltip" style={{left, top, bottom}}>{text}</div>;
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
