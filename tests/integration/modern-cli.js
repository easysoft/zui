// Run with Node 24 and the dependencies installed under tools/builder.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {once} = require('node:events');
const {setTimeout: delay} = require('node:timers/promises');

const repo = path.resolve(__dirname, '../..');
const cli = path.join(repo, 'tools/builder/cli.cjs');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'zui-modern-cli-'));
const config = '--config=~t/overlay';
const dest = path.join(root, 'dist', 'custom');
const js = path.join(dest, 'js', 'acme.js');
const css = path.join(dest, 'css', 'acme.css');
const font = path.join(dest, 'fonts', 'sample.bin');

function write(file, content) {
    const filename = path.join(root, file);
    fs.mkdirSync(path.dirname(filename), {recursive: true});
    fs.writeFileSync(filename, content);
}

function run(target, ...args) {
    const result = spawnSync(process.execPath, [cli, 'build', target, ...args], {cwd: root, encoding: 'utf8', timeout: 30000});
    if (result.error) throw result.error;
    return result;
}

async function waitUntil(test, reason) {
    const end = Date.now() + 10000;
    while (!test()) {
        if (Date.now() > end) throw new Error(reason());
        await delay(30);
    }
}

async function checkWatch() {
    const child = spawn(process.execPath, [cli, 'watch', 'custom', config], {cwd: root, stdio: ['ignore', 'pipe', 'pipe']});
    let log = '';
    for (const stream of [child.stdout, child.stderr]) {
        stream.on('data', data => { log += data; });
    }
    const closed = once(child, 'close');
    const wait = predicate => waitUntil(predicate, () => 'Watcher timed out:\n' + log);
    try {
        await wait(() => log.includes('Watching custom'));
        const workingCSS = fs.readFileSync(css);
        write('theme/src/less/site.less', '.fixture { width: @missing-width; }');
        await wait(() => log.includes('missing-width'));
        assert.deepEqual(fs.readFileSync(css), workingCSS);
        write('theme/src/less/site.less', '.fixture { width: 1px; }');
        for (const value of [2, 3]) {
            write('theme/src/js/site.js', 'window.answer = ' + value + ';');
            await wait(() => fs.readFileSync(js, 'utf8').includes('answer = ' + value));
            write('theme/src/less/site.less', '.fixture { width: ' + value + 'px; }');
            await wait(() => fs.readFileSync(css, 'utf8').includes('width: ' + value + 'px'));
        }
        write('theme/src/fonts/sample.bin', Buffer.from([0, 254]));
        await wait(() => fs.readFileSync(font).equals(Buffer.from([0, 254])));
    } finally {
        child.kill();
        await closed;
    }
}

async function main() {
    for (const file of ['package.json', '.csscomb.json']) fs.copyFileSync(path.join(repo, file), path.join(root, file));
    write('zui.json', JSON.stringify({
        lib: {fixture: {src: {
            js: ['theme/src/js/site.js'], less: ['theme/src/less/site.less'], resource: ['theme/src//fonts/**/*']
        }}},
        builds: {custom: {dest: 'dist/base', filename: 'base', includes: ['fixture'], srcDir: 'theme/src'}}
    }));
    write('zui.templates.json', JSON.stringify({builds: {custom: {dest: 'dist/custom', filename: 'template'}}}));
    write('zui.custom.json', JSON.stringify({builds: {custom: {filename: 'acme'}}}));
    write('templates/overlay.js', 'module.exports = {builds: {custom: {subdirectories: true}}};');
    // Downstream checkouts are commonly symlinked into the ZUI source tree.
    const theme = path.join(root, 'extensions', 'theme');
    fs.mkdirSync(theme, {recursive: true});
    fs.symlinkSync(theme, path.join(root, 'theme'), 'junction');
    write('theme/src/js/site.js', 'window.answer = 1;');
    write('theme/src/less/site.less', '.fixture { width: 1px; }');
    write('theme/src/fonts/sample.bin', Buffer.from([0, 255]));

    const ok = run('custom', config);
    assert.equal(ok.status, 0, ok.stderr);
    const previousJS = fs.readFileSync(js);
    const previousCSS = fs.readFileSync(css);
    assert.deepEqual(fs.readFileSync(font), Buffer.from([0, 255]));
    assert(fs.existsSync(path.join(dest, 'js/acme.min.js')));
    assert(fs.existsSync(path.join(dest, 'css/acme.min.css')));
    assert.notEqual(run('unknown', config).status, 0);
    const missing = run('dist', '--config=./missing.json');
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /Cannot load ZUI config/);
    const customConfig = fs.readFileSync(path.join(root, 'zui.custom.json'));
    write('zui.custom.json', 'invalid-configuration-marker');
    const invalid = run('dist');
    assert.notEqual(invalid.status, 0);
    assert.doesNotMatch(invalid.stderr, /invalid-configuration-marker/);
    assert.deepEqual(fs.readFileSync(js), previousJS);
    write('zui.custom.json', customConfig);
    write('theme/src/js/site.js', 'window.answer = 11;');
    write('theme/src/less/site.less', '.invalid { width: @unknown-variable; }');
    assert.notEqual(run('custom', config).status, 0);
    assert.deepEqual(fs.readFileSync(js), previousJS);
    assert.deepEqual(fs.readFileSync(css), previousCSS);
    write('theme/src/js/site.js', 'window.answer = 1;');
    write('theme/src/less/site.less', '.fixture { width: 1px; }');
    await checkWatch();
}

main().finally(() => fs.rmSync(root, {recursive: true, force: true})).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
