import {ContextMenu} from '@zui/contextmenu';

export interface MenuCommand {
    text: string;
    shortcut?: string;
    danger?: boolean;
    run: () => void;
}

/** Keep the popup outside the transformed canvas and release it along with its owner. */
export function showMenu(host: HTMLElement, trigger: MouseEvent | HTMLButtonElement, label: string, groups: MenuCommand[][], onClose: () => void) {
    const button = trigger instanceof HTMLButtonElement ? trigger : undefined;
    const controller = new AbortController();
    const {signal} = controller;
    signal.addEventListener('abort', onClose, {once: true});
    const close = () => {
        controller.abort();
        if (!menu.destroyed) {
            menu.destroy();
        }
    };
    const back = () => {
        close();
        host.focus({preventScroll: true});
    };
    const keydown = (e: KeyboardEvent) => {
        if (e.isComposing || !menu.target) {
            return;
        }
        const items = [...menu.target.querySelectorAll<HTMLElement>('[role="menuitem"]')];
        const index = items.indexOf(document.activeElement as HTMLElement);
        if (e.key === 'Escape' || e.key === 'Tab') {
            back();
        } else if (e.key === 'Enter' || e.key === ' ') {
            items[index]?.click();
        } else if (e.key === 'Home' || e.key === 'End') {
            items.at(e.key === 'Home' ? 0 : -1)?.focus();
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            items[(index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
        } else {
            return;
        }
        e.stopPropagation();
        e.preventDefault();
    };
    let focused = false;
    const menu = new ContextMenu(host, {
        trigger: 'manual', show: true, animation: false, destroyOnHide: true,
        element: button, triggerEvent: trigger instanceof MouseEvent ? trigger : undefined, placement: button ? 'top-end' : 'bottom-start',
        // Clamp the full menu to the viewport. Limiting just the outer panel leaves its items offscreen.
        strategy: 'fixed', shift: true, limitSize: false, limitInScreen: true, elementShowClass: '',
        menu: {
            className: 'mindmap-menu',
            attrs: {role: 'menu', 'aria-label': label, onKeyDown: keydown},
            items: groups.filter(group => group.length).flatMap((group, i) => [
                ...(i ? [{type: 'divider', attrs: {role: 'separator'}}] : []),
                ...group.map(({text, shortcut, danger, run}) => ({
                    text, trailing: shortcut ? {tag: 'span', className: 'mindmap-shortcut', children: shortcut} : undefined,
                    attrs: {role: 'none'},
                    innerClass: danger ? 'is-danger' : undefined,
                    innerAttrs: {role: 'menuitem', tabIndex: -1, 'aria-label': text},
                    onClick(e: MouseEvent) {
                        e.preventDefault();
                        back();
                        run();
                    },
                })),
            ]),
        },
        onLayout({target}) {
            if (!focused) {
                focused = true;
                target.querySelector<HTMLElement>('[role="menuitem"]')?.focus({preventScroll: true});
            }
        },
        onHide: () => controller.abort(),
    });
    const outside = (e: Event) => {
        if (!menu.target?.contains(e.target as Node) && !button?.contains(e.target as Node)) {
            close();
        }
    };
    document.addEventListener('pointerdown', outside, {capture: true, signal});
    document.addEventListener('contextmenu', outside, {capture: true, signal});
    document.addEventListener('scroll', outside, {capture: true, signal});
    window.addEventListener('blur', close, {signal});
    return close;
}
