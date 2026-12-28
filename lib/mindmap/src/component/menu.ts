import {ContextMenu} from '@zui/contextmenu';
import {getFullscreenElement} from '@zui/core';

export interface MenuCommand {
    text: string;
    shortcut?: string;
    role?: 'menuitemradio' | 'menuitemcheckbox';
    checked?: boolean;
    danger?: boolean;
    disabled?: boolean;
    run: () => void;
}

type SubmenuEntry = MenuCommand | {type: 'heading'; text: string} | {type: 'divider'};
export type MenuEntry = MenuCommand | {text: string; items: SubmenuEntry[]};

/** Keep the popup outside the transformed canvas and release it along with its owner. */
export function showMenu(host: HTMLElement, trigger: MouseEvent | HTMLButtonElement, label: string, groups: MenuEntry[][], onClose: () => void) {
    const button = trigger instanceof HTMLButtonElement ? trigger : undefined;
    const fromActions = button?.closest('.mindmap-actions');
    const nested = groups.some(group => group.some(entry => 'items' in entry));
    const fullscreen = getFullscreenElement();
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
        const current = e.currentTarget as HTMLElement;
        const items = [...current.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])')];
        const index = items.indexOf(document.activeElement as HTMLElement);
        const parent = menu.target.querySelector<HTMLElement>('[aria-haspopup="menu"][aria-expanded="true"]');
        const key = items[index]?.dataset.submenu;
        if (parent && !current.contains(parent) && (e.key === 'ArrowLeft' || e.key === 'Escape')) {
            menu.menu?.toggleAll(false);
            parent.focus({preventScroll: true});
        } else if (key && (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ')) {
            void menu.menu?.toggle(key, true).then(() => {
                menu.target?.querySelector<HTMLElement>('[data-submenu-items] [role^="menuitem"]:not([aria-disabled="true"])')?.focus({preventScroll: true});
            });
        } else if (e.key === 'Escape' || e.key === 'Tab') {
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
    const command = ({text, shortcut, role, checked, danger, disabled, run}: MenuCommand) => ({
        text, disabled, trailing: shortcut || checked ? {tag: 'span', className: 'mindmap-shortcut', children: checked ? '✓' : shortcut} : undefined,
        attrs: {role: 'none'},
        innerClass: danger ? 'is-danger' : undefined,
        innerAttrs: {role: role ?? 'menuitem', tabIndex: -1, 'aria-label': text, 'aria-disabled': disabled || undefined, 'aria-checked': checked},
        onClick(e: MouseEvent) {
            e.preventDefault();
            if (!disabled) {
                back();
                run();
            }
        },
    });
    const className = nested ? 'mindmap-menu mindmap-action-menu' : 'mindmap-menu';
    let focused = false;
    const menu = new ContextMenu(host, {
        trigger: 'manual', show: true, animation: false, destroyOnHide: true,
        container: fullscreen?.contains(host) ? fullscreen : document.body,
        element: button, triggerEvent: trigger instanceof MouseEvent ? trigger : undefined, placement: fromActions ? 'bottom-end' : button ? 'top-end' : 'bottom-start',
        // Clamp the full menu to the viewport. Limiting just the outer panel leaves its items offscreen.
        strategy: 'fixed', shift: true, limitSize: false, limitInScreen: true, elementShowClass: '',
        menu: {
            className,
            attrs: {role: 'menu', 'aria-label': label, onKeyDown: keydown},
            beforeRenderItem(item) {
                if (item.items) {
                    item.innerAttrs = {...item.innerAttrs as object, 'aria-expanded': !!item.expanded};
                }
            },
            items: groups.filter(group => group.length).flatMap((group, i) => [
                ...(i ? [{type: 'divider', attrs: {role: 'separator'}}] : []),
                ...group.map((entry, index) => {
                    if (!('items' in entry)) {
                        return command(entry);
                    }
                    const key = `group-${i}-${index}`;
                    return {
                        key, text: entry.text, attrs: {role: 'none'},
                        innerAttrs: {role: 'menuitem', tabIndex: -1, 'aria-label': entry.text, 'aria-haspopup': 'menu', 'data-submenu': key},
                        items: entry.items.map(item => 'type' in item ? item : command(item)),
                        listProps: {
                            className, placement: fromActions ? 'left-start' : 'left-end',
                            attrs: {role: 'menu', 'aria-label': entry.text, 'data-submenu-items': key, onKeyDown: keydown},
                        },
                    };
                }),
            ]),
        },
        onLayout({target}) {
            if (!focused) {
                focused = true;
                target.querySelector<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])')?.focus({preventScroll: true});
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
