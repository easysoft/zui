import {$} from '../cash';
import {getLib} from '../helpers/get-lib';
import {nextGid} from '../helpers/gid';
import {getComponent} from './creator';

/** Supplied by the distribution build. Workspace imports have no addon directory. */
type Addon = {js: string; css?: string; dependencies: string[]; exports: string[]};
declare const __ZUI_LIBS__: string[];
declare const __ZUI_ADDONS__: Record<string, Addon> | null;

const libraries = typeof __ZUI_LIBS__ === 'undefined' ? [] : __ZUI_LIBS__;
const addons = typeof __ZUI_ADDONS__ === 'undefined' ? null : __ZUI_ADDONS__;
const script = addons && document.currentScript;
const scriptRoot = script && script instanceof window.HTMLScriptElement && /^(https?|file):/.test(script.src)
    ? new URL('.', script.src).href : undefined;
const loads = new Map<string, Promise<void>>();

async function loadAddon(name: string, addon: Addon, parents: string[]) {
    const host = (window as unknown as {zui?: Record<string, unknown>}).zui;
    if (host?.getComponent !== getComponent) throw new Error(`[ZUI] Addon "${name}" requires the global zui host.`);
    // A page may already have used script tags or getLib. Not every addon exports components.
    if (addon.exports.every(key => host[key] != null)) {
        if (addon.exports.length && addon.exports.every(key => host[key] === getComponent(key))) return;
        if (Array.from(document.scripts).some(script => script.dataset.zuiAddon === name)) return;
    }

    await Promise.all(addon.dependencies.map(dependency => load(dependency, [...parents, name])));
    const root = $.libRoot ?? scriptRoot;
    if (addon.css) await getLib({src: addon.css, root, noCache: true});
    let id: string;
    do {
        id = `zui-addon-${nextGid()}`;
    } while (document.getElementById(id));
    try {
        await getLib({src: addon.js, root, id});
        // The addon acknowledges evaluation only after attaching its exports to the host.
        if (document.getElementById(id)?.dataset.zuiAddon !== name) {
            throw new Error(`[ZUI] Addon "${name}" did not register. Check its dependencies and script errors.`);
        }
    } catch (error) {
        const script = document.getElementById(id);
        if (script instanceof window.HTMLScriptElement) script.remove();
        throw error;
    }
}

async function load(name: string, parents: string[]): Promise<void> {
    if (typeof name !== 'string' || !name) throw new Error('[ZUI] A library name is required.');
    if (!addons || !Object.hasOwn(addons, name)) {
        if (libraries.includes(name) || getComponent(name)) return;
        throw new Error(`[ZUI] Unknown library "${name}" in this build.`);
    }
    if (parents.includes(name)) {
        throw new Error(`[ZUI] Circular addon dependency: ${[...parents, name].join(' -> ')}`);
    }
    const previous = loads.get(name);
    if (previous) return previous;

    const task = loadAddon(name, addons[name], parents);
    loads.set(name, task);
    try {
        await task;
    } catch (error) {
        loads.delete(name);
        throw error;
    }
}

/**
 * Wait for the requested libraries and return the calling ZUI namespace.
 * A standalone use(...) call has no receiver and resolves to undefined.
 * Concurrent calls share each addon load. A failed load can be retried.
 */
export async function use<T = void>(this: T, ...names: string[]): Promise<T> {
    await Promise.all(names.map(name => load(name, [])));
    return this;
}
