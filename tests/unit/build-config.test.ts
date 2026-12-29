import Path from 'node:path';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import fs from 'fs-extra';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {loadBuildOptions, parseBuildArgs} from '../../scripts/build/cli';
import {resolveBuildPlan, validateBuildOptions} from '../../scripts/build/config';
import {canonical} from '../../scripts/build/paths';
import {getLibs} from '../../scripts/libs/query';
import * as cache from '../../scripts/libs/libs-cache';

let root: string;
async function lib(directory: string, name: string, zui: Record<string, unknown> = {}) {
    await fs.outputJSON(Path.join(directory, 'package.json'), {name, version: '1.0.0', files: ['src/**/*'], exports: {'./extra': './src/extra.ts'}, zui: {type: 'component', ...zui}});
}

beforeEach(async () => {
    root = await fs.mkdtemp(Path.join(os.tmpdir(), 'zui-build-plan-'));
    await fs.outputJSON(Path.join(root, 'package.json'), {version: '3.0.0'});
    await lib(Path.join(root, 'lib/button'), '@zui/button');
    await lib(Path.join(root, 'lib/dropdown'), '@zui/dropdown');
    await lib(Path.join(root, 'lib/wip'), '@zui/wip', {wip: true});
    await lib(Path.join(root, 'lib/separate'), '@zui/separate', {separately: true});
    await lib(Path.join(root, 'lib/not-ready'), '@zui/not-ready', {notReady: true});
});

afterEach(async () => {
    vi.restoreAllMocks();
    await fs.remove(root);
});

describe('build CLI and configuration', () => {
    it('accepts repeated long arguments and explicit booleans', () => {
        expect(parseBuildArgs(['--', '--lib', 'button', '--lib=dropdown', '--extension', 'one', '--extension', './two', '--no-minify', '--no-sourcemap', '--dry-run'])).toEqual({
            options: {libs: ['button', 'dropdown'], extensions: ['one', './two'], minify: false, sourcemap: false},
            config: undefined, help: false, dryRun: true,
        });
        expect(parseBuildArgs([]).options).toEqual({});
    });

    it.each([['-l', 'button'], ['button'], ['--outDir', 'dist/test'], ['--skipBuild'], ['--noCash']])('rejects legacy CLI %j', (...args) => {
        expect(() => parseBuildArgs(args)).toThrow(/Use repeated --lib/);
    });

    it('rejects conflicting flags', () => {
        expect(() => parseBuildArgs(['--extensions', '--extension', 'one'])).toThrow(/mutually exclusive/);
        expect(() => parseBuildArgs(['--minify', '--no-minify'])).toThrow(/mutually exclusive/);
        expect(() => parseBuildArgs(['--analyze', '--no-analyze'])).toThrow(/mutually exclusive/);
    });

    it('enables analysis on demand and lets CLI disable JSON analysis', async () => {
        expect((await resolveBuildPlan({}, root)).analyze).toBe(false);
        expect((await resolveBuildPlan(parseBuildArgs(['--analyze']).options, root)).analyze).toBe(true);
        await fs.outputJSON(Path.join(root, 'analysis.json'), {analyze: true});
        expect((await loadBuildOptions(parseBuildArgs(['--config', 'analysis.json']), root)).analyze).toBe(true);
        expect((await loadBuildOptions(parseBuildArgs(['--config', 'analysis.json', '--no-analyze']), root)).analyze).toBe(false);
        expect(() => validateBuildOptions({analyze: 'true'})).toThrow(/boolean/);
    });

    it.each(['custom.json', 'custom'])('prefers build-configs for %s and resolves paths from the selected file', async (file) => {
        await fs.outputJSON(Path.join(root, 'custom.json'), {name: 'root'});
        await fs.outputJSON(Path.join(root, 'build-configs/custom.json'), {
            name: 'preferred', outDir: '../output', zip: './build.zip', viteConfig: './vite.ts', extensions: ['./local'],
        });
        expect(await loadBuildOptions(parseBuildArgs(['--config', file]), root)).toEqual({
            name: 'preferred', outDir: Path.join(root, 'output'), zip: Path.join(root, 'build-configs/build.zip'), viteConfig: Path.join(root, 'build-configs/vite.ts'), extensions: [Path.join(root, 'build-configs/local')],
        });
    });

    it.each(['custom.json', 'custom'])('falls back to the project directory for %s', async (file) => {
        await fs.ensureDir(Path.join(root, 'build-configs'));
        await fs.outputJSON(Path.join(root, 'custom.json'), {name: 'root', outDir: './output'});
        expect(await loadBuildOptions(parseBuildArgs(['--config', file]), root)).toEqual({name: 'root', outDir: Path.join(root, 'output')});
    });

    it.each(['./custom.json', './configs/custom.json', 'configs/custom.json', 'absolute'])('uses the explicit config path %s without searching build-configs', async (file) => {
        const configFile = file === 'absolute' ? Path.join(root, 'external/custom.json') : file;
        await fs.outputJSON(Path.join(root, 'build-configs/custom.json'), {name: 'preferred'});
        await fs.outputJSON(Path.resolve(root, configFile), {name: 'explicit'});
        expect(await loadBuildOptions(parseBuildArgs(['--config', configFile]), root)).toEqual({name: 'explicit'});
    });

    it('does not fall back when an explicit path is missing', async () => {
        await fs.outputJSON(Path.join(root, 'build-configs/custom.json'), {name: 'preferred'});
        await expect(loadBuildOptions(parseBuildArgs(['--config', './custom.json']), root)).rejects.toMatchObject({code: 'ENOENT'});
    });

    it.each(['{', '{"libs":"button"}'])('reports invalid preferred config instead of loading the fallback: %s', async (content) => {
        await fs.outputJSON(Path.join(root, 'custom.json'), {name: 'fallback'});
        await fs.outputFile(Path.join(root, 'build-configs/custom.json'), content);
        await expect(loadBuildOptions(parseBuildArgs(['--config', 'custom']), root)).rejects.toThrow(/JSON|array/);
    });

    it.each(['custom.json', 'custom'])('reports the resolved JSON path when %s is missing from both locations', async (file) => {
        await expect(loadBuildOptions(parseBuildArgs(['--config', file]), root)).rejects.toMatchObject({code: 'ENOENT', path: Path.join(root, 'custom.json')});
    });

    it.each([{outDir: '.'}, {zip: './custom.json'}])('protects a config selected by name from build outputs %j', async (options) => {
        await fs.outputJSON(Path.join(root, 'build-configs/custom.json'), options);
        await expect(loadBuildOptions(parseBuildArgs(['--config', 'custom']), root)).rejects.toThrow(/output directory|overwrite/);
    });

    it('merges CLI over JSON, resolves paths by origin, and unions exclusions', async () => {
        await fs.outputJSON(Path.join(root, 'configs/custom.json'), {
            libs: ['button'], exclude: ['dropdown'], extensions: ['./local'], outDir: '../output', zip: './build.zip', viteConfig: './vite.ts', minify: true,
        });
        const options = await loadBuildOptions(parseBuildArgs(['--config', 'configs/custom.json', '--lib', 'dropdown', '--exclude', 'wip', '--extension', './extensions', '--no-minify']), root);
        expect(options).toEqual({
            libs: ['dropdown'], exclude: ['dropdown', 'wip'], extensions: [Path.join(root, 'extensions')], outDir: Path.join(root, 'output'), zip: Path.join(root, 'configs/build.zip'), viteConfig: Path.join(root, 'configs/vite.ts'), minify: false,
        });
        const fromFile = await loadBuildOptions(parseBuildArgs(['--config', 'configs/custom.json']), root);
        expect(fromFile.extensions).toEqual([Path.join(root, 'configs/local')]);
    });

    it('rejects old snapshots and malformed input', () => {
        expect(() => validateBuildOptions({libs: 'zui'})).toThrow(/array/);
        expect(() => validateBuildOptions({libs: [{name: '@zui/button'}]})).toThrow(/string/);
        expect(() => validateBuildOptions({ignoreNotReady: true})).toThrow(/Unknown/);
        expect(() => validateBuildOptions({css: {minify: 'false'}})).toThrow(/boolean/);
        expect(() => validateBuildOptions({dependencies: {jquery: ''}})).toThrow(/non-empty/);
    });

    it('resolves bare extension directories relative to the config file and CLI directories relative to cwd', async () => {
        await lib(Path.join(root, 'configs/nested/local-exts/one'), '@example/config');
        await lib(Path.join(root, 'local-exts/two'), '@example/cli');
        await fs.outputJSON(Path.join(root, 'configs/nested/custom.json'), {extensions: ['local-exts']});
        const fromConfig = await loadBuildOptions(parseBuildArgs(['--config', 'configs/nested/custom.json']), root);
        expect(fromConfig.extensions).toEqual([Path.join(root, 'configs/nested/local-exts')]);
        expect((await resolveBuildPlan(fromConfig, root)).libs.map(item => item.name)).toContain('@example/config');
        const fromCli = await loadBuildOptions(parseBuildArgs(['--config', 'configs/nested/custom.json', '--extension', 'local-exts']), root);
        expect(fromCli.extensions).toEqual([Path.join(root, 'local-exts')]);
        expect((await resolveBuildPlan(fromCli, root)).libs.map(item => item.name)).toContain('@example/cli');
    });

    it('prefers registered extension groups over same-named config directories', async () => {
        await lib(Path.join(root, 'configs/nested/zentao/local'), '@example/local');
        await lib(Path.join(root, 'extensions/registered/one'), '@example/registered');
        await fs.outputJSON(Path.join(root, 'exts/libs.json'), {zentao: './extensions/registered/*'});
        await fs.outputJSON(Path.join(root, 'configs/nested/custom.json'), {extensions: ['zentao']});
        const options = await loadBuildOptions(parseBuildArgs(['--config', 'configs/nested/custom.json']), root);
        expect(options.extensions).toEqual(['zentao']);
        const plan = await resolveBuildPlan(options, root);
        expect(plan.libs.map(item => item.name)).toContain('@example/registered');
        expect(plan.libs.map(item => item.name)).not.toContain('@example/local');
    });

    it('rejects a config file in a directory that the build clears', async () => {
        await fs.outputJSON(Path.join(root, 'build/config.json'), {});
        await expect(loadBuildOptions(parseBuildArgs(['--config', 'build/config.json']), root)).rejects.toThrow(/output directory/);
    });
});

describe('resolved build plans', () => {
    it('requires opt-in for zui.addonLib and lets explicit library selections take precedence', async () => {
        await lib(Path.join(root, 'lib/button'), '@zui/button', {addonLib: true});
        const ordinary = await resolveBuildPlan({}, root);
        expect(ordinary.addons).toBeUndefined();
        expect(ordinary.entries).toContain('export * from "@zui/button";');

        await fs.outputJSON(Path.join(root, 'auto.json'), {autoAddonLibs: true});
        const config = await loadBuildOptions(parseBuildArgs(['--config', 'auto']), root);
        const cli = parseBuildArgs(['--auto-addon-libs', '--dry-run']);
        expect(cli.options).toEqual(config);
        expect(await resolveBuildPlan(config, root)).toEqual(await resolveBuildPlan({addonLibs: ['button']}, root));
        expect(() => validateBuildOptions({autoAddonLibs: 'true'})).toThrow(/autoAddonLibs must be a boolean/);

        const explicit = await loadBuildOptions(parseBuildArgs(['--config', 'auto', '--lib', 'button']), root);
        expect(await resolveBuildPlan(explicit, root)).toEqual(await resolveBuildPlan({libs: ['button']}, root));
        const custom = await resolveBuildPlan({...config, libs: ['dropdown']}, root);
        expect(custom.addons).toBeUndefined();
        expect(custom.entries).toEqual(['export * from "@zui/dropdown";']);
        const standalone = await resolveBuildPlan({...config, addon: true, libs: ['button', 'dropdown']}, root);
        expect(standalone.addons).toBeUndefined();
        expect(standalone.entries).toHaveLength(2);
    });

    it('builds marked libraries as individual addons alongside explicit addons in a full build', async () => {
        await lib(Path.join(root, 'lib/button'), '@zui/button', {addonLib: true});
        await lib(Path.join(root, 'lib/dropdown'), '@zui/dropdown', {addonLib: false});
        await lib(Path.join(root, 'extension'), '@example/widget', {addonLib: true});
        const options = {autoAddonLibs: true, extensions: ['./extension'], exports: {button: [{path: 'extra'}]}};
        const plan = await resolveBuildPlan(options, root);
        expect(plan.entries).toEqual(['export * from "@zui/dropdown";', 'export * from "@zui/not-ready";']);
        expect(plan.addons?.map(target => target.name)).toEqual(['button', 'example-widget']);
        expect(plan.addons?.[0]).toMatchObject({
            entries: ['export * from "@zui/button/extra";'], outDir: Path.join(root, 'dist/zui/button'),
        });
        expect(await resolveBuildPlan({...options, addonLibs: ['button', '@example/widget']}, root)).toEqual(plan);
        const mixed = await resolveBuildPlan({...options, addonLibs: ['dropdown', 'button']}, root);
        expect(mixed.addons?.map(target => target.name)).toEqual(['dropdown', 'button', 'example-widget']);
        expect(mixed.entries).toEqual(['export * from "@zui/not-ready";']);
    });

    it('applies selection filters before automatically splitting marked libraries', async () => {
        await lib(Path.join(root, 'lib/button'), '@zui/button', {addonLib: true});
        await lib(Path.join(root, 'lib/wip'), '@zui/wip', {addonLib: true, wip: true});
        await lib(Path.join(root, 'lib/separate'), '@zui/separate', {addonLib: true, separately: true});
        await lib(Path.join(root, 'lib/not-ready'), '@zui/not-ready', {addonLib: true, notReady: true});
        const options = {autoAddonLibs: true, exclude: ['button'], excludeNotReady: true};
        const filtered = await resolveBuildPlan(options, root);
        expect(filtered.addons).toBeUndefined();
        expect(filtered.entries).toEqual(['export * from "@zui/dropdown";']);
        const included = await resolveBuildPlan({...options, includeWip: true, addonLibs: ['button']}, root);
        expect(included.addons?.map(target => target.name)).toEqual(['button', 'wip']);
        await lib(Path.join(root, 'replacement'), '@example/replacement', {replace: 'button'});
        expect((await resolveBuildPlan({autoAddonLibs: true, extensions: ['./replacement'], excludeNotReady: true}, root)).addons).toBeUndefined();
    });

    it('splits repeated addon libraries out of the default selection without duplicating discovery', async () => {
        const cli = parseBuildArgs(['--addon-lib', 'dropdown', '--addon-lib=button', '--addon-lib', 'dropdown', '--dry-run']);
        expect(cli.dryRun).toBe(true);
        const plan = await resolveBuildPlan(cli.options, root);
        expect(plan.entries).toEqual(['export * from "@zui/not-ready";']);
        expect(plan.fileName).toBe('zui');
        expect(plan.css.preflight).toBe(true);
        expect(plan.addons?.map(target => target.name)).toEqual(['dropdown', 'button']);
        for (const target of plan.addons!) {
            expect(target).toMatchObject({
                addon: true, fileName: target.name, outDir: Path.join(root, 'dist/zui', target.name),
                entries: [`export * from "@zui/${target.name}";`], css: {preflight: false},
            });
            expect(target.libs).toHaveLength(1);
            expect(target).not.toHaveProperty('libsMap');
            expect(plan.libsMap[target.name]).not.toHaveProperty('exportList');
        }
        await fs.outputJSON(Path.join(root, 'split.json'), {addonLibs: ['dropdown', 'button']});
        const fromFile = await loadBuildOptions(parseBuildArgs(['--config', 'split']), root);
        expect(await resolveBuildPlan(fromFile, root)).toEqual(plan);
        const override = await loadBuildOptions(parseBuildArgs(['--config', 'split', '--addon-lib', 'wip']), root);
        expect(override.addonLibs).toEqual(['wip']);
        expect(await fs.pathExists(Path.join(root, 'dist'))).toBe(false);
        expect(await fs.pathExists(Path.join(root, 'build'))).toBe(false);
    });

    it('keeps host settings and gives each addon only its own exports and styles', async () => {
        await fs.outputFile(Path.join(root, 'lib/button/tailwind.cjs'), '');
        await lib(Path.join(root, 'extension'), '@example/widget');
        const plan = await resolveBuildPlan({
            name: 'custom', outDir: 'release', extensions: ['./extension'], libs: ['button', 'dropdown'],
            addonLibs: ['button', 'wip', 'not-ready', 'separate', '@example/widget'], excludeNotReady: true, exclude: ['wip'],
            dependencies: {vendor: '1.0.0'}, externals: {'cash-dom': '$', other: 'other'},
            exports: {button: [{path: 'extra'}]}, minify: false, css: {remToPx: true},
        }, root);
        expect(plan.entries).toEqual(['export * from "@zui/dropdown";', 'export * from "vendor";']);
        expect(plan.externals).toHaveProperty('cash-dom', '$');
        expect(plan.tailwindConfigs).toEqual([]);
        expect(plan.addons?.map(target => target.fileName)).toEqual(['button', 'wip', 'separate', 'example-widget']);
        expect(plan.addons![0]).toMatchObject({
            entries: ['export * from "@zui/button/extra";'], externals: {other: 'other'},
            css: {minify: false, remToPx: true, preflight: false}, tailwindConfigs: [Path.join(root, 'lib/button/tailwind.cjs')],
        });
        expect(plan.addons![0].externals).not.toHaveProperty('cash-dom');
        expect(plan.addons![3].outDir).toBe(Path.join(root, 'release/example-widget'));
    });

    it('rejects ambiguous modes, invalid addon names, output collisions and an empty host', async () => {
        expect(() => parseBuildArgs(['--addon-lib', 'button', '--addon'])).toThrow(/mutually exclusive/);
        expect(() => validateBuildOptions({addonLibs: 'button'})).toThrow(/array/);
        expect(() => validateBuildOptions({addonLibs: [' ']})).toThrow(/non-empty/);
        await expect(resolveBuildPlan({addonLibs: ['unknown']}, root)).rejects.toThrow(/Unknown library/);
        await expect(resolveBuildPlan({libs: ['button'], addonLibs: ['button']}, root)).rejects.toThrow(/empty/);
        await lib(Path.join(root, 'lib/core'), '@zui/core');
        await expect(resolveBuildPlan({addonLibs: ['core']}, root)).rejects.toThrow(/@zui\/core/);
        await lib(Path.join(root, 'lib/example-widget'), '@zui/example-widget');
        await lib(Path.join(root, 'extension'), '@example/widget');
        await expect(resolveBuildPlan({extensions: ['./extension'], addonLibs: ['example-widget', '@example/widget']}, root)).rejects.toThrow(/Conflicting addon/);
    });

    it('keeps addon builds explicit, separate from the ordinary distribution, and serializable', async () => {
        await fs.outputJSON(Path.join(root, 'addon.json'), {addon: true, libs: ['button']});
        const cli = parseBuildArgs(['--addon', '--lib', 'button', '--lib', 'button', '--dry-run']);
        const plan = await resolveBuildPlan(cli.options, root);
        expect(cli.dryRun).toBe(true);
        expect(plan).toEqual(await resolveBuildPlan(await loadBuildOptions(parseBuildArgs(['--config', 'addon.json']), root), root));
        expect(JSON.parse(JSON.stringify(plan))).toMatchObject({
            addon: true, fileName: 'button', entries: ['export * from "@zui/button";'],
            outDir: Path.join(root, 'dist/addons/button'), css: {preflight: false},
        });
        const multi = await resolveBuildPlan({addon: true, libs: ['button', 'dropdown'], name: 'extras'}, root);
        expect(multi.entries).toHaveLength(2);
        expect(multi.fileName).toBe('extras');
        expect(multi.outDir).toBe(Path.join(root, 'dist/addons/extras'));
        expect(await resolveBuildPlan({addon: true, libs: ['dropdown', 'button']}, root)).toMatchObject({
            fileName: 'zui-custom', outDir: Path.join(root, 'dist/addons/zui-custom'),
        });
        expect(await resolveBuildPlan({libs: ['button']}, root)).toMatchObject({
            fileName: 'zui.button', outDir: Path.join(root, 'dist/button'), css: {preflight: true},
        });
        expect(await fs.pathExists(Path.join(root, 'dist'))).toBe(false);
    });

    it('rejects empty addon selections and attempts to replace the host runtime', async () => {
        await lib(Path.join(root, 'lib/core'), '@zui/core');
        expect(() => validateBuildOptions({addon: 1})).toThrow(/boolean/);
        await expect(resolveBuildPlan({addon: true}, root)).rejects.toThrow(/--lib/);
        await expect(resolveBuildPlan({addon: true, libs: ['button'], exclude: ['button']}, root)).rejects.toThrow(/empty/);
        await expect(resolveBuildPlan({addon: true, libs: ['button'], outDir: 'lib/button'}, root)).rejects.toThrow(/Unsafe/);
        await expect(resolveBuildPlan({addon: true, libs: ['core']}, root)).rejects.toThrow(/@zui\/core/);
        await expect(resolveBuildPlan({addon: true, libs: ['button'], externals: {'@zui/core': 'other'}}, root)).rejects.toThrow(/@zui\/core/);
        await expect(resolveBuildPlan({addon: true, libs: ['button'], dependencies: {preact: '10.0.0'}}, root)).rejects.toThrow(/preact/);
    });

    it('filters defaults, preserves explicit WIP/separate selection and optional notReady filtering', async () => {
        const plan = await resolveBuildPlan({}, root);
        expect(plan.libs.map(item => item.name).sort()).toEqual(['@zui/button', '@zui/dropdown', '@zui/not-ready']);
        expect(plan.name).toBe('zui');
        expect(plan.version).toBe('3.0.0');
        expect(plan.dependencies).toEqual({});
        expect(plan.css).toEqual({minify: true, remToPx: false, preflight: true});
        expect((await resolveBuildPlan({libs: ['wip', 'separate']}, root)).libs).toHaveLength(2);
        expect((await resolveBuildPlan({includeWip: true, excludeNotReady: true}, root)).libs.map(item => item.name).sort()).toEqual(['@zui/button', '@zui/dropdown', '@zui/wip']);
    });

    it('rejects old DSL, wrong namespaces, unknown exclusions and an empty result', async () => {
        for (const name of ['zui', 'button dropdown', '+jquery', 'button~extra', '@zui/button', 'toString']) {
            await expect(resolveBuildPlan({libs: [name]}, root)).rejects.toThrow(/Unknown library/);
        }
        await expect(resolveBuildPlan({exclude: ['missing']}, root)).rejects.toThrow(/Unknown library/);
        await expect(resolveBuildPlan({libs: ['button'], exclude: ['button']}, root)).rejects.toThrow(/empty/);
    });

    it('loads all registered groups, multiple groups, single libraries and collection directories', async () => {
        await lib(Path.join(root, 'extensions/group/one'), '@example/one');
        await lib(Path.join(root, 'extensions/single'), '@example/single');
        await fs.outputJSON(Path.join(root, 'exts/libs.json'), {group: Path.join(root, 'extensions/group/*'), single: Path.join(root, 'extensions/single')});
        const all = await resolveBuildPlan({extensions: true}, root);
        expect(all.libs.map(item => item.name)).toEqual(expect.arrayContaining(['@zui/button', '@example/one', '@example/single']));
        expect((await resolveBuildPlan({extensions: ['group', 'single'], libs: ['@example/one', '@example/single']}, root)).libs).toHaveLength(2);
        expect((await resolveBuildPlan({extensions: ['./extensions/single'], libs: ['@example/single']}, root)).libs[0].zui.path).toBe(Path.join(root, 'extensions/single'));
        expect((await resolveBuildPlan({extensions: [Path.join(root, 'extensions/group')], libs: ['@example/one']}, root)).libs).toHaveLength(1);
        await expect(resolveBuildPlan({extensions: ['group'], libs: ['one']}, root)).rejects.toThrow(/Unknown library/);
    });

    it('finds an extension collection inside a project lib directory', async () => {
        await fs.outputJSON(Path.join(root, 'extensions/package.json'), {name: 'extension-project'});
        await lib(Path.join(root, 'extensions/lib/one'), '@example/one');
        const plan = await resolveBuildPlan({extensions: ['./extensions'], libs: ['@example/one']}, root);
        expect(plan.libs[0].zui.path).toBe(Path.join(root, 'extensions/lib/one'));
    });

    it('rejects unknown, missing and empty extension sources', async () => {
        await fs.ensureDir(Path.join(root, 'empty'));
        await fs.outputJSON(Path.join(root, 'exts/libs.json'), {missing: './does-not-exist'});
        await expect(resolveBuildPlan({extensions: ['typo']}, root)).rejects.toThrow(/Unknown extension/);
        await expect(resolveBuildPlan({extensions: ['missing']}, root)).rejects.toThrow(/Invalid extension/);
        await expect(resolveBuildPlan({extensions: ['./empty']}, root)).rejects.toThrow(/No extension/);
    });

    it('applies replacements and leaves discovery ordering unmodified', async () => {
        await lib(Path.join(root, 'replacement'), '@example/replacement', {replace: 'button'});
        const plan = await resolveBuildPlan({extensions: ['./replacement']}, root);
        expect(plan.libs.map(item => item.name)).not.toContain('@zui/button');
        expect(plan.libsMap.button).toBeDefined();
        expect(plan.libsMap.dropdown.zui.order).toBe(plan.libs.find(item => item.name === '@zui/dropdown')?.zui.order);
        expect((await resolveBuildPlan({extensions: ['./replacement']}, root)).libs).toEqual(plan.libs);
    });

    it('supports subpaths, side effects, namespace/default exports, and versioned npm inputs', async () => {
        const plan = await resolveBuildPlan({libs: ['button'], dependencies: {clipboard: '^2.0.11'}, exports: {
            button: [{path: 'extra', targets: {default: 'Button'}}, {path: 'src/style.css', sideEffect: true}],
            clipboard: [{targets: {'*': 'Clipboard'}}],
        }}, root);
        expect(plan.entries).toEqual([
            'export {default as Button} from "@zui/button/extra";',
            'import "@zui/button/src/style.css";',
            'export * as Clipboard from "clipboard";',
        ]);
        expect(plan.dependencies).toEqual({clipboard: '^2.0.11'});
        await lib(Path.join(root, 'lib/default'), '@zui/default', {defaultExport: '{default:Default}@extra'});
        expect((await resolveBuildPlan({libs: ['default']}, root)).entries).toEqual(['export {default as Default} from "@zui/default/extra";']);
    });

    it('rejects invalid export shapes and paths before execution', async () => {
        expect(() => validateBuildOptions({exports: {button: [{targets: {default: 'Button'}, sideEffect: true}]}})).toThrow(/cannot be combined/);
        expect(() => validateBuildOptions({exports: {button: [{path: '../other'}]}})).toThrow(/Invalid export path/);
        expect(() => validateBuildOptions({exports: {button: [{targets: {'*': 'NS', value: 'Value'}}]}})).toThrow(/namespace/);
        await expect(resolveBuildPlan({libs: ['button'], exports: {button: [{path: 'private.ts'}]}}, root)).rejects.toThrow(/not in lib/);
        await expect(resolveBuildPlan({libs: ['button'], exports: {dropdown: [{}]}}, root)).rejects.toThrow(/does not match/);
    });

    it('preserves export-all subpaths in defaultExport metadata', async () => {
        await lib(Path.join(root, 'lib/default'), '@zui/default', {defaultExport: '*@src/main.ts'});
        expect((await resolveBuildPlan({libs: ['default']}, root)).entries).toEqual(['export * from "@zui/default/src/main.ts";']);
    });

    it('does not write caches or build files and does not leak minification state', async () => {
        const writeCache = vi.spyOn(cache, 'setLibsCache');
        const readCache = vi.spyOn(cache, 'getLibsCache');
        await getLibs('buildIn', {root, cache: false});
        const first = await resolveBuildPlan({minify: false, css: {minify: true}}, root);
        const second = await resolveBuildPlan({}, root);
        expect(first.css.minify).toBe(false);
        expect(second.css.minify).toBe(true);
        expect(writeCache).not.toHaveBeenCalled();
        expect(readCache).not.toHaveBeenCalled();
        expect(await fs.pathExists(Path.join(root, 'build'))).toBe(false);
        expect(() => JSON.stringify(second)).not.toThrow();
        expect(second).not.toHaveProperty('buildDir');
        expect(second).not.toHaveProperty('entry');
        expect(second).not.toHaveProperty('publicDir');
        expect(await resolveBuildPlan({}, root)).toEqual(second);
    });

    it('allows generated documentation outputs and protects documentation sources', async () => {
        const plan = await resolveBuildPlan({outDir: 'docs/_/public/zui', zip: 'docs/_/public/zui.zip'}, root);
        expect(plan.outDir).toBe(Path.join(root, 'docs/_/public/zui'));
        await expect(resolveBuildPlan({outDir: 'docs'}, root)).rejects.toThrow(/Unsafe/);
        await expect(resolveBuildPlan({outDir: 'docs/docs'}, root)).rejects.toThrow(/Unsafe/);
    });

    it('protects arbitrary tracked files while allowing repeated untracked outputs', async () => {
        execFileSync('git', ['init', '--quiet', root]);
        await fs.outputFile(Path.join(root, 'custom-source/file.ts'), 'export {};');
        execFileSync('git', ['add', 'custom-source/file.ts'], {cwd: root});
        await expect(resolveBuildPlan({outDir: 'custom-source'}, root)).rejects.toThrow(/Unsafe/);
        await expect(resolveBuildPlan({zip: 'custom-source/file.ts'}, root)).rejects.toThrow(/Unsafe/);
        await fs.outputFile(Path.join(root, 'custom-output/old.js'), 'old build');
        expect((await resolveBuildPlan({outDir: 'custom-output'}, root)).outDir).toBe(Path.join(root, 'custom-output'));
        expect((await resolveBuildPlan({outDir: 'custom-output'}, root)).outDir).toBe(Path.join(root, 'custom-output'));
    });

    it('accepts a safe output symlink and resolves missing children through its real target', async () => {
        const destination = Path.join(root, 'output-real');
        const link = Path.join(root, 'output-link');
        await fs.ensureDir(destination);
        await fs.symlink(destination, link, 'dir');
        const plan = await resolveBuildPlan({outDir: link, zip: Path.join(link, 'nested/build.zip')}, root);
        const realDestination = await fs.realpath(destination);
        expect(await canonical(plan.outDir)).toBe(realDestination);
        expect(await canonical(plan.zip!)).toBe(Path.join(realDestination, 'nested/build.zip'));
        expect((await fs.lstat(link)).isSymbolicLink()).toBe(true);
        expect(await fs.pathExists(Path.join(destination, 'nested'))).toBe(false);
    });

    it.each(['outside', 'inside'])('rejects ZIP paths traversing an output symlink to %s', async (kind) => {
        const outDir = Path.join(root, 'output');
        const destination = Path.join(kind === 'outside' ? root : outDir, 'archive-target');
        await fs.ensureDir(destination);
        await fs.ensureDir(outDir);
        await fs.symlink(destination, Path.join(outDir, 'archive-link'), 'dir');
        await expect(resolveBuildPlan({outDir, zip: Path.join(outDir, 'archive-link/build.zip')}, root)).rejects.toThrow(/symbolic links inside the output directory/);
    });

    it('rejects dangling links as targets or ancestors before creating paths', async () => {
        const dangling = Path.join(root, 'dangling');
        await fs.symlink(Path.join(root, 'missing-target'), dangling, 'dir');
        await expect(canonical(dangling)).rejects.toThrow(/dangling symbolic links/);
        await expect(canonical(Path.join(dangling, 'child'))).rejects.toThrow(/dangling symbolic links/);
        await expect(resolveBuildPlan({outDir: dangling}, root)).rejects.toThrow(/dangling symbolic links/);
        await expect(resolveBuildPlan({zip: Path.join(dangling, 'build.zip')}, root)).rejects.toThrow(/dangling symbolic links/);
        expect(await fs.pathExists(Path.join(root, 'missing-target'))).toBe(false);
    });

    it('rejects a ZIP directory or an ancestor of the output, including missing ancestors', async () => {
        const directory = Path.join(root, 'archives');
        await fs.ensureDir(directory);
        await expect(resolveBuildPlan({zip: directory}, root)).rejects.toThrow(/must be a file|Unsafe ZIP/);
        await expect(resolveBuildPlan({outDir: Path.join(directory, 'output'), zip: directory}, root)).rejects.toThrow(/must be a file|Unsafe ZIP/);
        const missing = Path.join(root, 'missing-archive');
        await expect(resolveBuildPlan({outDir: Path.join(missing, 'output'), zip: missing}, root)).rejects.toThrow(/must be a file/);
    });

    it('rejects destructive output overlaps, symlinks and Vite input files inside outputs', async () => {
        for (const outDir of ['.', '..', 'lib', 'lib/button/output', 'build', 'build/output', 'scripts/output', '.github', 'skills-exts', 'publish', '.claude', '.codex-plugin', '.vscode', 'licenses', 'patches', 'public']) {
            await expect(resolveBuildPlan({outDir}, root)).rejects.toThrow(/Unsafe|overlap/);
        }
        await fs.symlink(Path.join(root, 'lib'), Path.join(root, 'unsafe-output'));
        await expect(resolveBuildPlan({outDir: 'unsafe-output'}, root)).rejects.toThrow(/Unsafe/);
        await fs.outputFile(Path.join(root, 'dist/zui/vite.ts'), 'export default {};');
        await expect(resolveBuildPlan({viteConfig: 'dist/zui/vite.ts'}, root)).rejects.toThrow(/Vite configuration/);
        await expect(resolveBuildPlan({name: '../bad'}, root)).rejects.toThrow(/Invalid build name/);
    });
});
