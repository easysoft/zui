import {store} from '@zui/store';
import {Component, createRef} from 'preact';
import {listenForDragCancel} from './drag';

import type {JSX} from 'preact';
import type {Translate} from '../i18n';

interface OutlineResizeProps {
    controls: string;
    translate: Translate;
}

function bounds(panel: HTMLElement) {
    const style = getComputedStyle(panel);
    const max = Math.max(0, panel.parentElement!.clientWidth - (parseFloat(style.marginLeft) || 0) - (parseFloat(style.marginRight) || 0));
    const min = Math.min(220, max);
    const width = panel.offsetWidth;
    const clamp = (value: number) => Math.max(min, Math.min(max, Math.round(value)));
    return {min, max, width, clamp};
}

export class OutlineResize extends Component<OutlineResizeProps> {
    private _handle = createRef<HTMLDivElement>();
    private _key = '';
    private _drag?: {id: number; move: (x: number) => void; end: (commit: boolean) => void};

    componentDidMount() {
        const panel = this._handle.current!.parentElement!;
        const root = panel.parentElement!;
        this._key = `MINDMAP:${root.id || root.parentElement?.id || 'default'}:outlineWidth`;
        const width = store.get<number>(this._key);
        if (width && Number.isFinite(width) && width > 0) {
            // CSS limits the visible width without overwriting the preference on smaller screens.
            panel.style.width = `${width}px`;
        }
        this.sync();
    }

    componentWillUnmount() {
        this._cancel();
    }

    sync() {
        const handle = this._handle.current!;
        const {min, max, width} = bounds(handle.parentElement!);
        handle.setAttribute('aria-valuemin', String(min));
        handle.setAttribute('aria-valuemax', String(max));
        handle.setAttribute('aria-valuenow', String(width));
    }

    private _start = (event: JSX.TargetedPointerEvent<HTMLDivElement>) => {
        if (event.button !== 0 || !event.isPrimary || this._drag) {
            return;
        }
        event.preventDefault();
        const handle = event.currentTarget;
        const panel = handle.parentElement!;
        const {width, clamp} = bounds(panel);
        const previous = panel.style.width;
        const {pointerId, clientX} = event;
        handle.setPointerCapture(pointerId);
        const unbind = listenForDragCancel(this._cancel);
        let next = width;
        this._drag = {
            id: pointerId,
            move: (x) => {
                next = clamp(width + clientX - x);
                panel.style.width = `${next}px`;
            },
            end: (commit) => {
                this._drag = undefined;
                unbind();
                if (handle.hasPointerCapture(pointerId)) {
                    handle.releasePointerCapture(pointerId);
                }
                if (commit && next !== width) {
                    store.set(this._key, next);
                } else {
                    panel.style.width = previous;
                }
            },
        };
    };

    private _cancel = () => this._drag?.end(false);

    private _pointer = (event: PointerEvent) => {
        const drag = this._drag;
        if (!drag || drag.id !== event.pointerId) {
            return;
        }
        if (event.type === 'pointermove' || event.type === 'pointerup') {
            drag.move(event.clientX);
        }
        if (event.type !== 'pointermove') {
            drag.end(event.type === 'pointerup');
        }
    };

    private _reset = () => {
        this._handle.current!.parentElement!.style.removeProperty('width');
        store.remove(this._key);
    };

    private _onKeyDown = (event: JSX.TargetedKeyboardEvent<HTMLDivElement>) => {
        if (this._drag) {
            return;
        }
        const panel = event.currentTarget.parentElement!;
        const {min, max, width, clamp} = bounds(panel);
        const sizes: Record<string, number> = {ArrowLeft: width + 16, ArrowRight: width - 16, Home: min, End: max};
        if (event.key === 'Enter') {
            this._reset();
        } else if (event.key in sizes) {
            const next = clamp(sizes[event.key]);
            if (next !== width) {
                panel.style.width = `${next}px`;
                store.set(this._key, next);
            }
        } else {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
    };

    render({controls, translate}: OutlineResizeProps) {
        return (
            <div
                ref={this._handle}
                className="mindmap-outline-resize"
                role="separator"
                aria-label={translate('resizeList')}
                aria-controls={controls}
                aria-orientation="vertical"
                title={translate('resizeListHint')}
                tabIndex={0}
                onPointerDown={this._start}
                onPointerMove={this._pointer}
                onPointerUp={this._pointer}
                onPointerCancel={this._pointer}
                onLostPointerCapture={this._pointer}
                onDblClick={this._reset}
                onKeyDown={this._onKeyDown}
            />
        );
    }
}
