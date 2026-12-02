import Path from 'node:path';
import glob from 'fast-glob';
import fs from 'fs-extra';
import {isWithin} from '../build/paths';
import type {LibInfo} from '../libs/lib-info';
import {pageManifest, readDocPage, type DocPage} from './pages';

interface Source {
    file: string;
    lib?: LibInfo;
    page?: DocPage;
    content?: string;
    module?: string;
    targets: string[];
}

export class DocsSync {
    private readonly docsDir: string;
    private readonly sources = new Map<string, Source>();
    private readonly owners = new Map<string, string>();

    constructor(private readonly root: string) {
        this.docsDir = Path.resolve(root, 'docs/_');
    }

    private async read(file: string, lib?: LibInfo): Promise<Source> {
        const base = lib?.zui.path ?? Path.join(this.root, 'docs/docs');
        if (!isWithin(file, base) || Path.resolve(file) === Path.resolve(base)) {
            throw new Error(`Documentation source "${file}" is outside "${base}".`);
        }
        if (lib && (lib.zui.name.includes('\\') || lib.zui.name.split('/').some(part => !part || part === '.' || part === '..'))) {
            throw new Error(`${file}: invalid library documentation name "${lib.zui.name}". Use a library name or scoped package name.`);
        }
        const relative = Path.relative(base, file).split(Path.sep).join('/');
        const source: Source = {file, lib, targets: []};
        if (lib && relative.startsWith('assets/')) {
            source.targets = [Path.posix.join('public/assets', lib.zui.name, relative.slice(7))];
        } else if (lib && !relative.startsWith('docs/')) {
            throw new Error(`Invalid documentation source "${file}"; use docs/ or assets/.`);
        } else if (relative.endsWith('.md') && (lib || !relative.startsWith('public/'))) {
            if (lib && relative.slice(5).includes('/')) {
                throw new Error(`${file}: move the page directly to docs/ and add YAML frontmatter, for example "category: lib/feedback".`);
            }
            source.content = await fs.readFile(file, 'utf8');
            source.page = readDocPage(file, source.content, this.root, lib);
            source.targets = [source.page.target];
        } else if (lib) {
            source.module = relative.slice(5);
        } else {
            source.targets = [relative];
        }
        return source;
    }

    private moduleTargets(source: Source, libPages: Iterable<Source>) {
        const targets = new Set<string>();
        for (const {lib, page} of libPages) {
            if (page && lib === source.lib) {
                targets.add(Path.posix.join(Path.posix.dirname(page.target), source.module!));
            }
        }
        return [...targets];
    }

    private async apply(changes: Map<string, Source | undefined>, initial = false) {
        const claimed = new Map<string, string>();
        for (const source of changes.values()) {
            if (!source) continue;
            for (const target of source.targets) {
                const key = target.toLowerCase();
                if (!isWithin(Path.resolve(this.docsDir, target), this.docsDir) || key === pageManifest || key === pageManifest + '.tmp' || key.startsWith('.vitepress/')) {
                    throw new Error(`${source.file}: invalid documentation output "${target}". Change the source path or category.`);
                }
                const previous = this.owners.get(key);
                const conflict = claimed.get(key) ?? (previous && !changes.has(previous) ? previous : undefined);
                if (conflict) {
                    throw new Error(`Duplicate documentation output "${target}" from "${conflict}" and "${source.file}". Change the filename or category.`);
                }
                claimed.set(key, source.file);
            }
        }
        if (initial) {
            await fs.ensureDir(this.docsDir);
            for (const entry of await fs.readdir(this.docsDir)) {
                if (entry !== '.vitepress' && entry !== 'public') await fs.remove(Path.join(this.docsDir, entry));
            }
        }

        for (const source of changes.values()) {
            if (!source) continue;
            for (const target of source.targets) {
                const path = Path.join(this.docsDir, target);
                await fs.ensureDir(Path.dirname(path));
                if (source.content === undefined) await fs.copyFile(source.file, path);
                else await fs.writeFile(path, source.content);
            }
            // Keep the metadata and targets for watch events, not the entire site in memory.
            delete source.content;
        }

        let metadataChanged = initial;
        for (const [file, source] of changes) {
            const previous = this.sources.get(file);
            metadataChanged ||= JSON.stringify(previous?.page) !== JSON.stringify(source?.page);
            for (const target of previous?.targets ?? []) {
                const key = target.toLowerCase();
                if (!claimed.has(key)) await fs.remove(Path.join(this.docsDir, target));
                this.owners.delete(key);
            }
            if (source) this.sources.set(file, source);
            else this.sources.delete(file);
        }
        for (const [key, owner] of claimed) this.owners.set(key, owner);
        if (metadataChanged) {
            const pages = [...this.sources.values()].flatMap(source => source.page ? [source.page] : []);
            pages.sort((a, b) => a.target < b.target ? -1 : a.target > b.target ? 1 : 0);
            const manifest = Path.join(this.docsDir, pageManifest);
            await fs.outputJSON(manifest + '.tmp', pages, {spaces: 2});
            await fs.rename(manifest + '.tmp', manifest);
        }
    }

    async prepare(libs: readonly LibInfo[]) {
        const changes = new Map<string, Source>();
        const collect = async (base: string, patterns: string[], lib?: LibInfo) => {
            const files = await glob(patterns, {cwd: base, absolute: true, onlyFiles: true});
            for (const file of files) changes.set(file, await this.read(file, lib));
        };
        await collect(Path.join(this.root, 'docs/docs'), ['**/*']);
        for (const lib of libs) await collect(lib.zui.path, ['docs/**/*', 'assets/**/*'], lib);
        for (const source of changes.values()) {
            if (source.module) source.targets = this.moduleTargets(source, changes.values());
        }
        const snapshot = new Map<string, Source | undefined>(changes);
        for (const file of this.sources.keys()) {
            if (!snapshot.has(file)) snapshot.set(file, undefined);
        }
        await this.apply(snapshot, true);
    }

    async update(file: string, remove: boolean, lib?: LibInfo) {
        const previous = this.sources.get(file);
        const source = remove ? undefined : await this.read(file, lib);
        const changes = new Map<string, Source | undefined>([[file, source]]);
        if (source?.module) source.targets = this.moduleTargets(source, this.sources.values());
        if (lib && previous?.page?.category !== source?.page?.category) {
            // Sibling imports must follow the first or last page in a category.
            const peers = [...this.sources.values()].filter(peer => peer.lib === lib && peer.file !== file);
            const pages = source ? [...peers, source] : peers;
            for (const peer of peers) {
                if (!peer.module) continue;
                const targets = this.moduleTargets(peer, pages);
                if (targets.length !== peer.targets.length || targets.some(target => !peer.targets.includes(target))) {
                    changes.set(peer.file, {...peer, targets});
                }
            }
        }
        await this.apply(changes);
    }
}
