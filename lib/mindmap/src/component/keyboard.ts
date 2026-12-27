import {bindHotkeys, unbindHotkeys} from '@zui/core';

import type {HotkeysBindingMap} from '@zui/core';
import type {Layout, LayoutNode} from '../layout';
import type {MindmapModel} from '../model';
import type {MindmapAction, MindmapOptions, MindmapPosition} from '../types';

const shortcuts: Record<MindmapAction, string[]> = {
    selectPrev: ['ArrowUp'], selectNext: ['ArrowDown'], selectLeft: ['ArrowLeft'], selectRight: ['ArrowRight'],
    extendPrev: ['Shift+ArrowUp'], extendNext: ['Shift+ArrowDown'],
    moveUp: ['Alt+ArrowUp'], moveDown: ['Alt+ArrowDown'], moveLeft: ['Alt+ArrowLeft'], moveRight: ['Alt+ArrowRight'],
    viewBack: ['Alt+Shift+ArrowLeft'], viewForward: ['Alt+Shift+ArrowRight'],
    deleteNode: ['Delete', 'Backspace'], addBrother: ['Enter'], addChild: ['Tab', 'Insert'],
    insertBefore: ['Shift+Enter'], insertParent: ['Shift+Tab'],
    pasteSibling: ['Control+Shift+v', 'Meta+Shift+v'],
    undo: ['Control+z', 'Meta+z'], redo: ['Control+Shift+z', 'Meta+Shift+z', 'Control+y'],
    search: ['Control+f', 'Meta+f'], focusBranch: ['Alt+Enter'], showMenu: ['Shift+F10', 'ContextMenu'], showShortcuts: ['?', 'Shift+?'],
    toggleTask: ['Control+Enter', 'Meta+Enter'],
    prevTask: ['Control+ArrowUp', 'Meta+ArrowUp'], nextTask: ['Control+ArrowDown', 'Meta+ArrowDown'],
    toggleNode: ['+', 'Shift++', '-'], centerCanvas: ['Space', 'Control+1'],
    zoomIn: ['Control+='], zoomOut: ['Control+-'], zoomReset: ['Control+0'], fitCanvas: ['Shift+Digit1'], fitSelection: ['Shift+Digit2'],
};

function bindings(settings: MindmapOptions['hotkeys'], action: MindmapAction) {
    const value = (typeof settings === 'object' ? settings[action] : undefined) ?? shortcuts[action];
    return settings === false || !value ? [] : typeof value === 'string' ? [value] : value;
}

/** Only the two unmodified creation keys may take over a new title's editor. */
export function continuationKey(event: KeyboardEvent, settings: MindmapOptions['hotkeys']) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
        return;
    }
    const action = event.key === 'Enter' ? 'addBrother' : event.key === 'Tab' ? 'addChild' : undefined;
    if (action && bindings(settings, action).some(key => key.toLowerCase() === event.key.toLowerCase())) {
        return action;
    }
}

type Shortcut = MindmapAction | 'copy' | 'cut' | 'paste' | 'finishEditing' | 'goToResult';

/** Use the actual bindings for both the help panel and the compact menu hints. */
export function shortcutLabels(settings: MindmapOptions['hotkeys'], action: Shortcut): string[] {
    if (settings === false) {
        return [];
    }
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    if (action === 'copy' || action === 'cut' || action === 'paste' || action === 'finishEditing' || action === 'goToResult') {
        return [(mac ? '⌘' : 'Ctrl+') + {copy: 'C', cut: 'X', paste: 'V', finishEditing: 'Enter', goToResult: 'Enter'}[action]];
    }
    let keys = bindings(settings, action);
    if (typeof settings !== 'object' || settings[action] === undefined) {
        if (action === 'toggleNode') {
            return ['+', '−'];
        }
        if (action === 'showShortcuts') {
            return ['?'];
        }
        if (keys.some(key => key.startsWith('Meta+'))) {
            keys = keys.filter(key => key.startsWith('Meta+') === mac);
        }
    }
    return keys.map(key => key
        .replace('$mod+', mac ? '⌘' : 'Ctrl+').replace('Meta+', mac ? '⌘' : 'Meta+')
        .replace('Control+', 'Ctrl+').replace('Alt+', mac ? '⌥' : 'Alt+').replace(/([⌘⌥])Shift\+/, '$1⇧')
        .replace('ArrowUp', '↑').replace('ArrowDown', '↓').replace('ArrowLeft', '←').replace('ArrowRight', '→')
        .replace(/Digit(\d)/, '$1').replace(/\b[a-z]$/, letter => letter.toUpperCase()));
}

export function shortcutLabel(settings: MindmapOptions['hotkeys'], action: Shortcut) {
    const keys = shortcutLabels(settings, action);
    return action === 'toggleNode' && keys.length ? keys.join(' / ') : keys[0];
}

/** Outline ranges can span parents. Move the outer branches together, relative to the leading edge. */
export function keyboardPosition(action: Extract<MindmapAction, `move${string}`>, items: LayoutNode[], layout: Layout, model: MindmapModel, outline = false): MindmapPosition | undefined {
    const down = action === 'moveDown';
    const item = down ? items.at(-1)! : items[0];
    const {node, side} = item;
    const parent = model.parents.get(node.id);
    if (!side || !parent || (!outline && items.some(child => child.side !== side || model.parents.get(child.node.id) !== parent))) {
        return;
    }
    // Outline rows always indent to the right, including branches on the left of the map.
    const outdent = outline || side === 'right' ? 'moveLeft' : 'moveRight';
    if (action === outdent) {
        const owner = model.parents.get(parent.id);
        if (owner && layout.items.has(owner.id)) {
            // A mixed range may already contain first-level branches. Keep their saved sides.
            const direction = outline && items.some(child => child.node.side) ? undefined : parent.side;
            return {parentId: owner.id, index: owner.children!.indexOf(parent) + 1, side: direction};
        }
        return;
    }
    const siblings = layout.items.get(parent.id)!.children.filter(child => outline || child.side === side);
    const neighbor = siblings[siblings.indexOf(item) + (down ? 1 : -1)];
    if (!neighbor) {
        return;
    }
    if (action === 'moveUp' || action === 'moveDown') {
        const moving = new Set(items.map(child => child.node));
        const remaining = parent.children!.filter(child => !moving.has(child));
        return {parentId: parent.id, index: remaining.indexOf(neighbor.node) + Number(down)};
    }
    return {parentId: neighbor.node.id};
}

export function bindKeyboard(host: HTMLElement, settings: MindmapOptions['hotkeys'], run: (action: MindmapAction) => boolean, type: (char: string) => boolean, escape: () => void) {
    const keys: HotkeysBindingMap = {};
    const when = (event: KeyboardEvent) => event.target === host && !event.defaultPrevented && !event.isComposing && event.keyCode !== 229;
    for (const name of Object.keys(shortcuts) as MindmapAction[]) {
        for (const key of bindings(settings, name)) {
            keys[key] = (event) => {
                // Holding a shortcut must not check off every task as selection advances.
                if ((name === 'toggleTask' && event.repeat) || run(name)) {
                    event.preventDefault();
                }
            };
        }
    }
    keys.Escape = (event) => {
        escape();
        event.preventDefault();
    };
    bindHotkeys(host, keys, {scope: 'mindmap', when});
    const onKey = (event: KeyboardEvent) => {
        if (settings !== false && when(event) && event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
            // The editor already contains the first character when it takes focus.
            if (type(event.key)) {
                event.preventDefault();
            }
        }
    };
    host.addEventListener('keydown', onKey);
    return () => {
        unbindHotkeys(host, 'mindmap');
        host.removeEventListener('keydown', onKey);
    };
}
