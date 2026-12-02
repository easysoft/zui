import Path from 'node:path';
import {load, JSON_SCHEMA} from 'js-yaml';
import MarkdownIt from 'markdown-it';
import type {LibInfo} from '../libs/lib-info';
import {isDocCategory} from './categories';

export const pageManifest = 'doc-pages.json';

export interface DocPage {
    target: string;
    title: string;
    category?: string;
    sidebarTitle?: string;
    sourcePath?: string;
    libName?: string;
}

const markdown = new MarkdownIt({html: true});

function firstHeading(body: string) {
    // Almost every library page starts with its title, including the largest examples.
    const first = /^(?:[ \t]*\r?\n)* {0,3}#[ \t]+([^\r\n]+)/.exec(body);
    if (first) return first[1].replace(/\s+#+\s*$/, '').trim();
    const tokens = markdown.parse(body, {});
    const index = tokens.findIndex(token => token.type === 'heading_open' && token.tag === 'h1' && !token.level);
    return index >= 0 ? tokens[index + 1].content.trim() : '';
}

export function readDocPage(file: string, content: string, root: string, lib?: LibInfo): DocPage {
    const header = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(content);
    const hasHeader = header?.index === 0;
    const metadata = hasHeader ? load(header[1], {schema: JSON_SCHEMA, filename: file}) : undefined;
    const fields = metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? metadata as Record<string, unknown> : {};
    const title = firstHeading(hasHeader ? content.slice(header[0].length) : content);
    const relative = Path.relative(root, file).split(Path.sep).join('/');
    if (!lib) {
        const target = Path.posix.relative('docs/docs', relative);
        const category = target.split('/').slice(0, 2).join('/');
        return {
            target,
            title: title || (typeof fields.title === 'string' ? fields.title : ''),
            category: isDocCategory(category) ? category : undefined,
            sourcePath: target === 'guide/about/changelog.md' ? 'CHANGELOG.md' : relative,
        };
    }

    const {category, sidebarTitle} = fields;
    if (typeof category !== 'string' || !isDocCategory(category)) {
        throw new Error(`${file}: ${category === undefined ? 'missing' : 'unknown'} category. Set a registered category in YAML frontmatter, for example "category: lib/feedback".`);
    }
    if (sidebarTitle !== undefined && (typeof sidebarTitle !== 'string' || !sidebarTitle.trim())) {
        throw new Error(`${file}: sidebarTitle must be a non-empty string.`);
    }
    if (!title) throw new Error(`${file}: add a level-one Markdown heading for the page title.`);
    return {
        target: Path.posix.join(category, lib.zui.name, Path.basename(file)),
        title,
        category,
        sidebarTitle: sidebarTitle?.trim(),
        sourcePath: lib.zui.sourceType === 'build-in' && relative.startsWith('lib/') ? relative : undefined,
        libName: lib.name,
    };
}
