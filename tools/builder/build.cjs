'use strict';

const fs = require('node:fs');
const path = require('node:path');
const getBuildSources = require('../build-sources.js');
const {compile} = require('./compiler.cjs');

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

async function buildTarget(root, manifest, name) {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    const build = standalone(name, manifest.lib[name]);
    const source = getBuildSources(manifest, build).sources;
    const banner = buildBanner(name, build, pkg, new Date());
    const outputs = await compile({root, name, build, source, banner});
    for (const [file, contents] of outputs) {
        fs.mkdirSync(path.dirname(file), {recursive: true});
        fs.writeFileSync(file, contents);
    }
}

module.exports = {buildTarget};
