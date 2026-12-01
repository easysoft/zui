const fs = require('node:fs');
const path = require('node:path');
const {createRequire} = require('node:module');
const extend = require('extend');

function loadConfig(root, configs = []) {
    const fromRoot = createRequire(path.resolve(root, 'package.json'));
    const manifest = {};

    function merge(file) {
        try {
            const resolved = fromRoot.resolve(file);
            delete require.cache[resolved];
            extend(true, manifest, fromRoot(resolved));
        } catch (error) {
            throw new Error('Cannot load ZUI config "' + file + '" (' + (error.code || error.name) + ')');
        }
    }

    merge('./zui.json');
    for (const file of ['./zui.templates.json', './zui.custom.json']) {
        if (fs.existsSync(path.join(root, file))) merge(file);
    }
    for (const file of configs) {
        if (!file) throw new Error('Expected a module path after --config=');
        merge(file.replace('~t/', './templates/'));
    }
    return manifest;
}

module.exports = {loadConfig};
