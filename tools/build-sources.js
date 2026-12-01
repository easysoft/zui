function sourcePath(type, file) {
    var base = type === 'resource' ? 'src//' : 'src/' + type + '/';
    return file.replace(/^~\//, base);
}

// Resolve source order for one Gulp build, including local manifest overlays.
module.exports = function getBuildSources(manifest, build) {
    var includes = build.includes || [];
    (build.preBuilds || []).forEach(function (name) {
        var parent = manifest.builds[name];
        if (parent && parent.includes) includes = parent.includes.concat(includes);
    });

    var sources = {less: [], js: [], resource: []};
    var visited = new Set();
    function collect(names, ignoreDpds, ignoreBasic) {
        var ancestors = [];

        function visit(name) {
            if (Array.isArray(name)) {
                name.forEach(visit);
                return;
            }
            var item = manifest.lib[name];
            if (!item || (ignoreBasic && name === 'basic') || visited.has(name)) return;
            if (ancestors.indexOf(name) !== -1) {
                throw new Error('Component dependency cycle: ' + ancestors.concat(name).join(' -> '));
            }
            ancestors.push(name);
            if (!ignoreDpds && item.dpds) visit(item.dpds);
            if (item.libDpds) visit(item.libDpds);
            ancestors.pop();
            visited.add(name);

            if (item.src) {
                Object.keys(sources).forEach(function (type) {
                    (item.src[type] || []).forEach(function (path) {
                        if (sources[type].indexOf(path) === -1) sources[type].push(path);
                    });
                });
            }
        }

        if (names) visit(names);
    }

    collect(build.settingDpds);
    collect(includes, build.ignoreDpds, build.ignoreBasic);
    Object.keys(sources).forEach(function (type) {
        sources[type] = sources[type].map(function (file) { return sourcePath(type, file); });
    });
    return {includes: includes, sources: sources};
};

module.exports.sourcePath = sourcePath;
