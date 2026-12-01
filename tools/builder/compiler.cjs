'use strict';

const fs = require('node:fs');
const path = require('node:path');

const browsers = ['Android 2.3', 'Android >= 4', 'Chrome >= 20', 'Firefox >= 24',
    'Explorer >= 8', 'iOS >= 6', 'Opera >= 12', 'Safari >= 6'];

function scriptFiles(root, patterns) {
    const files = new Set();
    for (const pattern of patterns) {
        if (pattern.startsWith('!')) continue;
        const matches = /[*?\[({]/.test(pattern) ? fs.globSync(pattern, {cwd: root}).sort() : [pattern];
        for (const file of matches) {
            if (!patterns.some(value => value.startsWith('!') && path.matchesGlob(file, value.slice(1)))) {
                files.add(path.resolve(root, file));
            }
        }
    }
    return files;
}

function compileScripts(root, patterns, babel, generated) {
    const scripts = [];
    for (const filename of scriptFiles(root, patterns)) {
        // gulp.src omits unmatched paths, including optional files in local overlays.
        if (!generated.has(filename) && !fs.statSync(filename, {throwIfNoEntry: false})?.isFile()) continue;
        const input = generated.get(filename) ?? fs.readFileSync(filename);
        let code = input.toString().replace(/^\uFEFF/, '');
        if (babel) {
            const result = require('babel-core').transform(code, {
                filename,
                presets: [require.resolve('babel-preset-env')]
            });
            if (!result.ignored) code = result.code;
        }
        scripts.push(code);
    }
    return scripts;
}

async function renderLess(root, build, files) {
    const filename = path.resolve(root, 'build/less', build.filename + '.less');
    const imports = files.filter(file => fs.statSync(path.resolve(root, file), {throwIfNoEntry: false})?.isFile())
        .map(file => {
            const relative = path.relative(path.dirname(filename), path.resolve(root, file)).split(path.sep).join('/');
            return '@import ' + JSON.stringify(relative) + ';';
        });
    return (await require('less').render(imports.join('\n'), {filename})).css;
}

function colorsetScript(css) {
    return css.replace(/\/\*\*|\*\*\//g, '')
        .replace(/\.color-(\w+) \{\n  color: (#?\w+);\n\}/g, "        $1: '$2',")
        .replace(',\n    };', '\n    };')
        .replace('\n\n', '\n');
}

function minifyCss(css) {
    // The Gulp minifier emitted the IE6–9 suffix for the narrower IE8–9 hack.
    // Preserve the published behavior of minified files while leaving regular CSS intact.
    if (css.includes('\\0')) {
        const sheet = require('postcss').parse(css);
        sheet.walkDecls(declaration => {
            declaration.value = declaration.value.replace(/\\0$/, '\\9');
        });
        css = sheet.toString();
    }
    const CleanCSS = require('clean-css');
    const result = new CleanCSS({
        compatibility: 'ie8',
        level: {
            1: {
                specialComments: 'all',
                roundingPrecision: 'px=2',
                transform: (property, value) => value.replace(/^url\(([^"'()\s]+)\s+\)$/i, 'url($1)')
            },
            2: false
        },
        rebase: false
    }).minify(css);
    if (result.errors.length) throw new Error(result.errors.join('\n'));
    return result.styles;
}

async function compile({root, name, build, source, banner, generated = new Map()}) {
    const files = new Map();
    function output(type, suffix, content) {
        files.set(path.resolve(root, build.dest, build.subdirectories ? type : '', build.filename + suffix), content);
    }

    const scripts = compileScripts(root, source.js, build.babel, generated);
    if (scripts.length) {
        const js = banner + scripts.join('\n');
        output('js', '.js', js);
        const minified = require('uglify-js').minify(js, {
            fromString: true,
            output: {comments: /^!|@preserve|@license|@cc_on/i}
        });
        output('js', '.min.js', minified.code.replace(/\n\/\/# sourceMappingURL=.+?$/, ''));
    }
    if (source.less.length) {
        const css = await renderLess(root, build, source.less);
        if (name === 'colorset.less2js') {
            output('js', '.js', banner + colorsetScript(css));
        } else {
            const filename = path.resolve(root, 'build/less', build.filename + '.css');
            const prefixed = await require('postcss')(require('autoprefixer')({browsers, cascade: true}))
                .process(css, {from: filename, to: filename, map: false});
            const Comb = require('csscomb');
            const config = Comb.getCustomConfig(Comb.getCustomConfigPath(path.join(root, '.csscomb.json')));
            const formatted = banner + new Comb(config || 'csscomb').processString(prefixed.css, {syntax: 'css', filename});
            output('css', '.css', formatted);
            output('css', '.min.css', minifyCss(formatted));
        }
    }
    return files;
}

module.exports = {compile};
