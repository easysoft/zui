'use strict';

const {buildTarget} = require('./build.cjs');
const {loadConfig} = require('./config.cjs');
const {watch} = require('./watch.cjs');

async function main([command, ...args]) {
    const configs = args.filter(arg => arg.startsWith('--config=')).map(arg => arg.slice('--config='.length));
    const names = args.filter(arg => !arg.startsWith('--config='));
    if (!['build', 'watch'].includes(command) || names.length > 1 || names[0]?.startsWith('-')) {
        throw new Error('Usage: npm run <build|watch> -- [target] [--config=./config.json]');
    }
    const target = names[0] || 'dist';
    const root = process.cwd();
    const build = async () => {
        await buildTarget(root, loadConfig(root, configs), target);
        console.log('Built ' + target);
    };
    if (command === 'watch') await watch({root, target, configs, build});
    else await build();
}

main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
