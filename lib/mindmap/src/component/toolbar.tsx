import {Segmented} from '@zui/segmented/react';
import {shortcutLabel} from './keyboard';

import type {RefObject} from 'preact';
import type {MindmapOptions, MindmapView} from '../types';
import type {ReadonlySignal} from '@zui/core';
import type {Translate} from '../i18n';
import type {Viewport} from '../viewport';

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
                {label}
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m4 4 8 8M4 12l8-8" /></svg>
            </button>
        </div>
    );
}

interface ViewSwitchProps {
    view: MindmapView;
    forwardRef: RefObject<HTMLDivElement>;
    translate: Translate;
    animation: boolean;
    onChange: (view: MindmapView, keyboard: boolean) => void;
}

export function ViewSwitch({view, forwardRef, translate, animation, onChange}: ViewSwitchProps) {
    // WebKit can drop :focus-visible when an arrow key selects the other radio.
    let keyboard = false;
    return (
        <Segmented
            className="mindmap-view-switch"
            shape="round"
            forwardRef={forwardRef}
            attrs={{
                'aria-label': translate('switchView'),
                onKeyDown: () => {keyboard = true;},
                onPointerDown: () => {keyboard = false;},
            }}
            form=""
            value={view}
            animation={animation}
            items={[
                {
                    value: 'map', text: translate('map'), title: translate('switchMap'),
                    icon: <svg viewBox="0 0 16 16"><path d="M2 6h4v4H2zM6 8h3M9 3v10M9 3h5M9 8h5M9 13h5" /></svg>,
                },
                {
                    value: 'outline', text: translate('list'), title: translate('switchOutline'),
                    icon: <svg viewBox="0 0 16 16"><path d="M2 3h1m3 0h8M2 8h1m3 0h8M2 13h1m3 0h8" /></svg>,
                },
            ]}
            onChange={value => onChange(value as MindmapView, keyboard)}
        />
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
    outline: boolean;
    minimap: boolean;
    filtered: boolean;
    onToggleMinimap: () => void;
    onMenu: (button: HTMLButtonElement) => void;
    onFilter?: (button: HTMLButtonElement) => void;
}

export function Toolbar({outline, minimap, filtered, onToggleMinimap, onMenu, onFilter, ...zoom}: ToolbarProps) {
    const {translate} = zoom;
    const menu = translate(outline ? 'levels' : 'more');
    const toggle = translate(minimap ? 'hideMinimap' : 'showMinimap');
    return (
        <div className="mindmap-toolbar" role="group" aria-label={translate(outline ? 'outline' : 'zoom')}>
            {!outline && <ZoomButtons {...zoom} />}
            {onFilter && (
                <button type="button" aria-label={translate('filterTasks')} title={translate('filterTasks')} aria-haspopup="menu" aria-expanded="false" aria-pressed={filtered} onClick={event => onFilter(event.currentTarget)}>
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h12L9.5 8.5V13l-3 1V8.5z" stroke-linejoin="round" /></svg>
                </button>
            )}
            {!outline && (
                <button type="button" aria-label={toggle} title={toggle} aria-pressed={minimap} onClick={onToggleMinimap}>
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
                        <rect x="4" y="7" width="5.5" height="4" rx=".5" stroke="none" fill="currentColor" />
                    </svg>
                </button>
            )}
            {(!outline || !filtered) && (
                <button type="button" aria-label={menu} title={menu} aria-haspopup="menu" aria-expanded="false" onClick={event => onMenu(event.currentTarget)}>
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        {outline
                            ? <path d="m8 1 6 3-6 3-6-3zM2 8l6 3 6-3M2 12l6 3 6-3" />
                            : <path d="M3 8h.01M8 8h.01M13 8h.01" stroke-width="2.6" />}
                    </svg>
                </button>
            )}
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
