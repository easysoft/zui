// Run with Node 10.13 and the installed Gulp 3 dependencies.
var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var spawnSync = require('child_process').spawnSync;
var temp = fs.mkdtempSync(path.join(os.tmpdir(), 'zui-gulp-'));

function gulp(args) {
    var result = spawnSync(process.execPath, [require.resolve('gulp/bin/gulp')].concat(args), {cwd: temp, encoding: 'utf8', timeout: 30000});
    if (result.error) throw result.error;
    return {status: result.status, output: result.stdout + result.stderr};
}

function run(target, options) {
    return gulp(['build', '-' + target].concat(options || ['--config=./fixture.json']));
}

function checkIconCatalog() {
    ['src/catalog', 'docs', 'en/docs'].forEach(function (dir) {
        fs.mkdirSync(path.join(temp, dir), {recursive: true});
    });
    var catalog = {current: {code: 'e667'}};
    fs.writeFileSync(path.join(temp, 'src/catalog/icons.json'), JSON.stringify(catalog));
    fs.writeFileSync(path.join(temp, 'docs/icons.json'), '{"previous":{"code":"e667"}}');
    ['docs', 'en/docs'].forEach(function (dir) {
        fs.writeFileSync(path.join(temp, dir, 'index.json'), '{}');
    });
    fs.writeFileSync(path.join(temp, 'zui.custom.json'), JSON.stringify({
        lib: {'icons.json': {src: {resource: ['~/catalog//icons.json']}}},
        builds: {doc: {includes: ['icons.json']}}
    }));
    var doc = gulp(['doc']);
    assert.strictEqual(doc.status, 0, doc.output);
    ['docs/icons.json', 'docs/icons.min.json', 'en/docs/icons.min.json'].forEach(function (file) {
        assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(temp, file), 'utf8')), catalog, file);
    });
}

try {
    fs.symlinkSync(path.resolve(__dirname, '../../node_modules'), path.join(temp, 'node_modules'), 'junction');
    fs.mkdirSync(path.join(temp, 'tools'));
    ['gulpfile.js', 'tools/build-sources.js', 'package.json', 'zui.json'].forEach(function (file) {
        fs.copyFileSync(path.resolve(__dirname, '../..', file), path.join(temp, file));
    });
    fs.writeFileSync(path.join(temp, 'fixture.js'), 'var answer = 42;');
    fs.writeFileSync(path.join(temp, 'fixture.json'), JSON.stringify({
        lib: {fixture: {src: {js: ['fixture.js']}}},
        builds: {group: {bundles: ['fixture']}}
    }));

    var ok = run('group');
    assert.strictEqual(ok.status, 0, ok.output);
    assert(ok.output.indexOf("Finished 'build'") !== -1, ok.output);
    assert(fs.existsSync(path.join(temp, 'dist/lib/fixture/zui.fixture.min.js')));

    fs.mkdirSync(path.join(temp, 'templates'));
    fs.writeFileSync(path.join(temp, 'templates/overlay.js'), "module.exports = require('../fixture.json');");
    var typed = run('group', ['-js', '--config=~t/overlay']);
    assert.strictEqual(typed.status, 0, typed.output);
    assert(typed.output.indexOf("Finished 'build'") !== -1, typed.output);

    fs.writeFileSync(path.join(temp, 'fixture.js'), 'var = ;');
    var broken = run('group');
    assert.strictEqual(broken.status, 1, broken.output);
    assert(broken.output.indexOf("'build' errored") !== -1, broken.output);
    assert(!/completed|success!/.test(broken.output), broken.output);

    var unknown = run('missing');
    assert.strictEqual(unknown.status, 1, unknown.output);
    assert(unknown.output.indexOf('Unknown build: missing') !== -1, unknown.output);

    var marker = path.join(temp, 'dist', 'keep');
    fs.writeFileSync(marker, 'existing distribution');
    var missingConfig = run('dist', ['--config=./missing.json']);
    assert.strictEqual(missingConfig.status, 1, missingConfig.output);
    assert(missingConfig.output.indexOf('Cannot load ZUI config "./missing.json"') !== -1, missingConfig.output);
    assert(fs.existsSync(marker));

    checkIconCatalog();

    fs.writeFileSync(path.join(temp, 'zui.custom.json'), 'invalid-content-marker');
    var invalidConfig = run('dist', []);
    assert.strictEqual(invalidConfig.status, 1, invalidConfig.output);
    assert(invalidConfig.output.indexOf('Cannot load ZUI config "./zui.custom.json"') !== -1, invalidConfig.output);
    assert(invalidConfig.output.indexOf('invalid-content-marker') === -1, invalidConfig.output);
    assert(fs.existsSync(marker));
} finally {
    require('del').sync(temp, {force: true});
}
