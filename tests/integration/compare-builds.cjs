'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const builderRequire = require('node:module').createRequire(require.resolve('../../tools/builder/package.json'));
const withoutBuildDate = require('./build-date');

const [legacy, modern, scope] = process.argv.slice(2);
if (!legacy || !modern) throw new Error('Usage: node compare-builds.cjs <legacy-root> <modern-root>');
if (scope === 'picker') {
    const dir = 'dist/lib/picker';
    const files = ['zui.picker.css', 'zui.picker.js', 'zui.picker.min.css', 'zui.picker.min.js'];
    for (const root of [legacy, modern]) assert.deepEqual(fs.readdirSync(path.join(root, dir)).sort(), files);
    for (const file of files) {
        const read = root => withoutBuildDate(fs.readFileSync(path.join(root, dir, file)));
        assert(read(legacy) === read(modern), 'Picker file differs: ' + file);
    }
    process.exit(0);
}

function files(root) {
    const entries = ['dist', 'docs/css', 'docs/js', 'docs/fonts', 'docs/icons.json', 'src/js/colorset.js'];
    for (const dir of ['docs', 'en/docs']) {
        for (const json of ['index.min.json', 'icons.min.json', 'zui.min.json']) entries.push(dir + '/' + json);
    }
    const result = [];
    function visit(relative) {
        const file = path.join(root, relative);
        const stat = fs.statSync(file, {throwIfNoEntry: false});
        if (stat?.isFile()) result.push(relative);
        if (stat?.isDirectory()) fs.readdirSync(file).forEach(name => visit(relative + '/' + name));
    }
    entries.forEach(visit);
    return result.sort();
}

// clean-css 3 sorted quoted attribute selectors before restoring their strings.
// Version 4 sorts their actual text. Compare every other byte, including rule order.
const reordered = {
    'dist/css/zui.min.css': ['input[type=file]:focus'],
    'dist/css/zui.lite.min.css': ['input[type=file]:focus'],
    'dist/lib/uploader/zui.uploader.min.css': [
        '.file-list .file .actions>.btn-download-file',
        '.file-list .file[data-status=failed] .actions>.btn-reset-file'
    ]
};
const marked = 'dist/lib/markdoc/zui.markdoc.min.js';

function expected(file, bytes) {
    let text = withoutBuildDate(bytes);
    if (Object.hasOwn(reordered, file)) {
        const sheet = builderRequire('postcss').parse(text);
        sheet.walkRules(rule => {
            const selectors = rule.selectors;
            if (reordered[file].includes(selectors[0])) rule.selector = selectors.sort().join(',');
        });
        text = sheet.toString();
    } else if (file === marked || file === 'docs/js/doc.min.js') {
        // Node 24 prints a slash inside Marked's two character classes without escaping it.
        text = text.replaceAll('[-\\u2014\\/(\\[{', '[-\\u2014/(\\[{');
    }
    return text;
}

const baseline = files(legacy);
assert(baseline.includes(marked), 'Expected a complete legacy distribution');
assert.deepEqual(files(modern), baseline, 'Published file names differ');
for (const name of baseline) {
    const before = fs.readFileSync(path.join(legacy, name));
    const after = fs.readFileSync(path.join(modern, name));
    if (before.equals(after)) continue;
    const matches = /\.(css|js)$/.test(name) && (withoutBuildDate(before) === withoutBuildDate(after)
        || expected(name, before) === withoutBuildDate(after));
    assert(matches, 'Published file differs: ' + name);
}

for (const root of [legacy, modern]) {
    const jQuery = Object.assign(() => ({on() {}}), {fn: {}, zui: {}});
    const page = {jQuery, document: {}};
    page.window = page;
    const code = fs.readFileSync(path.join(root, marked), 'utf8');
    vm.runInNewContext(code, page, {filename: marked});
    assert.equal(jQuery.zui.marked('/\'one\' /"two"', {smartypants: true}), '<p>/‘one’ /“two”</p>\n');
    builderRequire('uglify-js').parse(fs.readFileSync(path.join(root, 'docs/js/doc.min.js'), 'utf8'));
}
console.log('Compared ' + baseline.length + ' distribution files and verified Marked smart quotes.');
