import { test, expect, Editor, IMAGE, ORIGIN } from './helpers.mjs';

test('has sensible defaults', async ({ editor, page }) => {
	expect(await page.evaluate(() => window.editor.config.mode)).toBe('editor');
	expect(await editor.get('viewmode')).toBe(0);
	expect(await editor.get('globalscale')).toBe(1);
	expect(await page.evaluate(() => window.editor.config.baseroot)).toBe(`${ORIGIN}/`);
});

test('loadImage needs a container', async ({ page }) => {
	await page.goto(`${ORIGIN}/test/fixtures/editor.html`);
	expect(await page.evaluate((image) => new window.imgmap().loadImage(image), IMAGE)).toBe(false);
});

test('loadImage adds a cache-busting timestamp', async ({ editor }) => {
	for (const [url, pattern] of [[IMAGE, /sample1\.jpg\?\d+$/], [`${IMAGE}?a=1`, /sample1\.jpg\?a=1&\d+$/]]) {
		await editor.call('loadImage', url);
		expect(await editor.page.evaluate(() => window.editor.pic.src)).toMatch(pattern);
	}
});

test('loadImage leaves data: urls alone', async ({ editor }) => {
	const url = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
	await editor.call('loadImage', url);
	expect(await editor.page.evaluate(() => window.editor.pic.src)).toBe(url);
});

test('loadImage clears existing areas and applies the given size', async ({ editor, page }) => {
	await editor.setMap('<area shape="rect" coords="1,2,3,4">');
	await editor.call('loadImage', IMAGE, 350, 198);
	expect(await editor.areas()).toEqual([]);
	await expect(page.locator('#pic_container > img')).toHaveAttribute('width', '350');
	await expect(page.locator('#pic_container > img')).toHaveAttribute('height', '198');
});

test('useImage wraps an existing image, by object or id', async ({ page }) => {
	await page.goto(`${ORIGIN}/test/fixtures/editor.html`);
	const result = await page.evaluate((image) => {
		document.body.insertAdjacentHTML('beforeend', `<p id="p"><img id="own" src="${image}"></p>`);
		const map = new window.imgmap();
		const own = document.getElementById('own');
		const first = map.useImage(own);
		const second = map.useImage('own');
		return {
			first, second, same: map.pic === own,
			parent: own.parentNode.className, isContainer: map.pic_container === own.parentNode,
			containers: document.querySelectorAll('.pic_container').length
		};
	}, IMAGE);
	expect(result).toEqual({ first: true, second: true, same: true, parent: 'pic_container', isContainer: true, containers: 1 });
});

test('falls back to English when the language file is missing', async ({ page }) => {
	await page.clock.install();
	await page.goto(`${ORIGIN}/test/fixtures/editor.html`);
	await page.evaluate(() => {
		window.editor = new window.imgmap({ lang: 'xx' });
		window.editor.onLoad();
	});
	// five retries, 1.2s apart, then the fallback is requested
	await page.clock.runFor(7000);
	await page.waitForFunction(() => typeof window.imgmapStrings === 'object');
	await page.clock.runFor(1300);
	expect(await page.evaluate(() => [window.editor.isLoaded, window.editor.config.lang, window.editor.strings.READY]))
		.toEqual([true, 'en', 'Ready']);
});

test('every language file only defines strings that English has', async ({ page }) => {
	await page.goto(`${ORIGIN}/test/fixtures/editor.html`);
	const keys = {};
	for (const lang of ['en', 'de', 'es', 'fr', 'hu', 'pl', 'pt', 'tr']) {
		await page.addScriptTag({ url: `${ORIGIN}/lang_${lang}.js` });
		keys[lang] = await page.evaluate(() => Object.keys(window.imgmapStrings));
	}
	for (const lang of Object.keys(keys)) {
		expect(keys[lang].filter((k) => !keys.en.includes(k)), lang).toEqual([]);
	}
});

test('togglePreview switches to a working image map and back', async ({ editor, page }) => {
	await editor.setMap('<area shape="rect" coords="10,10,110,110" href="#hit" alt="x" target="">');
	expect(await editor.call('togglePreview')).toBe(1);
	await expect(page.locator('#pic_container canvas')).toBeHidden();
	await expect(page.locator('#pic_container > img')).toHaveAttribute('usemap', '#m');
	await editor.click(50, 50);
	await expect(page).toHaveURL(/#hit$/);

	expect(await editor.call('addNewArea')).toBeUndefined();

	expect(await editor.call('togglePreview')).toBe(0);
	await expect(page.locator('#pic_container canvas')).toBeVisible();
	await expect(page.locator('#pic_container > img')).not.toHaveAttribute('usemap');
	expect(await editor.events('onModeChanged')).toEqual([1, 0]);
	expect(await editor.coords()).toEqual(['10,10,110,110']);
});

test('editor2 mode does not create a pending area', async ({ page }) => {
	const editor = new Editor(page);
	await editor.open({ mode: 'editor2' });
	expect(await editor.get('areas')).toEqual([]);
	await editor.click(20, 20);
	await editor.click(80, 60);
	expect(await editor.areas()).toHaveLength(1);
	expect(await page.evaluate(() => window.editor.areas.length)).toBe(1);
});

test('leaves the built-in functions of the page alone', async ({ editor, page }) => {
	expect(await editor.get('viewmode')).toBe(0);
	expect(await page.evaluate(() => {
		function add(a, b) { return [this.x, a, b]; }
		const bound = add.bind({ x: 1 }, 2);
		return { result: bound(3), native: /\[native code\]/.test(Function.prototype.toString.call(Function.prototype.bind)) };
	})).toEqual({ result: [1, 2, 3], native: true });
});
