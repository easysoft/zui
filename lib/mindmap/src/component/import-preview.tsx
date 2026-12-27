import {render} from 'preact';
import {markdownRoot, parseMarkdown} from '../markdown';
import {normalizeTree} from '../model';
import {cloneBranches} from './clipboard';
import {createPreview} from './preview';

import type {Translate} from '../i18n';
import type {MindmapImportOptions, MindmapNode, MindmapNodeInput} from '../types';

interface ImportProps {
    file: File;
    existing: ReadonlyMap<string, MindmapNode>;
    target: MindmapNode;
    canReplace: boolean;
    translate: Translate;
    onImport: (roots: MindmapNodeInput[], options: MindmapImportOptions) => boolean;
    onClose: () => void;
}

/** Keep the initial preview small, even for a large outline. */
function previewRows(roots: MindmapNodeInput[]) {
    const rows: {node: MindmapNodeInput; depth: number}[] = [];
    const stack = roots.map(node => ({node, depth: 0})).reverse();
    while (stack.length) {
        const {node, depth} = stack.pop()!;
        rows.push({node, depth});
        if (node.children) {
            for (let i = node.children.length - 1; i >= 0; i--) {
                stack.push({node: node.children[i], depth: depth + 1});
            }
        }
    }
    return rows;
}

export function showImportPreview(host: HTMLElement, {file, existing, target, canReplace, translate, onImport, onClose}: ImportProps) {
    const reader = new FileReader();
    const json = /\.json$/i.test(file.name);
    const {dialog, heading, close} = createPreview(translate, translate(json ? 'importJson' : 'importMarkdown'), file.name, () => {
        reader.abort();
        onClose();
    });
    dialog.classList.add('mindmap-import');
    const title = file.name.replace(/\.(md|markdown|json)$/i, '').trim() || translate('root');
    let data: MindmapNode | undefined;
    let roots: MindmapNodeInput[] = [];
    let rows: ReturnType<typeof previewRows> = [];
    let replace = json && canReplace;
    let limit = 100;
    let feedback = '';

    function confirm() {
        const options: MindmapImportOptions = replace ? {mode: 'replace', title} : {mode: 'append', parentId: target.id};
        // Appending a snapshot of this document must not introduce duplicate node IDs.
        const input = data && !replace ? cloneBranches([data], existing) : roots;
        if (!onImport(input, options) && dialog.open) {
            feedback = translate('importBlocked');
            draw();
        }
    }

    function draw() {
        const pending = reader.readyState === FileReader.LOADING;
        render(
            <>
                {heading}
                <div className="mindmap-import-body" aria-busy={pending}>
                    {pending && <div role="status">{translate('readingFile')}</div>}
                    {!!rows.length && (
                        <ul aria-label={translate('outline')}>
                            {rows.slice(0, limit).map(({node, depth}, index) => (
                                <li key={index} aria-level={depth + 1} data-task={node.taskState} style={{paddingInlineStart: depth * 20}}>
                                    {node.taskState && (
                                        <span
                                            className="mindmap-task"
                                            role="checkbox"
                                            aria-label={`${translate(node.taskState === 'done' ? 'taskDone' : 'taskTodo')} · ${node.text}`}
                                            aria-checked={node.taskState === 'done'}
                                            aria-disabled="true"
                                        />
                                    )}
                                    {node.text}
                                </li>
                            ))}
                        </ul>
                    )}
                    {rows.length > limit && (
                        <button
                            type="button"
                            onClick={() => {
                                limit += 100;
                                draw();
                            }}
                        >
                            {translate('showMore')}
                        </button>
                    )}
                </div>
                {feedback && <div role="alert">{feedback}</div>}
                <div className="mindmap-export-footer">
                    {!!rows.length && (
                        <>
                            <select
                                aria-label={translate('importMode')}
                                title={replace ? translate('replaceMap') : translate('appendTo', [target.text])}
                                value={replace ? 'replace' : 'append'}
                                disabled={!canReplace}
                                onChange={(event) => {
                                    replace = event.currentTarget.value === 'replace';
                                    rows = previewRows(replace ? [markdownRoot(roots, title)] : roots);
                                    feedback = '';
                                    draw();
                                }}
                            >
                                <option value="append">{translate('appendTo', [target.text])}</option>
                                {canReplace && <option value="replace">{translate('replaceMap')}</option>}
                            </select>
                            <span role="status">{translate('importCount', [rows.length])}</span>
                        </>
                    )}
                    <button type="button" onClick={() => close()}>{translate('cancel')}</button>
                    {!!rows.length && <button type="button" onClick={confirm}>{translate(replace ? 'confirmReplace' : 'confirmImport')}</button>}
                </div>
            </>, dialog,
        );
    }
    function readFailed() {
        feedback = translate(json ? 'invalidJson' : 'readFailed');
        draw();
    }

    reader.onerror = readFailed;
    reader.onload = () => {
        try {
            const text = new TextDecoder('utf-8', {fatal: true}).decode(reader.result as ArrayBuffer);
            if (json) {
                data = normalizeTree(JSON.parse(text));
                roots = [data];
            } else {
                roots = parseMarkdown(text);
                if (!roots.length) {
                    feedback = translate(text.includes('\0') ? 'readFailed' : 'emptyMarkdown');
                }
            }
            rows = previewRows(roots);
        } catch {
            readFailed();
            return;
        }
        draw();
    };
    reader.readAsArrayBuffer(file);
    draw();
    host.append(dialog);
    dialog.showModal();
    return close;
}
