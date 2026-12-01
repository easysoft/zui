import {act, fireEvent, render} from '@testing-library/preact';
import {createRef} from 'preact';
import {describe, expect, it, vi} from 'vitest';
import {List} from '@zui/list/react';
import {Menu, SearchMenu} from '@zui/menu/react';
import {Nav} from '@zui/nav/react';
import {Toolbar} from '@zui/toolbar/react';

describe('list datalist sources', () => {
    it('reads later siblings on load and reuses the snapshot across display batches', () => {
        const ref = createRef<List>();
        const onLoad = vi.fn();
        const fetch = vi.fn();
        vi.stubGlobal('fetch', fetch);
        const {getByText, container} = render(
            <div>
                <List ref={ref} items="#teams:list" maxVisibleItems={1} showMoreText="More" onLoad={onLoad} />
                <datalist id="teams:list">
                    <option value="1" label="First" />
                    <option value="2" label="Second" />
                </datalist>
            </div>,
        );
        expect(onLoad).toHaveBeenCalledOnce();
        expect(getByText('First')).toBeInTheDocument();
        container.querySelector('option')!.label = 'Changed';
        fireEvent.click(getByText('More'));
        expect(getByText('First')).toBeInTheDocument();
        expect(getByText('Second')).toBeInTheDocument();
        act(() => ref.current!.load());
        expect(getByText('Changed')).toBeInTheDocument();
        expect(onLoad).toHaveBeenCalledTimes(2);
        expect(fetch).not.toHaveBeenCalled();
    });

    it('switches freely between URLs, datalist references and arrays while an earlier request is pending', async () => {
        const source = document.createElement('datalist');
        source.id = 'teams';
        source.innerHTML = '<option value="1" label="Local" />';
        document.body.append(source);
        let respond!: (response: Response) => void;
        const fetch = vi.fn(() => new Promise<Response>((resolve) => {
            respond = resolve;
        }));
        vi.stubGlobal('fetch', fetch);
        const onLoad = vi.fn();
        const {rerender, getByText} = render(<List items="/api/teams" onLoad={onLoad} />);
        expect(fetch).toHaveBeenCalledOnce();
        rerender(<List items="#teams" onLoad={onLoad} />);
        expect(getByText('Local')).toBeInTheDocument();
        await act(async () => {
            respond(Response.json([{text: 'Stale'}]));
            await vi.advanceTimersByTimeAsync(0);
        });
        expect(onLoad).toHaveBeenCalledTimes(1);
        expect(getByText('Local')).toBeInTheDocument();
        rerender(<List items={[{text: 'Inline'}]} onLoad={onLoad} />);
        expect(getByText('Inline')).toBeInTheDocument();
        source.options[0].label = 'New local';
        rerender(<List items="#teams" onLoad={onLoad} />);
        expect(getByText('New local')).toBeInTheDocument();
        rerender(<List items="/api/teams#current" onLoad={onLoad} />);
        await act(async () => {
            respond(Response.json([{text: 'From URL'}]));
            await vi.advanceTimersByTimeAsync(0);
        });
        expect(getByText('From URL')).toBeInTheDocument();
        expect(fetch).toHaveBeenCalledTimes(2);
    });

    it('exposes the matching leaf and its ancestor for an initially filtered nested source', () => {
        const ref = createRef<SearchMenu>();
        const menu = (items: string) => (
            <div>
                <SearchMenu ref={ref} search="Match" underlineKeys={false} items={[{id: 'group', text: 'Group', items}]} />
                <datalist id="matches"><option value="1" label="Match this" /></datalist>
            </div>
        );
        const {getByText, rerender} = render(menu('#matches'));
        expect(getByText('Match this')).toBeInTheDocument();
        expect(getByText('Group').closest('[z-item]')).toHaveClass('has-match-child');
        expect(ref.current!.element!.parentElement).not.toHaveClass('no-match-child');
        rerender(menu('#missing'));
        expect(getByText('Group').closest('[z-item]')).not.toHaveClass('has-match-child');
        expect(ref.current!.element!.parentElement).toHaveClass('no-match-child');
    });

    it('forwards a datalist shorthand through Menu, Nav and Toolbar', () => {
        const {getAllByText} = render(
            <div>
                {Menu.render('#actions', [])}
                {Nav.render('#actions', [])}
                {Toolbar.render(() => '#actions', [])}
                <datalist id="actions"><option value="save" label="Save" /></datalist>
            </div>,
        );
        expect(getAllByText('Save')).toHaveLength(3);
    });

    it('stops recursive datalist references along each branch while allowing siblings to share one', () => {
        document.body.innerHTML = `
            <datalist id="parents">
                <option label="Self" items="#parents"></option>
                <option label="Left" items="#children"></option>
                <option label="Right" items="#children"></option>
            </datalist>
            <datalist id="children">
                <option label="Back to parent" items="#parents"></option>
                <option label="Shared leaf"></option>
            </datalist>`;
        const getElementById = document.getElementById.bind(document);
        const reads: string[] = [];
        vi.spyOn(document, 'getElementById').mockImplementation((id) => {
            if (id === 'parents' || id === 'children') {
                reads.push(id);
                // Bound the fixture even if a regression starts recursively mounting lists.
                if (reads.length > 3) {
                    return null;
                }
            }
            return getElementById(id);
        });
        const {getByText, getAllByText} = render(<Menu items="#parents" defaultNestedShow />);
        expect(reads).toEqual(['parents', 'children', 'children']);
        expect(getByText('Self').closest('[z-item]')).not.toHaveClass('is-nested');
        expect(getAllByText('Shared leaf')).toHaveLength(2);
        expect(getAllByText('Back to parent')).toHaveLength(2);
    });
});
