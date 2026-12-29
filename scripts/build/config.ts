import Path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import fs from 'fs-extra';
import {discoverLibraries} from '../libs/discover';
import {LibInfo} from '../libs/lib-info';
import {LibType} from '../libs/lib-type';
import {canonical, isWithin} from './paths';

export interface BuildExport {
    path?: string;
    targets?: Record<string, string>;
    sideEffect?: boolean;
}

/** Declarative input shared by JSON configuration and the CLI. */
export interface BuildOptions {
    libs?: string[];
    addon?: boolean;
    addonLibs?: string[];
    autoAddonLibs?: boolean;
    exclude?: string[];
    name?: string;
    version?: string;
    outDir?: string;
    extensions?: boolean | string[];
    dependencies?: Record<string, string>;
    exports?: Record<string, BuildExport[]>;
    externals?: Record<string, string>;
    css?: {minify?: boolean; remToPx?: boolean; preflight?: boolean};
    minify?: boolean;
    sourcemap?: boolean;
    analyze?: boolean;
    zip?: string;
    includeWip?: boolean;
    excludeNotReady?: boolean;
    viteConfig?: string;
}

export interface BuildLibInfo extends LibInfo {
    exportList?: BuildExport[];
}

/** One Vite entry and its output within the distribution. */
interface BuildTarget {
    addon?: boolean;
    outDir: string;
    fileName: string;
    name: string;
    libs: BuildLibInfo[];
    entries: string[];
    tailwindConfigs: string[];
    css: {minify: boolean; remToPx: boolean; preflight: boolean};
    externals: Record<string, string>;
}

/** Fully resolved, serializable build input. Resolving a plan never writes files. */
export interface BuildPlan extends BuildTarget {
    rootDir: string;
    version: string;
    addons?: BuildTarget[];
    libsMap: Record<string, LibInfo>;
    sources: string[];
    dependencies: Record<string, string>;
    minify: boolean;
    sourcemap: boolean;
    analyze?: boolean;
    zip?: string;
    viteConfig?: string;
}

export const BUILD_MIGRATION = 'Use repeated --lib button --lib dropdown, --extension <group-or-directory>, or --config ./build.json. See --help.';
export const sharedRuntimes = ['preact', '@preact/signals', '@preact/signals-core', 'cash-dom'];
const optionKeys = ['libs', 'addon', 'addonLibs', 'autoAddonLibs', 'exclude', 'name', 'version', 'outDir', 'extensions', 'dependencies', 'exports', 'externals', 'css', 'minify', 'sourcemap', 'analyze', 'zip', 'includeWip', 'excludeNotReady', 'viteConfig'];
const execFileAsync = promisify(execFile);
const identifier = /^[A-Za-z_$][\w$]*$/;
const packageName = /^(?:@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*$/;

function record(value: unknown, label: string): asserts value is Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error(`${label} must be an object. ${BUILD_MIGRATION}`);
    }
}

function keys(value: Record<string, unknown>, allowed: string[], label: string) {
    const unknown = Object.keys(value).find(key => !allowed.includes(key));
    if (unknown) {
        throw new Error(`Unknown ${label} field "${unknown}". ${BUILD_MIGRATION}`);
    }
}

function nonempty(value: unknown, label: string): asserts value is string {
    if (typeof value !== 'string' || !value.trim() || value !== value.trim()) {
        throw new Error(`${label} must be a non-empty string without surrounding whitespace.`);
    }
}

function stringArray(value: unknown, label: string): asserts value is string[] {
    if (!Array.isArray(value)) {
        throw new Error(`${label} must be an array of strings. ${BUILD_MIGRATION}`);
    }
    value.forEach(item => nonempty(item, label));
}

/** Validate JSON before it can influence a build or its output directories. */
export function validateBuildOptions(value: unknown): asserts value is BuildOptions {
    record(value, 'Build options');
    keys(value, optionKeys, 'build option');
    for (const key of ['name', 'version', 'outDir', 'zip', 'viteConfig']) {
        if (value[key] !== undefined) {
            nonempty(value[key], key);
        }
    }
    for (const key of ['addon', 'autoAddonLibs', 'minify', 'sourcemap', 'analyze', 'includeWip', 'excludeNotReady']) {
        if (value[key] !== undefined && typeof value[key] !== 'boolean') {
            throw new Error(`${key} must be a boolean.`);
        }
    }
    for (const key of ['libs', 'addonLibs', 'exclude']) {
        if (value[key] !== undefined) {
            stringArray(value[key], key);
        }
    }
    if (value.addon && Array.isArray(value.addonLibs) && value.addonLibs.length) {
        throw new Error('--addon and --addon-lib are mutually exclusive.');
    }
    if (value.extensions !== undefined && typeof value.extensions !== 'boolean') {
        stringArray(value.extensions, 'extensions');
    }
    for (const key of ['dependencies', 'externals']) {
        if (value[key] !== undefined) {
            record(value[key], key);
            Object.entries(value[key]).forEach(([name, item]) => {
                if (!packageName.test(name)) {
                    throw new Error(`Invalid package name "${name}" in ${key}.`);
                }
                nonempty(item, `${key}.${name}`);
            });
        }
    }
    if (value.css !== undefined) {
        record(value.css, 'css');
        keys(value.css, ['minify', 'remToPx', 'preflight'], 'css');
        for (const [key, item] of Object.entries(value.css)) {
            if (typeof item !== 'boolean') {
                throw new Error(`css.${key} must be a boolean.`);
            }
        }
    }
    if (value.exports !== undefined) {
        record(value.exports, 'exports');
        for (const [name, items] of Object.entries(value.exports)) {
            if (!Array.isArray(items) || !items.length) {
                throw new Error(`exports.${name} must be a non-empty array.`);
            }
            for (const item of items) {
                record(item, `exports.${name}`);
                keys(item, ['path', 'targets', 'sideEffect'], 'export');
                if (item.path !== undefined) {
                    nonempty(item.path, 'Export path');
                    const path = item.path.replace(/^\.\//, '');
                    if (Path.isAbsolute(path) || /[\\?#]/.test(path) || path.split('/').some(part => !part || part === '.' || part === '..')) {
                        throw new Error(`Invalid export path "${item.path}".`);
                    }
                }
                if (item.sideEffect !== undefined && typeof item.sideEffect !== 'boolean') {
                    throw new Error('sideEffect must be a boolean.');
                }
                if (item.targets !== undefined) {
                    record(item.targets, 'Export targets');
                    if (item.sideEffect || !Object.keys(item.targets).length) {
                        throw new Error('Export targets must be non-empty and cannot be combined with sideEffect.');
                    }
                    for (const [target, alias] of Object.entries(item.targets)) {
                        if ((target !== '*' && !identifier.test(target)) || typeof alias !== 'string' || !identifier.test(alias)) {
                            throw new Error(`Invalid export target "${target}" or alias "${String(alias)}".`);
                        }
                    }
                    if ('*' in item.targets && Object.keys(item.targets).length !== 1) {
                        throw new Error('A namespace export cannot be combined with named exports.');
                    }
                }
            }
        }
    }
}

/** Only package metadata retains the old defaultExport notation. */
function defaultExport(statement: string): BuildExport {
    if (statement.startsWith('>')) {
        return {path: statement.slice(1).replace(/^\.\//, ''), sideEffect: true};
    }
    if (!statement.includes('@')) {
        return statement ? {path: statement.replace(/^\.\//, '')} : {};
    }
    const [targetPart, path] = statement.split('@');
    if (targetPart === '*') {
        return {path: path || undefined};
    }
    const targets = Object.fromEntries(targetPart.replace(/^{|}$/g, '').split(',').map((target) => {
        const [name, alias] = target.trim().split(':');
        return [name, alias ?? name];
    }));
    return {path: path || undefined, targets};
}

function exportStatement(item: BuildExport, lib: LibInfo) {
    const path = item.path?.replace(/^\.\//, '');
    if (path && lib.zui.sourceType !== 'npm') {
        const exported = lib.exports && Object.keys(lib.exports).some(key => key === `./${path}` || (key.includes('*') && path.startsWith(key.slice(2).split('*')[0])));
        const inFiles = lib.files?.some((file) => {
            const prefix = file.replace(/^\.\//, '').split('*')[0].replace(/\/$/, '');
            return path === prefix || path.startsWith(`${prefix}/`);
        });
        if (!exported && !inFiles) {
            throw new Error(`Export path "${path}" is not in lib "${lib.name}"; check files and exports in ${lib.zui.packageJsonPath}.`);
        }
    }
    const specifier = JSON.stringify(`${lib.name}${path ? `/${path}` : ''}`);
    if (item.sideEffect) {
        return `import ${specifier};`;
    }
    if (!item.targets) {
        return `export * from ${specifier};`;
    }
    if (item.targets['*']) {
        return `export * as ${item.targets['*']} from ${specifier};`;
    }
    const targets = Object.entries(item.targets).map(([name, alias]) => name === alias ? name : `${name} as ${alias}`);
    return `export {${targets.join(', ')}} from ${specifier};`;
}

export async function validateDirectories(plan: BuildPlan) {
    const protectedPaths = await Promise.all([plan.rootDir, ...plan.sources, ...['src', 'scripts', 'config', 'dev', 'docs/docs', 'docs/_/.vitepress', 'docs/package.json', 'docs/tsconfig.json', 'docs/tailwind.config.cjs', 'docs/postcss.config.mjs', 'tests', 'node_modules', '.git', '.agents', '.codex', '.github', '.claude', '.codex-plugin', '.vscode', 'licenses', 'patches', 'public', 'publish', 'skills', 'skills-exts'].map(path => Path.join(plan.rootDir, path))].map(canonical));
    const [buildDir, outDir] = await Promise.all([Path.join(plan.rootDir, 'build'), plan.outDir].map(canonical));
    // Track additional source locations without blocking existing untracked output directories.
    const trackedFiles = await fs.pathExists(Path.join(plan.rootDir, '.git'))
        ? (await execFileAsync('git', ['ls-files', '-z'], {cwd: plan.rootDir, maxBuffer: 10 * 1024 * 1024})).stdout.split('\0').filter(Boolean).map(file => Path.resolve(protectedPaths[0], file))
        : [];
    for (const destination of [buildDir, outDir]) {
        if (protectedPaths.some((source, index) => isWithin(source, destination) || (index > 0 && isWithin(destination, source))) || trackedFiles.some(file => isWithin(file, destination))) {
            throw new Error(`Unsafe build directory "${destination}": overlaps the project or source files.`);
        }
        if (await fs.pathExists(destination) && !(await fs.stat(destination)).isDirectory()) {
            throw new Error(`Build directory "${destination}" is not a directory.`);
        }
    }
    if (isWithin(buildDir, outDir) || isWithin(outDir, buildDir)) {
        throw new Error('Build and output directories must not overlap.');
    }
    if (plan.viteConfig) {
        const input = await canonical(plan.viteConfig);
        if (isWithin(input, buildDir) || isWithin(input, outDir)) {
            throw new Error('Vite configuration must not be inside a build output directory.');
        }
        if (!(await fs.pathExists(plan.viteConfig)) || !(await fs.stat(plan.viteConfig)).isFile()) {
            throw new Error(`Vite configuration file does not exist: ${plan.viteConfig}`);
        }
    }
    if (plan.zip) {
        const zip = await canonical(plan.zip);
        if (trackedFiles.includes(zip) || (plan.viteConfig && zip === await canonical(plan.viteConfig)) || protectedPaths.some((source, index) => index > 0 && isWithin(zip, source)) || isWithin(zip, buildDir) || zip === outDir || (Path.dirname(zip) === plan.rootDir && await fs.pathExists(zip))) {
            throw new Error(`Unsafe ZIP output "${plan.zip}".`);
        }
        if (isWithin(outDir, zip) || (await fs.pathExists(zip) && !(await fs.stat(zip)).isFile())) {
            throw new Error(`ZIP output "${plan.zip}" must be a file outside the output directory's ancestors.`);
        }
        if (isWithin(plan.zip, plan.outDir) && (!isWithin(zip, outDir) || Path.relative(plan.outDir, plan.zip) !== Path.relative(outDir, zip))) {
            throw new Error('ZIP output cannot use symbolic links inside the output directory.');
        }
    }
}

export function replacedLibraries(libs: LibInfo[]) {
    return new Set(libs.flatMap(lib => lib.zui.sourceType === 'exts' ? (lib.zui.replace ?? '').split(',').map(name => name.trim()).filter(Boolean) : []));
}

export function libraryKey(lib: LibInfo) {
    return lib.zui.sourceType === 'build-in' ? lib.zui.name : lib.name;
}

function libraryFileName(lib: LibInfo) {
    return lib.zui.name.replace(/^@/, '').replace(/\//g, '-');
}

function isHostDependency(name: string) {
    return name.startsWith('@zui/') || sharedRuntimes.includes(name);
}

function createTarget(options: BuildOptions, libs: BuildLibInfo[], name: string, outDir: string, addon: boolean): BuildTarget {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name)) {
        throw new Error(`Invalid build name "${name}": use a filename without path separators.`);
    }
    if (addon) {
        const replaced = replacedLibraries(libs);
        if (libs.some(lib => lib.name === '@zui/core') || replaced.has('core') || replaced.has('@zui/core')) {
            throw new Error('The host zui must provide @zui/core. Remove core from the addon selection.');
        }
    }
    const entries: string[] = [];
    for (const lib of libs) {
        nonempty(lib.version, `Version for ${lib.name}`);
        lib.exportList = options.exports?.[libraryKey(lib)] ?? (lib.zui.defaultExport ? [defaultExport(lib.zui.defaultExport)] : [{}]);
        entries.push(...lib.exportList.map(item => exportStatement(item, lib)));
    }
    const {minify = true, css = {}, externals = {}} = options;
    return {
        addon, name, outDir, fileName: addon || name.includes('zui') ? name : `zui.${name}`, libs, entries,
        tailwindConfigs: libs.flatMap(lib => lib.zui.tailwindConfigPath ? [lib.zui.tailwindConfigPath] : []),
        css: {minify: minify && (css.minify ?? true), remToPx: css.remToPx ?? false, preflight: css.preflight ?? !addon},
        // The host may externalize Cash, but addons always use the host's own instance.
        externals: addon ? Object.fromEntries(Object.entries(externals).filter(([id]) => !isHostDependency(id))) : externals,
    };
}

export async function resolveBuildPlan(options: BuildOptions, rootDir = process.cwd()): Promise<BuildPlan> {
    validateBuildOptions(options);
    const addon = options.addon ?? false;
    if (addon) {
        if (!options.libs?.length) {
            throw new Error('An addon requires at least one explicit --lib or JSON libs entry.');
        }
        for (const name of [...Object.keys(options.externals ?? {}), ...Object.keys(options.dependencies ?? {})]) {
            if (isHostDependency(name)) {
                throw new Error(`Addon builds manage "${name}" through the host zui. Remove it from externals and dependencies.`);
            }
        }
    }
    rootDir = Path.resolve(rootDir);
    const {sources, libsMap} = await discoverLibraries({rootDir, extensions: options.extensions});
    const byName = Object.fromEntries(Object.values(libsMap).map(lib => [libraryKey(lib), lib]));
    const lookup = (name: string) => {
        if (!Object.hasOwn(byName, name)) {
            throw new Error(`Unknown library "${name}". Built-in libraries use short names; extensions use full package names. ${BUILD_MIGRATION}`);
        }
        return byName[name];
    };
    const ready = (lib: LibInfo) => !(options.excludeNotReady && lib.zui.notReady);
    const addonLibs = [...new Set(options.addonLibs)].map(lookup).filter(ready);
    const excluded = new Set([...(options.exclude ?? []).map(lookup), ...addonLibs].map(lib => lib.name));
    const selected = options.libs ? options.libs.map(lookup) : Object.values(libsMap).filter(lib => (!lib.zui.wip || options.includeWip) && !lib.zui.separately);
    const main: LibInfo[] = [];
    const automatic: LibInfo[] = [];
    for (const lib of selected) {
        if (excluded.has(lib.name) || !ready(lib)) continue;
        if (options.autoAddonLibs && !options.libs && lib.zui.addonLib === true) {
            automatic.push(lib);
        } else {
            main.push(lib);
        }
    }
    const replaced = replacedLibraries(main);
    const retained = (lib: LibInfo) => !replaced.has(lib.name) && !replaced.has(lib.zui.name);
    addonLibs.push(...automatic.filter(retained));
    const libs: BuildLibInfo[] = [...new Map(main.filter(retained).map(lib => [lib.name, {...lib, zui: {...lib.zui}}])).values()].sort((a, b) => a.zui.order - b.zui.order);
    for (const [name, version] of Object.entries(options.dependencies ?? {})) {
        if (Object.values(libsMap).some(lib => lib.name === name)) {
            throw new Error(`Dependency "${name}" is already a discovered library; select it using libs.`);
        }
        libs.push({name, version, zui: {name, displayName: name, type: LibType.other, sourceType: 'npm', path: '', order: 0}});
    }
    if (!libs.length || (addon && libs.every(lib => lib.zui.sourceType === 'npm'))) {
        throw new Error('Cannot build an empty library selection.');
    }
    const selectedKeys = new Set([...libs, ...addonLibs].map(libraryKey));
    for (const name of Object.keys(options.exports ?? {})) {
        if (!selectedKeys.has(name)) {
            throw new Error(`Export override "${name}" does not match a selected library.`);
        }
    }
    const packageJson = await fs.readJSON(Path.join(rootDir, 'package.json'));
    const name = options.name ?? (options.libs ? (libs.length === 1 ? libraryFileName(libs[0]) : 'zui-custom') : 'zui');
    const version: string = options.version ?? packageJson.version;
    nonempty(version, 'Build version');
    const outDir = Path.resolve(rootDir, options.outDir ?? (addon ? `dist/addons/${name}` : `dist/${name}`));
    const plan: BuildPlan = {
        ...createTarget(options, libs, name, outDir, addon),
        rootDir, version, libsMap, sources, dependencies: {...options.dependencies},
        minify: options.minify ?? true, sourcemap: options.sourcemap ?? true, analyze: options.analyze ?? false,
        zip: options.zip ? Path.resolve(rootDir, options.zip) : undefined, viteConfig: options.viteConfig ? Path.resolve(rootDir, options.viteConfig) : undefined,
    };
    if (addonLibs.length) {
        const names = new Set<string>();
        plan.addons = addonLibs.map((lib) => {
            const file = libraryFileName(lib);
            if (names.has(file.toLowerCase())) throw new Error(`Conflicting addon output directory "${file}".`);
            names.add(file.toLowerCase());
            return createTarget(options, [{...lib}], file, Path.join(outDir, file), true);
        });
    }
    await validateDirectories(plan);
    return plan;
}
