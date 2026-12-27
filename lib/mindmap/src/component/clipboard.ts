import {copy, nextGid} from '@zui/core';
import {nextNodeId, snapshot} from '../model';
import {interactive} from './drag';

import type {MindmapNode} from '../types';

const format = 'application/x-zui-mindmap';

/** Reject unavailable writes instead of reporting success from a silent text fallback. */
export async function copyMarkdown(text: string) {
    if (!document.hasFocus() || !navigator.clipboard?.writeText) {
        throw new Error('Writing Markdown to the clipboard is unavailable.');
    }
    await navigator.clipboard.writeText(text);
}

/** Start writing during the user gesture. The PNG can finish encoding asynchronously. */
export async function copyPng(render: () => Promise<Blob>) {
    // The core text fallback cannot represent a PNG and would replace the clipboard with empty text.
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined' || !document.hasFocus()) {
        throw new Error('Writing images to the clipboard is unavailable.');
    }
    const image = render();
    const item = new ClipboardItem({'image/png': image});
    await Promise.all([copy([item]), image]);
}

/** Firefox can target the body or the last edited node even while the viewport has focus. */
export function bindClipboard(host: HTMLElement, onClipboard: (event: ClipboardEvent) => void) {
    const doc = host.ownerDocument;
    const events = ['copy', 'cut', 'paste'] as const;
    const handle = (event: ClipboardEvent) => {
        if (event.defaultPrevented || doc.activeElement !== host) {
            return;
        }
        const {target} = event;
        if (target === host || target === doc.body
            || (target instanceof Element && host.contains(target) && target.closest('[role="treeitem"][data-id]') && !target.closest(interactive))) {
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

/** Each paste remaps references inside the copied forest, keeping external targets intact. */
export function cloneBranches(nodes: MindmapNode[], existing: ReadonlyMap<string, MindmapNode>) {
    const ids = new Map<string, string>();
    const linked: MindmapNode[] = [];
    const clone = (node: MindmapNode): MindmapNode => {
        const copy = {...node, id: nextNodeId(existing)};
        ids.set(node.id, copy.id);
        if (node.references) {
            linked.push(copy);
        }
        if (node.children) {
            copy.children = node.children.map(clone);
        }
        return copy;
    };
    const branches = nodes.map(clone);
    for (const copy of linked) {
        copy.references = copy.references!.map(id => ids.get(id) ?? id);
    }
    return branches;
}

/** Keep business fields in the instance. Other apps only receive the indented titles. */
export function copyBranches(nodes: MindmapNode[], data?: DataTransfer) {
    const lines: string[] = [];
    const branches = snapshot(nodes);
    const visit = (child: MindmapNode, indent: string) => {
        lines.push(indent + child.text.replace(/[\r\n\t]+/g, ' '));
        child.children?.forEach(item => visit(item, indent + '\t'));
    };
    branches.forEach(branch => visit(branch, ''));
    const text = lines.join('\n');
    const token = String(nextGid());
    if (data) {
        data.setData('text/plain', text);
        try {
            data.setData(format, token);
        } catch {
            // Plain-text-only clipboards can still carry the outline.
        }
    } else {
        // The in-memory branches remain available if the browser blocks clipboard writes.
        void copy(text).catch(() => undefined);
    }
    return {branches, text, token};
}

export function matchesCopy(data: DataTransfer | string, copy: ReturnType<typeof copyBranches>) {
    const token = typeof data === 'string' ? '' : data.getData(format);
    const text = typeof data === 'string' ? data : data.getData('text/plain');
    // Some clipboard implementations retain only plain text.
    return (token ? token === copy.token : !!copy.text) && text.replace(/\r\n/g, '\n') === copy.text;
}
