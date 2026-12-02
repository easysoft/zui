import Path from 'node:path';
import {tmpdir} from 'node:os';
import fs from 'fs-extra';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';
import {createLibFromPackageJson} from '../../scripts/libs/query';
import {DocsSync} from '../../scripts/docs/sync';
import {createDocsWatcher} from '../../scripts/docs/watch';

let root: string;
let sync: DocsSync;
let closeWatcher: (() => Promise<void>) | undefined;

beforeEach(async () => {
    // Native filesystem notifications are unavailable in some sandboxed runners.
    vi.stubEnv('CHOKIDAR_USEPOLLING', 'true');
    root = await fs.mkdtemp(Path.join(tmpdir(), 'zui-docs-sync-'));
    await fs.ensureDir(Path.join(root, 'docs/docs'));
    sync = new DocsSync(root);
});

afterEach(async () => {
    await closeWatcher?.();
    closeWatcher = undefined;
    await fs.remove(root);
    vi.unstubAllEnvs();
});

function extension() {
    const path = Path.join(root, 'external collection', 'widgets');
    return createLibFromPackageJson({name: '@fixture/widgets', version: '1.0.0'}, {
        sourceType: 'exts', path, packageJsonPath: Path.join(path, 'package.json'),
    });
}

test('initial and incremental docs/assets use the same mapping for external collections', async () => {
    const lib = extension();
    const asset = Path.join(lib.zui.path, 'assets/nested/icon.svg');
    const markdown = Path.join(lib.zui.path, 'docs/example.md');
    await fs.outputFile(asset, 'first asset');
    await fs.outputFile(markdown, '---\ncategory: lib/forms\n---\n# first doc');
    await sync.prepare([lib]);
    const assetTarget = Path.join(root, 'docs/_/public/assets/@fixture/widgets/nested/icon.svg');
    const docTarget = Path.join(root, 'docs/_/lib/forms/@fixture/widgets/example.md');
    expect(await fs.readFile(assetTarget, 'utf8')).toBe('first asset');
    expect(await fs.readFile(docTarget, 'utf8')).toBe(await fs.readFile(markdown, 'utf8'));
    await fs.writeFile(asset, 'second asset');
    await sync.update(asset, false, lib);
    expect(await fs.readFile(assetTarget, 'utf8')).toBe('second asset');
    await sync.update(markdown, true, lib);
    expect(await fs.pathExists(docTarget)).toBe(false);
});

test('sync rejects outside paths and propagates copy failures', async () => {
    const lib = extension();
    await expect(sync.update(Path.join(root, 'unselected/file.md'), false, lib)).rejects.toThrow('outside');
    await expect(sync.update(Path.join(lib.zui.path, 'assets/missing.svg'), false, lib)).rejects.toMatchObject({code: 'ENOENT'});
});

test('watcher buffers preparation changes and only syncs the prepared library list', async () => {
    const lib = extension();
    const source = Path.join(lib.zui.path, 'assets/example.txt');
    const target = Path.join(root, 'docs/_/public/assets/@fixture/widgets/example.txt');
    await fs.outputFile(source, 'before');
    const watcher = createDocsWatcher([lib], root);
    closeWatcher = watcher.close;
    await watcher.ready;
    await fs.writeFile(source, 'during preparation');
    await expect.poll(() => watcher.pendingCount).toBeGreaterThan(0);
    expect(await fs.pathExists(target)).toBe(false);
    await watcher.start(sync);
    expect(await fs.readFile(target, 'utf8')).toBe('during preparation');
    await fs.outputFile(Path.join(root, 'lib/unselected/assets/unselected.txt'), 'do not copy');
    await fs.writeFile(source, 'remove immediately');
    await fs.remove(source);
    await expect.poll(() => fs.pathExists(target)).toBe(false);
    expect(await fs.pathExists(Path.join(root, 'docs/_/public/assets/unselected/unselected.txt'))).toBe(false);
    await watcher.close();
    closeWatcher = undefined;
    await fs.outputFile(source, 'after shutdown');
    expect(await fs.pathExists(target)).toBe(false);
});

test('watcher discovers docs and assets directories created after startup', async () => {
    const lib = extension();
    await fs.ensureDir(lib.zui.path);
    const watcher = createDocsWatcher([lib], root);
    closeWatcher = watcher.close;
    await watcher.start(sync);
    await fs.outputFile(Path.join(lib.zui.path, 'assets/new.svg'), '<svg/>');
    await fs.outputFile(Path.join(lib.zui.path, 'docs/new.md'), '---\ncategory: lib/forms\n---\n# New');
    await expect.poll(() => fs.pathExists(Path.join(root, 'docs/_/public/assets/@fixture/widgets/new.svg'))).toBe(true);
    await expect.poll(() => fs.pathExists(Path.join(root, 'docs/_/lib/forms/@fixture/widgets/new.md'))).toBe(true);
});

test('watcher reports an incremental copy failure instead of continuing silently', async () => {
    const lib = extension();
    const source = Path.join(lib.zui.path, 'assets/example.txt');
    await fs.outputFile(source, 'before');
    await fs.outputFile(Path.join(root, 'docs/_/public/assets'), 'a file blocks the output directory');
    const watcher = createDocsWatcher([lib], root);
    closeWatcher = async () => {
        await watcher.close().catch(() => undefined);
    };
    await watcher.start(sync);
    const failed = expect(watcher.failure).rejects.toThrow();
    await fs.writeFile(source, 'after');
    await failed;
});

test('the page manifest maps real sources, sidebar labels and headings to published pages', async () => {
    const lib = extension();
    const builtin = createLibFromPackageJson({name: '@zui/tree', version: '1'}, {
        path: Path.join(root, 'lib/tree'), packageJsonPath: Path.join(root, 'lib/tree/package.json'),
    });
    await fs.outputFile(Path.join(root, 'docs/docs/guide/about/changelog.md'), '# History');
    await fs.outputFile(Path.join(root, 'docs/docs/guide/start/index.md'), '# Start');
    await fs.outputFile(Path.join(builtin.zui.path, 'docs/index.md'), '---\ncategory: lib/navigation\nsidebarTitle: Tree nav\n---\n```sh\n# ignored\n```\n# Tree');
    await fs.outputFile(Path.join(lib.zui.path, 'docs/store.md'), '---\ncategory: guide/helpers\n---\n# Store');
    await sync.prepare([builtin, lib]);
    const pages = await fs.readJSON(Path.join(root, 'docs/_/doc-pages.json'));
    expect(pages).toEqual([
        {target: 'guide/about/changelog.md', title: 'History', category: 'guide/about', sourcePath: 'CHANGELOG.md'},
        {target: 'guide/helpers/@fixture/widgets/store.md', title: 'Store', category: 'guide/helpers', libName: '@fixture/widgets'},
        {target: 'guide/start/index.md', title: 'Start', category: 'guide/start', sourcePath: 'docs/docs/guide/start/index.md'},
        {target: 'lib/navigation/tree/index.md', title: 'Tree', category: 'lib/navigation', libName: '@zui/tree', sourcePath: 'lib/tree/docs/index.md', sidebarTitle: 'Tree nav'},
    ]);
});

test.each([
    ['docs/lib/components/old.md', '# Old', 'move the page directly'],
    ['docs/missing.md', '# Missing', 'missing category'],
    ['docs/unknown.md', '---\ncategory: lib/unknown\n---\n# X', 'unknown category'],
    ['docs/no-title.md', '---\ncategory: lib/forms\n---\nNo heading', 'level-one'],
])('invalid page %s identifies the source and how to fix it', async (path, content, reason) => {
    const lib = extension();
    const file = Path.join(lib.zui.path, path);
    await fs.outputFile(file, content);
    await expect(sync.prepare([lib])).rejects.toThrow(file);
    await expect(sync.prepare([lib])).rejects.toThrow(reason);
});

test('duplicate targets report both source files and preserve prepared content', async () => {
    const lib = extension();
    const source = Path.join(lib.zui.path, 'docs/index.md');
    const other = 'lib/forms/@fixture/widgets/index.md';
    await fs.outputFile(Path.join(root, 'docs/docs', other), '# Site page');
    await fs.outputFile(source, '---\ncategory: lib/forms\n---\n# Library page');
    await fs.outputFile(Path.join(root, 'docs/_/sentinel'), 'prepared');
    await expect(sync.prepare([lib])).rejects.toThrow(/Duplicate documentation output.*docs\/docs.*widgets\/docs\/index.md/);
    expect(await fs.readFile(Path.join(root, 'docs/_/sentinel'), 'utf8')).toBe('prepared');
});

test('watcher updates only the edited page, moves its modules and removes stale routes', async () => {
    const lib = extension();
    const page = Path.join(lib.zui.path, 'docs/index.md');
    const markdown = (category: string, body = '') => `---\ncategory: ${category}\n---\n# Example\n${body}`;
    const published = (category: string, file: string) => Path.join(root, 'docs/_', category, '@fixture/widgets', file);
    const manifest = Path.join(root, 'docs/_/doc-pages.json');
    await fs.outputFile(page, markdown('lib/forms'));
    await fs.outputFile(Path.join(lib.zui.path, 'docs/shared.js'), 'export default 1;');
    await fs.outputFile(Path.join(lib.zui.path, 'docs/store.md'), markdown('guide/helpers'));
    const watcher = createDocsWatcher([lib], root);
    closeWatcher = watcher.close;
    await watcher.ready;
    await sync.prepare([lib]);
    await watcher.start(sync);
    const before = await fs.stat(manifest);
    const sibling = await fs.stat(published('guide/helpers', 'store.md'));
    await fs.writeFile(page, markdown('lib/forms', 'New body'));
    await expect.poll(() => fs.readFile(published('lib/forms', 'index.md'), 'utf8')).toContain('New body');
    expect((await fs.stat(manifest)).mtimeMs).toBe(before.mtimeMs);
    expect((await fs.stat(published('guide/helpers', 'store.md'))).mtimeMs).toBe(sibling.mtimeMs);
    await fs.writeFile(page, markdown('lib/data'));
    await expect.poll(() => fs.pathExists(published('lib/data', 'shared.js'))).toBe(true);
    expect(await fs.pathExists(published('lib/forms', 'index.md'))).toBe(false);
    expect(await fs.pathExists(published('lib/forms', 'shared.js'))).toBe(false);
    expect(await fs.pathExists(published('guide/helpers', 'shared.js'))).toBe(true);
    await fs.rename(page, Path.join(lib.zui.path, 'docs/renamed.md'));
    await expect.poll(async () => (await fs.readJSON(manifest)).map((item: {target: string}) => item.target)).toEqual([
        'guide/helpers/@fixture/widgets/store.md', 'lib/data/@fixture/widgets/renamed.md',
    ]);
    await fs.remove(Path.join(lib.zui.path, 'docs/renamed.md'));
    await expect.poll(() => fs.pathExists(published('lib/data', 'shared.js'))).toBe(false);
    expect(await fs.pathExists(published('guide/helpers', 'shared.js'))).toBe(true);
});

test('incremental collisions leave the old page and manifest usable for a retry', async () => {
    const lib = extension();
    const site = Path.join(root, 'docs/docs/lib/data/@fixture/widgets/index.md');
    const source = Path.join(lib.zui.path, 'docs/index.md');
    const published = Path.join(root, 'docs/_/lib/forms/@fixture/widgets/index.md');
    const manifest = Path.join(root, 'docs/_/doc-pages.json');
    await fs.outputFile(site, '# Site page');
    await fs.outputFile(source, '---\ncategory: lib/forms\n---\n# Library page');
    await sync.prepare([lib]);
    const before = await fs.readFile(manifest, 'utf8');
    await fs.writeFile(source, '---\ncategory: lib/data\n---\n# Modified');
    await expect(sync.update(source, false, lib)).rejects.toThrow('Duplicate documentation output');
    expect(await fs.readFile(manifest, 'utf8')).toBe(before);
    expect(await fs.readFile(published, 'utf8')).toContain('# Library page');
    await fs.remove(site);
    await sync.update(site, true);
    await sync.update(source, false, lib);
    expect(await fs.pathExists(published)).toBe(false);
    expect(await fs.readFile(Path.join(root, 'docs/_/lib/data/@fixture/widgets/index.md'), 'utf8')).toContain('# Modified');
});

test('library names stay in the declared category and site sources cannot overwrite the manifest', async () => {
    const lib = extension();
    lib.zui.name = '../misplaced';
    await fs.outputFile(Path.join(lib.zui.path, 'docs/index.md'), '---\ncategory: lib/forms\n---\n# Example');
    await expect(sync.prepare([lib])).rejects.toThrow('invalid library documentation name');
    await fs.outputFile(Path.join(root, 'docs/docs/doc-pages.json'), '{}');
    await expect(sync.prepare([])).rejects.toThrow('invalid documentation output');
});
