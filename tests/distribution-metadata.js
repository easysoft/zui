var assert = require('assert');
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');

function json(file) {
    return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
}

var iconSource = require('../tools/build-sources').sourcePath('resource', json('zui.json').lib['icons.json'].src.resource[0]);
assert.deepStrictEqual(json('docs/icons.json'), json(iconSource), 'Regenerate docs/icons.json from ' + iconSource);

['docs', 'en/docs'].forEach(function (dir) {
    [['zui.json', 'zui.min.json'], [iconSource, 'icons.min.json'],
        [dir + '/index.json', 'index.min.json']].forEach(function (pair) {
        var output = dir + '/' + pair[1];
        assert.deepStrictEqual(json(output), json(pair[0]), 'Regenerate ' + output + ' from ' + pair[0]);
    });
});
