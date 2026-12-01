var assert = require('assert');
var fs = require('fs');
var gulp = require('gulp');
var sourcePath = require('../tools/build-sources').sourcePath;
var lib = require('../zui.json').lib;

function matchesFile(pattern) {
    return new Promise(function (resolve, reject) {
        var found = false;
        gulp.src(pattern, {read: false})
            .on('data', function (file) { if (file.stat.isFile()) found = true; })
            .on('error', reject)
            .on('end', function () { resolve(found); });
    });
}

async function verify() {
    var custom = '~/basic/variables.custom.less';
    assert(lib.variables.src.less.indexOf(custom) !== -1, 'Keep the custom variables import');
    for (var name of Object.keys(lib)) {
        var src = lib[name].src || {};
        for (var type of Object.keys(src)) {
            if (name === 'chart' && type === 'require') continue;
            assert(['less', 'js', 'resource'].indexOf(type) !== -1, 'Unknown source type: ' + name + '.src.' + type);
            for (var spec of src[type]) {
                var file = sourcePath(type, spec);
                var exists;
                if (type === 'less') {
                    if (name === 'variables' && spec === custom && !fs.existsSync(file)) continue;
                    exists = fs.existsSync(file) && fs.statSync(file).isFile();
                } else {
                    exists = await matchesFile(file);
                }
                assert(exists, name + '.src.' + type + ' has no matching file: ' + spec);
            }
        }
    }
}

verify().catch(function (error) {
    console.error(error);
    process.exitCode = 1;
});
