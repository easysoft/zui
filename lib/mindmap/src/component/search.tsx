import {signal} from '@zui/core';
import {Component} from 'preact';
import {shortcutLabel} from './keyboard';
import {revealOption} from './move-to';

import type {ReadonlySignal} from '@zui/core';
import type {Translate} from '../i18n';
import type {NoteHit} from '../model';
import type {MindmapNode, MindmapSearchOptions} from '../types';

export interface SearchResults extends MindmapSearchOptions {
    query: string;
    ids: string[];
    index: number;
    /** In replace mode each result is one editable occurrence. */
    offsets?: number[];
    notes?: ReadonlyMap<string, NoteHit>;
    /** Present only while the query is actively narrowing the rendered tree. */
    visible?: ReadonlySet<string>;
}

interface SearchProps {
    listId: string;
    results: ReadonlySignal<SearchResults | null>;
    translate: Translate;
    inputRef: (input: HTMLInputElement | null) => void;
    replacementRef: (input: HTMLInputElement | null) => void;
    branch: (id?: string) => MindmapNode | undefined;
    resultPath: (id: string) => string[];
    onMode: (replace: boolean, options: MindmapSearchOptions) => void;
    onReplace?: (all: boolean) => void;
    onQuery: (value: string) => void;
    onStep: (direction: number) => void;
    onGoTo: (index?: number) => void;
    onClose: () => void;
}

/** Use a native range so a single hit can be identified without changing the title's DOM or width. */
function highlightHit(element: HTMLElement, start: number, length: number) {
    const text = element.querySelector(':scope > .mindmap-content > .mindmap-title')?.firstChild;
    if (!text || text.nodeType !== Node.TEXT_NODE || start + length > text.textContent!.length || typeof Highlight === 'undefined' || !CSS.highlights) {
        return;
    }
    const range = new Range();
    range.setStart(text, start);
    range.setEnd(text, start + length);
    const name = 'zui-mindmap-hit';
    const highlights = CSS.highlights.get(name) ?? new Highlight();
    highlights.add(range);
    CSS.highlights.set(name, highlights);
    return () => {
        highlights.delete(range);
        if (!highlights.size && CSS.highlights.get(name) === highlights) {
            CSS.highlights.delete(name);
        }
    };
}

/** Leave custom renderers and layout alone when only the search highlight changes. */
export function markResults(elements: Iterable<HTMLElement>, results: SearchResults | null) {
    const current = results?.ids[results.index];
    const matches = new Set(results?.query.trim() ? results.ids : current ? [current] : []);
    let clear: (() => void) | undefined;
    for (const element of elements) {
        const {id, match} = element.dataset;
        const value = id && matches.has(id) ? (id === current ? 'current' : 'other') : undefined;
        if (value === 'current' && results?.offsets) {
            clear = highlightHit(element, results.offsets[results.index], results.query.trim().length);
        }
        if (value !== match) {
            if (value) {
                element.dataset.match = value;
            } else {
                delete element.dataset.match;
            }
        }
    }
    return clear;
}

const rowHeight = 48;
const pageSize = 16;

interface MatchListProps extends Pick<SearchProps, 'listId' | 'resultPath' | 'onGoTo'> {
    ids: string[];
    index: number;
    label: string;
    notes?: ReadonlyMap<string, NoteHit>;
    noteLabel?: string;
    selected?: ReadonlySet<string>;
}

/** Bound the snippet even when a long note matches near its end. */
function NoteSnippet({hit: {text, start, end}, label}: {hit: NoteHit; label?: string}) {
    const from = Math.max(0, start - 7);
    const to = Math.min(text.length, end + 36);
    return (
        <small className="mindmap-note-snippet">
            {`${label} · ${from > 0 ? '…' : ''}${text.slice(from, start)}`}
            <mark>{text.slice(start, end)}</mark>
            {`${text.slice(end, to)}${to < text.length ? '…' : ''}`}
        </small>
    );
}

/** Keep adjacent pages and the active option mounted, including when ↑ wraps to the last hit. */
export class MatchList extends Component<MatchListProps> {
    private _page = signal(0);

    render({listId, ids, index, label, resultPath, onGoTo, notes, noteLabel, selected}: MatchListProps) {
        const page = Math.min(this._page.value, Math.floor((ids.length - 1) / pageSize));
        const start = Math.max(0, (page - 1) * pageSize);
        const end = Math.min(ids.length, (page + 2) * pageSize);
        const indices = Array.from({length: end - start}, (_, i) => start + i);
        if (index >= 0 && index < start) {
            indices.unshift(index);
        } else if (index >= end) {
            indices.push(index);
        }
        return (
            <div
                id={listId}
                role="listbox"
                aria-multiselectable={selected ? true : undefined}
                className="mindmap-search-results"
                aria-label={label}
                tabIndex={-1}
                onMouseDown={event => event.preventDefault()}
                onScroll={(event) => {
                    this._page.value = Math.floor(event.currentTarget.scrollTop / (rowHeight * pageSize));
                }}
            >
                <div aria-hidden="true" style={{height: ids.length * rowHeight}} />
                {indices.map((i) => {
                    const id = ids[i];
                    const names = resultPath(id);
                    const hit = notes?.get(id);
                    const title = names.at(-1);
                    const path = names.slice(0, -1).join(' › ');
                    return (
                        <div
                            key={id}
                            id={`${listId}-${i}`}
                            role="option"
                            style={{top: i * rowHeight + 3, height: rowHeight}}
                            aria-selected={selected ? selected.has(id) : i === index}
                            data-current={selected && i === index ? true : undefined}
                            aria-posinset={i + 1}
                            aria-setsize={ids.length}
                            ref={i === index ? revealOption : undefined}
                            title={names.join(' › ')}
                            onClick={() => onGoTo(i)}
                        >
                            <span>
                                {title}
                                {hit && path && <bdi className="mindmap-note-path">{` · ${path}`}</bdi>}
                            </span>
                            {hit ? <NoteSnippet hit={hit} label={noteLabel} /> : path && <small><bdi>{path}</bdi></small>}
                        </div>
                    );
                })}
            </div>
        );
    }
}

export function SearchBar({listId, results, translate, inputRef, replacementRef, branch, resultPath, onMode, onReplace, onQuery, onStep, onGoTo, onClose}: SearchProps) {
    const state = results.value;
    if (!state) {
        return null;
    }
    const {query, ids, index, rootId, matchesOnly} = state;
    const count = ids.length;
    const label = translate('search');
    const replacing = !!state.offsets && !!onReplace;
    const bookmarks = !!count && !query.trim();
    const showList = bookmarks || !!state.notes?.size || (count > 1 && !replacing);
    const status = count ? `${index + 1} / ${count}` : query.trim() && translate(replacing ? 'noEditableHits' : 'noResults');
    const path = count && !showList ? resultPath(ids[index]).join(' › ') : '';
    const scope = branch(state.rootId);
    const canScope = scope && (replacing || !!state.rootId || !!scope.children?.length);
    const canFilter = !replacing && (!!query.trim() || matchesOnly);
    return (
        <div
            className="mindmap-search"
            role="search"
            aria-label={label}
            onKeyDown={(event) => {
                if (event.isComposing || event.keyCode === 229) {
                    return;
                }
                if (event.key === 'Escape') {
                    onClose();
                } else if (event.key === 'Enter' && event.target instanceof HTMLInputElement && event.target.type === 'text') {
                    onReplace?.(false);
                } else if (event.target instanceof HTMLInputElement && event.target.type === 'search') {
                    if (event.key === 'Enter' && (bookmarks || event.ctrlKey || event.metaKey)) {
                        onGoTo(bookmarks && index < 0 ? 0 : undefined);
                    } else if (event.key === 'Enter') {
                        onStep(event.shiftKey ? -1 : 1);
                    } else if (showList && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
                        onStep(event.key === 'ArrowDown' ? 1 : -1);
                    } else {
                        return;
                    }
                } else {
                    return;
                }
                event.preventDefault();
                event.stopPropagation();
            }}
        >
            {onReplace && (
                <button
                    type="button"
                    className="mindmap-replace-toggle"
                    aria-label={translate('findReplace')}
                    title={translate('findReplace')}
                    aria-expanded={replacing}
                    onClick={() => onMode(!replacing, state)}
                >
                    <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m6 4 4 4-4 4" /></svg>
                </button>
            )}
            <input
                type="search"
                ref={inputRef}
                aria-label={label}
                aria-controls={showList ? listId : undefined}
                aria-activedescendant={showList && index >= 0 ? `${listId}-${index}` : undefined}
                aria-autocomplete={showList ? 'list' : undefined}
                placeholder={replacing ? label : translate('searchText')}
                autoComplete="off"
                value={query}
                onInput={(event) => {
                    if (!event.isComposing) {
                        onQuery(event.currentTarget.value);
                    }
                }}
                onCompositionEnd={event => onQuery(event.currentTarget.value)}
            />
            <span role="status" aria-atomic="true">{bookmarks ? `${translate('bookmarks')} ${index < 0 ? count : status}` : status}</span>
            <button type="button" aria-label={translate('previous')} title={translate('previous')} disabled={!count} onClick={() => onStep(-1)}>
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m3 10 5-5 5 5" /></svg>
            </button>
            <button type="button" aria-label={translate('next')} title={translate('next')} disabled={!count} onClick={() => onStep(1)}>
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m3 6 5 5 5-5" /></svg>
            </button>
            <button type="button" aria-label={translate('closeSearch')} title={translate('closeSearch')} onClick={onClose}>
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m4 4 8 8m0-8-8 8" /></svg>
            </button>
            {(canScope || canFilter) && (
                <div className="mindmap-search-options">
                    {canScope && (
                        <label>
                            <input type="checkbox" checked={!!rootId} onChange={e => onMode(replacing, {rootId: e.currentTarget.checked ? scope.id : undefined, matchesOnly})} />
                            <span title={scope.text}>{translate('inBranch', [scope.text.trim() || scope.id])}</span>
                        </label>
                    )}
                    {canFilter && (
                        <label>
                            <input type="checkbox" checked={!!matchesOnly} onChange={e => onMode(false, {rootId, matchesOnly: e.currentTarget.checked})} />
                            <span>{translate('matchesOnly')}</span>
                        </label>
                    )}
                </div>
            )}
            {showList && (
                <MatchList
                    key={query}
                    listId={listId}
                    label={translate(bookmarks ? 'bookmarks' : 'searchResults')}
                    ids={ids}
                    index={index}
                    resultPath={resultPath}
                    notes={state.notes}
                    noteLabel={translate('note')}
                    onGoTo={onGoTo}
                />
            )}
            {path && (
                <button
                    type="button"
                    className="mindmap-search-result"
                    aria-label={translate('goToResult')}
                    aria-description={path}
                    aria-keyshortcuts="Control+Enter Meta+Enter"
                    title={`${path}\n${translate('goToResult')} · ${shortcutLabel(true, 'goToResult')}`}
                    onClick={() => onGoTo()}
                >
                    <span><bdi>{path}</bdi></span>
                    <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M13 3v5a2 2 0 0 1-2 2H3m4-4-4 4 4 4" /></svg>
                </button>
            )}
            {replacing && (
                <div className="mindmap-replace">
                    <input
                        type="text"
                        ref={replacementRef}
                        aria-label={translate('replaceWith')}
                        placeholder={translate('replaceWith')}
                        autoComplete="off"
                    />
                    <button type="button" disabled={!count} onClick={() => onReplace(false)}>{translate('replace')}</button>
                    <button type="button" disabled={!count} onClick={() => onReplace(true)}>{translate('replaceAll')}</button>
                </div>
            )}
        </div>
    );
}
