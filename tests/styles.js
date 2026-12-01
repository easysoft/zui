var assert = require('assert');
var path = require('path');
var less = require('less');

var base = '@import "colorset.less";\n@import "variables.less";';
var theme = '@import "variables.theme.less";';
var library = path.join(__dirname, '../src/less/basic');
var template = path.join(__dirname, '../template/src/public/less');

async function check(source, properties, expected, directory) {
    var options = {paths: [directory || library], compress: true};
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

    // Both template palettes reset typography when imported and allow later customizations.
    var light = '@import "variables.less";';
    var dark = '@import "variables.dark.less";';
    var size = '@font-size-large: 30px;';
    var brand = 'font-size: @font-size-large; color: @brand-color;';
    await check(light + size + dark, brand, 'font-size:18px;color:#b5bbc1', template);
    await check(dark + size + light, brand, 'font-size:18px;color:#fff', template);
    await check(dark + size, brand, 'font-size:30px;color:#b5bbc1', template);
}

verify().catch(function (error) {
    console.error(error);
    process.exitCode = 1;
});
