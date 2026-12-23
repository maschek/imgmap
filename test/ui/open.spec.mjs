/** Images from the computer: chosen, dropped and pasted, and what happens to the areas. */
import { readFileSync } from 'node:fs';
import { expect, IMAGE, MAP, tag, test } from './helpers.mjs';

const FILE = new URL(`../..${IMAGE}`, import.meta.url).pathname;
/** An image of any size. */
const svg = (width, height, name = 'new.svg') => ({ name, mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="50%" height="50%"/></svg>`) });
const EMPTY = '<imgmap-editor id="a" name="map" openable></imgmap-editor>';

const choose = (ui, file) => ui.host.locator('input[type=file][accept="image/*"]').setInputFiles(file);
const shown = (page) => page.evaluate(() => { const { editor, file } = document.getElementById('a'); return [editor.imageSize.width, editor.picture.src, file?.name ?? null]; });
const loaded = (ui) => expect.poll(() => ui.log()).toContain('load');
/** Without a first image there is no `load`. */
const openEmpty = async (ui, html = EMPTY) => { await ui.open(html, false); await ui.define(); await expect(ui.host.locator('.ui')).toBeVisible(); };

/** Drops or pastes, with events made here. @returns whether the editor has taken it */
const send = (page, type, files, { selector = '.stage', text = '' } = {}) => page.evaluate(([type, files, selector, text]) => {
	const data = new DataTransfer(), target = selector === 'body' ? document.body : document.getElementById('a').shadowRoot.querySelector(selector);
	for (const { name, mime, content } of files) { data.items.add(new File([Uint8Array.from(atob(content), (c) => c.charCodeAt(0))], name, { type: mime })); }
	if (text) { data.setData('text/plain', text); }
	const init = { bubbles: true, cancelable: true, composed: true };
	const event = type === 'paste' ? new ClipboardEvent(type, { ...init, clipboardData: data }) : new DragEvent(type, { ...init, dataTransfer: data });
	return !target.dispatchEvent(event);
}, [type, files.map(({ name, mimeType, buffer }) => ({ name, mime: mimeType, content: buffer.toString('base64') })), selector, text]);

test('starts without an image: choose one, draw, and the form has the map', async ({ ui, page }) => {
	await openEmpty(ui, `<form>${EMPTY}</form>`);
	await expect(ui.host.getByRole('heading', { name: 'Open an image to start' })).toBeVisible();
	await expect(ui.host.locator('.hint')).toBeHidden();
	const chooser = page.waitForEvent('filechooser');
	await ui.button('Open image').click();
	await (await chooser).setFiles(FILE);
	await loaded(ui);
	await expect(ui.host.locator('.empty')).toBeHidden();
	expect(await shown(page)).toEqual([700, 'sample1.jpg', 'sample1.jpg']);
	expect(await ui.log()).toEqual([]);
	await page.keyboard.press('c');// the focus is in the editor
	await expect(ui.host.getByRole('radio', { name: 'Circle' })).toBeChecked();
	await ui.drag(100, 100, 200, 200);
	expect(await page.evaluate(() => [...new FormData(document.querySelector('form')).keys()])).toEqual(['map']);
	expect(await ui.get('value')).toContain('circle');
});

test('the map and description set by the page are for the first image', async ({ ui }) => {
	await openEmpty(ui, EMPTY.replace('openable', `openable alt="Tools" value='${MAP}'`));
	await choose(ui, FILE);
	await loaded(ui);
	expect(await ui.get('value')).toBe(MAP);
	expect(await ui.get('alt')).toBe('Tools');
	expect(await ui.log()).toEqual([]);
});

test('a map can be pasted before its image is there', async ({ ui, page }) => {
	await openEmpty(ui);
	await ui.button('Already have a map? Import it').click();
	const code = ui.host.locator('.code'), status = ui.host.locator('.problem');
	await expect(code).toBeFocused();
	await code.fill('nothing');
	await code.blur();
	await expect(status).toContainText('There is no <map>');
	await code.fill(`<img src="/pics/tools.jpg" alt="Tools" width="350" usemap="#m">${MAP}`);
	await code.blur();
	await expect(status).toHaveText('The map is ready. Now open its image.');
	await choose(ui, FILE);
	const log = [];
	await expect.poll(async () => { log.push(...await ui.log()); return log.join(); }).toMatch(/load,change$/);// Playwright sends one more `change` to Firefox before
	await expect(ui.host.locator('.imgmap-area')).toHaveCount(2);
	expect(await ui.coords()).toEqual(['40,40,320,260', '800,180,100']);// it was for half the size
	expect(await shown(page)).toEqual([700, '/pics/tools.jpg', 'sample1.jpg']);
	expect(await ui.get('alt')).toBe('Tools');
	expect(await ui.get('value')).toContain('name="m"');
	await expect(status).toBeEmpty();
	await expect(code).toHaveValue(/^<!-- .+ -->\n<img src="\/pics\/tools\.jpg"/);
	await expect(ui.button('Undo')).toBeDisabled();
	await expect(ui.host.getByRole('radio', { name: 'Select' })).toBeChecked();
});

test('the map is named after the file, unless it has a name', async ({ ui, page }) => {
	await openEmpty(ui);
	const name = () => page.evaluate(() => document.getElementById('a').editor.name);
	await choose(ui, svg(300, 200, 'Büro Plan (2).svg'));
	await expect.poll(name).toBe('büro-plan-2');
	await choose(ui, svg(300, 200, 'Next.svg'));
	await expect.poll(name).toBe('next');
	await ui.field('Map name').fill('mine');
	await ui.field('Map name').press('Enter');
	await ui.log();
	await choose(ui, svg(400, 200));
	await loaded(ui);
	expect(await name()).toBe('mine');
});

test('asks whether to keep the areas', async ({ ui, page }) => {
	await ui.open(tag(MAP, 'openable alt="Tools"'));
	await ui.log();
	const dialog = ui.host.getByRole('dialog', { name: 'Keep the areas?' });
	const editor = () => page.evaluate(() => { const { editor } = document.getElementById('a'); return [editor.canUndo, editor.tool]; });

	await ui.row(1).click();
	await choose(ui, svg(500, 500));
	await expect(ui.host.getByRole('button', { name: 'Keep areas' })).toBeFocused();
	await page.keyboard.press('r');// no tool
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	expect(await shown(page)).toEqual([700, IMAGE, null]);
	await expect(ui.row(1)).toHaveAttribute('aria-selected', 'true');

	// the same file again, in another shape: the coordinates stay
	await choose(ui, svg(500, 500));
	await ui.button('Keep areas').click();
	await loaded(ui);
	expect(await ui.coords()).toEqual(['20,20,160,130', '400,90,50']);
	expect(await ui.get('alt')).toBe('Tools');
	expect(await ui.log()).toEqual([]);
	expect(await editor()).toEqual([false, 'select']);

	// twice as large: they grow with it
	await choose(ui, svg(1000, 1000));
	await ui.button('Keep areas').click();
	await expect.poll(() => ui.coords()).toEqual(['40,40,320,260', '800,180,100']);
	expect(await ui.log()).toEqual(['load', 'change']);

	await choose(ui, svg(300, 200, 'a#1 50%.svg'));
	await ui.button('Remove areas').click();
	await expect.poll(() => shown(page)).toEqual([300, 'a%231 50%25.svg', 'a#1 50%.svg']);
	expect(await ui.log()).toEqual(['load', 'change']);
	expect(await ui.get('value')).toBe('');
	expect(await ui.get('alt')).toBe('');
	expect(await editor()).toEqual([false, 'rect']);
});

test('a file that is no image changes nothing', async ({ ui, page }) => {
	await ui.open(tag('', 'openable'));
	await ui.log();
	const text = { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x') };
	expect(await send(page, 'drop', [text])).toBe(true);// or the browser would show the file
	await expect(ui.host.getByRole('alert')).toContainText('This file cannot be shown');
	expect(await ui.log()).toEqual(['error']);
	expect(await shown(page)).toEqual([700, IMAGE, null]);
	await choose(ui, FILE);
	await loaded(ui);
	await expect(ui.host.locator('.message')).toBeHidden();

	await page.evaluate(() => document.getElementById('a').remove());
	await openEmpty(ui);
	await choose(ui, text);
	await expect(ui.host.getByRole('alert')).toContainText('This file cannot be shown');
	await expect(ui.button('Open image')).toBeVisible();
});

test('drop: the image among several files, and a sign where', async ({ ui, page }) => {
	await ui.open(tag('', 'openable'));
	await ui.log();
	const image = svg(300, 200), sign = ui.host.getByText('Drop to open');
	expect(await send(page, 'dragover', [image])).toBe(true);
	await expect(sign).toBeVisible();
	await send(page, 'dragleave', []);
	await expect(sign).toBeHidden();
	expect(await send(page, 'dragover', [], { text: 'x' })).toBe(false);// text for a field
	await send(page, 'dragover', [image]);
	expect(await send(page, 'drop', [{ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }, image])).toBe(true);
	await expect(sign).toBeHidden();
	await loaded(ui);
	expect(await shown(page)).toEqual([300, 'new.svg', 'new.svg']);
});

test('paste, only with the focus in the editor and not instead of text', async ({ ui, page, browserName }) => {
	test.skip(browserName === 'firefox', 'Firefox does not pass files to a paste event made by a script');
	await ui.open(`<input id="other">${tag(MAP, 'openable')}`);
	const dialog = ui.host.getByRole('dialog'), image = svg(300, 200);
	await ui.row(1).click();
	await ui.field('Link').click();
	expect(await send(page, 'paste', [image], { selector: '#href', text: 'A1' })).toBe(false);
	await expect(dialog).toBeHidden();
	expect(await send(page, 'paste', [image], { selector: '#href' })).toBe(true);
	await expect(dialog).toBeVisible();
	await page.keyboard.press('Escape');
	await ui.button('Zoom in').focus();
	expect(await send(page, 'paste', [image], { selector: 'body' })).toBe(true);// that is what Safari does
	await page.keyboard.press('Escape');
	await page.locator('#other').click();
	expect(await send(page, 'paste', [image], { selector: 'body' })).toBe(false);
	await expect(dialog).toBeHidden();
	await ui.button('Zoom in').focus();
	await page.evaluate(() => document.getElementById('a').remove());
	expect(await page.evaluate(() => document.body.dispatchEvent(new ClipboardEvent('paste', { cancelable: true })))).toBe(true);
});

test('paste from the real clipboard, wherever the focus is in the editor', async ({ ui, page, context, browserName }) => {
	test.skip(browserName !== 'chromium', 'only Chromium lets tests write images to the clipboard');
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await ui.open(tag('', 'openable'));
	await ui.log();
	const other = await context.newPage();
	await other.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html>' }));
	await other.goto('https://clipboard.test/');
	await other.bringToFront();
	await other.evaluate(async () => {
		const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: 200 });
		canvas.getContext('2d').fillRect(0, 0, 9, 9);
		await navigator.clipboard.write([new ClipboardItem({ 'image/png': await new Promise((done) => { canvas.toBlob(done); }) })]);
	});
	await other.close();
	await page.bringToFront();
	await ui.button('Zoom in').click();
	await page.keyboard.press('Control+v');
	await loaded(ui);
	expect(await shown(page)).toEqual([320, 'image.png', 'image.png']);
});

test('without `openable` there is nothing to open, except by the page', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	await expect(ui.button('Open image')).toBeHidden();
	expect(await send(page, 'drop', [svg(300, 200)])).toBe(false);
	await ui.set({ openable: true });
	await expect(ui.button('Open image')).toBeVisible();
	await ui.set({ openable: false });
	await expect(ui.button('Open image')).toBeHidden();
	await page.evaluate((text) => document.getElementById('a').openImage(new File([text], 'page.svg', { type: 'image/svg+xml' })), svg(300, 200).buffer.toString());
	await ui.button('Remove areas').click();
	await expect.poll(() => shown(page)).toEqual([300, 'page.svg', 'page.svg']);
});

test('goes back to the image of the page with `src` and with a reset', async ({ ui, page }) => {
	await ui.open(`<form>${tag(MAP, 'openable')}</form>`);
	const open = async () => {
		await choose(ui, svg(300, 200));
		await ui.button('Remove areas').click();
		await expect.poll(() => shown(page)).toEqual([300, 'new.svg', 'new.svg']);
	};
	await open();
	await ui.set({ strings: { undo: 'Kumoa' } });// builds the interface anew
	await expect(ui.button('Kumoa')).toBeVisible();
	await expect.poll(() => page.evaluate(() => document.getElementById('a').editor.imageSize?.width)).toBe(300);
	expect(await shown(page)).toEqual([300, 'new.svg', 'new.svg']);
	await ui.log();
	await page.evaluate(() => document.querySelector('form').reset());
	await expect.poll(() => shown(page)).toEqual([700, IMAGE, null]);
	expect(await ui.get('value')).toBe(MAP);
	expect(await ui.log()).toEqual(['load']);
	await open();
	await ui.set({ src: IMAGE, width: 350 });
	await expect.poll(() => shown(page)).toEqual([350, IMAGE, null]);
});

test('Escape answers the question in a dialog of the page, and leaves that open', async ({ ui, page }) => {
	await ui.open(`<dialog>${tag(MAP, 'openable')}</dialog>`);
	await page.evaluate(() => document.querySelector('dialog').showModal());
	await choose(ui, svg(300, 200));
	await expect(ui.button('Keep areas')).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(ui.button('Keep areas')).toBeHidden();
	await expect(page.locator('body > dialog')).toBeVisible();
});

test('fits on a phone', async ({ ui, page }) => {
	await page.setViewportSize({ width: 320, height: 640 });
	await openEmpty(ui);
	await expect(ui.button('Open image')).toBeInViewport({ ratio: 1 });
	await choose(ui, { name: 'a.jpg', mimeType: 'image/jpeg', buffer: readFileSync(FILE) });
	await loaded(ui);
	const bar = ui.host.locator('.bar');
	expect(await bar.evaluate(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth)).toBe(0);
	await expect(ui.host.getByRole('radio', { name: 'Test links' })).toBeInViewport({ ratio: 1 });
	await ui.drag(100, 100, 200, 200);
	await choose(ui, svg(300, 200));
	await expect(ui.button('Remove areas')).toBeInViewport({ ratio: 1 });
});

const pageWithMap = { name: 'old.html', mimeType: 'text/html', buffer: Buffer.from(`<!DOCTYPE html><title>Tools</title><script>document.title = 'run'</script><p>Text</p><img src="/pics/tools.jpg" alt="Tools" width="350" usemap="#m">${MAP}`) };

test('imports the map of a page from a file, also with an image', async ({ ui, page }) => {
	await openEmpty(ui, `<imgmap-editor id="a" openable src="${IMAGE}"></imgmap-editor>`);
	await loaded(ui);
	await ui.host.getByRole('tab', { name: 'HTML' }).click();
	await ui.host.locator('select[name=format]').selectOption('svg');
	const chooser = page.waitForEvent('filechooser');
	await ui.button('Import').click();
	await (await chooser).setFiles(pageWithMap);
	await expect(ui.host.locator('.imgmap-area')).toHaveCount(2);
	expect(await ui.coords()).toEqual(['40,40,320,260', '800,180,100']);
	await expect(ui.host.locator('.code')).toHaveValue(/^<!-- .+ -->\n<img src="\/pics\/tools\.jpg"/);
	await ui.button('Undo').click();
	await expect(ui.host.locator('.imgmap-area')).toHaveCount(0);
});

test('a page can be dropped before its image', async ({ ui, page }) => {
	await openEmpty(ui);
	expect(await send(page, 'drop', [pageWithMap], { selector: '.empty' })).toBe(true);
	await expect(ui.host.locator('.problem')).toHaveText('The map is ready. Now open its image.');
	await choose(ui, FILE);
	await expect(ui.host.locator('.imgmap-area')).toHaveCount(2);
});

for (const format of ['html', 'responsive', 'svg', 'wiki']) {
	test(`downloads the code as ${format}`, async ({ ui, page }) => {
		await ui.open(tag(MAP, 'alt="Tools &amp; <more> ü"'));
		await ui.host.getByRole('tab', { name: 'HTML' }).click();
		await ui.host.locator('select[name=format]').selectOption(format);
		const waiting = page.waitForEvent('download');
		await ui.button('Download').click();
		const download = await waiting, content = readFileSync(await download.path(), 'utf8');
		expect(download.suggestedFilename()).toBe(format === 'wiki' ? 'm.txt' : 'm.html');
		expect(content).toContain(await ui.host.locator('.code').inputValue());
		if (format === 'wiki') { return; }
		expect(content).toContain('<title>Tools &amp; &lt;more&gt; ü</title>');
		if (format === 'svg') { return; }
		const value = await ui.get('value');
		await ui.set({ value: '' });
		await ui.host.locator('input[accept^=".html"]').setInputFiles({ name: 'm.html', mimeType: 'text/html', buffer: Buffer.from(content) });
		await expect.poll(() => ui.get('value')).toBe(value);
	});
}
