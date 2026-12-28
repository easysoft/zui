import {Component, createRef} from 'preact';

import type {JSX} from 'preact';
import type {Translate} from '../i18n';

interface SplitHandleProps {
    controls: string;
    translate: Translate;
}

/** Keep the two ratios on the mind map so changing views doesn't reset them or rerender the tree while dragging. */
function pane(handle: HTMLDivElement) {
    const parent = handle.parentElement!;
    const list = handle.previousElementSibling as HTMLElement;
    const stacked = list.offsetWidth === parent.clientWidth;
    const total = stacked ? parent.clientHeight : parent.clientWidth;
    const size = stacked ? list.offsetTop + list.offsetHeight : list.offsetWidth;
    const property = stacked ? '--mindmap-split-height' : '--mindmap-split-width';
    const min = stacked ? total * 0.2 : 180;
    const reserved = parseFloat(getComputedStyle(handle.nextElementSibling!).right) || 0;
    const max = stacked ? Math.max(total * 0.34, total - 240) : total - reserved - 340;
    const set = (pixels: number) => {
        const value = Math.max(min, Math.min(max, pixels));
        parent.style.setProperty(property, `${value / total * 100}%`);
    };
    return {parent, stacked, total, size, property, min, max, reserved, set};
}

export class SplitHandle extends Component<SplitHandleProps> {
    private _handle = createRef<HTMLDivElement>();
    private _drag?: {id: number; move: (event: PointerEvent) => void; cancel: () => void};

    componentDidMount() {
        this.sync();
    }

    /** The map's ResizeObserver also covers container resizes, including changes of orientation. */
    sync() {
        const handle = this._handle.current!;
        const {stacked, total, size, min, max, reserved} = pane(handle);
        if (!total) {
            return;
        }
        handle.setAttribute('aria-orientation', stacked ? 'horizontal' : 'vertical');
        handle.setAttribute('aria-valuemin', String(Math.round(min / total * 100)));
        handle.setAttribute('aria-valuemax', String(Math.round(max / total * 100)));
        handle.setAttribute('aria-valuenow', String(Math.round(size / total * 100)));
        handle.toggleAttribute('data-compact', !stacked && total - size - reserved <= 660);
    }

    private _start = (event: JSX.TargetedPointerEvent<HTMLDivElement>) => {
        if (event.button !== 0 || !event.isPrimary || this._drag) {
            return;
        }
        const handle = event.currentTarget;
        const {parent, stacked, property, size, set} = pane(handle);
        const previous = parent.style.getPropertyValue(property);
        const axis = stacked ? 'clientY' : 'clientX';
        const start = event[axis];
        handle.setPointerCapture(event.pointerId);
        this._drag = {
            id: event.pointerId,
            move: e => set(size + e[axis] - start),
            cancel: () => parent.style.setProperty(property, previous),
        };
    };

    private _end = (event: JSX.TargetedPointerEvent<HTMLDivElement>) => {
        if (event.pointerId === this._drag?.id) {
            if (event.type === 'pointercancel') {
                this._drag.cancel();
            }
            this._drag = undefined;
        }
    };

    private _key = (event: JSX.TargetedKeyboardEvent<HTMLDivElement>) => {
        const {parent, stacked, total, property, min, max, size, set} = pane(event.currentTarget);
        const step = total * 0.02;
        if (event.key === (stacked ? 'ArrowUp' : 'ArrowLeft')) {
            set(size - step);
        } else if (event.key === (stacked ? 'ArrowDown' : 'ArrowRight')) {
            set(size + step);
        } else if (event.key === 'Home' || event.key === 'End') {
            set(event.key === 'Home' ? min : max);
        } else if (event.key === 'Enter') {
            parent.style.removeProperty(property);
        } else {
            return;
        }
        event.preventDefault();
    };

    render({controls, translate}: SplitHandleProps) {
        return (
            <div
                ref={this._handle}
                className="mindmap-divider"
                role="separator"
                aria-controls={controls}
                aria-label={translate('resizeList')}
                title={translate('resizeHint')}
                tabIndex={0}
                onKeyDown={this._key}
                onPointerDown={this._start}
                onPointerMove={(e) => {
                    if (e.pointerId === this._drag?.id) {
                        this._drag.move(e);
                    }
                }}
                onPointerUp={this._end}
                onPointerCancel={this._end}
                onLostPointerCapture={this._end}
                onDblClick={(e) => {
                    const {parent, property} = pane(e.currentTarget);
                    parent.style.removeProperty(property);
                }}
            />
        );
    }
}
