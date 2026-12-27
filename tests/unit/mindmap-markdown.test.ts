import MarkdownIt from 'markdown-it';
import {describe, expect, it} from 'vitest';
import {markdownRoot, parseMarkdown, parseOutline, toMarkdown} from '../../lib/mindmap/src/markdown';
import {normalizeTree} from '../../lib/mindmap/src/model';

describe('Mindmap Markdown', () => {
    it('imports UTF-8 files with a BOM and preserves a single root or wraps multiple roots', () => {
        const roots = parseMarkdown('\uFEFF- First\r\n  - One<br>Two\r\n- Second');
        expect(roots).toMatchObject([{text: 'First', children: [{text: 'One\nTwo'}]}, {text: 'Second'}]);
        expect(markdownRoot(roots, 'Filename')).toEqual({text: 'Filename', children: roots});
        expect(markdownRoot(roots.slice(0, 1), 'Ignored')).toBe(roots[0]);
        expect(parseMarkdown('\uFEFF \r\n\t')).toEqual([]);
        expect(parseMarkdown('not\0text')).toEqual([]);
    });

    it('recognizes task markers on list items only, before decoding escaped title text', () => {
        const source = [
            '# [x] Heading', '- [ ] Parent', '  1. [X] Ready', '  2) [ ] Next', '+ [x]\tDone', '* [ ]',
            '- \\[x\\] Literal', '- [X]word', '- [ ](url)', '- [y] Other', '[x] Note', '```txt', '- [x] Code', '```',
        ].join('\r\n');
        const [heading] = parseMarkdown('\uFEFF' + source);
        expect(heading).not.toHaveProperty('taskState');
        expect(heading.text).toBe('[x] Heading');
        const nodes = heading.children!;
        expect(nodes[0]).toMatchObject({text: 'Parent', taskState: 'todo', children: [
            {text: 'Ready', taskState: 'done'}, {text: 'Next', taskState: 'todo'},
        ]});
        expect(nodes[1]).toMatchObject({text: 'Done', taskState: 'done'});
        expect(nodes[2]).toMatchObject({text: '', taskState: 'todo'});
        expect(nodes.slice(3).map(node => node.text)).toEqual(['[x] Literal', '[X]word', '[ ](url)', '[y] Other', '[x] Note', '```txt', '- [x] Code', '```']);
        expect(nodes.slice(3).some(node => 'taskState' in node)).toBe(false);
        expect(parseOutline('```markdown\n- [x] A\n```')).toMatchObject([{text: 'A', taskState: 'done'}]);
    });

    it('round trips task groups with ordinary siblings, empty titles and folded children in either format', () => {
        const tree = normalizeTree({text: 'Plan', data: {private: true}, children: [
            {text: 'Group', collapsed: true, children: [
                {text: 'Notes'}, {text: 'Ship\ntoday', taskState: 'todo', children: [{text: '', taskState: 'done'}]},
                {text: '[x] Literal'}, {text: 'Done', taskState: 'done'},
            ]},
            {text: 'End', children: [{text: 'More'}]},
        ]});
        const list = '- Plan\n  - Group\n    - Notes\n    - [ ] Ship<br>today\n      - [x] &#8203;\n    - \\[x\\] Literal\n    - [x] Done\n  - End\n    - More';
        const heading = '# Plan\n## Group\n- Notes\n- [ ] Ship<br>today\n  - [x] &#8203;\n- \\[x\\] Literal\n- [x] Done\n## End\n### More';
        expect(toMarkdown([tree])).toBe(list);
        expect(toMarkdown([tree], 'heading')).toBe(heading);
        expect(toMarkdown([tree.children![0].children![1]], 'heading')).toBe('- [ ] Ship<br>today\n  - [x] &#8203;');
        for (const source of [list, heading]) {
            const restored = normalizeTree(parseMarkdown(source)[0]);
            expect(toMarkdown([restored])).toBe(list);
            expect(toMarkdown([restored], 'heading')).toBe(heading);
            expect(restored).not.toHaveProperty('data');
        }
        const html = new MarkdownIt().render(heading);
        expect(html).toContain('<li>[ ] Ship');
        expect(html).toContain('</ul>\n<h2>End</h2>');
    });

    it('copies only titles, in tree order, including hidden nodes', () => {
        const root = normalizeTree({text: '项目', data: {owner: 'Private'}, children: [
            {text: '设计', collapsed: true, children: [{text: '草稿\n评审', caption: 'Internal'}]},
            {text: '交付', color: '#cc66ff'},
        ]});
        expect(toMarkdown([root])).toBe('- 项目\n  - 设计\n    - 草稿<br>评审\n  - 交付');
        expect(toMarkdown(root.children!)).toBe('- 设计\n  - 草稿<br>评审\n- 交付');
    });

    it('continues level six headings with nested lists and returns to headings for their siblings', () => {
        const outline = '# 一\n## 二\n### 三\n#### 四\n##### 五\n###### 六\n- 七\n  - 八\n- 七乙\n###### 六乙\n## 二乙';
        const tree = normalizeTree(parseOutline(outline)[0]);
        const source = toMarkdown([tree], 'heading');
        expect(source).toBe(outline);
        const html = new MarkdownIt().render(source);
        expect(html).toContain('<h6>六</h6>\n<ul>\n<li>七\n<ul>\n<li>八</li>');
        expect(html).toContain('</ul>\n<h6>六乙</h6>\n<h2>二乙</h2>');
    });

    it('round trips special characters and manual line breaks without injecting Markdown or HTML', () => {
        const titles = ['# 标题', '- 项目', '1. 列表', '2) 编号', '---', '**原文**', '[链接](url)', '<img src=x>', '<br>', 'A\nB', '\nC\n', 'C:\\tmp', '', '&#8203;'];
        const list = toMarkdown(titles.map(text => normalizeTree({text})));
        const html = new MarkdownIt({html: true}).render(list);
        expect(html).not.toMatch(/<(?:img|a|strong|hr)\b/);
        expect(html.match(/<li>/g)).toHaveLength(titles.length);
        expect(html).toContain('&lt;img src=x&gt;');
        expect(parseOutline(list).map(node => node.text)).toEqual(titles);
        const headings = toMarkdown(titles.map(text => normalizeTree({text})), 'heading');
        expect(parseOutline(headings).map(node => node.text)).toEqual(titles);
        expect(parseOutline('普通<br>文本')[0].text).toBe('普通<br>文本');
    });
});
