import type {MindmapNodeInput} from './types';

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
        let level: number;
        if (heading) {
            level = heading[1].length;
            title = heading[2].replace(/[ \t]#+$/, '').trimEnd();
        } else {
            // Indented text and list items start below all six possible heading levels.
            const start = line.search(/\S/);
            let indent = 0;
            for (let i = 0; i < start; i++) {
                indent += line[i] === '\t' ? 4 - indent % 4 : 1;
            }
            level = 7 + indent;
            if (markdown) {
                title = content.replace(/^(?:[-+*]|\d{1,9}[.)])[ \t]+/, '');
            }
        }
        while (stack.at(-1)!.level >= level) {
            stack.pop();
        }
        const children: MindmapNodeInput[] = [];
        stack.at(-1)!.children.push({text: title, children});
        stack.push({level, children});
    }
    return roots;
}
