import {execFile} from 'node:child_process';
import Path from 'node:path';
import {promisify} from 'node:util';

const run = promisify(execFile);
const root = Path.resolve(import.meta.dirname, '../..');

export async function buildDistribution(outDir: string, ...args: string[]) {
    await run(process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm', ['build', '--out-dir', outDir, ...args], {
        cwd: root, env: {...process.env, CI: '1'}, maxBuffer: 20 * 1024 * 1024,
    });
}

/** Use the same independent script distributions in jsdom and real browsers. */
export async function buildAddonFixtures(dir: string) {
    await buildDistribution(Path.join(dir, 'zui'), '--exclude', 'calendar', '--exclude', 'tabs', '--exclude', 'copy-btn');
    const addon = (name: string, ...args: string[]) => buildDistribution(Path.join(dir, 'addons', name), '--addon', ...args);
    await addon('calendar', '--lib', 'calendar', '--analyze');
    await addon('tabs', '--lib', 'tabs');
    await addon('extras', '--lib', 'calendar', '--lib', 'tabs', '--name', 'extras', '--no-minify', '--no-sourcemap');
    await addon('copy-btn', '--lib', 'copy-btn');
    await addon('copy', '--lib', 'copy-btn', '--lib', 'tooltip', '--name', 'copy', '--analyze');
}
