/** Trying out the areas in the editor. */
import { test, expect } from './helpers.mjs';

const RECT = '<area shape="rect" coords="100,50,200,150" href="/top" title="Top title">';
const MAP = `<map name="m">${RECT}<area shape="rect" coords="50,20,300,200" href="/below"><area shape="circle" coords="400,100,50" alt="No link"></map>`;

const followed = (page) => page.evaluate(() => window.followed.splice(0));

test.beforeEach(async ({ editor, page }) => {
	await page.evaluate((map) => {
		window.followed = [];
		window.editor.addEventListener('follow', ({ detail }) => window.followed.push(detail.area.attributes.href));
		window.editor.setMapHTML(map);
	}, MAP);
	await editor.set('preview', true);
	await editor.clearEvents();
});

test('clicks report the link that is on top, at any zoom, and change nothing', async ({ editor, page }) => {
	const before = await editor.call('getMapHTML'), url = page.url();
	await editor.click(150, 100);
	await editor.click(70, 40);
	expect(await followed(page)).toEqual(['/top', '/below']);
	await editor.click(400, 100);// no link
	await editor.click(600, 300);// no area
	await editor.dblclick(400, 100);
	expect(await followed(page)).toEqual([]);
	await editor.zoom(.5);
	await editor.click(75, 50);
	expect(await followed(page)).toEqual(['/top']);
	expect(await editor.call('getMapHTML')).toBe(before);
	expect(await page.evaluate(() => window.editor.selected)).toBeNull();
	expect(await page.evaluate(() => window.events.map(({ name }) => name).filter((name) => name !== 'update'))).toEqual([]);
	expect(page.url()).toBe(url);
});

test('dragging neither moves nor draws', async ({ editor, page }) => {
	for (const [x, y] of [[150, 100], [600, 300]]) {
		await editor.move(x, y);
		await page.mouse.down();
		await editor.move(x + 40, y + 40);
		await page.mouse.up();
	}
	expect(await editor.areas()).toHaveLength(3);
	expect((await editor.areas())[0].coords).toBe('100,50,200,150');
});

test('nothing of the map runs, and there are no links in the page', async ({ editor, page }) => {
	await page.evaluate(() => window.editor.setMapHTML('<map name="m"><area shape="rect" coords="100,50,200,150" href="javascript:window.hit=1" onclick="window.hit=2"></map>'));
	await editor.click(150, 100);
	expect(await followed(page)).toEqual(['javascript:window.hit=1']);
	expect(await page.evaluate(() => [window.hit, document.querySelectorAll('area, .imgmap a, [onclick]').length])).toEqual([undefined, 0]);
});

test('the default area gets the clicks beside the others', async ({ editor, page }) => {
	await page.evaluate((rect) => window.editor.setMapHTML(`<map name="m">${rect}<area shape="default" href="/rest"></map>`), RECT);
	await editor.click(600, 300);
	await editor.click(150, 100);
	expect(await followed(page)).toEqual(['/rest', '/top']);
});

test('the cursor, titles, and labels are like in a page', async ({ editor, page }) => {
	const cursorAt = async (x, y) => { await editor.move(x, y); return editor.cursor(); };
	expect(await cursorAt(150, 100)).toBe('pointer');
	expect(await cursorAt(400, 100)).toBe('default');
	expect(await cursorAt(600, 300)).toBe('default');
	const titles = () => page.evaluate(() => Array.from(document.querySelectorAll('.imgmap title'), (title) => title.textContent));
	expect(await titles()).toEqual(['Top title']);
	await expect(page.locator('.imgmap-label:visible')).toHaveCount(0);
	await editor.set('preview', false);
	expect(await titles()).toEqual([]);
	await expect(page.locator('.imgmap-label:visible')).toHaveCount(3);
	expect(await cursorAt(600, 300)).toBe('crosshair');
});

test('the keyboard goes to links only, and follows them', async ({ page }) => {
	await page.evaluate(() => {
		document.body.append(Object.assign(document.createElement('button'), { id: 'next' }));
		window.editor.focus();
	});
	await page.keyboard.press('Tab');
	await page.keyboard.press('Enter');
	await page.keyboard.press('Delete');
	await page.keyboard.press('ArrowLeft');
	await page.keyboard.press('Tab');
	await page.keyboard.press('Enter');
	expect(await followed(page)).toEqual(['/top', '/below']);
	expect(await page.evaluate(() => window.editor.canUndo && window.editor.areas.length)).toBe(3);
	await page.keyboard.press('Tab');
	await expect(page.locator('#next')).toBeFocused();
});

test('editing goes on afterwards with the same selection', async ({ editor, page }) => {
	await editor.set('preview', false);
	await page.evaluate(() => window.editor.select(0));
	await editor.set('preview', true);
	await expect(page.locator('.imgmap-handles')).toBeHidden();
	await editor.set('preview', false);
	await expect(page.locator('.imgmap-selected')).toHaveCount(1);
	await editor.click(150, 100);
	expect(await followed(page)).toEqual([]);
	expect(await page.evaluate(() => window.editor.selected.id)).toBe(0);
});

test('completes a polygon being drawn, and gives up anything else', async ({ editor, page }) => {
	const draw = async (tool, points) => {
		await editor.set('preview', false);
		await page.evaluate(() => { window.editor.clear(); window.editor.select(null); });
		await editor.set('tool', tool);
		for (const [x, y] of points) { await editor.click(x, y); }
		await editor.set('preview', true);
		expect(await editor.isDrawing()).toBe(false);
		return (await editor.areas()).map(({ coords }) => coords);
	};
	expect(await draw('poly', [[400, 200], [500, 200], [450, 300]])).toEqual(['400,200,500,200,450,300']);
	expect(await draw('poly', [[400, 200], [500, 200]])).toEqual([]);
	expect(await draw('rect', [[400, 200]])).toEqual([]);
});
