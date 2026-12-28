import {CustomContent, classes} from '@zui/core';
import {priorityKeys} from '../i18n';
import {TagChip} from './tags';
import {nextSide} from '../model';
import {visibleArea} from '../viewport';

import type {ReadonlySignal} from '@zui/core';
import type {ComponentChildren, JSX, RefCallback} from 'preact';
import type {Translate} from '../i18n';
import type {PreviewDetail} from './node-detail';
import type {LayoutNode, SiblingGap, Size} from '../layout';
import type {Viewport} from '../viewport';
import type {MindmapNode, MindmapOptions, MindmapPriorityFilter, MindmapSide, MindmapTaskProgress} from '../types';

export type InsertHint = SiblingGap & {view: Viewport};

/** A single hover control for the entire stage, independent of node rendering. */
export function InsertButton({hint, view, label}: {hint: ReadonlySignal<InsertHint | null>; view: ReadonlySignal<Viewport>; label: string}) {
    const gap = hint.value;
    if (!gap || gap.view !== view.value) {
        return null;
    }
    return (
        <button
            type="button"
            className="mindmap-insert"
            tabIndex={-1}
            style={{left: gap.x, top: gap.y, width: gap.width, height: gap.height}}
            aria-label={`${label} · ${gap.above.text} / ${gap.below.text}`}
            title={label}
        />
    );
}

interface EditorProps {
    view: ReadonlySignal<Viewport>;
    size: ReadonlySignal<Size>;
    inputRef?: RefCallback<HTMLTextAreaElement>;
    initialText?: string;
    onFinish: (event?: KeyboardEvent) => void;
}

/** Pin the inner edge of a branch, then keep a growing draft inside the viewport. */
function editorPosition(item: LayoutNode, {view, size}: EditorProps): JSX.CSSProperties {
    const area = visibleArea(view.value, size.value);
    const anchor = item.side === 'left' ? 1 : item.side === 'right' ? 0 : 0.5;
    const x = item.x + (anchor - 0.5) * item.width;
    const offset = (start: number, length: number, align: number) =>
        `clamp(${start + 8}px, ${-100 * align}%, calc(${start + length - 8}px - 100%))`;
    return {
        '--mindmap-edit-width': `${Math.max(1, area.width - 16)}px`,
        '--mindmap-edit-height': `${Math.max(1, area.height - 16)}px`,
        transform: `translate(${offset(area.x - x, area.width, anchor)}, ${offset(area.y - item.y, area.height, 0.5)})`,
    };
}

function TitleEditor({item, label, outline, ...editor}: EditorProps & {item: LayoutNode; label: string; outline: boolean}) {
    const {initialText, onFinish} = editor;
    const value = initialText ?? item.node.text;
    return (
        <div className={outline ? 'mindmap-outline-edit' : 'mindmap-edit-box'} style={outline ? undefined : editorPosition(item, editor)} data-text={outline ? value : initialText}>
            <textarea
                className="mindmap-editor"
                ref={editor.inputRef}
                aria-label={label}
                rows={1}
                defaultValue={value}
                onInput={({currentTarget}) => {
                    currentTarget.parentElement!.dataset.text = currentTarget.value;
                }}
                onBlur={() => onFinish()}
                onKeyDown={onFinish}
            />
        </div>
    );
}

interface NodeProps {
    toolbar?: ComponentChildren;
    activeTag: string | null;
    activePriority: MindmapPriorityFilter | null;
    onPreview?: PreviewDetail;
    referenceTarget?: MindmapNode;
    broken?: boolean;
    backlinkCount: number;
    item: LayoutNode;
    outline: boolean;
    grip: boolean;
    connect: boolean;
    filtering: boolean;
    themeStyle?: JSX.CSSProperties;
    hiddenCount: number;
    progress?: MindmapTaskProgress;
    branchSide?: MindmapSide;
    renderNode?: MindmapNode;
    domId: string;
    selected: boolean;
    cut: boolean;
    editor?: EditorProps;
    options: MindmapOptions;
    translate: Translate;
}

export function MindmapItem({toolbar, activeTag, activePriority, item, outline, grip, connect, filtering, themeStyle, hiddenCount, progress, branchSide, renderNode, domId, selected, cut, editor, options, translate, onPreview, referenceTarget, broken, backlinkCount}: NodeProps) {
    const editing = !!editor;
    const {node, depth, side, collapsed, color, x, y} = item;
    const expandable = !!(depth && (filtering ? item.children.length : node.children?.length));
    const toggle = !filtering && expandable && (options.showToggleButton ?? outline) && translate(collapsed ? 'expand' : 'collapse');
    const done = node.taskState === 'done';
    const referenceCount = node.references?.length ?? 0;
    const reference = broken ? translate('brokenReferences')
        : referenceTarget ? translate('jumpTo', [referenceTarget.text || referenceTarget.id])
            : referenceCount ? `${translate('references')} · ${referenceCount}` : undefined;
    const backlinks = backlinkCount ? translate('backlinkCount', [backlinkCount]) : undefined;
    const task = node.taskState && translate(done ? 'reopenTask' : 'completeTask');
    const priority = node.priority && translate(priorityKeys[node.priority]);
    const filterPriority = priority && translate(activePriority === node.priority ? 'clearPriorityFilter' : 'filterPriority');
    const hidden = hiddenCount ? translate('hiddenCount', [hiddenCount]) : undefined;
    const progressLabel = progress?.total ? translate('taskProgress', [progress.done, progress.total]) : undefined;
    const showTasks = (!filtering || depth > 0) && !editing && progress && progress.done < progress.total && translate('showBranchTasks');
    const description = [
        node.tags?.map(tag => tag.name).join(', '),
        node.note && translate('note'),
        node.link && translate('link'),
        reference,
        backlinks,
        node.bookmarked && translate('bookmarked'),
        node.taskState && translate(done ? 'taskDone' : 'taskTodo'),
        priority,
        progressLabel,
        hidden,
    ].filter(Boolean).join(' · ') || undefined;
    const add = !filtering && options.showAddButton !== false && !options.readonly && !node.readonly && !editing && translate('addChild');
    const handleSide = side ?? branchSide ?? nextSide(node.children ?? []);
    const content = renderNode ? options.nodeRender?.(renderNode, {depth, side, selected, collapsed}) : undefined;
    const style: JSX.CSSProperties = outline
        ? {'--mindmap-depth': depth, '--mindmap-color': color}
        : {...themeStyle, left: x, top: y, '--mindmap-color': color};
    return (
        <div
            className={classes(outline ? 'mindmap-outline-item' : 'mindmap-node', node.className, {'is-selected': selected, 'is-cut': cut, 'is-editing': editing, 'is-readonly': options.readonly || node.readonly})}
            data-id={node.id}
            data-depth={depth}
            data-task={node.taskState}
            data-side={side}
            style={style}
            role="treeitem"
            id={domId}
            aria-labelledby={editing ? undefined : `${domId}-label`}
            aria-level={depth + 1}
            aria-selected={selected}
            aria-expanded={expandable ? !collapsed : undefined}
            aria-description={description}
        >
            {task && (
                <button
                    type="button"
                    className="mindmap-task"
                    role="checkbox"
                    tabIndex={-1}
                    disabled={options.readonly || node.readonly || editing}
                    aria-label={`${task} · ${node.text}`}
                    aria-checked={done}
                    title={options.readonly || node.readonly ? description : task}
                >
                    {done && '✓'}
                </button>
            )}
            {priority && (
                <button
                    type="button"
                    className="mindmap-priority"
                    data-priority={node.priority}
                    tabIndex={-1}
                    title={`${priority} · ${filterPriority}`}
                    aria-label={`${priority} · ${node.text}`}
                    aria-pressed={activePriority === node.priority}
                >
                    ⚑
                </button>
            )}
            <div className="mindmap-content" id={`${domId}-label`} inert={editing || undefined}>
                {content === undefined ? (
                    <>
                        <span className="mindmap-title">{node.text}</span>
                        {node.caption && <span className="mindmap-caption">{node.caption}</span>}
                    </>
                ) : <CustomContent content={content} />}
            </div>
            {!!node.tags?.length && (
                <span className="mindmap-tags">
                    {node.tags.map(tag => <TagChip key={tag.name} tag={tag} active={activeTag} translate={translate} />)}
                </span>
            )}
            {node.note && (
                <button
                    type="button"
                    className="mindmap-detail-icon mindmap-note"
                    tabIndex={-1}
                    aria-label={`${translate(options.readonly || node.readonly ? 'viewNote' : 'editNote')} · ${node.text}`}
                    onMouseEnter={event => onPreview?.(event.currentTarget, node, 'note')}
                    onMouseLeave={() => onPreview?.()}
                >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <path d="M3 1.75h10a1 1 0 0 1 1 1v7L9.5 14H3a1 1 0 0 1-1-1V2.75a1 1 0 0 1 1-1ZM9.5 14V9.5H14M5 5.25h6M5 8h2.5" />
                    </svg>
                </button>
            )}
            {node.link && (
                <a
                    className="mindmap-detail-icon mindmap-link"
                    href={node.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    draggable={false}
                    tabIndex={-1}
                    title={node.link}
                    aria-label={`${translate('openLink')} · ${node.text}`}
                >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <path d="m6 10 4-4M6 6 9.25 2.75a2.83 2.83 0 1 1 4 4L11 9M10 10l-3.25 3.25a2.83 2.83 0 1 1-4-4L5 7" />
                    </svg>
                </a>
            )}
            {reference && (
                <button
                    type="button"
                    className={classes('mindmap-detail-icon mindmap-reference', {'is-broken': broken})}
                    tabIndex={-1}
                    aria-label={`${reference} · ${node.text}`}
                    onMouseEnter={event => onPreview?.(event.currentTarget, node, 'references')}
                    onMouseLeave={() => onPreview?.()}
                >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <path d={broken ? 'M8 1.5 15 14H1L8 1.5ZM8 6v3m0 2.5v.1' : 'M2 3v5a3 3 0 0 0 3 3h9M10 7l4 4-4 4'} />
                    </svg>
                    {referenceCount > 1 && <span>{referenceCount}</span>}
                </button>
            )}
            {backlinks && (
                <button
                    type="button"
                    className="mindmap-detail-icon mindmap-backlinks"
                    tabIndex={-1}
                    aria-label={`${backlinks} · ${node.text}`}
                    onMouseEnter={event => onPreview?.(event.currentTarget, node, 'backlinks')}
                    onMouseLeave={() => onPreview?.()}
                >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <path d="M14 3v5a3 3 0 0 1-3 3H2M6 7l-4 4 4 4" />
                    </svg>
                    <span>{backlinkCount}</span>
                </button>
            )}
            {node.bookmarked && (
                <svg className="mindmap-bookmark" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M3 3a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 13 3v11.5L8 11l-5 3.5z" fill="currentColor" />
                </svg>
            )}
            {progress && progress.total > 0 && (
                <span className="mindmap-progress" title={progressLabel}>
                    <span role="progressbar" aria-label={progressLabel} aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done}>
                        {`${progress.done}/${progress.total}`}
                    </span>
                    <span className="mindmap-progress-track"><span style={{width: `${100 * progress.done / progress.total}%`}} /></span>
                    {showTasks && (
                        <button type="button" tabIndex={-1} title={showTasks} aria-label={`${showTasks} · ${node.text}`} />
                    )}
                </span>
            )}
            {editor && <TitleEditor {...editor} item={item} outline={outline} label={translate('title')} />}
            {grip && <span className="mindmap-outline-grip" title={translate('dragRow')} aria-hidden="true" data-mindmap-control="" />}
            {toggle && (
                <button
                    type="button"
                    className={outline ? 'mindmap-outline-toggle' : 'mindmap-toggle'}
                    tabIndex={-1}
                    aria-label={`${toggle} ${node.text}`}
                    aria-description={hidden}
                    title={hidden ? `${toggle} · ${hidden}` : toggle}
                    aria-expanded={!collapsed}
                >
                    {outline ? (
                        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
                    ) : collapsed ? `+${hiddenCount}` : <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8h8" /></svg>}
                </button>
            )}
            {outline && !!hiddenCount && <span className="mindmap-outline-count" aria-hidden="true">{`+${hiddenCount}`}</span>}
            {toolbar}
            {add && (
                <button
                    type="button"
                    className={outline ? 'mindmap-outline-add' : 'mindmap-add'}
                    data-side={outline ? undefined : handleSide}
                    tabIndex={-1}
                    aria-label={`${add} · ${node.text}`}
                    title={outline || options.draggable === false ? add : translate('addChildHint')}
                />
            )}
            {connect && (
                <button
                    type="button"
                    className="mindmap-reference-handle"
                    data-side={handleSide}
                    tabIndex={-1}
                    aria-label={`${translate('dragReference')} · ${node.text}`}
                    title={translate('dragReferenceHint')}
                >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <circle cx="4" cy="12" r="2" />
                        <path d="M4 10V7a3 3 0 0 1 3-3h7m-3-3 3 3-3 3" />
                    </svg>
                </button>
            )}
        </div>
    );
}
