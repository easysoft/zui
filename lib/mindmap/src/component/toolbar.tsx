import {shortcutLabel} from './keyboard';

import type {RefObject} from 'preact';
import type {MindmapNode, MindmapOptions} from '../types';
import type {ReadonlySignal} from '@zui/core';
import type {Translate} from '../i18n';
import type {Viewport} from '../viewport';
import type {SearchResults} from './search';

type ViewAction = 'viewBack' | 'viewForward';

interface NavigationProps {
    path?: MindmapNode[];
    history: ReadonlySignal<Record<ViewAction, readonly unknown[]>>;
    hotkeys: MindmapOptions['hotkeys'];
    translate: Translate;
    onNavigate: (action: ViewAction) => void;
    onJump: (node: MindmapNode) => void;
}

function revealCurrentBranch(list: HTMLOListElement | null) {
    if (list) {
        list.scrollLeft = list.scrollWidth;
    }
}

function BranchPath({path, onJump, current}: {path: MindmapNode[]; onJump: NavigationProps['onJump']; current?: boolean}) {
    return (
        <ol className="breadcrumb mindmap-path" key={path.at(-1)?.id} ref={revealCurrentBranch}>
            {path.map((node, index) => {
                const name = node.text.trim() || node.id;
                return current && index === path.length - 1 ? (
                    <li key={node.id} aria-current="location"><span title={name}>{name}</span></li>
                ) : (
                    <li key={node.id}><button type="button" title={name} onClick={() => onJump(node)}>{name}</button></li>
                );
            })}
        </ol>
    );
}

export const outlinePathHeight = 32;

export function OutlinePath({ancestors, translate, onJump}: {ancestors: ReadonlySignal<MindmapNode[]>; translate: Translate; onJump: NavigationProps['onJump']}) {
    const path = ancestors.value;
    return path.length ? (
        <nav className="mindmap-outline-path" aria-label={translate('outlinePath')} style={{height: outlinePathHeight}}>
            <BranchPath path={path} onJump={onJump} />
        </nav>
    ) : null;
}

export function Navigation({path, history, hotkeys, translate, onNavigate, onJump}: NavigationProps) {
    const stacks = history.value;
    const hasHistory = !!(stacks.viewBack.length || stacks.viewForward.length);
    if (!hasHistory && !path) {
        return null;
    }
    return (
        <div className="mindmap-navigation">
            {hasHistory && (
                <div className="mindmap-view-history" role="group" aria-label={translate('viewHistory')}>
                    {(['viewBack', 'viewForward'] as const).map((action) => {
                        const name = translate(action);
                        const key = shortcutLabel(hotkeys, action);
                        return (
                            <button
                                key={action}
                                type="button"
                                aria-label={name}
                                title={key ? `${name} · ${key}` : name}
                                disabled={!stacks[action].length}
                                onClick={() => onNavigate(action)}
                            >
                                <svg viewBox="0 0 16 16" aria-hidden="true">
                                    <path transform={action === 'viewForward' ? 'translate(16 0) scale(-1 1)' : undefined} d="M7 3 2 8l5 5M2 8h12" />
                                </svg>
                            </button>
                        );
                    })}
                </div>
            )}
            {path && (
                <nav aria-label={translate('focusPath')}>
                    <BranchPath path={path} onJump={onJump} current />
                </nav>
            )}
        </div>
    );
}

interface ActionsProps {
    forwardRef: RefObject<HTMLDivElement>;
    outlineId?: string;
    onToggleOutline: () => void;
    translate: Translate;
    hotkeys: MindmapOptions['hotkeys'];
    search: ReadonlySignal<SearchResults | null>;
    onSearch: () => void;
    canUndo: boolean;
    canRedo: boolean;
    onHistory: (action: 'undo' | 'redo') => void;
    fullscreen: ReadonlySignal<boolean>;
    onFullscreen: () => void;
    onMenu: (button: HTMLButtonElement) => void;
}

export function Actions({forwardRef, outlineId, onToggleOutline, translate, hotkeys, search, onSearch, canUndo, canRedo, onHistory, fullscreen, onFullscreen, onMenu}: ActionsProps) {
    const active = fullscreen.value;
    const toggle = translate(active ? 'exitFullscreen' : 'enterFullscreen');
    const menu = translate('actions');
    const find = translate('search');
    const findKey = shortcutLabel(hotkeys, 'search');
    return (
        <div ref={forwardRef} className="mindmap-action-bar">
            <button
                type="button"
                className="mindmap-list-toggle"
                aria-label={translate('list')}
                title={translate('list')}
                aria-expanded={!!outlineId}
                aria-controls={outlineId}
                onClick={onToggleOutline}
            >
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h1m3 0h8M2 8h1m3 0h8M2 13h1m3 0h8" /></svg>
                <span>{translate('list')}</span>
            </button>
            <div className="mindmap-actions" role="group" aria-label={translate('tools')}>
                <button type="button" aria-label={find} title={findKey ? `${find} · ${findKey}` : find} aria-expanded={!!search.value} onClick={onSearch}>
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <circle cx="6.5" cy="6.5" r="4.75" />
                        <path d="m10 10 4 4" />
                    </svg>
                </button>
                {(['undo', 'redo'] as const).map((action) => {
                    const name = translate(action);
                    const key = shortcutLabel(hotkeys, action);
                    return (
                        <button
                            key={action}
                            type="button"
                            aria-label={name}
                            title={key ? `${name} · ${key}` : name}
                            disabled={action === 'undo' ? !canUndo : !canRedo}
                            onClick={() => onHistory(action)}
                        >
                            <svg viewBox="0 0 16 16" aria-hidden="true">
                                <path transform={action === 'redo' ? 'translate(16 0) scale(-1 1)' : undefined} d="M5.5 2.5 2 6l3.5 3.5M2 6h7a5 5 0 0 1 5 5v2" />
                            </svg>
                        </button>
                    );
                })}
                <button type="button" aria-label={toggle} title={toggle} aria-pressed={active} onClick={onFullscreen}>
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <path d={active ? 'M2 5.5h3.5V2m5 0v3.5H14m0 5h-3.5V14m-5 0v-3.5H2' : 'M2 5.5V2h3.5m5 0H14v3.5m0 5V14h-3.5m-5 0H2v-3.5'} />
                    </svg>
                </button>
                <button type="button" aria-label={menu} title={menu} aria-haspopup="menu" aria-expanded="false" onClick={event => onMenu(event.currentTarget)}>
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3.5h12M2 8h12M2 12.5h12" /></svg>
                </button>
            </div>
        </div>
    );
}

interface SelectionButtonProps {
    count: number;
    preview: ReadonlySignal<number | null>;
    translate: Translate;
    onOpen: (button: HTMLButtonElement) => void;
}

export function SelectionButton({count, preview, translate, onOpen}: SelectionButtonProps) {
    const selected = preview.value ?? count;
    return selected > 1 ? (
        <button
            type="button"
            className="mindmap-selection"
            aria-haspopup="menu"
            aria-expanded="false"
            onClick={event => onOpen(event.currentTarget)}
        >
            {translate('selectedCount', [selected])}
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 10l4-4 4 4" /></svg>
        </button>
    ) : null;
}

interface TaskFilterBarProps {
    translate: Translate;
    hotkeys: MindmapOptions['hotkeys'];
    label: string;
    exit: string;
    disabled: boolean;
    onStep?: (action: 'prevTask' | 'nextTask') => void;
    onExit: () => void;
}

export function TaskFilterBar({translate, hotkeys, label, exit, disabled, onStep, onExit}: TaskFilterBarProps) {
    return (
        <div className="mindmap-task-filter">
            {onStep && (['prevTask', 'nextTask'] as const).map((action) => {
                const name = translate(action);
                const key = shortcutLabel(hotkeys, action);
                return (
                    <button
                        key={action}
                        className="mindmap-task-step"
                        type="button"
                        aria-label={name}
                        title={key ? `${name} · ${key}` : name}
                        disabled={disabled}
                        onClick={() => onStep(action)}
                    >
                        <svg aria-hidden="true" viewBox="0 0 16 16"><path d={action === 'prevTask' ? 'm3 10 5-5 5 5' : 'm3 6 5 5 5-5'} /></svg>
                    </button>
                );
            })}
            <button type="button" className="mindmap-focus" aria-label={`${label} · ${exit}`} title={exit} onClick={onExit}>
                <span>{label}</span>
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m4 4 8 8M4 12l8-8" /></svg>
            </button>
        </div>
    );
}

interface ZoomButtonProps {
    view: ReadonlySignal<Viewport>;
    min: number;
    max: number;
    translate: Translate;
    onZoom: (value: number) => void;
    onZoomIn: () => void;
    onZoomOut: () => void;
}

interface ToolbarProps extends ZoomButtonProps {
    filtered: boolean;
    onMenu: (button: HTMLButtonElement) => void;
    onFilter?: (button: HTMLButtonElement) => void;
}

export function Toolbar({filtered, onMenu, onFilter, ...zoom}: ToolbarProps) {
    const {translate} = zoom;
    const menu = translate('more');
    return (
        <div className="mindmap-toolbar" role="group" aria-label={translate('zoom')}>
            <ZoomButtons {...zoom} />
            {onFilter && (
                <button type="button" aria-label={translate('filterTasks')} title={translate('filterTasks')} aria-haspopup="menu" aria-expanded="false" aria-pressed={filtered} onClick={event => onFilter(event.currentTarget)}>
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h12L9.5 8.5V13l-3 1V8.5z" stroke-linejoin="round" /></svg>
                </button>
            )}
            <button type="button" aria-label={menu} title={menu} aria-haspopup="menu" aria-expanded="false" onClick={event => onMenu(event.currentTarget)}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h.01M8 8h.01M13 8h.01" stroke-width="2.6" /></svg>
            </button>
        </div>
    );
}

function ZoomButtons({view, min, max, translate, onZoom, onZoomIn, onZoomOut}: ZoomButtonProps) {
    const {zoom} = view.value;
    const percent = `${Math.round(zoom * 100)}%`;
    return (
        <>
            <button type="button" aria-label={translate('zoomOut')} title={translate('zoomOut')} disabled={zoom <= min} onClick={onZoomOut}>
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M3 8h10" /></svg>
            </button>
            <button className="mindmap-percent" type="button" aria-label={translate('reset')} aria-description={percent} title={translate('reset')} onClick={() => onZoom(1)}>
                {percent}
            </button>
            <button type="button" aria-label={translate('zoomIn')} title={translate('zoomIn')} disabled={zoom >= max} onClick={onZoomIn}>
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M3 8h10M8 3v10" /></svg>
            </button>
        </>
    );
}
