import type {ReadonlySignal} from '@zui/core';
import type {Translate} from '../i18n';

export interface SearchResults {
    query: string;
    ids: string[];
    index: number;
}

interface SearchProps {
    results: ReadonlySignal<SearchResults | null>;
    translate: Translate;
    inputRef: (input: HTMLInputElement | null) => void;
    onQuery: (value: string) => void;
    onStep: (direction: number) => void;
    onClose: () => void;
}

/** Leave custom renderers and layout alone when only the search highlight changes. */
export function markResults(elements: Iterable<HTMLElement>, results: SearchResults | null) {
    const matches = new Set(results?.ids);
    const current = results?.ids[results.index];
    for (const element of elements) {
        const {id, match} = element.dataset;
        const value = id && matches.has(id) ? (id === current ? 'current' : 'other') : undefined;
        if (value !== match) {
            if (value) {
                element.dataset.match = value;
            } else {
                delete element.dataset.match;
            }
        }
    }
}

export function SearchBar({results, translate, inputRef, onQuery, onStep, onClose}: SearchProps) {
    const state = results.value;
    if (!state) {
        return null;
    }
    const {query, ids, index} = state;
    const count = ids.length;
    const label = translate('search');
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
                } else if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
                    onStep(event.shiftKey ? -1 : 1);
                } else {
                    return;
                }
                event.preventDefault();
                event.stopPropagation();
            }}
        >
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
            <span role="status" aria-atomic="true">{count ? `${index + 1} / ${count}` : query.trim() && translate('noResults')}</span>
            <button type="button" aria-label={translate('previous')} title={translate('previous')} disabled={!count} onClick={() => onStep(-1)}>
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m3 10 5-5 5 5" /></svg>
            </button>
            <button type="button" aria-label={translate('next')} title={translate('next')} disabled={!count} onClick={() => onStep(1)}>
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m3 6 5 5 5-5" /></svg>
            </button>
            <button type="button" aria-label={translate('closeSearch')} title={translate('closeSearch')} onClick={onClose}>
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m4 4 8 8m0-8-8 8" /></svg>
            </button>
        </div>
    );
}
