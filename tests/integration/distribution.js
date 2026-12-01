// Compare the official Node 24 dist and doc builds with a clean Git checkout.
var assert = require('assert');
var fs = require('fs');
var git = require('child_process').execFileSync;
var withoutBuildDate = require('./build-date');
var paths = ['dist', 'docs', 'en/docs', 'src/js/colorset.js'];

function files(args) {
    var names = git('git', args.concat(['-z', '--'], paths), {encoding: 'utf8'});
    return names.split('\0').filter(Boolean);
}

var drift = files(['ls-files', '--others']);
files(['diff', '--no-renames', '--name-only', 'HEAD']).forEach(function (file) {
    if (fs.existsSync(file) && /\.(css|js)$/.test(file)) {
        var committed = git('git', ['show', 'HEAD:' + file], {maxBuffer: 32 * 1024 * 1024});
        if (withoutBuildDate(committed) === withoutBuildDate(fs.readFileSync(file))) return;
    }
    drift.push(file);
});
assert.strictEqual(drift.length, 0, 'Rebuilt files differ from Git:\n' + drift.join('\n'));
