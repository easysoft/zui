import {shortcutLabel} from './keyboard';

import type {ReadonlySignal} from '@zui/core';
import type {Translate} from '../i18n';
import type {MindmapNode} from '../types';

export interface SearchResults {
    query: string;
    ids: string[];
    index: number;
    /** In replace mode each result is one editable occurrence. */
    offsets?: number[];
    rootId?: string;
}

interface SearchProps {
    results: ReadonlySignal<SearchResults | null>;
    translate: Translate;
    inputRef: (input: HTMLInputElement | null) => void;
    replacementRef: (input: HTMLInputElement | null) => void;
    branch: (id?: string) => MindmapNode | undefined;
    resultPath: (id: string) => string;
    onMode: (replace: boolean, rootId?: string) => void;
    onReplace?: (all: boolean) => void;
    onQuery: (value: string) => void;
    onStep: (direction: number) => void;
    onGoTo: () => void;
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
    const matches = new Set(results?.ids);
    const current = results?.ids[results.index];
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

export function SearchBar({results, translate, inputRef, replacementRef, branch, resultPath, onMode, onReplace, onQuery, onStep, onGoTo, onClose}: SearchProps) {
    const state = results.value;
    if (!state) {
        return null;
    }
    const {query, ids, index} = state;
    const count = ids.length;
    const path = count ? resultPath(ids[index]) : '';
    const label = translate('search');
    const replacing = !!state.offsets && !!onReplace;
    const scope = replacing ? branch(state.rootId) : undefined;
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
                } else if (event.key === 'Enter' && event.target instanceof HTMLInputElement && event.target.type === 'search') {
                    if (event.ctrlKey || event.metaKey) {
                        onGoTo();
                    } else {
                        onStep(event.shiftKey ? -1 : 1);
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
                    onClick={() => onMode(!replacing)}
                >
                    <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m6 4 4 4-4 4" /></svg>
                </button>
            )}
            <input
                type="search"
                ref={inputRef}
                aria-label={label}
                placeholder={label}
                autoComplete="off"
                value={query}
                onInput={(event) => {
                    if (!event.isComposing) {
                        onQuery(event.currentTarget.value);
                    }
                }}
                onCompositionEnd={event => onQuery(event.currentTarget.value)}
            />
            <span role="status" aria-atomic="true">{count ? `${index + 1} / ${count}` : query.trim() && translate(replacing ? 'noEditableHits' : 'noResults')}</span>
            <button type="button" aria-label={translate('previous')} title={translate('previous')} disabled={!count} onClick={() => onStep(-1)}>
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m3 10 5-5 5 5" /></svg>
            </button>
            <button type="button" aria-label={translate('next')} title={translate('next')} disabled={!count} onClick={() => onStep(1)}>
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m3 6 5 5 5-5" /></svg>
            </button>
            <button type="button" aria-label={translate('closeSearch')} title={translate('closeSearch')} onClick={onClose}>
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m4 4 8 8m0-8-8 8" /></svg>
            </button>
            {path && (
                <button
                    type="button"
                    className="mindmap-search-result"
                    aria-label={translate('goToResult')}
                    aria-description={path}
                    aria-keyshortcuts="Control+Enter Meta+Enter"
                    title={`${path}\n${translate('goToResult')} · ${shortcutLabel(true, 'goToResult')}`}
                    onClick={onGoTo}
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
                    {scope && (
                        <label>
                            <input type="checkbox" checked={!!state.rootId} onChange={e => onMode(true, e.currentTarget.checked ? scope.id : undefined)} />
                            <span title={scope.text}>{translate('inBranch', [scope.text || scope.id])}</span>
                        </label>
                    )}
                </div>
            )}
        </div>
    );
}
