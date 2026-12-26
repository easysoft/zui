import {CustomContent, classes} from '@zui/core';
import {nextSide} from '../model';
import {visibleArea} from '../viewport';

import type {ReadonlySignal} from '@zui/core';
import type {JSX} from 'preact';
import type {Translate} from '../i18n';
import type {LayoutNode, SiblingGap, Size} from '../layout';
import type {Viewport} from '../viewport';
import type {MindmapNode, MindmapOptions, MindmapSide} from '../types';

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
    initialText?: string;
    onFinish: (event?: KeyboardEvent) => void;
}

/** Pin the inner edge of a branch, then keep a growing draft inside the viewport. */
function TitleEditor({item, label, view, size, initialText, onFinish}: EditorProps & {item: LayoutNode; label: string}) {
    const area = visibleArea(view.value, size.value);
    const anchor = item.side === 'left' ? 1 : item.side === 'right' ? 0 : 0.5;
    const x = item.x + (anchor - 0.5) * item.width;
    const offset = (start: number, length: number, align: number) =>
        `clamp(${start + 8}px, ${-100 * align}%, calc(${start + length - 8}px - 100%))`;
    const style: JSX.CSSProperties = {
        '--mindmap-edit-width': `${Math.max(1, area.width - 16)}px`,
        '--mindmap-edit-height': `${Math.max(1, area.height - 16)}px`,
        transform: `translate(${offset(area.x - x, area.width, anchor)}, ${offset(area.y - item.y, area.height, 0.5)})`,
    };
    return (
        <div className="mindmap-edit-box" style={style} data-text={initialText}>
            <textarea
                className="mindmap-editor"
                aria-label={label}
                rows={1}
                defaultValue={initialText ?? item.node.text}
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
    item: LayoutNode;
    themeStyle?: JSX.CSSProperties;
    hiddenCount: number;
    branchSide?: MindmapSide;
    renderNode?: MindmapNode;
    domId: string;
    selected: boolean;
    cut: boolean;
    editor?: EditorProps;
    options: MindmapOptions;
    translate: Translate;
}

export function MindmapItem({item, themeStyle, hiddenCount, branchSide, renderNode, domId, selected, cut, editor, options, translate}: NodeProps) {
    const editing = !!editor;
    const {node, depth, side, collapsed, color, x, y} = item;
    const expandable = !!(depth && node.children?.length);
    const toggle = expandable && options.showToggleButton && translate(collapsed ? 'expand' : 'collapse');
    const description = hiddenCount ? translate('hiddenCount', [hiddenCount]) : undefined;
    const add = options.showAddButton !== false && !options.readonly && !node.readonly && !editing && translate('addChild');
    const content = renderNode ? options.nodeRender?.(renderNode, {depth, side, selected, collapsed}) : undefined;
    const style: JSX.CSSProperties = {...themeStyle, left: x, top: y, '--mindmap-color': color};
    return (
        <div
            className={classes('mindmap-node', node.className, {'is-selected': selected, 'is-cut': cut, 'is-editing': editing, 'is-readonly': options.readonly || node.readonly})}
            data-id={node.id}
            data-depth={depth}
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
            <div className="mindmap-content" id={`${domId}-label`} inert={editing || undefined}>
                {content === undefined ? (
                    <>
                        <span className="mindmap-title">{node.text}</span>
                        {node.caption && <span className="mindmap-caption">{node.caption}</span>}
                    </>
                ) : <CustomContent content={content} />}
            </div>
            {editor && <TitleEditor {...editor} item={item} label={translate('title')} />}
            {toggle && (
                <button
                    type="button"
                    className="mindmap-toggle"
                    tabIndex={-1}
                    aria-label={`${toggle} ${node.text}`}
                    aria-description={description}
                    title={description ? `${toggle} · ${description}` : toggle}
                    aria-expanded={!collapsed}
                >
                    {collapsed ? `+${hiddenCount}` : <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8h8" /></svg>}
                </button>
            )}
            {add && (
                <button
                    type="button"
                    className="mindmap-add"
                    data-side={side ?? branchSide ?? nextSide(node.children ?? [])}
                    tabIndex={-1}
                    aria-label={`${add} · ${node.text}`}
                    title={options.draggable === false ? add : translate('addChildHint')}
                />
            )}
        </div>
    );
}
