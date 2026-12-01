import {describe, expect, it} from 'vitest';
import {dom} from '@zui/core';

describe('datalist items', () => {
    it('reads an ordered snapshot by exact ID and preserves option attributes', () => {
        const doc = document.implementation.createHTMLDocument();
        doc.body.innerHTML = `
            <datalist id="form:teams.1">
                <option value="dev" label="研发" text="ignored" disabled="false" selected data-code="001" aria-checked="false"></option>
                <option value="qa" text="测试" headingreset>body</option>
                <option>运维</option>
                <option value="设计"></option>
                <option value="" label=""></option>
            </datalist>`;
        const items = dom.getDatalistItems('#form:teams.1', doc);
        expect(items).toEqual([
            {value: 'dev', text: '研发', disabled: true, selected: true, 'data-code': '001', 'aria-checked': 'false'},
            {value: 'qa', text: '测试', headingreset: true},
            {value: '运维', text: '运维'},
            {value: '设计', text: '设计'},
            {value: '', text: ''},
        ]);
        doc.querySelector('option')!.remove();
        expect(items).toHaveLength(5);
        expect(dom.getDatalistItems('#form:teams.1', doc)).toHaveLength(4);
    });

    it('recognizes only a leading hash and returns no items for invalid targets', () => {
        const doc = document.implementation.createHTMLDocument();
        doc.body.innerHTML = '<select id="teams"><option>dev</option></select>';
        expect(dom.isDatalistRef('#')).toBe(true);
        expect(dom.isDatalistRef('/api/items#teams')).toBe(false);
        expect(dom.isDatalistRef({url: '#teams'})).toBe(false);
        expect(dom.getDatalistItems('#', doc)).toEqual([]);
        expect(dom.getDatalistItems('#missing', doc)).toEqual([]);
        expect(dom.getDatalistItems('#teams', doc)).toEqual([]);
    });
});
