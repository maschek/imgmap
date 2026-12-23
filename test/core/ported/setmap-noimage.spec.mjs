import { test, expect, Editor, IMAGE } from '../helpers.mjs';

const MAP = '<map name="m" id="m"><area shape="rect" coords="10,20,110,90" href="#a" alt="A"></map>';

// 3.0: an error that says what to do, instead of false, which also means "no map found"
test('setMapHTML needs an image', { tag: '@changed' }, async ({ page }) => {
	await new Editor(page).openPage();
	expect(await page.evaluate(async ([map, image]) => {
		const editor = new window.ImageMapEditor(document.getElementById('pic_container'));
		let before;
		try { before = editor.setMapHTML(map); } catch (error) { before = error.message; }
		await editor.loadImage(image);
		return [before, editor.setMapHTML(map), editor.areas[0].coords.join()];
	}, [MAP, IMAGE])).toEqual(['There is no image yet: await loadImage() first', true, '10,20,110,90']);
});

// 3.0: the same error as for any other map
test('setMapHTML accepts an empty map without an image', { tag: '@changed' }, async ({ page }) => {
	await new Editor(page).openPage();
	await expect(page.evaluate(() => {
		new window.ImageMapEditor(document.getElementById('pic_container')).setMapHTML('<map name="m" id="m"></map>');
	})).rejects.toThrow('There is no image yet');
});
