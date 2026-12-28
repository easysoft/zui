import {Component, createRef} from 'preact';
import {MatchList} from './search';

import type {ReadonlySignal} from '@zui/core';
import type {Translate} from '../i18n';
import type {NoteHit} from '../model';
import type {Layout} from '../layout';

interface OutlineFilterProps {
    listId: string;
    layout: Layout;
    translate: Translate;
    find: (query: string, notes: Map<string, NoteHit>) => string[];
    resultPath: (id: string) => string[];
    onChoose: (id: string) => void;
    direction: ReadonlySignal<'up' | 'down' | null>;
    onReturn: () => void;
}

/** Keep typing, scrolling and stepping through results local to the floating list. */
export class OutlineFilter extends Component<OutlineFilterProps, {query: string; index: number}> {
    state = {query: '', index: 0};
    private _input = createRef<HTMLInputElement>();
    private _matches?: {query: string; layout: Layout; ids: string[]; notes: Map<string, NoteHit>};

    private _filter(query: string) {
        this.setState({query, index: 0});
    }

    render({listId, layout, translate, find, resultPath, onChoose, direction, onReturn}: OutlineFilterProps) {
        const query = this.state.query.trim();
        if (!query) {
            this._matches = undefined;
        } else if (query !== this._matches?.query || layout !== this._matches.layout) {
            const notes = new Map<string, NoteHit>();
            this._matches = {query, layout, ids: find(query, notes), notes};
        }
        const {ids = [], notes} = this._matches ?? {};
        const count = ids.length;
        const index = Math.min(this.state.index, count - 1);
        const choose = (i = index) => {
            const id = ids[i];
            if (id) {
                // Uncover the original tree before returning focus and revealing the selected row.
                this.setState({query: '', index: 0}, () => onChoose(id));
            }
        };
        const label = translate('filterOutline');
        const clear = translate('clearOutlineFilter');
        return (
            <div
                className="mindmap-outline-filter"
                data-filtered={!!query || undefined}
                onBlurCapture={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                        this._filter('');
                    }
                }}
            >
                <svg aria-hidden="true" viewBox="0 0 16 16">
                    <circle cx="7" cy="7" r="5" />
                    <path d="m11 11 3 3" />
                </svg>
                <input
                    ref={this._input}
                    role="combobox"
                    aria-label={label}
                    aria-expanded={!!count}
                    aria-controls={count ? listId : undefined}
                    aria-activedescendant={count ? `${listId}-${index}` : undefined}
                    aria-autocomplete="list"
                    autoComplete="off"
                    placeholder={label}
                    value={this.state.query}
                    onInput={(event) => {
                        if (!event.isComposing) {
                            this._filter(event.currentTarget.value);
                        }
                    }}
                    onCompositionEnd={event => this._filter(event.currentTarget.value)}
                    onKeyDown={(event) => {
                        if (event.isComposing || event.keyCode === 229) {
                            return;
                        }
                        if (event.key === 'Escape') {
                            this._filter('');
                        } else if (event.key === 'Enter') {
                            choose();
                        } else if (count && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
                            this.setState({index: (index + count + (event.key === 'ArrowUp' ? -1 : 1)) % count});
                        } else {
                            return;
                        }
                        event.preventDefault();
                        event.stopPropagation();
                    }}
                />
                {!this.state.query && direction.value && (
                    <button type="button" className="mindmap-outline-return" data-direction={direction.value} onClick={onReturn}>
                        <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M8 14V2m-5 5 5-5 5 5" /></svg>
                        {translate('returnToSelection')}
                    </button>
                )}
                {!!count && <span role="status">{`${index + 1} / ${count}`}</span>}
                {!!this.state.query && (
                    <button
                        type="button"
                        aria-label={clear}
                        title={clear}
                        onMouseDown={event => event.preventDefault()}
                        onClick={() => {
                            this._input.current?.focus({preventScroll: true});
                            this._filter('');
                        }}
                    >
                        <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m4 4 8 8m0-8-8 8" /></svg>
                    </button>
                )}
                {query && (count ? (
                    <MatchList
                        key={query}
                        listId={listId}
                        ids={ids}
                        index={index}
                        label={label}
                        notes={notes}
                        noteLabel={translate('note')}
                        resultPath={resultPath}
                        onGoTo={choose}
                    />
                ) : <div className="mindmap-outline-empty" role="status">{translate('noResults')}</div>)}
            </div>
        );
    }
}
