import { test, expect, IMAGE, ORIGIN } from './helpers.mjs';

const MAP = '<map name="m" id="m"><area shape="rect" coords="10,20,110,90" href="#a" alt="A"></map>';

test('setMapHTML needs an image', async ({ page }) => {
	await page.goto(`${ORIGIN}/test/fixtures/editor.html`);
	expect(await page.evaluate(async ([map, image]) => {
		const editor = new window.imgmap({ pic_container: document.getElementById('pic_container') });
		const before = editor.setMapHTML(map);
		editor.loadImage(image);
		await editor.pic.decode();
		const after = editor.setMapHTML(map);
		return [before, after, editor.areas[0].lastInput];
	}, [MAP, IMAGE])).toEqual([false, true, '10,20,110,90']);
});

test('setMapHTML accepts an empty map without an image', async ({ page }) => {
	await page.goto(`${ORIGIN}/test/fixtures/editor.html`);
	expect(await page.evaluate(() => {
		const editor = new window.imgmap({ pic_container: document.getElementById('pic_container') });
		return [editor.setMapHTML('<map name="m" id="m"></map>'), editor.getMapName()];
	})).toEqual([true, 'm']);
});

test('example1 survives a map pasted before an image is loaded', async ({ page }) => {
	await page.goto(`${ORIGIN}/examples/example1.html`);
	await page.evaluate(() => window.gui_htmlShow());
	await page.locator('#html_container').fill(MAP);
	await page.locator('#html_container').blur();
	await expect(page.locator('#pic_container canvas')).toHaveCount(0);
	//the page fixture fails the test on uncaught errors
});
