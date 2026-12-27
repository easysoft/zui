import {render} from 'preact';

import type {VNode} from 'preact';
import type {Translate} from '../i18n';

export interface PreviewDialog {
    dialog: HTMLDialogElement;
    heading: VNode;
    translate: Translate;
    close: (completed?: boolean) => void;
}

/** Keep native modal focus and keyboard handling separate from the live tree. */
export function createPreview(translate: Translate, title: string, caption: string, onClose: (completed: boolean) => void, closeLabel = translate('closePreview')): PreviewDialog {
    const dialog = document.createElement('dialog');
    dialog.className = 'mindmap-export';
    dialog.setAttribute('aria-label', title);
    function close(completed = false) {
        if (!dialog.parentNode) {
            return;
        }
        dialog.close();
        render(null, dialog);
        dialog.remove();
        onClose(completed);
    }
    const heading = (
        <div className="mindmap-export-heading">
            <strong>{title}</strong>
            <span>{caption}</span>
            <button type="button" aria-label={closeLabel} onClick={() => close()}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3 3 13" /></svg>
            </button>
        </div>
    );
    dialog.oncancel = (event) => {
        event.preventDefault();
        close();
    };
    return {dialog, heading, translate, close};
}
