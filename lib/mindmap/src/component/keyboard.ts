import {bindHotkeys, unbindHotkeys} from '@zui/core';

import type {HotkeysBindingMap} from '@zui/core';
import type {MindmapAction, MindmapOptions} from '../types';

const shortcuts: Record<MindmapAction, string[]> = {
    selectPrev: ['ArrowUp'], selectNext: ['ArrowDown'], selectLeft: ['ArrowLeft'], selectRight: ['ArrowRight'],
    deleteNode: ['Delete', 'Backspace'], addBrother: ['Enter'], addChild: ['Tab', 'Insert'],
    undo: ['Control+z', 'Meta+z'], redo: ['Control+Shift+z', 'Meta+Shift+z', 'Control+y'],
    search: ['Control+f', 'Meta+f'],
    toggleNode: ['+', 'Shift++', '-'], centerCanvas: ['Space', 'Control+1'],
    zoomIn: ['Control+='], zoomOut: ['Control+-'], zoomReset: ['Control+0'], fitCanvas: ['Shift+Digit1'],
};

export function bindKeyboard(host: HTMLElement, settings: MindmapOptions['hotkeys'], run: (action: MindmapAction) => boolean, type: (char: string) => boolean, escape: () => void) {
    const keys: HotkeysBindingMap = {};
    const when = (event: KeyboardEvent) => event.target === host && !event.defaultPrevented && !event.isComposing && event.keyCode !== 229;
    if (settings !== false) {
        for (const name of Object.keys(shortcuts) as MindmapAction[]) {
            const bindings = (typeof settings === 'object' ? settings[name] : undefined) ?? shortcuts[name];
            if (bindings) {
                for (const key of typeof bindings === 'string' ? [bindings] : bindings) {
                    keys[key] = (event) => {
                        if (run(name)) {
                            event.preventDefault();
                        }
                    };
                }
            }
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
