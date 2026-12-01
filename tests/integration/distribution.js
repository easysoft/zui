// Run after gulp dist and gulp doc in a clean Git checkout.
var assert = require('assert');
var fs = require('fs');
var git = require('child_process').execFileSync;
var paths = ['dist', 'docs', 'en/docs', 'src/js/colorset.js'];

function files(args) {
    var names = git('git', args.concat(['-z', '--'], paths), {encoding: 'utf8'});
    return names.split('\0').filter(Boolean);
}

function withoutBuildDate(contents) {
    // latin1 preserves arbitrary file bytes while comparing the ASCII headers.
    var banners = /^(?:\/\*!\n \* ZUI:[^\n]*\n \* [^\n]*\n \* GitHub:[^\n]*\n \* Copyright \(c\) \d{4} [^\n]*; Licensed [^\n]*\n \*\/\s*)+/;
    return contents.toString('latin1').replace(banners, function (header) {
        return header.replace(/ - \d{4}-\d{2}-\d{2}(?=\n)/g, ' - 2000-01-01')
            .replace(/\n \* Copyright \(c\) \d{4}/g, '\n * Copyright (c) 2000');
    });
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
