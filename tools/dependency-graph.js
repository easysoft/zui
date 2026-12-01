// Print the stock manifest as Graphviz DOT. Keep build, library and source names distinct.
var manifest = require('../zui.json');
var sourcePath = require('./build-sources').sourcePath;
var quote = JSON.stringify;

function edge(from, to, field) {
    console.log('  ' + quote(from) + ' -> ' + quote(to) + ' [label=' + quote(field) + '];');
}

console.log('digraph ZUI {');
console.log('  rankdir=LR;');
Object.keys(manifest.lib).forEach(function (id) {
    var item = manifest.lib[id];
    var from = 'lib/' + id;
    console.log('  ' + quote(from) + ';');
    ['dpds', 'libDpds', 'require'].forEach(function (field) {
        (item[field] || []).forEach(function (name) { edge(from, 'lib/' + name, field); });
    });
    var sources = item.src || {};
    Object.keys(sources).forEach(function (type) {
        sources[type].forEach(function (name) {
            // Chart's historical src.require contains component names, not files.
            var to = type === 'require' ? 'lib/' + name : sourcePath(type, name);
            edge(from, to, 'src.' + type);
        });
    });
});
Object.keys(manifest.builds).forEach(function (id) {
    var build = manifest.builds[id];
    var from = 'build/' + id;
    console.log('  ' + quote(from) + ' [shape=box];');
    ['includes', 'settingDpds', 'preBuilds', 'bundles'].forEach(function (field) {
        (build[field] || []).forEach(function (name) {
            var isBuild = field === 'preBuilds' || (field === 'bundles' && manifest.builds[name]);
            edge(from, (isBuild ? 'build/' : 'lib/') + name, field);
        });
    });
});
console.log('}');
