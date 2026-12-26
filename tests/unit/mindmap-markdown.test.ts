import MarkdownIt from 'markdown-it';
import {describe, expect, it} from 'vitest';
import {parseOutline, toMarkdown} from '../../lib/mindmap/src/markdown';
import {normalizeTree} from '../../lib/mindmap/src/model';

describe('Mindmap Markdown', () => {
    it('copies only titles, in tree order, including hidden nodes', () => {
        const root = normalizeTree({text: '项目', data: {owner: 'Private'}, children: [
            {text: '设计', collapsed: true, children: [{text: '草稿\n评审', caption: 'Internal'}]},
            {text: '交付', color: '#cc66ff'},
        ]});
        expect(toMarkdown([root])).toBe('- 项目\n  - 设计\n    - 草稿<br>评审\n  - 交付');
        expect(toMarkdown(root.children!)).toBe('- 设计\n  - 草稿<br>评审\n- 交付');
    });

    it('round trips special characters and manual line breaks without injecting Markdown or HTML', () => {
        const titles = ['# 标题', '- 项目', '1. 列表', '2) 编号', '---', '**原文**', '[链接](url)', '<img src=x>', '<br>', 'A\nB', '\nC\n', 'C:\\tmp', '', '&#8203;'];
        const list = toMarkdown(titles.map(text => normalizeTree({text})));
        const html = new MarkdownIt({html: true}).render(list);
        expect(html).not.toMatch(/<(?:img|a|strong|hr)\b/);
        expect(html.match(/<li>/g)).toHaveLength(titles.length);
        expect(html).toContain('&lt;img src=x&gt;');
        expect(parseOutline(list).map(node => node.text)).toEqual(titles);
        expect(parseOutline('普通<br>文本')[0].text).toBe('普通<br>文本');
    });
});
