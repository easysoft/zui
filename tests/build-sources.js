var assert = require('assert');
var resolve = require('../tools/build-sources');

var manifest = {
    lib: {
        theme: {src: {less: ['vars.less']}},
        basic: {src: {js: ['basic.js']}},
        optional: {src: {js: ['optional.js']}},
        bundled: {src: {js: ['shared.js'], resource: ['a/font']}},
        widget: {
            dpds: ['basic', 'optional'],
            libDpds: ['bundled'],
            src: {js: ['shared.js', 'widget.js'], less: ['widget.less']}
        }
    },
    builds: {
        first: {includes: ['theme']},
        second: {includes: [['basic']]}
    }
};

assert.strictEqual(resolve.sourcePath('resource', '~/fonts/icon.woff'), 'src//fonts/icon.woff');
assert.strictEqual(resolve.sourcePath('resource', 'assets//fonts/icon.woff'), 'assets//fonts/icon.woff');

var build = {preBuilds: ['first', 'second'], includes: ['widget']};
var snapshot = JSON.stringify({manifest: manifest, build: build});
var plan = resolve(manifest, build);
assert.deepStrictEqual(plan.includes, [['basic'], 'theme', 'widget']);
assert.deepStrictEqual(plan.sources, {
    less: ['vars.less', 'widget.less'],
    js: ['basic.js', 'optional.js', 'shared.js', 'widget.js'],
    resource: ['a/font']
});
assert.deepStrictEqual(resolve(manifest, build), plan);
assert.strictEqual(JSON.stringify({manifest: manifest, build: build}), snapshot);

var standalone = {includes: 'widget', settingDpds: ['theme'], ignoreDpds: true, ignoreBasic: true};
assert.deepStrictEqual(resolve(manifest, standalone).sources.js, ['shared.js', 'widget.js']);
assert.deepStrictEqual(resolve(manifest, standalone).sources.less, ['vars.less', 'widget.less']);
assert.deepStrictEqual(resolve(manifest, {includes: 'widget', ignoreBasic: true}).sources.js,
    ['optional.js', 'shared.js', 'widget.js']);
assert.deepStrictEqual(resolve(manifest, {includes: 'extension-point'}).sources.js, []);
manifest.lib.bundled.dpds = ['widget'];
assert.throws(function () {
    resolve(manifest, build);
}, /widget -> bundled -> widget/);
