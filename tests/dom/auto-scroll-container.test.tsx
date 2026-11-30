import {fireEvent, render} from '@testing-library/preact';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {AutoScrollContainer, type AutoScrollContainerOptions} from '@zui/scrollbar';
import {AutoScrollContainer as ScrollView} from '@zui/scrollbar/react';

let frameMs: number;

beforeEach(() => {
    frameMs = 16;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => window.setTimeout(() => callback(performance.now()), frameMs));
});

function fixture(options?: AutoScrollContainerOptions, scrollWidth = 2000, scrollHeight = 2000) {
    const element = document.createElement('div');
    document.body.append(element);
    const width = 200;
    const height = 100;
    Object.defineProperties(element, {
        clientWidth: {value: width}, clientHeight: {value: height},
        offsetWidth: {value: width}, offsetHeight: {value: height},
        scrollWidth: {value: scrollWidth}, scrollHeight: {value: scrollHeight},
    });
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, width, height));
    const scrollBy = vi.fn(({left, top}: ScrollToOptions) => {
        element.scrollLeft = Math.max(0, Math.min(scrollWidth - width, element.scrollLeft + (left ?? 0)));
        element.scrollTop = Math.max(0, Math.min(scrollHeight - height, element.scrollTop + (top ?? 0)));
    });
    Object.defineProperty(element, 'scrollBy', {value: scrollBy});
    const instance = new AutoScrollContainer(element, options);
    const hover = (x: number, y: number, pointerType = 'mouse') => {
        element.dispatchEvent(new PointerEvent('pointermove', {clientX: x, clientY: y, pointerType}));
    };
    return {element, instance, hover, scrollBy};
}

describe('AutoScrollContainer', () => {
    it('shows all available edges while idle and preserves the hover delay when hints are toggled', () => {
        const {element, instance, hover, scrollBy} = fixture({alwaysShowHints: true}, 400, 300);
        expect(element).toHaveAttribute('data-auto-scroll-edges', 'right bottom');
        vi.advanceTimersByTime(1500);
        expect(scrollBy).not.toHaveBeenCalled();
        expect(vi.getTimerCount()).toBe(0);

        element.scrollLeft = 50;
        element.scrollTop = 50;
        element.dispatchEvent(new Event('scroll'));
        expect(element).toHaveAttribute('data-auto-scroll-edges', 'left right top bottom');
        hover(200, 50);
        vi.advanceTimersByTime(600);
        instance.setOptions({alwaysShowHints: false});
        expect(element).toHaveAttribute('data-auto-scroll-edges', 'right');
        instance.setOptions({alwaysShowHints: true});
        vi.advanceTimersByTime(399);
        expect(scrollBy).not.toHaveBeenCalled();
        vi.advanceTimersByTime(129);
        expect(element.scrollLeft).toBeGreaterThan(50);
        element.dispatchEvent(new PointerEvent('pointerleave'));
        expect(element).toHaveAttribute('data-auto-scroll-edges', 'left right top bottom');
        expect(vi.getTimerCount()).toBe(0);

        element.scrollLeft = 200;
        element.scrollTop = 200;
        element.dispatchEvent(new Event('scroll'));
        expect(element).toHaveAttribute('data-auto-scroll-edges', 'left top');
        instance.setOptions({direction: 'vert', speed: 0});
        expect(element).toHaveAttribute('data-auto-scroll-edges', 'top');
        instance.setOptions({edgeSize: 0});
        expect(element).not.toHaveAttribute('data-auto-scroll-edges');
        instance.setOptions({edgeSize: '10%'});
        expect(element).toHaveAttribute('data-auto-scroll-edges', 'top');
        instance.destroy();
        expect(element).not.toHaveAttribute('data-auto-scroll-edges');
        expect(element.querySelector('.auto-scroll-hints')).toBeNull();
    });

    it('observes geometry only while persistent hints are enabled', () => {
        const observe = vi.fn();
        const disconnect = vi.fn();
        vi.stubGlobal('ResizeObserver', class {
            observe = observe;
            unobserve = vi.fn();
            disconnect = disconnect;
        });
        const {element, instance} = fixture({}, 200, 100);
        const child = element.appendChild(document.createElement('div'));
        expect(observe).not.toHaveBeenCalled();
        instance.setOptions({alwaysShowHints: true});
        expect(observe).toHaveBeenCalledWith(child);
        expect(element).not.toHaveAttribute('data-auto-scroll-edges');
        instance.setOptions({alwaysShowHints: false});
        expect(disconnect).toHaveBeenCalledOnce();
        instance.setOptions({alwaysShowHints: true});
        instance.destroy();
        expect(disconnect).toHaveBeenCalledTimes(2);
    });

    it('keeps the dwell when moving on the same edge and starts a new dwell on reversal', () => {
        const {element, hover} = fixture();
        element.scrollLeft = 500;
        hover(170, 50);
        vi.advanceTimersByTime(600);
        hover(199, 50);
        vi.advanceTimersByTime(399);
        expect(element.scrollLeft).toBe(500);
        vi.advanceTimersByTime(129);
        expect(element.scrollLeft).toBeGreaterThan(500);

        const beforeReversal = element.scrollLeft;
        hover(1, 50);
        vi.advanceTimersByTime(999);
        expect(element.scrollLeft).toBe(beforeReversal);
        vi.advanceTimersByTime(129);
        expect(element.scrollLeft).toBeLessThan(beforeReversal);
        hover(100, 50);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('accelerates over time and scales travel with both edge depth and speed', () => {
        const full = fixture();
        const half = fixture();
        const double = fixture({speed: 2});
        full.hover(200, 50);
        half.hover(180, 50);
        double.hover(200, 50);
        vi.advanceTimersByTime(1128);
        const first = full.element.scrollLeft;
        vi.advanceTimersByTime(128);
        const second = full.element.scrollLeft - first;
        expect(first).toBeGreaterThan(0);
        expect(second).toBeGreaterThan(first);
        expect(Math.abs(double.element.scrollLeft - 2 * full.element.scrollLeft)).toBeLessThanOrEqual(1);
        expect(Math.abs(full.element.scrollLeft - 2 * half.element.scrollLeft)).toBeLessThanOrEqual(1);

        const before = full.element.scrollLeft;
        full.hover(161, 50);
        vi.advanceTimersByTime(128);
        const slowing = full.element.scrollLeft - before;
        vi.advanceTimersByTime(128);
        expect(slowing).toBeGreaterThan(full.element.scrollLeft - before - slowing);
    });

    it('applies percentage edges per axis and scrolls through a corner with independent dwell and boundaries', () => {
        const {element, hover} = fixture({edgeSize: '25%'}, 215, 160);
        hover(0, 0);
        expect(element).not.toHaveAttribute('data-auto-scroll-edges');
        hover(155, 74); // Inside the rightmost 50px, outside the bottom 25px.
        expect(element).toHaveAttribute('data-auto-scroll-edges', 'right');
        vi.advanceTimersByTime(800);
        hover(196, 98);
        expect(element).toHaveAttribute('data-auto-scroll-edges', 'right bottom');
        vi.advanceTimersByTime(500);
        expect(element.scrollLeft).toBe(15);
        expect(element.scrollTop).toBe(0);
        expect(element).toHaveAttribute('data-auto-scroll-edges', 'bottom');
        vi.advanceTimersByTime(650);
        expect(element.scrollTop).toBeGreaterThan(0);
        vi.advanceTimersByTime(500);
        expect(element.scrollTop).toBe(60);
        expect(element).not.toHaveAttribute('data-auto-scroll-edges');
        expect(vi.getTimerCount()).toBe(0);

        element.scrollLeft = 0;
        element.dispatchEvent(new Event('scroll'));
        expect(element).toHaveAttribute('data-auto-scroll-edges', 'right');
        vi.advanceTimersByTime(1400);
        expect(element.scrollLeft).toBe(15);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('re-evaluates a stationary pointer after options change and caps oversized edges at the midpoint', () => {
        const {element, hover, instance} = fixture({direction: 'horz', edgeSize: '10px'});
        hover(180, 80);
        expect(element).not.toHaveAttribute('data-auto-scroll-edges');
        vi.advanceTimersByTime(1200);
        expect(element.scrollLeft).toBe(0);
        instance.setOptions({edgeSize: 40});
        expect(element).toHaveAttribute('data-auto-scroll-edges', 'right');
        vi.advanceTimersByTime(1256);
        expect(element.scrollLeft).toBeGreaterThan(0);
        expect(element.scrollTop).toBe(0);
        instance.setOptions({direction: 'vert', edgeSize: '95%'});
        hover(180, 50);
        expect(vi.getTimerCount()).toBe(0);
        const left = element.scrollLeft;
        hover(180, 60);
        vi.advanceTimersByTime(1256);
        expect(element.scrollLeft).toBe(left);
        expect(element.scrollTop).toBeGreaterThan(0);
        instance.setOptions({speed: 0});
        expect(element).not.toHaveAttribute('data-auto-scroll-edges');
        expect(vi.getTimerCount()).toBe(0);
    });

    it('preserves subpixel travel across different frame rates', () => {
        const distances = [10, 20].map((duration) => {
            frameMs = duration;
            const {element, hover, instance} = fixture({speed: 0.1});
            hover(200, 50);
            vi.advanceTimersByTime(2000);
            instance.destroy();
            return element.scrollLeft;
        });
        expect(distances).toEqual([42, 42]);
    });

    it('releases pending work on leave, blur and destruction and preserves the host', () => {
        const {element, hover, instance, scrollBy} = fixture();
        const child = element.appendChild(document.createElement('button'));
        vi.advanceTimersByTime(16);
        hover(199, 99, 'touch');
        expect(element).not.toHaveAttribute('data-auto-scroll-edges');
        expect(vi.getTimerCount()).toBe(0);
        hover(199, 99);
        vi.advanceTimersByTime(700);
        element.dispatchEvent(new PointerEvent('pointerleave'));
        expect(element).not.toHaveAttribute('data-auto-scroll-edges');
        expect(vi.getTimerCount()).toBe(0);
        hover(199, 99);
        vi.advanceTimersByTime(1100);
        window.dispatchEvent(new Event('blur'));
        expect(element).not.toHaveAttribute('data-auto-scroll-edges');
        expect(vi.getTimerCount()).toBe(0);
        expect(element.tabIndex).toBe(0);
        hover(199, 99);
        scrollBy.mockClear();
        instance.destroy();
        hover(199, 99);
        vi.advanceTimersByTime(2000);
        expect(scrollBy).not.toHaveBeenCalled();
        expect(element.firstChild).toBe(child);
        expect(element.hasAttribute('tabindex')).toBe(false);
        expect(element.hasAttribute(AutoScrollContainer.ATTR_KEY)).toBe(false);
        expect(element).not.toHaveAttribute('data-auto-scroll-edges');
        expect(element.querySelector('.auto-scroll-hints')).toBeNull();

        const fits = fixture({}, 200, 100);
        fits.hover(199, 99);
        vi.advanceTimersByTime(2000);
        expect(fits.scrollBy).not.toHaveBeenCalled();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('forwards DOM props and children and reuses the native instance across JSX updates', () => {
        const clicked = vi.fn();
        const view = render(
            <ScrollView aria-label="Panel" className="example" style={{width: 180}} onClick={clicked} direction="horz" speed={2} alwaysShowHints>
                <button>Open</button>
            </ScrollView>,
        );
        const root = view.getByLabelText('Panel');
        const native = AutoScrollContainer.get(root)!;
        expect(native.options.direction).toBe('horz');
        expect(native.options.alwaysShowHints).toBe(true);
        expect(root).not.toHaveAttribute('alwaysShowHints');
        expect(root).toHaveClass('example');
        expect(root.style.width).toBe('180px');
        fireEvent.click(view.getByRole('button'));
        expect(clicked).toHaveBeenCalledOnce();
        view.rerender(<ScrollView aria-label="Panel" tabIndex={-1}>Updated</ScrollView>);
        expect(AutoScrollContainer.get(root)).toBe(native);
        expect(native.options).toMatchObject({direction: 'all', speed: 1, edgeSize: '40px', alwaysShowHints: false});
        expect(root).toHaveTextContent('Updated');
        expect(root.tabIndex).toBe(-1);
        view.unmount();
        expect(native.destroyed).toBe(true);
    });
});
