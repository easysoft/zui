import type {MindmapMarkdownOptions, MindmapNode, MindmapNodeInput, MindmapTaskState} from './types';

/** Serialize titles, task state and hierarchy without DOM, IDs or business data. */
export function toMarkdown(roots: readonly MindmapNode[], format: MindmapMarkdownOptions['format'] = 'list') {
    const lines: string[] = [];
    const visit = (nodes: readonly MindmapNode[], depth: number, headings: number) => {
        // Mixing headings and list items at the same depth would reparent the list under a sibling.
        const levels = depth < headings && nodes.some(node => node.taskState) ? depth : headings;
        const prefix = depth < levels ? '#'.repeat(depth + 1) : `${'  '.repeat(depth - levels)}-`;
        for (const node of nodes) {
            const text = node.text.replace(/^[ \t]+/, '')
                .replace(/[\\`*_~[\]#<>&|]/g, '\\$&')
                .replace(/^(\d{1,9})([.)])(?=\s|$)/, '$1\\$2')
                .replace(/^[-+](?=\s|$)|^-(?=--)/, '\\$&')
                .replace(/\r\n?|\n/g, '<br>').trimEnd();
            const task = node.taskState ? (node.taskState === 'done' ? '[x] ' : '[ ] ') : '';
            lines.push(`${prefix} ${task}${text || '&#8203;'}`);
            if (node.children) {
                visit(node.children, depth + 1, levels);
            }
        }
    };
    visit(roots, 0, format === 'heading' ? 6 : 0);
    return lines.join('\n');
}

/** Decode explicit escapes only in Markdown titles, leaving plain outlines and code untouched. */
function readTitle(text: string) {
    return text === '&#8203;' ? '' : text.replace(/\\([\\`*_~[\]#<>&|.+)-])|<br>/g, (_match, escaped?: string) => escaped ?? '\n');
}

/** Use the clipboard grammar for files too. A BOM must not indent the first list item. */
export function parseMarkdown(text: string): MindmapNodeInput[] {
    return typeof text === 'string' && !text.includes('\0') ? parseOutline(text.replace(/^\uFEFF/, '')) : [];
}

/** A document needs one root, while appending keeps top-level entries as siblings. */
export function markdownRoot(roots: MindmapNodeInput[], title: string): MindmapNodeInput {
    return roots.length === 1 ? roots[0] : {text: title, children: roots};
}

/** Headings own the indented outline below them. Missing levels never create empty nodes. */
export function parseOutline(text: string) {
    const lines = text.split(/\r\n?|\n/).filter(line => line.trim());
    const wrapper = lines[0]?.trim().match(/^(```|~~~)\s*(?:md|markdown)$/i);
    if (wrapper && lines.at(-1)!.trim() === wrapper[1]) {
        lines.shift();
        lines.pop();
    }
    const roots: MindmapNodeInput[] = [];
    const stack = [{level: 0, children: roots}];
    let fence: string | undefined;
    for (const line of lines) {
        const content = line.trim();
        const boundary = content.match(/^(?:`{3,}|~{3,})/)?.[0];
        const markdown = !fence && !boundary;
        if (!fence) {
            fence = boundary;
        } else if (content === fence) {
            fence = undefined;
        }
        const heading = markdown && /^(#{1,6})[ \t]+(.+)$/.exec(content);
        let title = content;
        let taskState: MindmapTaskState | undefined;
        let level: number;
        if (heading) {
            level = heading[1].length;
            title = readTitle(heading[2].replace(/[ \t]#+$/, '').trimEnd());
        } else {
            // Indented text and list items start below all six possible heading levels.
            const start = line.search(/\S/);
            let indent = 0;
            for (let i = 0; i < start; i++) {
                indent += line[i] === '\t' ? 4 - indent % 4 : 1;
            }
            level = 7 + indent;
            if (markdown) {
                const item = /^(?:[-+*]|\d{1,9}[.)])[ \t]+(.+)$/.exec(content);
                if (item) {
                    // Match only unescaped task markers at the start of real Markdown list items.
                    const marker = /^\[([ xX])\](?:[ \t]+|$)/.exec(item[1]);
                    if (marker) {
                        taskState = marker[1] === ' ' ? 'todo' : 'done';
                    }
                    title = readTitle(marker ? item[1].slice(marker[0].length) : item[1]);
                }
            }
        }
        while (stack.at(-1)!.level >= level) {
            stack.pop();
        }
        const children: MindmapNodeInput[] = [];
        const node: MindmapNodeInput = {text: title, children};
        if (taskState) {
            node.taskState = taskState;
        }
        stack.at(-1)!.children.push(node);
        stack.push({level, children});
    }
    return roots;
}
