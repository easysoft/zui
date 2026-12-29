import Path from 'node:path';
import {loadConfigFromFile, mergeConfig, type InlineConfig, type ResolverFunction, type UserConfig} from 'vite';
import {createSharedViteConfig} from '../../vite.shared';
import {createPostcssConfig} from './css-config.cjs';
import {cssOrderPlugin} from './css-order';
import {getBuildMetadata} from './metadata';
import {libraryKey, sharedRuntimes, type BuildPlan} from './config';
import {createAddon} from './addon';
import type {BuildContext} from './context';
import {isWithin} from './paths';
import type {BuildAnalysis} from './analysis';

export {ensureExtsTsconfig} from './metadata';

export function checkCustomConfig(config: UserConfig) {
    const managedFields = [
        'root', 'base', 'publicDir', 'configFile', 'mode',
        'build.lib', 'build.outDir', 'build.emptyOutDir', 'build.write', 'build.watch',
        'build.minify', 'build.cssMinify', 'build.sourcemap', 'build.cssCodeSplit',
        'build.rollupOptions.input', 'build.rollupOptions.external', 'build.rollupOptions.output',
        'css.postcss', 'css.transformer', 'experimental.renderBuiltUrl',
    ];
    for (const field of managedFields) {
        let value: unknown = config;
        for (const key of field.split('.')) {
            value = value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined;
        }
        if (value !== undefined) {
            throw new Error(`ZUI build: custom Vite field "${field}" is managed by BuildPlan. Set the corresponding build JSON or CLI option instead.`);
        }
    }
}

/** Validate custom configuration before clearing outputs, without loading library presets. */
export async function loadCustomViteConfig(plan: BuildPlan): Promise<UserConfig> {
    let customConfig: UserConfig = {};
    if (plan.viteConfig) {
        const loaded = await loadConfigFromFile({command: 'build', mode: 'production'}, plan.viteConfig, plan.rootDir);
        if (!loaded) {
            throw new Error(`ZUI build: cannot load Vite config "${plan.viteConfig}".`);
        }
        customConfig = loaded.config;
        checkCustomConfig(customConfig);
    }
    return customConfig;
}

/** Create the distribution configuration after library prebuilds have prepared their presets. */
export async function createBuildViteConfig(plan: BuildPlan, context: BuildContext, customConfig?: UserConfig, analysis?: BuildAnalysis): Promise<InlineConfig> {
    customConfig ??= await loadCustomViteConfig(plan);
    checkCustomConfig(customConfig);
    const metadata = context.metadata ?? await getBuildMetadata(plan.rootDir, Object.values(plan.libsMap));
    const addon = plan.addon ? createAddon(plan) : undefined;
    const resolveExplicitRuntime: ResolverFunction = function (source, _importer, options) {
        return this.resolve(source, context.entry, {...options, skipSelf: true});
    };
    const config: InlineConfig = mergeConfig(createSharedViteConfig({
        mode: 'production',
        rootPath: plan.rootDir,
        libsCache: plan.libsMap,
        replacementLibs: plan.libs.map(lib => lib.name),
        appVersion: plan.version,
        ...metadata,
    }), {
        configFile: false,
        root: plan.rootDir,
        mode: 'production',
        base: './',
        define: {
            __ZUI_LIBS__: JSON.stringify(plan.libs.map(libraryKey)),
            __ZUI_ADDONS__: JSON.stringify(context.addons ?? null),
        },
        // Use the host's h instead of preact/jsx-runtime. Local aliases let Rollup
        // discard either injected binding when a TSX file doesn't need it.
        ...(addon ? {esbuild: {
            jsx: 'transform',
            jsxInject: 'import {h as zuiH, Fragment as zuiFragment} from \'preact\'; const h = zuiH, Fragment = zuiFragment',
        }} : {}),
        publicDir: context.publicDir,
        plugins: [cssOrderPlugin(context.entry, plan.libs.filter(lib => lib.zui.path).map(lib => lib.zui.path), analysis?.recordCss)],
        resolve: {
            dedupe: sharedRuntimes.filter(name => !plan.dependencies[name]),
            alias: sharedRuntimes.filter(name => plan.dependencies[name]).map(name => ({
                find: name,
                replacement: name,
                customResolver: resolveExplicitRuntime,
            })),
        },
        build: {
            outDir: context.outDir,
            emptyOutDir: true,
            target: ['chrome107', 'edge107', 'firefox104', 'safari16'],
            lib: {
                entry: context.entry,
                name: addon ? 'zuiAddon' : 'zui',
                formats: addon ? ['iife'] : ['es', 'umd'],
                fileName: (format: string) => `${plan.fileName}${format === 'umd' || format === 'iife' ? '' : `.${format === 'es' ? 'esm' : format}`}.js`,
                cssFileName: plan.fileName,
            },
            rollupOptions: {
                external: addon?.external ?? Object.keys(plan.externals),
                output: {
                    globals: addon?.globals ?? plan.externals,
                    ...(addon ? {exports: 'named'} : {}),
                    assetFileNames: (chunkInfo: {name?: string}) => chunkInfo.name ?? 'noname',
                    sourcemapPathTransform(source: string, mapPath: string) {
                        const absolute = Path.resolve(Path.dirname(mapPath), source);
                        if (!isWithin(absolute, context.workDir)) {
                            return source;
                        }
                        const stable = Path.join(plan.rootDir, 'build', Path.relative(context.workDir, absolute));
                        return Path.relative(Path.dirname(mapPath), stable).replace(/\\/g, '/');
                    },
                },
            },
            assetsInlineLimit: 256,
            sourcemap: plan.sourcemap,
            cssMinify: false,
            minify: plan.minify,
        },
        css: {postcss: createPostcssConfig({...plan.css, tailwindConfigs: plan.tailwindConfigs})},
        experimental: {
            renderBuiltUrl(filename: string, {type}: {type: 'public' | 'asset'}) {
                return type === 'public' ? `${context.nested ? '..' : '.'}/${filename}` : {relative: true};
            },
        },
    });
    const merged = mergeConfig(config, customConfig);
    if (context.nested) merged.build.copyPublicDir = false;
    if (addon) merged.plugins.push(addon.plugin);
    if (analysis) merged.plugins.push(analysis.plugin);
    return merged;
}
