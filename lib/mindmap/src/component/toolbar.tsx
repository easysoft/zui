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

interface ToolbarProps {
    view: ReadonlySignal<Viewport>;
    min: number;
    max: number;
    translate: Translate;
    onZoom: (value: number) => void;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onCenter: () => void;
    onFit: () => void;
    onLevels: (button: HTMLButtonElement) => void;
}

export function Toolbar({view, min, max, translate, onZoom, onZoomIn, onZoomOut, onCenter, onFit, onLevels}: ToolbarProps) {
    const {zoom} = view.value;
    const percent = Math.round(zoom * 100);
    return (
        <div className="mindmap-toolbar" role="group" aria-label={translate('zoom')}>
            <button type="button" aria-label={translate('zoomOut')} title={translate('zoomOut')} disabled={zoom <= min} onClick={onZoomOut}>
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M3 8h10" /></svg>
            </button>
            <input
                type="range"
                aria-label={translate('zoom')}
                aria-valuetext={`${percent}%`}
                min={Math.min(min * 100, percent)}
                max={max * 100}
                step="1"
                value={percent}
                onInput={event => onZoom(event.currentTarget.valueAsNumber / 100)}
            />
            <button type="button" aria-label={translate('zoomIn')} title={translate('zoomIn')} disabled={zoom >= max} onClick={onZoomIn}>
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M3 8h10M8 3v10" /></svg>
            </button>
            <button className="mindmap-percent" type="button" aria-label={translate('reset')} title={translate('reset')} onClick={() => onZoom(1)}>
                {percent}
                %
            </button>
            <button type="button" aria-label={translate('center')} title={translate('center')} onClick={onCenter}>
                <svg aria-hidden="true" viewBox="0 0 16 16">
                    <circle cx="8" cy="8" r="5" />
                    <path d="M8 1v3m0 8v3M1 8h3m8 0h3" />
                    <circle cx="8" cy="8" r="1" />
                </svg>
            </button>
            <button type="button" aria-label={translate('fit')} title={translate('fit')} onClick={onFit}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4m4 0h4v4m0 4v4h-4m-4 0H2v-4" /></svg>
            </button>
            <button type="button" aria-label={translate('levels')} title={translate('levels')} aria-haspopup="menu" aria-expanded="false" onClick={event => onLevels(event.currentTarget)}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m8 1 6 3-6 3-6-3zM2 8l6 3 6-3M2 12l6 3 6-3" /></svg>
            </button>
        </div>
    );
}
