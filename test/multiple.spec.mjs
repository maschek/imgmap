/**
 *	Two editors on one page, and an editor created after the page has loaded.
 */
import { test as base, expect, IMAGE } from './helpers.mjs';

/** Editor a is window.editor, with b below it. */
const test = base.extend({
	two: async ({ editor, page }, use) => {
		await editor.call('loadImage', IMAGE, 350, 198);
		await page.evaluate(async (image) => {
			document.body.insertAdjacentHTML('beforeend', '<div id="second" style="position: absolute; left: 40px; top: 300px"></div>');
			window.second = new window.imgmap({ pic_container: document.getElementById('second') });
			window.second.loadImage(image, 350, 198);
			await window.second.pic.decode();
		}, IMAGE);
		await use({
			clickA: (x, y) => editor.click(x, y),
			clickB: (x, y) => editor.click(x, y + 270),// a is 30px from the top
			coords: () => page.evaluate(() => [window.editor, window.second].map((e) =>
				e.areas.filter((a) => a && a.shape !== 'undefined').map((a) => a.lastInput)))
		});
	}
});

test('each draws its own areas, even at the same time', async ({ two }) => {
	await two.clickA(20, 20);
	await two.clickB(30, 30);
	await two.clickA(100, 100);
	await two.clickB(90, 90);
	expect(await two.coords()).toEqual([['20,20,100,100'], ['30,30,90,90']]);
});

test('each has its own map, zoom and preview', async ({ two, page }) => {
	const state = await page.evaluate(() => {
		const { editor, second } = window;
		editor.setMapHTML('<map name="a" id="a"><area shape="rect" coords="1,2,30,40" href="a"></map>');
		second.setMapHTML('<map name="b" id="b"><area shape="circle" coords="50,50,20" href="b"></map>');
		second.scaleAllAreas(2);
		second.togglePreview();
		return [editor, second].map((e) => [e.getMapName(), e.areas[0].ahref, e.areas[0].style.width, e.globalscale, e.viewmode, e.pic.getAttribute('usemap')]);
	});
	expect(state).toEqual([['a', 'a', '29px', 1, 0, null], ['b', 'b', '80px', 2, 1, '#b']]);
	expect(await two.coords()).toEqual([['1,2,30,40'], ['50,50,20']]);
});

test('Delete works in the editor used last', async ({ two, page }) => {
	const RECT = '<map name="m"><area shape="rect" coords="20,20,100,100"></map>';
	await page.evaluate((map) => { window.editor.setMapHTML(map); window.second.setMapHTML(map); }, RECT);
	await two.clickB(50, 50);
	await page.keyboard.press('Delete');
	expect(await two.coords()).toEqual([['20,20,100,100'], []]);
});

test('Delete leaves the area selected earlier in the other editor alone', async ({ two, page }) => {
	test.fail(true, 'known bug: selecting an area in one editor does not unselect the one in the other');
	const RECT = '<map name="m"><area shape="rect" coords="20,20,100,100"></map>';
	await page.evaluate((map) => { window.editor.setMapHTML(map); window.second.setMapHTML(map); }, RECT);
	await two.clickA(50, 50);
	await two.clickB(50, 50);
	await page.keyboard.press('Delete');
	expect(await two.coords()).toEqual([['20,20,100,100'], []]);
});

test('generated map names differ', async ({ two, page }) => {
	test.fail(true, 'known bug: names are made of the current time in seconds');
	expect(await two.coords()).toEqual([[], []]);
	await page.clock.setFixedTime(new Date('2026-01-02T03:04:05'));
	const [a, b] = await page.evaluate(() => [window.editor, window.second].map((e) => {
		e.mapname = e.mapid = '';
		return e.getMapName();
	}));
	expect(a).not.toBe(b);
});

test('an editor created after the page has loaded gets its strings', async ({ two, page }) => {
	test.fail(true, 'known bug: strings are only set when the load event of the page fires');
	expect(await two.coords()).toEqual([[], []]);
	await expect.poll(() => page.evaluate(() => window.second.strings.READY), { timeout: 2000 }).toBeTruthy();
});
