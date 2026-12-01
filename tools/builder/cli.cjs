'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {buildTarget} = require('./build.cjs');

async function main([command, target]) {
    if (command !== 'build') throw new Error('Usage: npm run build -- <target>');
    target = target || 'dist';
    const root = process.cwd();
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'zui.json'), 'utf8'));
    await buildTarget(root, manifest, target);
    console.log('Built ' + target);
}

main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
