import {promises as fs} from 'node:fs';
import {tmpdir} from 'node:os';
import Path from 'node:path';
import {expect, test} from '@playwright/test';
import {buildAddonFixtures, buildDistribution} from '../helpers/addon-build';

declare const zui: typeof import('@zui/core') & typeof import('@zui/calendar') & typeof import('@zui/tabs')
    & typeof import('@zui/list') & typeof import('@zui/copy-btn') & typeof import('@zui/tooltip') & typeof import('@zui/popover');

let dir: string;
const origin = 'http://zui-addon.test';
const errors: string[] = [];
test.describe.configure({mode: 'default'});

test.beforeAll(async () => {
    test.setTimeout(120_000);
    dir = await fs.mkdtemp(Path.join(tmpdir(), 'zui-addon-browser-'));
    await buildAddonFixtures(dir);
    await buildDistribution(Path.join(dir, 'lean'), '--name', 'zui', '--lib', 'core', '--lib', 'popover',
        '--addon-lib', 'copy-btn', '--addon-lib', 'tooltip', '--addon-lib', 'icons');
});

test.afterAll(async () => {
    if (dir) await fs.rm(dir, {recursive: true, force: true});
});

test.beforeEach(async ({page}) => {
    errors.length = 0;
    page.on('pageerror', error => errors.push(error.message));
    // Serve only the built files. A dev page would already have imported Core.
    await page.route(`${origin}/**`, async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/' || path === '/lean') {
            const host = path === '/' ? '/zui' : '/lean';
            await route.fulfill({contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
                <link rel="stylesheet" href="${host}/zui.css"><script src="${host}/zui.js"></script></head><body>
                <div id="list"></div><div id="calendar"></div><button id="copy">Copy</button>
                <div class="tabs"><div class="nav"><a zui-toggle="tab" href="#a" class="active">A</a><a zui-toggle="tab" href="#b">B</a></div>
                <div><div id="a" class="tab-pane active">First</div><div id="b" class="tab-pane">Second</div></div></div>
            </body></html>`});
            return;
        }
        const file = Path.resolve(dir, `.${path}`);
        if (file.startsWith(`${dir}${Path.sep}`) && await fs.stat(file).then(stat => stat.isFile(), () => false)) {
            const type = file.endsWith('.css') ? 'text/css' : 'text/javascript';
            await route.fulfill({path: file, contentType: `${type}; charset=utf-8`});
        } else {
            await route.fulfill({status: 404});
        }
    });
});

test.afterEach(() => {
    expect(errors).toEqual([]);
});

test('use loads only missing libraries relative to the host and shares concurrent and completed calls', async ({page}) => {
    const requests: string[] = [];
    page.on('request', request => requests.push(new URL(request.url()).pathname));
    await page.goto(origin);
    expect(requests.filter(path => path.startsWith('/zui/calendar/') || path.startsWith('/zui/tabs/'))).toEqual([]);
    requests.length = 0;
    const result = await page.evaluate(async () => {
        const builtIn = await zui.use('list', 'core');
        const list = zui.List;
        const results = await Promise.all([zui.use('calendar', 'tabs', 'calendar'), zui.use('tabs'), zui.use('calendar')]);
        const {Calendar, Tabs} = results[0];
        const instance = new Calendar('#calendar', {date: '2026-09-27'});
        const cached = await zui.use('calendar', 'tabs');
        return builtIn === zui && results.every(result => result === zui) && cached === zui
            && zui.List === list && zui.Calendar.get('#calendar') === instance && zui.getComponent('Tabs') === Tabs;
    });
    expect(result).toBe(true);
    await expect(page.locator('.calendar-header')).toHaveCSS('display', 'flex');
    await expect(page.locator('.calendar-month-view')).toBeVisible();
    await page.getByRole('link', {name: 'B', exact: true}).click();
    await expect(page.locator('#b')).toBeVisible();
    expect(requests.filter(path => /\.(js|css)$/.test(path)).sort()).toEqual([
        '/zui/calendar/calendar.css', '/zui/calendar/calendar.js', '/zui/tabs/tabs.css', '/zui/tabs/tabs.js',
    ]);
});

test('use resolves split dependencies first and skips nonexistent CSS for JS-only addons', async ({page}) => {
    const requests: string[] = [];
    page.on('request', request => requests.push(new URL(request.url()).pathname));
    await page.goto(`${origin}/lean`);
    requests.length = 0;
    expect(await page.evaluate(async () => {
        await Promise.all([zui.use('copy-btn'), zui.use('copy-btn')]);
        await zui.use('tooltip');
        return !!zui.Tooltip && zui.getComponent('CopyBtn') === zui.CopyBtn && !!zui.CopyBtn;
    })).toBe(true);
    expect(requests).toEqual(['/lean/tooltip/tooltip.css', '/lean/tooltip/tooltip.js', '/lean/copy-btn/copy-btn.js']);
    expect(await page.evaluate(async () => await zui.use('icons', 'icons') === zui)).toBe(true);
    expect(requests.filter(path => path === '/lean/icons/icons.css')).toHaveLength(1);
});

test('use reuses addons without a component constructor already loaded by getLib', async ({page}) => {
    await page.goto(`${origin}/lean`);
    const requests: string[] = [];
    page.on('request', request => requests.push(new URL(request.url()).pathname));
    await page.evaluate(async () => {
        await zui.getLib(['/lean/icons/icons.css', '/lean/icons/icons.js']);
        await zui.use('icons');
    });
    expect(requests).toEqual(['/lean/icons/icons.css', '/lean/icons/icons.js']);
});

test('use rejects unknown names without fetching and supports a custom resource root and retries', async ({page}) => {
    await page.goto(origin);
    const files: string[] = [];
    page.on('request', request => files.push(request.url()));
    const messages = await page.evaluate(async () => {
        const attempts = ['not-here', '../calendar', 'constructor', '__proto__'].map(name => zui.use(name).catch((error: Error) => error.message));
        return Promise.all(attempts);
    });
    for (const message of messages) expect(message).toContain('Unknown library');
    expect(files).toEqual([]);
    await page.route(`${origin}/custom/tabs/*`, async (route) => {
        const file = Path.basename(new URL(route.request().url()).pathname);
        if (files.length === 1) return route.fulfill({status: 503});
        if (files.length === 3) return route.fulfill({contentType: 'text/javascript', body: '/* no addon */'});
        await route.fulfill({path: Path.join(dir, 'zui/tabs', file)});
    });
    const result = await page.evaluate(async () => {
        zui.setLibRoot('/custom', 'v2');
        const failed = await Promise.allSettled([zui.use('tabs'), zui.use('tabs')]);
        const invalid = await zui.use('tabs').catch((error: Error) => error.message);
        await zui.use('tabs');
        return {failed: failed.map(item => item.status), invalid, loaded: !!zui.Tabs};
    });
    expect(result).toEqual({failed: ['rejected', 'rejected'], invalid: expect.stringContaining('did not register'), loaded: true});
    expect(files).toEqual(['css', 'css', 'js', 'js'].map(ext => `${origin}/custom/tabs/tabs.${ext}?v=v2`));
});

test('use rejects execution failures and can retry after a missing host dependency is restored', async ({page}) => {
    await page.goto(origin);
    const error = page.waitForEvent('pageerror');
    const result = await page.evaluate(async () => {
        const {Toolbar} = zui.reactComponents;
        delete zui.reactComponents.Toolbar;
        const message = await zui.use('calendar').catch((reason: Error) => reason.message);
        zui.reactComponents.Toolbar = Toolbar;
        const {Calendar} = await zui.use('calendar');
        return {message, registered: !!Calendar && zui.getComponent('Calendar') === Calendar};
    });
    expect((await error).message).toContain('reactComponents.Toolbar');
    expect(errors.shift()).toContain('Missing zui members');
    expect(result).toEqual({message: expect.stringContaining('did not register'), registered: true});
    await expect(page.locator('link[href*="/calendar/calendar.css"]')).toHaveCount(1);
    await expect(page.locator('script[src*="/calendar/calendar.js"]')).toHaveCount(1);
});

test('loads Calendar with tags, preserves a live List and uses the host theme and events', async ({page}) => {
    await page.goto(origin);
    const host = await page.evaluateHandle(() => ({
        api: zui, list: new zui.List('#list', {items: [{text: 'Before'}]}),
    }));
    await expect(page.locator('#list')).toHaveText('Before');
    await page.addStyleTag({url: '/zui/calendar/calendar.css'});
    await page.addScriptTag({url: '/zui/calendar/calendar.js'});
    expect(await page.evaluate(async ({api, list}) => {
        await zui.use('calendar');
        list.render({items: [{text: 'After'}]});
        const calendar = new zui.Calendar('#calendar', {
            date: '2026-09-27',
            events: [{id: 'meeting', title: 'September meeting', start: '2026-09-27'}],
            onClickEvent(event) {
                calendar.element.dataset.clicked = event.id;
            },
        });
        return zui === api && zui.List.get('#list') === list && zui.getComponent('Calendar') === zui.Calendar
            && zui.Calendar.get('#calendar') === calendar && calendar instanceof api.Component;
    }, host)).toBe(true);
    await expect(page.locator('script[src*="/calendar/calendar.js"]')).toHaveCount(1);
    await expect(page.locator('#list')).toHaveText('After');
    const calendar = page.locator('#calendar');
    const nav = calendar.locator('.calendar-header-nav');
    await expect(calendar.locator('.calendar-header')).toHaveCSS('display', 'flex');
    await expect(calendar.locator('.calendar-month-view')).toBeVisible();
    await expect(nav).toContainText('今天');
    const meeting = calendar.getByText('September meeting', {exact: true});
    await meeting.click();
    await expect(calendar).toHaveAttribute('data-clicked', 'meeting');
    const light = await meeting.evaluate(node => getComputedStyle(node).color);
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await expect(meeting).not.toHaveCSS('color', light);
    await nav.locator('.chevron-right').click();
    await expect(nav).toContainText('2026-10');
    await nav.locator('.chevron-left').click();
    await expect(meeting).toBeVisible();
    await page.evaluate(() => zui.Calendar.get('#calendar')!.destroy());
    await expect(calendar.locator('.calendar-month-view')).toHaveCount(0);
    expect(await page.evaluate(() => zui.Calendar.get('#calendar'))).toBeFalsy();
});

for (const mode of ['separate', 'combined']) {
    test(`loads ${mode} scripts after DOM ready without duplicate requests or toggle events`, async ({page}) => {
        const requests: string[] = [];
        page.on('request', (request) => {
            const {pathname} = new URL(request.url());
            if (pathname.startsWith('/addons/') || /^\/zui\/[^/]+\//.test(pathname)) requests.push(pathname);
        });
        await page.goto(origin);
        await page.evaluate(async (combined) => {
            const files = combined ? ['/addons/extras/extras.css', '/addons/extras/extras.js'] : ['/zui/calendar/calendar.css', '/zui/calendar/calendar.js'];
            await Promise.all([zui.getLib(files), zui.getLib(files)]);
            new zui.Calendar('#calendar', {date: '2026-09-27'});
            if (!combined) await zui.getLib(['/zui/tabs/tabs.css', '/zui/tabs/tabs.js']);
            zui.$('#b').on('show shown', event => document.querySelector('#b')!.append(` ${event.type}`));
        }, mode === 'combined');
        expect(requests).toEqual(mode === 'combined'
            ? ['/addons/extras/extras.css', '/addons/extras/extras.js']
            : ['/zui/calendar/calendar.css', '/zui/calendar/calendar.js', '/zui/tabs/tabs.css', '/zui/tabs/tabs.js']);
        await page.getByRole('link', {name: 'B', exact: true}).click();
        await expect(page.locator('#a')).toBeHidden();
        await expect(page.locator('#b')).toBeVisible();
        await expect(page.locator('#b')).toHaveText('Second show shown');
        await page.locator('.calendar-header-nav .chevron-right').click();
        await expect(page.locator('.calendar-header-nav')).toContainText('2026-10');
        expect(await page.evaluate(() => zui.getComponent('Tabs') === zui.Tabs && !!zui.Tabs.get('.tabs .nav'))).toBe(true);
    });
}

for (const mode of ['host', 'separate', 'bundled']) {
    test(`CopyBtn uses the ${mode} Tooltip and original Popover`, async ({page}) => {
        await page.goto(mode === 'host' ? origin : `${origin}/lean`);
        expect(await page.evaluate(async (source) => {
            if (source === 'separate') {
                await zui.getLib(['/lean/tooltip/tooltip.css', '/lean/tooltip/tooltip.js']);
                if (!zui.Tooltip || zui.CopyBtn) return false;
            }
            const {Tooltip, Popover} = zui;
            const root = source === 'host' ? '/zui' : '/lean';
            await zui.getLib(source === 'bundled' ? ['/addons/copy/copy.css', '/addons/copy/copy.js'] : [`${root}/copy-btn/copy-btn.js`]);
            // Exercise the component's feedback without touching the system clipboard.
            Object.defineProperty(navigator, 'clipboard', {value: undefined});
            document.execCommand = () => true;
            const copy = new zui.CopyBtn('#copy', {copy: 'hello'});
            await copy.copy();
            const tip = zui.Tooltip.get('#copy');
            return (source === 'bundled' ? !Tooltip : zui.Tooltip === Tooltip) && tip instanceof zui.Tooltip
                && tip instanceof Popover && zui.getComponent('Tooltip') === zui.Tooltip;
        }, mode)).toBe(true);
        await expect(page.locator('#copy')).toHaveClass(/is-copied/);
        await page.evaluate(() => zui.CopyBtn.get('#copy')!.destroy());
    });
}

test('distinguishes failed requests from an execution error before registration', async ({page}) => {
    await page.goto(origin);
    const networkError = await page.evaluate(() => zui.getLib('/missing.js').catch((error: Error) => error.message));
    expect(networkError).toContain('Failed to load JS');
    const error = page.waitForEvent('pageerror');
    expect(await page.evaluate(async () => {
        delete zui.reactComponents.Toolbar;
        await zui.getLib(['/addons/calendar/calendar.css', '/addons/calendar/calendar.js']);
        return !zui.Calendar && !zui.getComponent('Calendar') && !zui.i18n.getLang('weekNamesFull');
    })).toBe(true);
    expect((await error).message).toContain('reactComponents.Toolbar');
    expect(errors.shift()).toContain('Missing zui members');
});
