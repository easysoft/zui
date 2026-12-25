import {CustomContent, classes} from '@zui/core';

import type {JSX} from 'preact';
import type {Translate} from '../i18n';
import type {LayoutNode} from '../layout';
import type {MindmapNode, MindmapOptions} from '../types';

interface NodeProps {
    item: LayoutNode;
    renderNode?: MindmapNode;
    domId: string;
    selected: boolean;
    editing: boolean;
    initialText?: string;
    options: MindmapOptions;
    translate: Translate;
    onFinish: (commit: boolean, returnFocus: boolean) => void;
}

export function MindmapItem({item, renderNode, domId, selected, editing, initialText, options, translate, onFinish}: NodeProps) {
    const {node, depth, side, collapsed, color, x, y} = item;
    const expandable = !!(depth && node.children?.length);
    const toggle = expandable && options.showToggleButton && translate(collapsed ? 'expand' : 'collapse');
    const content = !editing && renderNode ? options.nodeRender?.(renderNode, {depth, side, selected, collapsed}) : undefined;
    const style: JSX.CSSProperties = {left: x, top: y, '--mindmap-color': color};
    return (
        <div
            className={classes('mindmap-node', node.className, {'is-selected': selected, 'is-editing': editing, 'is-readonly': options.readonly || node.readonly})}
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
        >
            {editing ? (
                <input
                    className="mindmap-editor"
                    aria-label={translate('title')}
                    type="text"
                    defaultValue={initialText ?? node.text}
                    onBlur={() => onFinish(true, false)}
                    onKeyDown={(event) => {
                        if (!event.isComposing && event.keyCode !== 229 && (event.key === 'Enter' || event.key === 'Escape')) {
                            event.preventDefault();
                            event.stopPropagation();
                            onFinish(event.key === 'Enter', true);
                        }
                    }}
                />
            ) : (
                <div className="mindmap-content" id={`${domId}-label`}>
                    {content === undefined ? (
                        <>
                            <span className="mindmap-title">{node.text}</span>
                            {node.caption && <span className="mindmap-caption">{node.caption}</span>}
                        </>
                    ) : <CustomContent content={content} />}
                </div>
            )}
            {toggle && (
                <button type="button" className="mindmap-toggle" tabIndex={-1} aria-label={`${toggle} ${node.text}`} title={toggle} aria-expanded={!collapsed}>
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d={collapsed ? 'M4 8h8M8 4v8' : 'M4 8h8'} /></svg>
                </button>
            )}
        </div>
    );
}
