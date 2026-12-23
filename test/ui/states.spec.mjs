/** What is easy to get wrong between two states: a polygon half drawn, the focus, and views that cover others. */
import { devices } from '@playwright/test';
import { expect, MAP, tag, test } from './helpers.mjs';

/** The drawing, and how many areas there are. */
const state = (page) => page.evaluate(() => { const { editor } = document.getElementById('a'); return [editor.drawing?.points ?? null, editor.areas.length]; });
const drawCorners = async (ui, points) => { for (const point of points) { await ui.click(...point); } };
const CORNERS = [[500, 200], [600, 200], [600, 300], [550, 350]];

test('nothing in the panel destroys a polygon that is being drawn', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	await page.keyboard.press('Tab');
	await ui.choose('Polygon');
	await drawCorners(ui, CORNERS.slice(0, 3));
	for (const name of ['Move up', 'Move down', 'Duplicate']) { await expect(ui.button(name)).toBeDisabled(); }
	for (const name of ['Corners', 'Open in']) { await expect(ui.field(name)).toBeDisabled(); }
	await page.keyboard.press('Control+d');
	expect(await state(page)).toEqual([3, 3]);
	await ui.button('Finish').click();
	expect(await state(page)).toEqual([null, 3]);
	await expect(ui.button('Duplicate')).toBeEnabled();
	await expect(ui.field('Corners')).toBeEnabled();
});

test('Enter, Backspace and Escape are for the polygon after a click on a button', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	await ui.choose('Polygon');
	await drawCorners(ui, CORNERS);
	await ui.host.getByRole('button', { name: 'Remove last corner' }).click();
	expect(await state(page)).toEqual([3, 3]);
	await page.keyboard.press('Enter');
	expect(await state(page)).toEqual([null, 3]);
	await ui.choose('Select');
	await ui.choose('Polygon');
	await drawCorners(ui, [[200, 250], [300, 250], [300, 350]]);
	await ui.button('Zoom in').click();
	await page.keyboard.press('Backspace');
	expect(await state(page)).toEqual([2, 4]);
	// also if the focus is on a button because of the keyboard
	await ui.button('Zoom out').focus();
	await page.keyboard.press('Escape');
	expect(await state(page)).toEqual([null, 3]);
});

test('the keys still work after undoing what was just drawn', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	await ui.choose('Rectangle');
	await ui.drag(500, 200, 600, 300);
	await expect(ui.field('Link')).toBeFocused();
	const count = () => ui.host.locator('.imgmap-area').count();
	await page.keyboard.press('Control+z');
	await page.waitForTimeout(100);// browsers take the focus from what is hidden with the next frame
	expect(await count()).toBe(2);
	await page.keyboard.press('Control+Shift+z');
	expect(await count()).toBe(3);
});

test('Space moves the view after a tool was chosen with the mouse, but the keyboard keeps its focus', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	for (let i = 0; i < 3; i++) { await ui.button('Zoom in').click(); }
	await ui.choose('Rectangle');
	const left = () => ui.host.locator('.stage').evaluate((stage) => stage.scrollLeft), before = await left();
	await page.keyboard.down(' ');
	const { x, y, width, height } = await ui.host.locator('.stage').boundingBox();
	await page.mouse.move(x + width / 2, y + height / 2);
	await page.mouse.down();
	await page.mouse.move(x + width / 2 - 80, y + height / 2, { steps: 3 });
	await page.mouse.up();
	await page.keyboard.up(' ');
	expect(await left()).toBe(before + 80);
	expect((await state(page))[1]).toBe(2);
	const zoomIn = ui.button('Zoom in');
	await zoomIn.focus();
	await page.keyboard.press('Enter');
	await expect(zoomIn).toBeFocused();
});

test('the zoom buttons end where the zoom does', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	const zoom = (value) => page.evaluate((value) => { document.getElementById('a').editor.zoom = value; }, value);
	await zoom(8);
	await expect(ui.button('Zoom in')).toBeDisabled();
	await zoom(.1);
	await expect(ui.button('Zoom out')).toBeDisabled();
	await expect(ui.button('Zoom in')).toBeEnabled();
});

test('work on the map brings the image back, and what was said about a file goes', async ({ ui, page }) => {
	await ui.open(tag(MAP, 'openable').replace('></imgmap-editor>', '><button slot="start">Example</button></imgmap-editor>'));
	const cover = ui.host.locator('.empty'), message = ui.host.locator('.message');
	for (const act of [() => ui.choose('Circle'), () => ui.choose('Circle'), () => ui.row(1).click(), () => page.keyboard.press('Control+d'), () => ui.button('Undo').click(), () => ui.choose('Test links')]) {
		await ui.button('Open image').first().click();
		await expect(cover).toBeVisible();
		await act();
		await expect(cover).toBeHidden();
	}
	await ui.host.locator('input[accept="image/*"]').setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
	await ui.button('Remove areas').click();
	await expect(message).toContainText('cannot be shown');
	await ui.choose('Edit');
	await expect(message).toBeEmpty();
});

test('the link of an area in the test is forgotten with the map', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	await ui.choose('Test links');
	await ui.click(60, 60);
	await page.mouse.move(5, 5);
	await expect(ui.host.locator('.hint')).toContainText('/feather');
	await page.evaluate(() => { document.getElementById('a').value = '<map name="n"></map>'; });
	await expect(ui.host.locator('.hint')).not.toContainText('/feather');
});

test('“Copied” stays for its time after a second click', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => {} } }));
	await ui.host.getByRole('tab', { name: 'HTML' }).click();
	await ui.button('Copy').click();
	await page.waitForTimeout(1200);
	await ui.button('Copied').click();
	await page.waitForTimeout(1000);
	await expect(ui.button('Copied')).toBeVisible();
	await expect(ui.button('Copy')).toBeVisible();
});

for (const [name, width, height] of [['a phone on its side', 734, 343], ['a small phone on its side', 568, 320], ['a phone', 393, 659], ['a small phone', 320, 568], ['a tablet', 820, 1180]]) {
	test.describe(name, () => {
		test.use({ hasTouch: true });
		for (const lang of ['en', 'de']) {
			test(`all buttons can be reached: ${lang}`, async ({ ui, page }) => {
				await page.setViewportSize({ width, height });
				await ui.open(`<div lang="${lang}">${tag(MAP).replace('<imgmap-editor', `<imgmap-editor style="height: ${height}px"`)}</div>`, false);
				await page.evaluate(async () => { const { ImgmapEditorElement } = await import('/src/ui/element.js'); ImgmapEditorElement.translations.de = (await import('/src/ui/lang/de.js')).default; });
				await ui.define();
				await ui.ready();
				const side = await ui.host.locator('.side').boundingBox();
				await ui.row(2).click();
				const remove = await ui.host.locator('.head .button').last().boundingBox();
				expect(remove.x + remove.width).toBeLessThanOrEqual(side.x + side.width);
				await ui.host.locator('#tab-code').click();
				const copy = await ui.host.locator('.code-actions .primary').boundingBox();
				expect(copy.y + copy.height).toBeLessThanOrEqual(height);
			});
		}
	});
}

test.describe('with a finger', () => {
	const { viewport, hasTouch, deviceScaleFactor } = devices['iPhone 15'];
	test.use({ viewport, hasTouch, deviceScaleFactor });

	test('the form begins at its top, and the list is where it was', async ({ ui, page }) => {
		const many = `<map name="m">${Array.from({ length: 25 }, (_, i) => `<area shape="rect" coords="${i * 20},10,${i * 20 + 15},60" href="/${i}" alt="${i}">`).join('')}</map>`;
		await page.setViewportSize({ width: 393, height: 659 });
		await ui.open(tag(many).replace('<imgmap-editor', '<imgmap-editor style="height: 659px"'));
		const panel = ui.host.locator('#panel-areas'), top = () => panel.evaluate((element) => element.scrollTop);
		await panel.evaluate((element) => { element.scrollTop = 800; });
		await ui.host.locator('.list li').nth(17).click();
		expect(await top()).toBe(0);
		await ui.button('All areas').click();
		expect(await top()).toBe(800);
	});

	test('a map can be pasted or imported before there is an image, both in view', async ({ ui, page }) => {
		await page.setViewportSize({ width: 393, height: 659 });
		await ui.open('<imgmap-editor id="a" openable style="height: 420px"></imgmap-editor>', false);
		await ui.define();
		await ui.button('Already have a map? Import it').tap();
		const { bottom } = await ui.host.locator('.side').evaluate((side) => side.getBoundingClientRect());
		for (const part of [ui.button('Import'), ui.host.locator('.code')]) {
			const { y, height } = await part.boundingBox();
			expect(y + height).toBeLessThanOrEqual(bottom);
		}
		await expect(ui.host.locator('.code-actions .primary')).toBeHidden();
	});

	test('Finish does not bring up the keyboard', async ({ ui, page }) => {
		await page.setViewportSize({ width: 800, height: 700 });
		await ui.open(tag(MAP));
		await ui.choose('Polygon');
		for (const point of CORNERS) { await page.touchscreen.tap(...await ui.at(...point)); }
		await ui.button('Finish').tap();
		expect(await state(page)).toEqual([null, 3]);
		await expect(ui.field('Link')).not.toBeFocused();
	});
});
