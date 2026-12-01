const fs = require('node:fs');
const path = require('node:path');
const {loadConfig} = require('./config.cjs');

async function watch({root, target, configs, build}) {
    const manifest = loadConfig(root, configs);
    const source = path.resolve(root, manifest.builds[target]?.srcDir || 'src');
    const generated = path.resolve(root, 'src/js/colorset.js');
    let building = true;
    let pending = false;
    let timer;

    function schedule() {
        pending = true;
        if (building) return;
        clearTimeout(timer);
        timer = setTimeout(rebuild, 60);
    }

    async function rebuild() {
        building = true;
        pending = false;
        try {
            await build();
        } catch (error) {
            console.error(error.message);
        } finally {
            building = false;
            if (pending) schedule();
        }
    }

    const watcher = fs.watch(source, {recursive: true}, (event, filename) => {
        // Publishing colorset.js also creates temporary files beside it.
        if (filename && (path.resolve(source, filename) === generated ||
            filename.split(path.sep).some(part => part.startsWith('.zui-build-')))) return;
        schedule();
    });
    try {
        await build();
    } catch (error) {
        watcher.close();
        throw error;
    }
    building = false;
    if (pending) schedule();
    console.log('Watching ' + target + ' in ' + source);
    return watcher;
}

module.exports = {watch};
