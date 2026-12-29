import Path from 'node:path';
import {tmpdir} from 'node:os';
import {runInNewContext} from 'node:vm';
import fs from 'fs-extra';
import {build, type InlineConfig} from 'vite';
import {afterAll, beforeAll, expect, test, vi} from 'vitest';
import {createAddon} from '../../scripts/build/addon';
import {resolveBuildPlan} from '../../scripts/build/config';
import {createBuildViteConfig} from '../../scripts/build/vite';

let workDir: string;
let entry: string;
let config: InlineConfig;

beforeAll(async () => {
    workDir = await fs.mkdtemp(Path.join(tmpdir(), 'zui-addon-'));
    entry = Path.join(workDir, 'example.tsx');
    const plan = await resolveBuildPlan({addon: true, libs: ['calendar'], externals: {vendor: 'vendor'}, sourcemap: false});
    config = await createBuildViteConfig(plan, {entry, workDir, publicDir: Path.join(workDir, 'public'), outDir: Path.join(workDir, 'dist')});
});

afterAll(async () => {
    await fs.remove(workDir);
});

async function compile(source: string) {
    await fs.writeFile(entry, source);
    const result = await build({...config, logLevel: 'silent', build: {...config.build, write: false}});
    if (!Array.isArray(result) || result.length !== 1) throw new Error('Expected a single browser distribution');
    return result[0].output[0].code;
}

test('keeps selected subpaths local and externalizes only whole host package names', async () => {
    const {external} = createAddon(await resolveBuildPlan({addon: true, libs: ['list']}));
    for (const id of ['@zui/list', '@zui/list/react', 'preact-other', 'vendor', './local']) {
        expect(external(id, entry, false), id).toBe(false);
    }
    for (const id of ['@zui/list-extra', '@zui/toolbar/react', 'preact', 'preact/hooks', '@preact/signals-core', 'cash-dom']) {
        expect(external(id, entry, false), id).toBe(true);
    }
});

test('uses host identities for JSX, views, aliased members, Cash and Signals alongside other externals', async () => {
    const code = await compile(`
        import type {DateLike} from '@zui/helpers';
        import {Component as View, type VNode} from 'preact';
        import {Component as Base} from '@zui/core';
        import {List as Items} from '@zui/list/react';
        import {signal} from '@preact/signals';
        import {batch} from '@preact/signals-core';
        import $ from 'cash-dom';
        import {extra} from 'vendor';
        import '@zui/css-icons';
        import '@zui/button/css';
        import '@zui/datetime-picker/i18n';
        export const sample = [View, Base, <Items/>, signal, batch, $, extra];
    `);
    const zui = {
        Component: vi.fn(), ReactComponent: vi.fn(), h: (type: unknown) => type,
        reactComponents: {List: vi.fn()}, signal: vi.fn(), batch: vi.fn(), $: vi.fn(), getComponent: vi.fn(),
    };
    const context = {zui, vendor: {extra: 23}};
    runInNewContext(code, context);
    expect(zui).toHaveProperty('sample', [zui.ReactComponent, zui.Component, zui.reactComponents.List, zui.signal, zui.batch, zui.$, 23]);
    expect(Object.keys(context)).toEqual(['zui', 'vendor']);
});

test('does not require unused JSX bindings in TSX with only non-JSX code', async () => {
    const code = await compile('import {List} from \'@zui/list/react\'; export const view = List;');
    const zui = {reactComponents: {List: vi.fn()}, getComponent: vi.fn()};
    runInNewContext(code, {zui});
    expect(zui).toHaveProperty('view', zui.reactComponents.List);
});

test('rejects CSS imports that PostCSS would inline from an unselected library', async () => {
    await fs.writeFile(Path.join(workDir, 'style.css'), '@import "@zui/tabs/src/style/tab-pane.css";');
    await expect(compile('import "./style.css";')).rejects.toThrow(/tab-pane\.css.*unselected "@zui\/tabs"/);
});

test.each([
    ['export {toChildArray} from \'preact\';', 'toChildArray'],
    ['export const group = <>text</>;', 'Fragment'],
    ['export {useState} from \'preact/hooks\';', 'preact/hooks'],
    ['import * as helpers from \'@zui/helpers\'; export const copy = {...helpers};', '@zui/helpers'],
    ['import \'@zui/core/private\';', '@zui/core/private'],
    ['import \'@zui/core/css\';', '@zui/core/css'],
    ['export {Unknown} from \'@zui/not-a-library\';', '@zui/not-a-library'],
    ['export const load = () => import(\'@zui/core\');', '@zui/core'],
])('reports unsupported host imports with the requesting module for %s', async (source, request) => {
    const result = compile(source);
    await expect(result).rejects.toThrow(request);
    await expect(result).rejects.toThrow('example.tsx');
});
