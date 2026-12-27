import {render} from 'preact';
import {shortcutLabels} from './keyboard';
import {createPreview} from './preview';

import type {Translate} from '../i18n';
import type {MindmapOptions, MindmapView} from '../types';

type Label = Parameters<Translate>[0];
type Shortcut = Parameters<typeof shortcutLabels>[1];

export function showShortcuts(host: HTMLElement, translate: Translate, options: MindmapOptions, view: MindmapView, onClose: () => void) {
    const {hotkeys, readonly, contextmenu} = options;
    const {dialog, heading, close} = createPreview(translate, translate('shortcuts'), '', onClose, translate('closeShortcuts'));
    dialog.classList.add('mindmap-shortcuts');

    const row = (label: Label, keys: string[]) => keys.length ? (
        <div>
            <dt>{translate(label)}</dt>
            <dd>{keys.map(key => <kbd>{key === 'ContextMenu' ? translate('menuKey') : key}</kbd>)}</dd>
        </div>
    ) : null;
    const keys = (...actions: Shortcut[]) => actions.flatMap(action => shortcutLabels(hotkeys, action));
    const command = (action: Shortcut & Label) => row(action, keys(action));
    const group = (label: Label, ...rows: (ReturnType<typeof row> | false)[]) => rows.some(Boolean) && (
        <section>
            <h3>{translate(label)}</h3>
            <dl>{rows}</dl>
        </section>
    );
    const navigation = group('navigation',
        row('selectNode', keys('selectPrev', 'selectNext', 'selectLeft', 'selectRight')),
        row('extendSelection', keys('extendPrev', 'extendNext')),
        command('toggleNode'),
        command('focusBranch'),
        contextmenu !== false && row('nodeMenu', keys('showMenu')),
        command('search'),
        command('goToResult'),
        command('viewBack'),
        command('viewForward'),
        row('shortcuts', keys('showShortcuts')),
        row('cancelOrBack', ['Esc']),
    );
    const editing = !readonly && group('editing',
        command('addBrother'),
        command('insertBefore'),
        command('addChild'),
        command('insertParent'),
        row('lineBreak', ['Shift+Enter']),
        command('finishEditing'),
        row('remove', keys('deleteNode')),
        command('undo'),
        command('redo'),
    );
    const branches = group('branches',
        !readonly && row('moveBranch', keys('moveUp', 'moveDown')),
        !readonly && row('changeLevel', keys('moveLeft', 'moveRight')),
        command('copy'),
        !readonly && command('cut'),
        !readonly && command('paste'),
        !readonly && command('pasteSibling'),
    );
    const tasks = group('tasks',
        !readonly && command('toggleTask'),
        row('navigateTodos', keys('prevTask', 'nextTask')),
    );
    const canvas = view !== 'outline' && group('canvas',
        row('center', keys('centerCanvas')),
        row('fit', keys('fitCanvas')),
        command('fitSelection'),
        command('zoomIn'),
        command('zoomOut'),
        row('reset', keys('zoomReset')),
    );
    render(
        <>
            {heading}
            <div className="mindmap-shortcuts-body" tabIndex={0}>
                <div>
                    {readonly ? navigation : editing}
                    {!readonly && branches}
                </div>
                <div>
                    {!readonly && navigation}
                    {readonly && branches}
                    {tasks}
                    {canvas}
                </div>
            </div>
        </>,
        dialog,
    );
    host.append(dialog);
    dialog.showModal();
    return close;
}
