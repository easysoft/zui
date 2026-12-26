import {nextGid} from '@zui/core';
import {snapshot} from '../model';

import type {MindmapNode, MindmapNodeInput} from '../types';

const format = 'application/x-zui-mindmap';

/** Firefox targets the body for non-editable trees. Only the focused viewport may own these events. */
export function bindClipboard(host: HTMLElement, onClipboard: (event: ClipboardEvent) => void) {
    const doc = host.ownerDocument;
    const events = ['copy', 'cut', 'paste'] as const;
    const handle = (event: ClipboardEvent) => {
        if (!event.defaultPrevented && doc.activeElement === host && (event.target === host || event.target === doc.body)) {
            onClipboard(event);
        }
    };
    const listen = () => events.forEach(name => doc.addEventListener(name, handle));
    const stop = () => events.forEach(name => doc.removeEventListener(name, handle));
    host.addEventListener('focus', listen);
    host.addEventListener('blur', stop);
    if (doc.activeElement === host) {
        listen();
    }
    return () => {
        stop();
        host.removeEventListener('focus', listen);
        host.removeEventListener('blur', stop);
    };
}

/** Keep business fields in the instance. Other apps only receive the indented titles. */
export function copyBranch(node: MindmapNode, data: DataTransfer) {
    const branch: MindmapNodeInput = snapshot(node);
    const lines: string[] = [];
    const visit = (child: MindmapNodeInput, indent: string) => {
        delete child.id;
        lines.push(indent + child.text.replace(/[\r\n\t]+/g, ' '));
        child.children?.forEach(item => visit(item, indent + '\t'));
    };
    visit(branch, '');
    const text = lines.join('\n');
    const token = String(nextGid());
    data.setData('text/plain', text);
    try {
        data.setData(format, token);
    } catch {
        // Plain-text-only clipboards can still carry the outline.
    }
    return {branch, text, token};
}

export function matchesBranch(data: DataTransfer, copy: ReturnType<typeof copyBranch>) {
    const token = data.getData(format);
    // Some clipboard implementations retain only plain text.
    return (token ? token === copy.token : !!copy.text) && data.getData('text/plain').replace(/\r\n/g, '\n') === copy.text;
}
