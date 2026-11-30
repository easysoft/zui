import {Component, parseSize} from '@zui/core';
import type {ComponentOptions, Selector} from '@zui/core';

export interface AutoScrollContainerOptions {
    edgeSize?: number | `${number}px` | `${number}%`;
    speed?: number;
    direction?: 'vert' | 'horz' | 'all';
    alwaysShowHints?: boolean;
}

const HOVER_DELAY = 1000;
const MAX_SPEED = 480; // CSS pixels per second at the outer edge
const RESPONSE_TIME = 120; // 95% of the target velocity after three time constants

/** At offset zero the physical scroll origin depends on writing direction and flex flow. */
function hasNegativeRange(style: CSSStyleDeclaration, horizontal: boolean) {
    const {writingMode, direction, display, flexDirection, flexWrap} = style;
    const verticalText = /^(vertical|sideways)/.test(writingMode);
    const inline = horizontal !== verticalText;
    let reversed = inline ? (direction === 'rtl') !== (writingMode === 'sideways-lr') : writingMode.endsWith('-rl');
    if (display.includes('flex')) {
        const main = inline === flexDirection.startsWith('row');
        if (main ? flexDirection.endsWith('reverse') : flexWrap === 'wrap-reverse') {
            reversed = !reversed;
        }
    }
    return reversed;
}

function edgeStrength(position: number, size: number, edge: number) {
    edge = Math.min(edge, size / 2);
    if (position < edge) {
        return position / edge - 1;
    }
    if (size - position < edge) {
        return 1 - (size - position) / edge;
    }
    return 0;
}

function createHints(doc: Document) {
    const hints = doc.createElement('span');
    hints.className = 'auto-scroll-hints';
    hints.setAttribute('aria-hidden', 'true');
    for (const edge of ['left', 'right', 'top', 'bottom']) {
        hints.appendChild(doc.createElement('span')).className = `is-${edge}`;
    }
    return hints;
}

class HoverAxis {
    readyAt = Infinity;
    private _target = 0;
    private _velocity = 0;
    private _remainder = 0;
    private _boundary?: {position: number; range: number};

    constructor(private _start: 'left' | 'top', private _end: 'right' | 'bottom') {}

    get edge() {
        if (!Number.isFinite(this.readyAt)) {
            return '';
        }
        return this._target < 0 ? this._start : this._end;
    }

    private _offsetFromStart(position: number, range: number, element: HTMLElement) {
        const negative = position < 0 || (position === 0 && hasNegativeRange(getComputedStyle(element), this._start === 'left'));
        return negative ? position + range : position;
    }

    availableEdges(position: number, range: number, element: HTMLElement) {
        if (range <= 0) {
            return '';
        }
        const offset = this._offsetFromStart(position, range, element);
        // The scroll range is rounded to CSS pixels but the current offset can be fractional.
        const tolerance = Math.min(1, range / 2);
        if (offset < tolerance) {
            return this._end;
        }
        if (offset > range - tolerance) {
            return this._start;
        }
        return `${this._start} ${this._end}`;
    }

    reset() {
        this.readyAt = Infinity;
        this._target = 0;
        this._velocity = 0;
        this._remainder = 0;
        this._boundary = undefined;
    }

    aim(target: number, now: number, position: number, range: number, element: HTMLElement) {
        if (target) {
            const offset = this._offsetFromStart(position, range, element);
            if (target < 0 ? offset <= 0 : offset >= range) {
                target = 0;
            }
        }
        const boundary = this._boundary;
        if (Math.sign(target) !== Math.sign(this._target) || (boundary && (position !== boundary.position || range !== boundary.range))) {
            this.reset();
            if (target) {
                this.readyAt = now + HOVER_DELAY;
            }
        }
        this._target = target;
    }

    stopAt(position: number, range: number) {
        this._boundary = {position, range};
        this.readyAt = Infinity;
    }

    step(previous: number, now: number) {
        const elapsed = now - Math.max(previous, this.readyAt);
        if (elapsed <= 0) {
            return 0;
        }
        // Integrate the easing curve over this frame, retaining subpixel travel for slow speeds.
        const gain = -Math.expm1(-elapsed / RESPONSE_TIME);
        const change = (this._target - this._velocity) * gain;
        this._velocity += change;
        this._remainder += (this._target * elapsed - change * RESPONSE_TIME) / 1000;
        const pixels = Math.trunc(this._remainder);
        this._remainder -= pixels;
        return pixels;
    }
}

export class AutoScrollContainer extends Component<AutoScrollContainerOptions> {
    static NAME = 'AutoScrollContainer';
    static DEFAULT = {edgeSize: '40px', speed: 1, direction: 'all', alwaysShowHints: false} as const;

    private _horizontal = new HoverAxis('left', 'right');
    private _vertical = new HoverAxis('top', 'bottom');
    private _point?: {x: number; y: number};
    private _edge!: ReturnType<typeof parseSize>;
    private _frame?: number;
    private _timer?: number;
    private _wakeAt = Infinity;
    private _events = new AbortController();
    private _addedTabIndex: boolean;
    private _edges = '';
    private _hints?: HTMLSpanElement;
    private _unwatchHints?: () => void;

    constructor(selector: Selector, options?: Partial<ComponentOptions<AutoScrollContainerOptions>>) {
        super(selector, options);
        const {element} = this;
        this._addedTabIndex = !element.hasAttribute('tabindex');
        if (this._addedTabIndex) {
            element.tabIndex = 0;
        }
        const listener = {signal: this._events.signal};
        element.addEventListener('pointerenter', this._onPointer, listener);
        element.addEventListener('pointermove', this._onPointer, listener);
        element.addEventListener('pointerup', this._onPointer, listener);
        element.addEventListener('pointerleave', this._stop, listener);
        element.addEventListener('pointercancel', this._stop, listener);
        element.addEventListener('pointerdown', this._stop, listener);
        element.addEventListener('scroll', this._onGeometryChange, listener);
        window.addEventListener('blur', this._stop, listener);
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this._stop();
            }
        }, listener);
        this._syncHintOptions();
    }

    setOptions(options?: Partial<ComponentOptions<AutoScrollContainerOptions>>, reset?: boolean) {
        const updated = super.setOptions(options, reset);
        this._edge = parseSize(updated.edgeSize ?? AutoScrollContainer.DEFAULT.edgeSize);
        const [size, unit = 'px'] = this._edge;
        this.element.style.setProperty('--auto-scroll-edge-size', `${size}${unit}`);
        // The base constructor also sets options, before the hover axes have been initialized.
        this._syncHintOptions?.();
        return updated;
    }

    private _syncHintOptions = () => {
        if (this.destroyed) {
            return;
        }
        const [size] = this._edge;
        if (this.options.alwaysShowHints && size > 0 && Number.isFinite(size)) {
            this._unwatchHints ??= this._watchContentSize();
        } else if (this._unwatchHints) {
            this._unwatchHints();
            this._unwatchHints = undefined;
        }
        this._update();
    };

    private _onGeometryChange = () => {
        if (this._frame === undefined && (this._point || this._unwatchHints)) {
            this._update();
        }
    };

    private _watchContentSize() {
        const {element} = this;
        const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(this._onGeometryChange);
        if (!resize) {
            window.addEventListener('resize', this._onGeometryChange);
        }
        element.addEventListener('load', this._onGeometryChange, true);
        const observeChild = (node: Node) => {
            if (node.nodeType === Node.ELEMENT_NODE && node !== this._hints) {
                resize?.observe(node as Element);
            }
        };
        resize?.observe(element);
        element.childNodes.forEach(observeChild);
        const mutations = new MutationObserver((records) => {
            const onlyHintsChanged = records.every(({target, attributeName}) => (
                this._hints?.contains(target) || (target === element && attributeName === 'data-auto-scroll-edges')
            ));
            if (onlyHintsChanged) {
                return;
            }
            for (const record of records) {
                if (record.target === element && record.type === 'childList') {
                    record.removedNodes.forEach((node) => {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            resize?.unobserve(node as Element);
                        }
                    });
                    record.addedNodes.forEach(observeChild);
                }
            }
            this._onGeometryChange();
        });
        mutations.observe(element, {childList: true, subtree: true, characterData: true, attributes: true});
        return () => {
            resize?.disconnect();
            mutations.disconnect();
            if (!resize) {
                window.removeEventListener('resize', this._onGeometryChange);
            }
            element.removeEventListener('load', this._onGeometryChange, true);
        };
    }

    private _onPointer = (event: PointerEvent) => {
        if (event.pointerType === 'mouse' && !event.buttons) {
            this._point = {x: event.clientX, y: event.clientY};
            this._update();
        }
    };

    private _update(now = performance.now(), previous = now) {
        const point = this._point;
        if (!point) {
            this._refreshHints();
            return;
        }
        const {element, options} = this;
        const rect = element.getBoundingClientRect();
        const width = element.clientWidth;
        const height = element.clientHeight;
        const rangeX = element.scrollWidth - width;
        const rangeY = element.scrollHeight - height;
        const x = (point.x - rect.left) * element.offsetWidth / rect.width - element.clientLeft;
        const y = (point.y - rect.top) * element.offsetHeight / rect.height - element.clientTop;
        let targetX = 0;
        let targetY = 0;
        if (x >= 0 && x <= width && y >= 0 && y <= height) {
            const [edge, unit] = this._edge;
            const speed = Math.max(0, options.speed ?? 1) * MAX_SPEED;
            if (edge > 0 && Number.isFinite(edge) && speed > 0 && Number.isFinite(speed)) {
                if (options.direction !== 'vert' && rangeX > 0) {
                    targetX = speed * edgeStrength(x, width, unit === '%' ? width * edge / 100 : edge);
                }
                if (options.direction !== 'horz' && rangeY > 0) {
                    targetY = speed * edgeStrength(y, height, unit === '%' ? height * edge / 100 : edge);
                }
            }
        }
        const {scrollLeft, scrollTop} = element;
        this._horizontal.aim(targetX, now, scrollLeft, rangeX, element);
        this._vertical.aim(targetY, now, scrollTop, rangeY, element);
        const left = this._horizontal.step(previous, now);
        const top = this._vertical.step(previous, now);
        if (left || top) {
            element.scrollBy({left, top, behavior: 'instant'});
            // Let the browser resolve scroll limits, including negative offsets in RTL/reverse layouts.
            if (left && element.scrollLeft === scrollLeft) {
                this._horizontal.stopAt(scrollLeft, rangeX);
            }
            if (top && element.scrollTop === scrollTop) {
                this._vertical.stopAt(scrollTop, rangeY);
            }
        }
        this._refreshHints(rangeX, rangeY);
        this._schedule(now);
    }

    private _refreshHints(rangeX?: number, rangeY?: number) {
        if (!this._unwatchHints) {
            this._showEdges(`${this._horizontal.edge} ${this._vertical.edge}`.trim());
            return;
        }
        const {element, options} = this;
        const {clientWidth, clientHeight} = element;
        if (!clientWidth || !clientHeight) {
            this._showEdges('');
            return;
        }
        const horizontal = options.direction === 'vert' ? ''
            : this._horizontal.availableEdges(element.scrollLeft, rangeX ?? element.scrollWidth - clientWidth, element);
        const vertical = options.direction === 'horz' ? ''
            : this._vertical.availableEdges(element.scrollTop, rangeY ?? element.scrollHeight - clientHeight, element);
        this._showEdges(`${horizontal} ${vertical}`.trim());
    }

    private _showEdges(edges: string) {
        if (!edges && !this._edges) {
            return;
        }
        const {element} = this;
        const offset = `${element.scrollLeft}px ${element.scrollTop}px`;
        const hints = this._hints ??= createHints(element.ownerDocument);
        if (edges && hints.parentNode !== element) {
            element.append(hints);
        }
        if (hints.style.getPropertyValue('--auto-scroll-offset') !== offset) {
            hints.style.setProperty('--auto-scroll-offset', offset);
        }
        if (this._edges !== edges) {
            this._edges = edges;
            if (edges) {
                element.setAttribute('data-auto-scroll-edges', edges);
            } else {
                element.removeAttribute('data-auto-scroll-edges');
            }
        }
    }

    private _schedule(now: number) {
        const readyAt = Math.min(this._horizontal.readyAt, this._vertical.readyAt);
        const wakeAt = readyAt > now ? readyAt : Infinity;
        if (this._wakeAt !== wakeAt) {
            clearTimeout(this._timer);
            this._wakeAt = wakeAt;
            if (Number.isFinite(wakeAt)) {
                this._timer = window.setTimeout(() => {
                    this._wakeAt = Infinity;
                    this._update();
                }, Math.ceil(wakeAt - now));
            }
        }
        if (readyAt <= now && this._frame === undefined) {
            this._frame = requestAnimationFrame((time) => {
                this._frame = undefined;
                this._update(time, now);
            });
        } else if (readyAt > now && this._frame !== undefined) {
            cancelAnimationFrame(this._frame);
            this._frame = undefined;
        }
    }

    private _stop = () => {
        this._point = undefined;
        this._horizontal.reset();
        this._vertical.reset();
        this._refreshHints();
        this._schedule(0);
    };

    destroy() {
        if (this.destroyed) {
            return;
        }
        this._unwatchHints?.();
        this._unwatchHints = undefined;
        this._stop();
        this._events.abort();
        this._hints?.remove();
        this._hints = undefined;
        this.element.style.removeProperty('--auto-scroll-edge-size');
        if (this._addedTabIndex && this.element.getAttribute('tabindex') === '0') {
            this.element.removeAttribute('tabindex');
        }
        super.destroy();
    }
}

AutoScrollContainer.register();
