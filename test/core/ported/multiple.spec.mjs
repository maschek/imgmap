/**
 *	Two editors on one page.
 */
import { test as base, expect, IMAGE } from '../helpers.mjs';

/** Editor a is window.editor, with b below it. */
const test = base.extend({
	two: async ({ editor, page }, use) => {
		await editor.call('loadImage', IMAGE, { width: 350, height: 198 });
		await page.evaluate(async (image) => {
			document.body.insertAdjacentHTML('beforeend', '<div id="second" style="position: absolute; left: 40px; top: 300px"></div>');
			window.second = new window.ImageMapEditor(document.getElementById('second'));
			await window.second.loadImage(image, { width: 350, height: 198 });
		}, IMAGE);
		const box = await page.locator('#pic_container img').boundingBox();
		await use({
			clickA: (x, y) => page.mouse.click(box.x + x, box.y + y),
			clickB: (x, y) => page.mouse.click(box.x + x, box.y + y + 270),// a is 30px from the top
			tool: (tool) => page.evaluate((t) => { window.editor.tool = window.second.tool = t; }, tool),
			coords: () => page.evaluate(() => [window.editor, window.second].map((e) => e.areas.map((a) => a.coords.join())))
		});
	}
});

const RECT = '<map name="m"><area shape="rect" coords="20,20,100,100"></map>';
const POLY = '<map name="m"><area shape="poly" coords="100,20,180,100,20,100"></map>';
const setMaps = (page, ...maps) => page.evaluate(([a, b]) => { window.editor.setMapHTML(a); window.second.setMapHTML(b); }, maps);

test('each draws its own areas, even at the same time', async ({ two }) => {
	await two.clickA(20, 20);
	await two.clickB(30, 30);
	await two.clickA(100, 100);
	await two.clickB(90, 90);
	expect(await two.coords()).toEqual([['20,20,100,100'], ['30,30,90,90']]);
});

test('Delete works in the editor used last', async ({ two, page }) => {
	await setMaps(page, RECT, RECT);
	await two.tool('select');
	await two.clickB(50, 50);
	await page.keyboard.press('Delete');
	expect(await two.coords()).toEqual([['20,20,100,100'], []]);
});

test('Delete leaves the area selected earlier in the other editor alone', async ({ two, page }) => {
	await setMaps(page, RECT, RECT);
	await two.tool('select');
	await two.clickA(50, 50);
	await two.clickB(50, 50);
	await page.keyboard.press('Delete');
	expect(await two.coords()).toEqual([['20,20,100,100'], []]);
});

// 3.0: each editor keeps its selection, but only the one with the focus gets the keys
test('grabbing a vertex from outside of a polygon also unselects in the other editor', { tag: '@changed' }, async ({ two, page }) => {
	await setMaps(page, RECT, POLY);
	await two.tool('select');
	await two.clickA(50, 50);
	await two.clickB(100, 17);
	await page.keyboard.press('Delete');
	expect(await two.coords()).toEqual([['20,20,100,100'], []]);
});

test('starting to draw in one editor unselects in the other', { tag: '@changed' }, async ({ two, page }) => {
	await setMaps(page, RECT, '<map name="m"></map>');
	await page.evaluate(() => window.editor.select(0));
	await two.clickB(30, 30);
	await page.keyboard.press('Delete');
	await two.clickB(90, 90);
	expect(await two.coords()).toEqual([['20,20,100,100'], ['30,30,90,90']]);
	await page.keyboard.press('Delete');
	expect(await two.coords()).toEqual([['20,20,100,100'], []]);
});

test('generated map names differ', async ({ two, page }) => {
	expect(await two.coords()).toEqual([[], []]);
	const [a, b] = await page.evaluate(() => [window.editor.name, window.second.name]);
	expect(a).not.toBe(b);
});
