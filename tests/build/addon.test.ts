import {promises as fs} from 'node:fs';
import {SourceMap} from 'node:module';
import {tmpdir} from 'node:os';
import Path from 'node:path';
import JSZip from 'jszip';
import {afterAll, beforeAll, expect, test, vi} from 'vitest';
import {buildAddonFixtures, buildDistribution} from '../helpers/addon-build';
import {withBrowserGlobals} from '../helpers/browser-globals';
import type {BuildAnalysisReport} from '../../scripts/build/analysis';

type Zui = typeof import('@zui/core') & typeof import('@zui/calendar') & typeof import('@zui/tabs') & typeof import('@zui/tooltip');
let dir: string;
const read = (file: string) => fs.readFile(Path.join(dir, file), 'utf8');
const report = async (path: string) => JSON.parse(await read(`${path}/build-analysis.json`)) as BuildAnalysisReport;

beforeAll(async () => {
    dir = await fs.mkdtemp(Path.join(tmpdir(), 'zui-addon-build-'));
    await buildAddonFixtures(dir);
    await buildDistribution(Path.join(dir, 'ordinary'), '--lib', 'calendar', '--analyze');
});

afterAll(async () => {
    if (dir) await fs.rm(dir, {recursive: true, force: true});
});

test('ships only the selected Calendar modules, with working source maps and smaller browser assets', async () => {
    const ordinary = await report('ordinary');
    const addon = await report('addons/calendar');
    expect(addon.externals).toEqual(expect.arrayContaining(['@zui/core', '@zui/list/react', '@zui/toolbar/react', '@zui/datetime-picker/i18n', 'preact']));
    expect(addon.files.map(file => file.file).sort()).toEqual(['calendar.css', 'calendar.js']);
    for (const file of addon.files) {
        const baseline = ordinary.files.find(item => item.file === `zui.${file.file}`)!;
        expect(file.packages.map(item => item.name)).toEqual(['@zui/calendar']);
        expect(file.bytes).toBeLessThan(baseline.bytes);
        expect(file.gzipBytes).toBeLessThan(baseline.gzipBytes);
    }
    const css = await read('addons/calendar/calendar.css');
    expect(css).toMatch(/\.calendar-header\{[^}]*display:flex/);
    expect(css).toContain('.calendar-month-view');
    expect(css).toContain('.calendar-event-list-item');
    expect(css).not.toMatch(/@apply|@keyframes -css-icon-spin|\.spinner|\.toolbar\{|\.list\{|box-sizing:border-box/);
    const script = await read('addons/calendar/calendar.js');
    const map = new SourceMap(JSON.parse(await read('addons/calendar/calendar.js.map')));
    const lines = script.split('calendar-header-nav')[0].split('\n');
    const location = map.findEntry(lines.length - 1, lines.at(-1)!.length);
    expect(location).toMatchObject({originalSource: expect.stringMatching(/calendar\/src\/component\/calendar-header\.tsx$/)});
});

test('ships one addon per library next to the host and matches a standalone Calendar build', async () => {
    for (const name of ['calendar', 'tabs']) {
        expect((await fs.readdir(Path.join(dir, 'zui', name))).sort()).toEqual([`${name}.css`, `${name}.js`, `${name}.js.map`]);
    }
    expect((await fs.readdir(Path.join(dir, 'zui/copy-btn'))).sort()).toEqual(['copy-btn.js', 'copy-btn.js.map']);
    for (const ext of ['js', 'css', 'js.map']) {
        expect(await read(`zui/calendar/calendar.${ext}`)).toBe(await read(`addons/calendar/calendar.${ext}`));
    }
    expect(await read('zui/zui.css')).not.toMatch(/\.calendar-header|\.tab-pane\{/);
    await withBrowserGlobals(async ({window}) => {
        window.eval(await read('zui/zui.js'));
        const zui = window.zui as Zui;
        for (const name of ['Calendar', 'Tabs', 'CopyBtn']) {
            expect(zui).not.toHaveProperty(name);
            expect(zui.getComponent(name)).toBeUndefined();
        }
        window.eval(await read('zui/tabs/tabs.js'));
        expect(zui.getComponent('Tabs')).toBe(zui.Tabs);
        expect(zui.Tabs).toBeTypeOf('function');
        expect(zui.Calendar).toBeUndefined();
        window.eval(await read('zui/calendar/calendar.js'));
        expect(zui.Calendar).toBeTypeOf('function');
        expect(zui.getComponent('Calendar')).toBe(zui.Calendar);
    });
});

test('preserves public URLs and archives the main build, individual addons and their reports together', async () => {
    const target = Path.join(dir, 'release');
    await buildDistribution(target, '--lib', 'core', '--lib', 'tree', '--lib', 'list', '--name', 'zui-lean',
        '--addon-lib', 'sortable', '--addon-lib', 'icons', '--no-minify', '--no-sourcemap', '--analyze', '--zip', Path.join(target, 'all.zip'));
    const archive = await JSZip.loadAsync(await fs.readFile(Path.join(target, 'all.zip')));
    for (const path of ['zui-lean.js', 'zui-lean.esm.js', 'build-analysis.json', 'icons/icons.css', 'icons/zenicon.woff',
        'sortable/sortable.js', 'sortable/sortable.min.js', 'sortable/sortable.css', 'sortable/build-analysis.json']) {
        expect(await archive.file(`release/${path}`)!.async('nodebuffer')).toEqual(await fs.readFile(Path.join(target, path)));
    }
    expect(Object.keys(archive.files).some(path => /\.map$|all\.zip$|\.addon-|sortable\/sortable\//.test(path))).toBe(false);
    expect(await read('release/icons/icons.css')).toContain('../icons/zenicon.woff');
    expect((await report('release/sortable')).files.map(file => file.file)).toEqual(['sortable.js', 'sortable.css']);
    expect((await report('release')).files.find(file => file.file === 'sortable/sortable.min.js')?.packages[0].name).toBe('@zui/sortable');
});

test('shares the host registry, runtime and language table and skips repeated scripts', async () => {
    await withBrowserGlobals(async ({window}) => {
        const script = await read('addons/calendar/calendar.js');
        expect(() => window.eval(script)).toThrow(/Missing global zui/);
        expect(window.zui).toBeUndefined();
        window.eval(await read('zui/zui.js'));
        const zui = window.zui as Zui;
        const {$, Component, i18n, reactComponents} = zui;
        expect(reactComponents.Toolbar).toBeTypeOf('function');
        expect(reactComponents.List).toBeTypeOf('function');
        expect(i18n.getLang('today')).toBe('今天');
        expect(i18n.getLang('monthNames')).toHaveLength(12);
        expect(i18n.getLang('weekNamesFull')).toBeUndefined();
        expect(zui.Calendar).toBeUndefined();
        expect(zui.getComponent('Calendar')).toBeUndefined();
        const addLang = vi.spyOn(i18n, 'addLang');
        window.eval(script);
        const {Calendar} = zui;
        window.eval(script);
        expect(window.zui).toBe(zui);
        expect(window.$).toBe($);
        expect(zui.$).toBe($);
        expect(zui.Component).toBe(Component);
        expect(zui.i18n).toBe(i18n);
        expect(zui.reactComponents).toBe(reactComponents);
        expect(zui.Calendar).toBe(Calendar);
        expect(Calendar.prototype).toBeInstanceOf(Component);
        expect(zui.getComponent('Calendar')).toBe(Calendar);
        expect(addLang).toHaveBeenCalledOnce();
        expect(i18n.getLang('weekNamesFull')).toHaveLength(7);
        expect(i18n.getLang('moreItems', [2])).toContain('2');
        expect(i18n.getLang('today')).toBe('今天');
        expect(window.zuiAddon).toBeUndefined();
        expect(window.zuiPreact).toBeUndefined();
        expect(window.calendar).toBeUndefined();
    });
});

test('combines multiple entries in order and uses their actual exports', async () => {
    expect((await fs.readdir(Path.join(dir, 'addons/extras'))).sort()).toEqual(['extras.css', 'extras.js']);
    const css = await read('addons/extras/extras.css');
    expect(css.indexOf('.calendar-header')).toBeGreaterThanOrEqual(0);
    expect(css.indexOf('.tab-pane')).toBeGreaterThan(css.indexOf('.calendar-header'));
    const script = await read('addons/extras/extras.js');
    expect(script).not.toContain('sourceMappingURL=');
    await withBrowserGlobals(async ({window}) => {
        window.eval(await read('zui/zui.js'));
        window.eval(script);
        const {Calendar, Tabs} = window.zui as Zui;
        window.eval(script);
        expect(Calendar).toBeTypeOf('function');
        expect(Tabs).toBeTypeOf('function');
        expect(window.zui.getComponent('Calendar')).toBe(Calendar);
        expect(window.zui.getComponent('Tabs')).toBe(Tabs);
        expect(window.extras).toBeUndefined();
    });
    const copy = await report('addons/copy');
    expect(copy.externals).not.toContain('@zui/tooltip');
    const packages = copy.files.find(file => file.file === 'copy.js')!.packages;
    expect(packages.map(item => item.name).sort()).toEqual(['@zui/copy-btn', '@zui/tooltip']);
    expect(packages.flatMap(item => item.modules).filter(item => item.id.endsWith('/vanilla/tooltip.ts'))).toHaveLength(1);
});

test('refuses missing dependencies and partial or registry-only conflicts before any registration', async () => {
    await withBrowserGlobals(async ({window}) => {
        window.eval(await read('zui/zui.js'));
        const zui = window.zui as Zui;
        const script = await read('addons/extras/extras.js');
        const {Toolbar, List} = zui.reactComponents;
        delete zui.reactComponents.Toolbar;
        delete zui.reactComponents.List;
        expect(() => window.eval(script)).toThrow(/reactComponents\.Toolbar.*reactComponents\.List/);
        expect(zui.getComponent('Tabs')).toBeUndefined();
        Object.assign(zui.reactComponents, {Toolbar, List});
        window.eval(await read('zui/tabs/tabs.js'));
        const {Tabs, Tooltip} = zui;
        expect(() => window.eval(script)).toThrow(/Conflicting exports: Tabs/);
        expect(zui.Tabs).toBe(Tabs);
        expect(zui.getComponent('Tabs')).toBe(Tabs);
        expect(zui.getComponent('Calendar')).toBeUndefined();
        expect(zui.Calendar).toBeUndefined();
        expect(zui.i18n.getLang('weekNamesFull')).toBeUndefined();
        Reflect.deleteProperty(zui, 'Tooltip');
        const copy = await read('addons/copy/copy.js');
        expect(() => window.eval(copy)).toThrow(/Conflicting exports: Tooltip/);
        expect(zui.getComponent('Tooltip')).toBe(Tooltip);
        expect(zui.getComponent('CopyBtn')).toBeUndefined();
    });
});

test('keeps previous output when a required Preact member is unavailable', async () => {
    const target = Path.join(dir, 'previous');
    await fs.mkdir(target);
    await fs.writeFile(Path.join(target, 'previous.js'), 'preserved');
    await expect(buildDistribution(target, '--addon', '--lib', 'list')).rejects.toThrow(/toChildArray.*preact.*listitem\.tsx/);
    const zip = Path.join(dir, 'previous.zip');
    await fs.writeFile(zip, 'previous archive');
    await expect(buildDistribution(target, '--lib', 'core', '--addon-lib', 'tabs', '--addon-lib', 'list', '--zip', zip))
        .rejects.toThrow(/toChildArray.*preact.*listitem\.tsx/);
    expect(await read('previous.zip')).toBe('previous archive');
    expect(await read('previous/previous.js')).toBe('preserved');
    expect(await fs.readdir(target)).toEqual(['previous.js']);
});
