import {downloadFile} from '@zui/core';
import {render} from 'preact';
import {toMarkdown} from '../markdown';
import {copyMarkdown, copyPng} from './clipboard';

import type {VNode} from 'preact';
import type {Translate} from '../i18n';
import type {MindmapExportPreviewOptions, MindmapMarkdownOptions, MindmapNode, MindmapPngOptions} from '../types';

interface PreviewProps {
    root: MindmapNode;
    options: MindmapExportPreviewOptions;
    translate: Translate;
    generate: (options: MindmapPngOptions) => Promise<Blob>;
    onClose: (downloaded: boolean) => void;
}

interface PreviewDialog {
    dialog: HTMLDialogElement;
    heading: VNode;
    translate: Translate;
    close: (downloaded?: boolean) => void;
}

interface PreviewImage {
    blob: Blob;
    url: string;
    width: number;
    height: number;
}

/** Keep the modal independent of the live tree, including its selection and keyboard bindings. */
export function showExportPreview(host: HTMLElement, {root, options, translate, generate, onClose}: PreviewProps) {
    const dialog = document.createElement('dialog');
    dialog.className = 'mindmap-export';
    dialog.setAttribute('aria-label', translate('preview'));
    let cleanup: (() => void) | undefined;
    function close(downloaded = false) {
        if (!dialog.parentNode) {
            return;
        }
        cleanup?.();
        dialog.close();
        render(null, dialog);
        dialog.remove();
        onClose(downloaded);
    }
    const heading = (
        <div className="mindmap-export-heading">
            <strong>{translate('preview')}</strong>
            <span>{root.text}</span>
            <button type="button" aria-label={translate('closePreview')} onClick={() => close()}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3 3 13" /></svg>
            </button>
        </div>
    );
    dialog.oncancel = (event) => {
        event.preventDefault();
        close();
    };
    const preview = {dialog, heading, translate, close};
    if (options.type === 'markdown') {
        dialog.classList.add('mindmap-export-markdown');
        previewMarkdown(preview, root, options.format);
    } else {
        cleanup = previewPng(preview, root.text, options, generate);
    }
    host.append(dialog);
    dialog.showModal();
    return close;
}

function previewMarkdown({dialog, heading, translate, close}: PreviewDialog, root: MindmapNode, format: MindmapMarkdownOptions['format'] = 'list') {
    let source = toMarkdown([root], format);
    const rows = Math.max(4, source.split('\n', 24).length);
    let feedback = '';
    let saving = false;

    async function share(copy: boolean) {
        saving = true;
        feedback = '';
        draw();
        try {
            if (copy) {
                await copyMarkdown(source);
                feedback = translate('markdownCopied');
            } else {
                await downloadFile(new Blob([source], {type: 'text/markdown;charset=utf-8'}), 'mindmap.md');
                close(true);
            }
        } catch {
            feedback = translate(copy ? 'copyMarkdownFailed' : 'markdownFailed');
        } finally {
            saving = false;
            if (dialog.open) {
                draw();
            }
        }
    }

    function draw() {
        render(
            <>
                {heading}
                <textarea className="mindmap-export-source" aria-label={translate('markdownSource')} readOnly wrap="off" rows={rows} value={source} />
                <div className="mindmap-export-footer">
                    <select
                        aria-label={translate('markdownFormat')}
                        value={format}
                        disabled={saving}
                        onChange={(event) => {
                            format = event.currentTarget.value as MindmapMarkdownOptions['format'];
                            source = toMarkdown([root], format);
                            feedback = '';
                            draw();
                        }}
                    >
                        <option value="list">{translate('markdownList')}</option>
                        <option value="heading">{translate('markdownHeading')}</option>
                    </select>
                    <span role="status">{feedback}</span>
                    <button type="button" disabled={saving} aria-label={translate('copyMarkdown')} onClick={() => share(true)}>{translate('copy')}</button>
                    <button type="button" disabled={saving} onClick={() => share(false)}>{translate('downloadMarkdown')}</button>
                </div>
            </>, dialog,
        );
    }
    draw();
}

function previewPng({dialog, heading, translate, close}: PreviewDialog, title: string, options: MindmapPngOptions, generate: PreviewProps['generate']) {
    const scales = [1, 2, 3, 4];
    if (options.scale && options.scale > 0 && Number.isFinite(options.scale) && !scales.includes(options.scale)) {
        scales.push(options.scale);
        scales.sort((a, b) => a - b);
    }
    // Preserve CSS colors that cannot be represented by the native six-digit color picker.
    const custom = options.background && /^#[\da-f]{6}$/i.test(options.background) ? options.background : undefined;
    const preset = !custom && options.background !== 'transparent' ? options.background : undefined;
    let color = custom ?? '#ffffff';
    let image: PreviewImage | undefined;
    let timer: number;
    let revision = 0;
    let pending = true;
    let saving = false;
    let actualSize = false;
    let feedback = '';

    function release() {
        if (image) {
            URL.revokeObjectURL(image.url);
            image = undefined;
        }
    }

    function update(changes: MindmapPngOptions, delay = 100) {
        options = {...options, ...changes};
        const version = ++revision;
        window.clearTimeout(timer);
        feedback = '';
        pending = true;
        draw();
        // Coalesce typing and color picker events before measuring a potentially large tree.
        timer = window.setTimeout(async () => {
            let url: string | undefined;
            try {
                const blob = await generate(options);
                if (version !== revision) {
                    return;
                }
                const next = new Image();
                url = URL.createObjectURL(blob);
                next.src = url;
                await next.decode();
                if (version === revision) {
                    release();
                    image = {blob, url, width: next.naturalWidth, height: next.naturalHeight};
                    actualSize = false;
                    url = undefined;
                }
            } catch {
                if (version === revision) {
                    release();
                }
            } finally {
                if (url) {
                    URL.revokeObjectURL(url);
                }
                if (version === revision) {
                    pending = false;
                    draw();
                }
            }
        }, delay);
    }

    async function share(copy: boolean) {
        if (!image || pending || saving) {
            return;
        }
        const {blob} = image;
        const version = revision;
        saving = true;
        feedback = '';
        draw();
        try {
            if (copy) {
                await copyPng(() => Promise.resolve(blob));
                feedback = translate('imageCopied');
            } else {
                await downloadFile(blob, 'mindmap.png');
                if (version === revision) {
                    close(true);
                }
            }
        } catch {
            feedback = translate(copy ? 'copyImageFailed' : 'exportFailed');
        } finally {
            saving = false;
            if (version === revision) {
                draw();
            }
        }
    }

    function draw() {
        const {background, padding = 24, scale = 2} = options;
        const fill = background === color ? 'custom' : background ?? 'theme';
        const disabled = !image || pending || saving;
        render(
            <>
                {heading}
                <div className="mindmap-export-body">
                    <div className="mindmap-export-stage" aria-busy={pending}>
                        {image && (
                            <button
                                className="mindmap-export-image"
                                type="button"
                                title={translate(actualSize ? 'fitImage' : 'actualSize')}
                                aria-label={translate(actualSize ? 'fitImage' : 'actualSize')}
                                aria-pressed={actualSize}
                                onClick={(event) => {
                                    const frame = event.currentTarget;
                                    const img = frame.querySelector('img')!;
                                    const rect = img.getBoundingClientRect();
                                    const x = event.detail ? (event.clientX - rect.left) / rect.width : 0.5;
                                    const y = event.detail ? (event.clientY - rect.top) / rect.height : 0.5;
                                    actualSize = !actualSize;
                                    draw();
                                    frame.scrollTo(x * img.width - frame.clientWidth / 2, y * img.height - frame.clientHeight / 2);
                                }}
                            >
                                <img src={image.url} alt={title} />
                            </button>
                        )}
                        {!image && !pending && (
                            <div role="alert">
                                {translate('exportFailed')}
                                <button type="button" onClick={() => update({}, 0)}>{translate('retry')}</button>
                            </div>
                        )}
                    </div>
                    <fieldset disabled={saving}>
                        <label>
                            {translate('scale')}
                            <select value={scale} onChange={e => update({scale: Number(e.currentTarget.value)})}>
                                {scales.map(value => <option key={value} value={value}>{`${value}×`}</option>)}
                            </select>
                        </label>
                        <label>
                            {translate('padding')}
                            <span className="mindmap-export-padding">
                                <input
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={padding}
                                    onInput={e => update({padding: Math.max(0, Number(e.currentTarget.value))})}
                                />
                                <span aria-hidden="true">px</span>
                            </span>
                        </label>
                        <div className="mindmap-export-fill">
                            <label>
                                {translate('background')}
                                <select
                                    value={fill}
                                    onChange={(e) => {
                                        const mode = e.currentTarget.value;
                                        update({background: mode === 'custom' ? color : mode === 'theme' ? undefined : mode});
                                    }}
                                >
                                    <option value="theme">{translate('themeBackground')}</option>
                                    <option value="transparent">{translate('transparent')}</option>
                                    {preset && <option value={preset}>{preset}</option>}
                                    <option value="custom">{translate('customColor')}</option>
                                </select>
                            </label>
                            {fill === 'custom' && (
                                <input
                                    type="color"
                                    aria-label={translate('customColor')}
                                    value={color}
                                    onInput={(e) => {
                                        color = e.currentTarget.value;
                                        update({background: color});
                                    }}
                                />
                            )}
                        </div>
                        <label>
                            <input type="checkbox" checked={!!options.expandAll} onChange={e => update({expandAll: e.currentTarget.checked})} />
                            {translate('expandImage')}
                        </label>
                    </fieldset>
                </div>
                <div className="mindmap-export-footer">
                    <span role="status">
                        {pending ? translate('preparing') : feedback || (image && `${image.width} × ${image.height} px`)}
                    </span>
                    <button type="button" disabled={disabled} onClick={() => share(true)}>{translate('copyImage')}</button>
                    <button type="button" disabled={disabled} onClick={() => share(false)}>{translate('download')}</button>
                </div>
            </>, dialog,
        );
    }

    update({}, 0);
    return () => {
        ++revision;
        window.clearTimeout(timer);
        release();
    };
}
