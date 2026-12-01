'use strict';

const fs = require('node:fs');
const path = require('node:path');
const getBuildSources = require('../build-sources.js');
const {compile} = require('./compiler.cjs');
const {publish} = require('./publish.cjs');

function standalone(name, item) {
    return {
        title: item.name,
        dest: 'dist/lib/' + name,
        filename: item.filename || (item.source && item.source !== 'Bootstrap' ? name : 'zui.' + name),
        includes: [name],
        source: item.source,
        settingDpds: item.src?.less?.length ? ['setting'] : [],
        ignoreBasic: true,
        ignoreDpds: item.ignoreDpds ?? true,
        babel: item.babel
    };
}

function buildBanner(name, build, pkg, now) {
    if (build.source && build.source !== 'Bootstrap') return '';
    const year = now.getFullYear();
    const date = [year, now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    let banner = '/*!\n * ' + (pkg.title || pkg.name) + ': ' + (build.title || name) + ' - v' + pkg.version + ' - ' + date
        + '\n * ' + pkg.homepage + '\n * GitHub: ' + pkg.repository.url + ' \n * Copyright (c) ' + year
        + ' ' + pkg.author + '; Licensed ' + pkg.license + '\n */\n\n';
    if (build.bootstrapStatement) {
        banner += '/*! Some code copy from Bootstrap v3.0.0 by @fat and @mdo. (Copyright 2013 Twitter, Inc. Licensed under http://www.apache.org/licenses/)*/\n\n';
    }
    return banner;
}

function collectResources(root, build, patterns, outputs) {
    for (const spec of patterns) {
        // The last double slash marks the base directory preserved in the distribution.
        const marker = spec.lastIndexOf('//');
        const base = path.resolve(root, spec.slice(0, marker > 0 ? marker : spec.lastIndexOf('/') + 1));
        const pattern = spec.replaceAll('//', '/');
        for (const file of fs.globSync(pattern, {cwd: root})) {
            const absolute = path.resolve(root, file);
            if (!fs.statSync(absolute).isFile()) continue;
            outputs.set(path.resolve(root, build.dest, path.relative(base, absolute)), fs.readFileSync(absolute));
        }
    }
}

function collectCatalogs(root, manifest, outputs) {
    const iconSpec = manifest.lib['icons.json']?.src.resource[0];
    for (const dir of ['docs', 'en/docs']) {
        const inputs = [dir + '/index.json', 'zui.json'];
        if (iconSpec) inputs.push(getBuildSources.sourcePath('resource', iconSpec));
        for (const input of inputs) {
            const filename = path.resolve(root, input);
            if (!fs.existsSync(filename)) continue;
            const content = fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, '');
            const minified = require('jsonminify')(content);
            JSON.parse(minified);
            outputs.set(path.resolve(root, dir, path.basename(filename, '.json') + '.min.json'), minified);
        }
    }
}

async function buildTarget(root, manifest, target) {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    const now = new Date();
    const outputs = new Map();
    const clean = new Set();
    const done = new Set();
    async function collect(name, ancestors) {
        if (done.has(name)) return;
        if (ancestors.includes(name)) throw new Error('Build dependency cycle: ' + [...ancestors, name].join(' -> '));
        const next = [...ancestors, name];
        let build;
        if (Object.hasOwn(manifest.builds, name)) build = manifest.builds[name];
        else if (name === 'all') build = {bundles: Object.keys(manifest.builds).filter(key => !manifest.builds[key].bundles)};
        else if (Object.hasOwn(manifest.lib, name)) build = standalone(name, manifest.lib[name]);
        else throw new Error('Unknown build: ' + name);

        for (const child of build.bundles || []) await collect(child, next);
        const {includes, sources} = getBuildSources(manifest, build);
        if (includes.includes('colorset.js')) await collect('colorset.less2js', next);
        const banner = buildBanner(name, build, pkg, now);
        const files = await compile({root, name, build, source: sources, banner, generated: outputs});
        for (const [file, content] of files) outputs.set(file, content);
        collectResources(root, build, sources.resource, outputs);
        if (name === 'dist') clean.add(path.join(root, 'dist'));
        if (name === 'doc') {
            for (const dir of ['js', 'css', 'fonts']) clean.add(path.join(root, 'docs', dir));
        }
        done.add(name);
    }
    await collect(target === 'lib' ? 'seperate' : target, []);
    if (target === 'dist' || target === 'doc') collectCatalogs(root, manifest, outputs);
    publish(outputs, clean);
}

module.exports = {buildTarget};
