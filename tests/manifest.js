var assert = require('assert');
var manifest = require('../zui.json');
var resolve = require('../tools/build-sources');

// These unresolved names are ignored by stock 1.x builds and can be filled by local overlays.
// Changing them can change shipped bundle contents. Reject new missing edges at their owner.
var historical = {
    'lib.navbars.dpds': ['navbars.fixedleft'],
    'lib.tab.dpds': ['animation'],
    'lib.messager.dpds': ['animation'],
    'lib.color.require': ['jQuery'],
    'builds.lite.includes': ['image.group', 'navs.tab', 'card.basic']
};
function checkRefs(owner, names, targets) {
    (names || []).forEach(function (name) {
        var legacy = historical[owner] || [];
        assert(Object.prototype.hasOwnProperty.call(targets, name) || legacy.indexOf(name) !== -1,
            owner + ' references unknown entry ' + name);
    });
}

var lib = manifest.lib;
Object.keys(lib).forEach(function (name) {
    ['dpds', 'libDpds', 'require'].forEach(function (key) {
        checkRefs('lib.' + name + '.' + key, lib[name][key], lib);
    });
});
resolve(manifest, {includes: Object.keys(lib)});

var builds = manifest.builds;
var visited = new Set();
function checkBuild(name, ancestors) {
    if (visited.has(name)) return;
    var build = builds[name];
    assert(ancestors.indexOf(name) === -1, 'Build dependency cycle: ' + ancestors.concat(name).join(' -> '));
    ['includes', 'settingDpds'].forEach(function (key) {
        checkRefs('builds.' + name + '.' + key, build[key], lib);
    });
    checkRefs('builds.' + name + '.preBuilds', build.preBuilds, builds);
    var children = build.bundles || [];
    checkRefs('builds.' + name + '.bundles', children, Object.assign({}, lib, builds));
    children.concat(build.preBuilds || []).forEach(function (child) {
        if (builds[child]) checkBuild(child, ancestors.concat(name));
    });
    visited.add(name);
}
Object.keys(builds).forEach(function (name) {
    checkBuild(name, []);
});
