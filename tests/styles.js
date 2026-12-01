var assert = require('assert');
var path = require('path');
var less = require('less');

var base = '@import "colorset.less";\n@import "variables.less";';
var theme = '@import "variables.theme.less";';
var options = {paths: [path.join(__dirname, '../src/less/basic')], compress: true};

async function check(source, properties, expected) {
    var result = await less.render(source + '\n.sample {' + properties + '}', options);
    assert.strictEqual(result.css, '.sample{' + expected + '}');
}

async function verify() {
    var look = 'font-size: @font-size-large; border-radius: @border-radius-base;';
    await check(theme, look, 'font-size:17px;border-radius:0');
    await check(theme + '\n' + base, look, 'font-size:16px;border-radius:4px');

    // The theme resets its palette and shared variables, and preserves component-only settings.
    var custom = '@color-fore: red; @font-size-base: 20px; @avatar-size: 48px;';
    var style = 'color: @text-color; font-size: @font-size-base; width: @avatar-size;';
    await check(base + '\n' + custom, style, 'color:red;font-size:20px;width:48px');
    await check(base + '\n' + custom + '\n' + theme, style, 'color:#353535;font-size:13px;width:48px');
}

verify().catch(function (error) {
    console.error(error);
    process.exitCode = 1;
});
