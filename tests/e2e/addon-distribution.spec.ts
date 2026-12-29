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
        '--addon-lib', 'copy-btn', '--addon-lib', 'tooltip');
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

test('loads Calendar with tags, preserves a live List and uses the host theme and events', async ({page}) => {
    await page.goto(origin);
    const host = await page.evaluateHandle(() => ({
        api: zui, list: new zui.List('#list', {items: [{text: 'Before'}]}),
    }));
    await expect(page.locator('#list')).toHaveText('Before');
    await page.addStyleTag({url: '/zui/calendar/calendar.css'});
    await page.addScriptTag({url: '/zui/calendar/calendar.js'});
    expect(await page.evaluate(({api, list}) => {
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
