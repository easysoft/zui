// Run with Node 10.13 and the installed Gulp 3 dependencies.
var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var spawnSync = require('child_process').spawnSync;
var temp = fs.mkdtempSync(path.join(os.tmpdir(), 'zui-gulp-'));

function run(target) {
    var result = spawnSync(process.execPath, [require.resolve('gulp/bin/gulp'), 'build', '-' + target,
        '--config=' + path.join(temp, 'fixture.json')], {cwd: temp, encoding: 'utf8', timeout: 30000});
    if (result.error) throw result.error;
    return {status: result.status, output: result.stdout + result.stderr};
}

try {
    fs.symlinkSync(path.resolve(__dirname, '../../node_modules'), path.join(temp, 'node_modules'), 'junction');
    fs.writeFileSync(path.join(temp, 'gulpfile.js'), 'require(' + JSON.stringify(require.resolve('../../gulpfile')) + ')');
    fs.writeFileSync(path.join(temp, 'fixture.js'), 'var answer = 42;');
    fs.writeFileSync(path.join(temp, 'fixture.json'), JSON.stringify({
        lib: {fixture: {src: {js: ['fixture.js']}}},
        builds: {group: {bundles: ['fixture']}}
    }));

    var ok = run('group');
    assert.strictEqual(ok.status, 0, ok.output);
    assert(ok.output.indexOf("Finished 'build'") !== -1, ok.output);
    assert(fs.existsSync(path.join(temp, 'dist/lib/fixture/zui.fixture.min.js')));

    fs.writeFileSync(path.join(temp, 'fixture.js'), 'var = ;');
    var broken = run('group');
    assert.strictEqual(broken.status, 1, broken.output);
    assert(broken.output.indexOf("'build' errored") !== -1, broken.output);
    assert(!/completed|success!/.test(broken.output), broken.output);

    var unknown = run('missing');
    assert.strictEqual(unknown.status, 1, unknown.output);
    assert(unknown.output.indexOf('Unknown build: missing') !== -1, unknown.output);
} finally {
    require('del').sync(temp, {force: true});
}
