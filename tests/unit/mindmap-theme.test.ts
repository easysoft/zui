import {expect, it} from 'vitest';
import {createBranchPalette} from '../../lib/mindmap/src/layout';
import {resolveTheme} from '../../lib/mindmap/src/theme';

it('resolves presets and partial overrides without mutating either source', () => {
    const base = resolveTheme('forest');
    const theme = resolveTheme(Object.freeze({
        base: 'forest', branchColors: Object.freeze(['#137', '  ', '#624']),
        branch: Object.freeze({borderRadius: 0, fontWeight: 400}),
        root: Object.freeze({borderWidth: 3}), branchWidth: 0, lineWidth: 1.5,
    }));
    expect(theme.branchColors).toEqual(['#137', '#624']);
    expect(theme.branch).toEqual({...base.branch, borderRadius: 0, fontWeight: 400});
    expect(theme.root).toEqual({...base.root, '--mindmap-node-border': '3px'});
    expect(theme.node).toEqual(base.node);
    expect(theme.style).toMatchObject({'--mindmap-branch-width': '0px', '--mindmap-line-width': '1.5px'});
    expect(resolveTheme('forest')).toEqual(base);
});

it('falls back for unknown names and empty palettes and ignores invalid stroke widths', () => {
    for (const preset of ['missing', 'constructor', '__proto__', '']) {
        expect(resolveTheme(preset).name).toBe('default');
        expect(resolveTheme(preset).style).toEqual(resolveTheme().style);
    }
    const theme = resolveTheme({base: 'ink', branchColors: [''], root: {padding: 8}});
    expect(theme.branchColors).toEqual(resolveTheme('ink').branchColors);
    expect(theme.rootColor).toBe(resolveTheme('ink').rootColor);
    const empty = resolveTheme({branchColors: [], lineWidth: -1, branchWidth: Infinity});
    expect(empty.branchColors).toBeUndefined();
    expect(empty.style).toEqual(resolveTheme().style);
});

it('keeps branch slots stable across reordering and differently sized palettes', () => {
    const pick = createBranchPalette();
    const nodes = ['a', 'b', 'c', 'd'].map(id => ({id, text: id}));
    const original = nodes.map(node => pick(node));
    const reversed = [...nodes].reverse();
    expect(reversed.map(node => pick(node, ['red', 'green']))).toEqual(['green', 'red', 'green', 'red']);
    expect(reversed.map(node => pick(node, ['red', 'green', 'blue']))).toEqual(['red', 'blue', 'green', 'red']);
    expect(reversed.map(node => pick(node))).toEqual(original.reverse());
});
