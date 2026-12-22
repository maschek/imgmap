/**
 *	Reshaping polygons, hit testing against the true shapes, and line/fill styling.
 */
import { test, expect } from './helpers.mjs';

const TRIANGLE = '<area shape="poly" coords="100,100,200,100,150,180">';

test.describe('polygon vertices', () => {
	test('dragging a vertex moves only that vertex', async ({ editor }) => {
		await editor.setMap(TRIANGLE);
		await editor.clearEvents();
		await editor.drag([150, 180], [260, 250]);
		expect(await editor.get('is_drawing')).toBe(0);
		expect(await editor.areas()).toMatchObject([
			{ coords: '100,100,200,100,260,250', box: [100, 100, 160, 150] }
		]);
		expect(await editor.events('onResizeArea')).not.toEqual([]);
		expect(await editor.events('onMoveArea')).toEqual([]);
		expect(await editor.events('onStatusMessage')).toEqual(['Resizing polygon', 'Ready']);
	});

	for (const bounding_box of [true, false]) {
		test(`an outermost vertex can be grabbed from outside, bounding_box ${bounding_box}`, async ({ editor, page }) => {
			await editor.open({ bounding_box });
			await editor.setMap(TRIANGLE);
			await editor.move(150, 184);
			await expect(page.locator('#pic_container > img')).toHaveCSS('cursor', 'pointer');
			await editor.drag([150, 184], [160, 224]);
			expect(await editor.get('is_drawing')).toBe(0);
			expect(await editor.coords()).toEqual(['100,100,200,100,160,220']);
			expect(await editor.events('onSelectArea')).toEqual([0]);
			await editor.move(400, 300);
			await expect(page.locator('#pic_container > img')).toHaveCSS('cursor', 'crosshair');
			await page.keyboard.press('Delete');
			expect(await editor.coords()).toEqual([]);
		});
	}

	test('the vertex keeps its distance from the cursor', async ({ editor }) => {
		await editor.setMap(TRIANGLE);
		await editor.drag([152, 176], [162, 146]);
		expect(await editor.coords()).toEqual(['100,100,200,100,160,150']);
	});

	test('the vertex under the label can be dragged, and the box shrinks', async ({ editor }) => {
		await editor.setMap(TRIANGLE);
		await editor.drag([101, 101], [131, 121]);
		expect(await editor.areas()).toMatchObject([
			{ coords: '130,120,200,100,150,180', box: [130, 100, 70, 80] }
		]);
	});

	test('the vertex stays inside the image', async ({ editor }) => {
		await editor.setMap(TRIANGLE);
		// grabbed off center, so following the cursor exactly would leave the image
		await editor.drag([103, 103], [1, 2]);
		expect(await editor.coords()).toEqual(['0,0,200,100,150,180']);
	});

	test('works on a zoomed image', async ({ editor, page }) => {
		await editor.setMap(TRIANGLE);
		await page.evaluate(() => {
			const { pic } = window.editor;
			pic.width = pic.width * 2;
			window.editor.scaleAllAreas(2);
		});
		await editor.drag([300, 360], [400, 300]);
		expect(await editor.areas()).toMatchObject([
			{ coords: '100,100,200,100,200,150', box: [200, 200, 200, 100] }
		]);
	});

	test('a repeated closing point moves together with the first', async ({ editor }) => {
		await editor.setMap('<area shape="poly" coords="100,100,200,100,150,180,100,100">');
		await editor.drag([102, 102], [82, 92]);
		expect(await editor.coords()).toEqual(['80,90,200,100,150,180,80,90']);
	});

	test('falls back to a known status if the language lacks the string', async ({ editor, page }) => {
		await editor.setMap(TRIANGLE);
		await page.evaluate(() => { delete window.editor.strings.POLYGON_RESIZE; });
		await editor.clearEvents();
		await editor.drag([150, 180], [160, 190]);
		expect(await editor.events('onStatusMessage')).toEqual(['Moving polygon', 'Ready']);
	});
});

test('a vertex stays inside an image that is offset in its container', async ({ editor, page }) => {
	await page.evaluate(() => { document.getElementById('pic_container').style.padding = '30px 0 0 40px'; });
	await editor.setMap('<area shape="poly" coords="20,20,100,20,100,100">');
	const box = await page.locator('#pic_container > img').boundingBox();
	await editor.move(20, 20);
	await page.mouse.down();
	for (let i = 18; i >= 0; i -= 2) { await page.mouse.move(box.x + i, box.y + i); }
	await page.mouse.up();
	expect(await editor.coords()).toEqual(['0,0,100,20,100,100']);
});
