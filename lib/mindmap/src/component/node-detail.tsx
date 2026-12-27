import {render} from 'preact';
import {createPreview} from './preview';

import type {ReadonlySignal} from '@zui/core';
import type {Translate} from '../i18n';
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

export function showNote(host: HTMLElement, node: MindmapNode, translate: Translate, onClose: () => void, onSave?: (value?: string) => boolean) {
    const initial = node.note ?? '';
    const title = translate(!onSave ? 'viewNote' : initial ? 'editNote' : 'addNote');
    const {dialog, heading, close} = createPreview(translate, title, node.text, onClose, translate('close'));
    dialog.classList.add('mindmap-detail');
    const save = (value: string) => {
        const next = value.trim() ? value : undefined;
        if (next === node.note || onSave?.(next)) {
            close(true);
        } else {
            dialog.querySelector<HTMLElement>('[role="alert"]')!.textContent = translate('saveBlocked');
        }
    };
    render(
        <>
            {heading}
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
            {onSave && (
                <>
                    <div className="mindmap-detail-error" role="alert" />
                    <div className="mindmap-export-footer">
                        {initial && <button type="button" className="mindmap-detail-remove" onClick={() => save('')}>{translate('removeNote')}</button>}
                        <span />
                        <button type="button" onClick={() => close()}>{translate('cancel')}</button>
                        <button type="button" onClick={() => save(dialog.querySelector('textarea')!.value)}>{translate('save')}</button>
                    </div>
                </>
            )}
        </>,
        dialog,
    );
    host.append(dialog);
    dialog.showModal();
    if (onSave) {
        const input = dialog.querySelector('textarea')!;
        input.focus({preventScroll: true});
        input.setSelectionRange(initial.length, initial.length);
    }
    return close;
}
