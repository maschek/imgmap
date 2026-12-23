/** Using an image that is already on the page. */
import { test, expect, IMAGE, ORIGIN } from './helpers.mjs';

// opens the page
test.beforeEach(({ editor }) => editor);

/** Adds an image to the page and loads it into the editor. */
const use = (page, html, size) => page.evaluate(async ([html, size]) => {
	const holder = document.createElement('div');
	holder.innerHTML = html;
	document.body.append(holder);
	await window.editor.loadImage(holder.querySelector('img'), size);
	return { size: window.editor.imageSize, unchanged: holder.innerHTML === html, src: document.querySelector('.imgmap img').src };
}, [html, size]);

test('an image of the page is used in its own size and stays as it is', async ({ page }) => {
	const natural = await page.evaluate(() => window.editor.imageSize);
	expect(await use(page, `<img src="${IMAGE}" alt="Mine" class="a">`)).toEqual({ size: natural, unchanged: true, src: ORIGIN + IMAGE });
});

test('the size in which the page shows it counts, without border and padding', async ({ page }) => {
	expect((await use(page, `<img src="${IMAGE}" style="width: 350px; height: 200px; padding: 9px; border: 5px solid">`)).size).toEqual({ width: 350, height: 200 });
	expect((await use(page, `<img src="${IMAGE}" width="300" height="150">`)).size).toEqual({ width: 300, height: 150 });
});

test('a given size goes before the shown one', async ({ page }) => {
	expect((await use(page, `<img src="${IMAGE}" width="300" height="150">`, { width: 200, height: 120 })).size).toEqual({ width: 200, height: 120 });
});

test('hidden and lazy images work too', async ({ page }) => {
	const natural = await page.evaluate(() => window.editor.imageSize);
	expect((await use(page, `<img src="${IMAGE}" style="display: none">`)).size).toEqual(natural);
	expect((await use(page, `<div style="height: 20000px"></div><img src="${IMAGE}?lazy" loading="lazy" width="300" height="150">`)).size).toEqual({ width: 300, height: 150 });
});

test('the source that the browser chose from srcset is used', async ({ page }) => {
	const { src, size } = await use(page, `<img src="/missing.jpg" srcset="${IMAGE}?chosen 1x" width="300" height="150">`);
	expect([src, size]).toEqual([`${ORIGIN}${IMAGE}?chosen`, { width: 300, height: 150 }]);
});

test('an image in another frame works', async ({ page }) => {
	const size = await page.evaluate(async (src) => {
		const frame = document.createElement('iframe');
		document.body.append(frame);
		frame.contentDocument.body.innerHTML = `<img src="${src}" width="300" height="150">`;
		await window.editor.loadImage(frame.contentDocument.querySelector('img'));
		return window.editor.imageSize;
	}, IMAGE);
	expect(size).toEqual({ width: 300, height: 150 });
});

test('its map can be loaded with it', async ({ page }) => {
	const html = await page.evaluate(async (src) => {
		document.body.insertAdjacentHTML('beforeend', `<img src="${src}" usemap="#own"><map name="own"><area shape="rect" coords="1,2,30,40" href="/x"></map>`);
		const image = document.querySelector('img[usemap]');
		await window.editor.loadImage(image);
		window.editor.setMapHTML(document.querySelector(`map[name="${CSS.escape(image.useMap.split('#')[1])}"]`));
		return window.editor.getMapHTML();
	}, IMAGE);
	expect(html).toBe('<map name="own"><area shape="rect" coords="1,2,30,40" href="/x"></map>');
});

test('a broken image is refused and everything stays; a later one wins', async ({ page }) => {
	const before = await page.evaluate(() => window.editor.imageSize);
	await expect(use(page, '<img src="/missing.jpg">')).rejects.toThrow('Cannot load the image');
	expect(await page.evaluate(() => window.editor.imageSize)).toEqual(before);
	const name = await page.evaluate(async (src) => {
		const image = new Image();
		image.src = `${src}?first`;
		const first = window.editor.loadImage(image).catch((error) => error.name);
		await window.editor.loadImage(src);
		return first;
	}, IMAGE);
	expect(name).toBe('AbortError');
});
