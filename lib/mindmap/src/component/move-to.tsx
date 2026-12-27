import type {Signal} from '@zui/core';
import type {Translate} from '../i18n';
import type {MindmapNode} from '../types';

interface Destination {
    id: string;
    title: string;
    path: string;
}

const pageSize = 40;

/** Traverse even folded descendants, pruning the whole source forest and any no-op destination. */
export function moveChoices(root: MindmapNode, sources: MindmapNode[]) {
    const moving = new Set(sources);
    const all: Destination[] = [];
    const visit = (node: MindmapNode, path: string) => {
        if (moving.has(node)) {
            return;
        }
        const {id, children} = node;
        const title = node.text.trim() || id;
        const offset = (children?.length ?? 0) - sources.length;
        if (!node.readonly && (offset < 0 || !sources.every((source, i) => children![offset + i] === source))) {
            all.push({id, title, path});
        }
        if (children) {
            const next = path ? `${path} / ${title}` : title;
            children.forEach(child => visit(child, next));
        }
    };
    visit(root, '');
    return {all, matches: all, index: 0, limit: pageSize};
}

export type MoveChoices = ReturnType<typeof moveChoices>;

interface MoveToProps {
    state: Signal<MoveChoices | null>;
    listId: string;
    translate: Translate;
    onMove: (id: string) => void;
    onClose: (focus: boolean) => void;
}

function normalize(text: string) {
    return text.trim().replace(/[\s/]+/g, ' ').toLowerCase();
}

/** A path may qualify the title. A hit in an ancestor alone must not include all its descendants. */
function matchesDestination({title, path}: Destination, query: string) {
    const name = normalize(title);
    if (name.includes(query)) {
        return true;
    }
    const full = `${normalize(path)} ${name}`;
    const start = full.lastIndexOf(query);
    return start >= 0 && start + query.length > full.length - name.length;
}

function focusInput(input: HTMLInputElement | null) {
    input?.focus({preventScroll: true});
}

export function revealOption(option: HTMLDivElement | null) {
    if (option) {
        const list = option.parentElement!;
        const bottom = option.offsetTop + option.offsetHeight;
        if (option.offsetTop < list.scrollTop) {
            list.scrollTop = option.offsetTop;
        } else if (bottom > list.scrollTop + list.clientHeight) {
            list.scrollTop = bottom - list.clientHeight;
        }
    }
}

/** Filter locally so typing and navigating the results never render the canvas. */
export function MoveToMenu({state, listId, translate, onMove, onClose}: MoveToProps) {
    const current = state.value;
    if (!current) {
        return null;
    }
    const {all, matches, index, limit} = current;
    const update = (changes: Partial<MoveChoices>) => {
        // A queued scroll or composition event may arrive after the menu closed or the query changed.
        if (state.peek() === current) {
            state.value = {...current, ...changes};
        }
    };
    const filter = (input: HTMLInputElement) => {
        const list = input.ownerDocument.getElementById(listId);
        if (list) {
            list.scrollTop = 0;
        }
        const query = normalize(input.value);
        update({matches: query ? all.filter(item => matchesDestination(item, query)) : all, index: 0, limit: pageSize});
    };
    const label = translate('destination');
    return (
        <div
            className="mindmap-search mindmap-move-to"
            onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    onClose(false);
                }
            }}
            onKeyDown={(event) => {
                if (event.isComposing || event.keyCode === 229) {
                    return;
                }
                if (event.key === 'Escape') {
                    onClose(true);
                } else if (!(event.target instanceof HTMLInputElement)) {
                    return;
                } else if (event.key === 'Enter') {
                    if (matches[index]) {
                        onMove(matches[index].id);
                    }
                } else if (matches.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
                    const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
                    update({index: next, limit: Math.max(limit, next + 1)});
                } else {
                    return;
                }
                event.preventDefault();
                event.stopPropagation();
            }}
        >
            <div className="mindmap-move-input">
                <input
                    ref={focusInput}
                    role="combobox"
                    type="text"
                    aria-autocomplete="list"
                    aria-controls={listId}
                    aria-expanded="true"
                    aria-activedescendant={matches.length ? `${listId}-${index}` : undefined}
                    aria-label={label}
                    placeholder={label}
                    autoComplete="off"
                    onInput={(event) => {
                        if (!event.isComposing) {
                            filter(event.currentTarget);
                        }
                    }}
                    onCompositionEnd={event => filter(event.currentTarget)}
                />
                <span role="status" aria-atomic="true">{matches.length ? `${index + 1} / ${matches.length}` : translate('noResults')}</span>
                <button
                    type="button"
                    title={translate('cancelMove')}
                    aria-label={translate('cancelMove')}
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => onClose(true)}
                >
                    <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m4 4 8 8m0-8-8 8" /></svg>
                </button>
            </div>
            <div
                id={listId}
                role="listbox"
                tabIndex={-1}
                aria-label={label}
                onMouseDown={event => event.preventDefault()}
                onScroll={(event) => {
                    const el = event.currentTarget;
                    if (limit < matches.length && el.scrollTop + el.clientHeight >= el.scrollHeight - 80) {
                        update({limit: limit + pageSize});
                    }
                }}
            >
                {matches.slice(0, limit).map(({id, title, path}, i) => (
                    <div
                        key={id}
                        id={`${listId}-${i}`}
                        ref={i === index ? revealOption : undefined}
                        role="option"
                        aria-selected={i === index}
                        aria-setsize={matches.length}
                        aria-posinset={i + 1}
                        title={path ? `${path} / ${title}` : title}
                        onClick={() => onMove(id)}
                    >
                        <span>{title}</span>
                        {path && <small>{path}</small>}
                    </div>
                ))}
            </div>
        </div>
    );
}
