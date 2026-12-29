import Path from 'node:path';
import MagicString from 'magic-string';
import {isCSSRequest, type build, type Plugin} from 'vite';
import {libraryKey, replacedLibraries, sharedRuntimes, type BuildPlan} from './config';
import type {AddonAssets} from './context';
import {isWithin} from './paths';

// These are the runtime exports of @zui/core's Preact and Signals adapters.
const preact = ['h', 'render', 'Component', 'createRef', 'isValidElement'];
const signals = ['Signal', 'signal', 'batch', 'computed', 'effect', 'untracked'];

/** Read actual output because CSS contributions may be supplied entirely by the host. */
export function getAddonAssets(result: Awaited<ReturnType<typeof build>>, target: BuildPlan, host: BuildPlan): AddonAssets {
    const files = (Array.isArray(result) ? result : [result]).flatMap(bundle => 'output' in bundle ? bundle.output : []);
    const entry = files.find(file => file.type === 'chunk' && file.isEntry);
    if (entry?.type !== 'chunk') throw new Error(`Missing addon entry for "${target.name}".`);
    const css = files.find(file => file.fileName === `${target.fileName}.css`);
    const imports = new Set(entry.imports.map(id => id.split('/', id.startsWith('@') ? 2 : 1).join('/')));
    const dependencies = (host.addons ?? []).map(addon => addon.libs[0]).filter(lib => imports.has(lib.name)).map(libraryKey);
    return {
        js: `${target.name}/${entry.fileName}`,
        css: css && `${target.name}/${css.fileName}`,
        dependencies,
        exports: entry.exports,
    };
}

export function createAddon(plan: BuildPlan) {
    const selected = new Set(plan.libs.map(lib => lib.name));
    const known = new Map(Object.values(plan.libsMap).map(lib => [lib.name, lib]));
    for (const name of replacedLibraries(plan.libs)) {
        selected.add(name.startsWith('@') ? name : `@zui/${name}`);
    }
    const hostLibs = [...known.values()].filter(lib => lib.name.startsWith('@zui/') && !selected.has(lib.name));

    function fromHost(id: string) {
        if (id.startsWith('@zui/')) return !selected.has(id.split('/', 2).join('/'));
        return sharedRuntimes.some(name => id === name || id.startsWith(`${name}/`));
    }

    // Rollup checks the bare request before Vite resolves workspace aliases.
    function external(id: string, _importer: string | undefined, resolved: boolean) {
        return Object.hasOwn(plan.externals, id) || (!resolved && fromHost(id));
    }

    function globals(id: string) {
        if (Object.hasOwn(plan.externals, id)) return plan.externals[id];
        if (id === 'preact') return 'zuiPreact';
        if (id === 'cash-dom') return 'zuiHost.$';
        if (id.endsWith('/react')) return 'zuiHost.reactComponents';
        return 'zuiHost';
    }

    const plugin: Plugin = {
        name: 'zui:addon',
        renderChunk: {
            // Wrap the final IIFE, including any helpers Vite added while transpiling.
            order: 'post',
            handler(code, chunk) {
                // PostCSS expands @import before Rollup sees it. Such files appear
                // in Vite's watch list but not in the chunk's module graph.
                for (const file of this.getWatchFiles()) {
                    if (!isCSSRequest(file)) continue;
                    const owner = hostLibs.find(lib => isWithin(file, lib.zui.path));
                    if (owner) {
                        this.error(`Addon CSS includes "${Path.relative(plan.rootDir, file)}" from unselected "${owner.name}". Import "${owner.name}" in the script entry or select it explicitly.`);
                    }
                }
                const required = new Set(['getComponent']);
                const preactFields: string[] = [];
                const unsupported = (id: string, member?: string) => {
                    const info = this.getModuleInfo(id);
                    const sources = info ? [...info.importers, ...info.dynamicImporters].map(file => Path.relative(plan.rootDir, file)) : [];
                    this.error(`Cannot map ${member ? `"${member}" from ` : ''}"${id}" to the host zui (imported by ${sources.join(', ')}). Addons require static named imports available on the host.`);
                };
                for (const id of chunk.dynamicImports) {
                    if (fromHost(id)) unsupported(id);
                }
                for (const [id, members] of Object.entries(chunk.importedBindings)) {
                    if (Object.hasOwn(plan.externals, id)) continue;
                    if (id.startsWith('@zui/')) {
                        const [, lib, ...path] = id.split('/');
                        const entry = path.join('/');
                        const owner = known.get(`@zui/${lib}`);
                        if (!owner || (entry && !owner.exports?.[`./${entry}`])) unsupported(id, members[0]);
                        if (entry && entry !== 'react' && !(members.length === 0 && ['css', 'i18n'].includes(entry))) unsupported(id, members[0]);
                    } else if (!sharedRuntimes.includes(id)) {
                        unsupported(id, members[0]);
                    }
                    for (const member of members) {
                        if (id === 'cash-dom' && member === 'default') {
                            required.add('$');
                            continue;
                        }
                        if (member === '*' || member === 'default' || (id === 'preact' && !preact.includes(member))
                            || (id.startsWith('@preact/') && !signals.includes(member)) || id === 'cash-dom') {
                            unsupported(id, member);
                        }
                        if (id === 'preact') {
                            const name = member === 'Component' ? 'ReactComponent' : member;
                            preactFields.push(`${member}:zuiHost.${name}`);
                            required.add(name);
                        } else {
                            required.add(id.endsWith('/react') ? `reactComponents.${member}` : member);
                        }
                    }
                }

                // Registration and i18n run at module evaluation time. Check the whole
                // selection before that point, including classes imported indirectly.
                const prefix = [
                    ';(function(zuiHost){',
                    `const label=${JSON.stringify(`[ZUI addon ${plan.name}] `)};`,
                    'if(!zuiHost)throw new Error(label+"Missing global zui");',
                    `const missing=${JSON.stringify([...required])}.filter(path=>path.split(".").reduce((obj,key)=>obj?.[key],zuiHost)==null);`,
                    'if(missing.length)throw new Error(label+"Missing zui members: "+missing.join(", "));',
                    `const names=${JSON.stringify(chunk.exports)};`,
                    'const existing=names.filter(name=>Object.hasOwn(zuiHost,name)||zuiHost.getComponent(name));',
                    'if(existing.length){',
                    'if(existing.length===names.length&&names.every(name=>zuiHost[name]&&zuiHost[name]===zuiHost.getComponent(name)))return;',
                    'throw new Error(label+"Conflicting exports: "+existing.join(", "));',
                    '}',
                    chunk.imports.includes('preact') ? `const zuiPreact={${preactFields.join(',')}};` : '',
                ].join(plan.minify ? '' : '\n');
                const script = new MagicString(code);
                script.prepend(`${prefix}\n`);
                if (chunk.exports.length) script.append('\nObject.assign(zuiHost,zuiAddon);');
                script.append('\n})(globalThis.zui);');
                // A classic script still fires "load" when evaluation failed. Acknowledge success last.
                const key = plan.libs.length === 1 ? libraryKey(plan.libs[0]) : plan.name;
                script.append(`\nif(typeof document!=="undefined"&&document.currentScript)document.currentScript.dataset.zuiAddon=${JSON.stringify(key)};`);
                return {code: script.toString(), map: plan.sourcemap ? script.generateMap({hires: true}) : null};
            },
        },
    };
    return {external, globals, plugin};
}
