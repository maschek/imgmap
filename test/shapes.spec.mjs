/**
 *	Reshaping polygons, hit testing against the true shapes, and line/fill styling.
 */
import { test, expect, ORIGIN } from './helpers.mjs';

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

test.describe('hit testing', () => {
	const CIRCLE = '<area shape="circle" coords="150,150,50">';// box is 100,100 - 200,200
	const cursorAt = (page) => page.evaluate(() => {
		const { left, top } = document.getElementById('pic_container').getBoundingClientRect();
		return getComputedStyle(document.elementFromPoint(left + 105, top + 175)).cursor;
	});

	for (const [name, area, corner] of [
		['circle', CIRCLE, [105, 105]],
		['poly', TRIANGLE, [105, 170]],
		['bezier', '<area shape="poly" coords="100,100,200,100,200,200">', [110, 190]]
	]) {
		test(`a new shape can start in the empty corner of a ${name}`, async ({ editor, page }) => {
			await editor.setMap(area);
			// maps cannot hold beziers, so turn the area into one like the GUI does
			if (name === 'bezier') { await page.evaluate(() => { window.editor.areas[0].shape = 'bezier1'; }); }
			await editor.call('addNewArea');
			const [before] = await editor.coords();
			await editor.click(...corner);
			expect(await editor.get('is_drawing')).toBe(1);
			await editor.click(corner[0] + 60, corner[1] + 70);
			expect(await editor.coords()).toEqual([before, [...corner, corner[0] + 60, corner[1] + 70].join()]);
			expect(await editor.events('onSelectArea')).toEqual([]);
		});
	}

	test('a bezier is hit along its curve, not its control point', async ({ editor, page }) => {
		await editor.setMap('<area shape="poly" coords="100,100,200,100,200,200">');
		await page.evaluate(() => { window.editor.areas[0].shape = 'bezier1'; });
		await editor.call('addNewArea');
		await editor.click(165, 145);// between the curve and its closing line
		expect(await editor.events('onSelectArea')).toEqual([0]);
		await editor.call('addNewArea');
		await editor.click(190, 110);// next to the control point
		expect(await editor.get('is_drawing')).toBe(1);
	});

	test('works in editor2 mode', async ({ editor }) => {
		await editor.open({ mode: 'editor2' });
		await editor.setMap(CIRCLE);
		await editor.click(105, 105);
		await editor.click(120, 130);
		expect(await editor.coords()).toEqual(['150,150,50', '105,105,120,130']);
	});

	test('the empty corner reaches the area below', async ({ editor }) => {
		await editor.setMap(`<area shape="rect" coords="90,150,130,200">${TRIANGLE}`);
		await editor.call('addNewArea');
		await editor.clearEvents();
		await editor.move(110, 175);
		expect(await editor.events('onFocusArea')).toEqual([0]);
		await editor.drag([110, 175], [130, 185]);
		expect(await editor.events('onSelectArea')).toEqual([0]);
		const [rect, poly] = await editor.areas();
		expect(rect.box[0]).toBeGreaterThan(105);
		expect(poly.coords).toBe('100,100,200,100,150,180');
	});

	test('the topmost shape wins where shapes overlap', async ({ editor }) => {
		await editor.setMap(`<area shape="rect" coords="90,90,220,200">${TRIANGLE}`);
		await editor.click(150, 130);
		expect(await editor.events('onSelectArea')).toEqual([1]);
	});

	test('highlight, cursor and hint follow the shape, not the canvas', async ({ editor, page }) => {
		await editor.setMap(TRIANGLE);
		await editor.call('addNewArea');
		await editor.clearEvents();
		await editor.move(105, 175);
		expect(await editor.events('onFocusArea')).toEqual([]);
		expect(await cursorAt(page)).toBe('crosshair');
		await expect(page.locator('canvas')).toHaveAttribute('title', '');
		await editor.move(150, 130);
		await editor.move(150, 135);
		expect(await editor.events('onFocusArea')).toEqual([0]);
		await expect(page.locator('canvas')).toHaveAttribute('title', '#0 ');
		await editor.move(105, 175);
		expect(await editor.events('onBlurArea')).toEqual([0]);
	});

	test('missing the shape of the selected area starts a new one', async ({ editor }) => {
		await editor.setMap(TRIANGLE);
		await editor.click(150, 130);
		await editor.click(105, 170);
		await editor.click(115, 190);
		expect(await editor.coords()).toEqual(['100,100,200,100,150,180', '105,170,115,190']);
	});

	test('the highlighter follows the shapes', async ({ page }) => {
		await page.goto(`${ORIGIN}/test/fixtures/highlighter.html`);
		const area = page.locator('.pic_container:has(#img2) canvas');
		await expect(area).toHaveCSS('opacity', '0.5');
		const box = await page.locator('#img2').boundingBox();
		await page.mouse.click(box.x + 14, box.y + 70);
		expect(await page.evaluate(() => window.selected)).toEqual([]);
		await expect(area).toHaveCSS('opacity', '0.5');
		await page.mouse.click(box.x + 50, box.y + 40);
		expect(await page.evaluate(() => window.selected)).toEqual(['#c']);
		await expect(area).toHaveCSS('opacity', '0.7');
		await page.mouse.move(box.x + 14, box.y + 70);
		await expect(area).toHaveCSS('opacity', '0.5');
	});
});

test.describe('styling', () => {
	/** RGBA of a canvas pixel, in image coordinates. */
	const pixel = (page, id, x, y) => page.evaluate(([id, x, y]) => {
		const area = window.editor.areas[id];
		const ctx = area.getContext('2d');
		return [...ctx.getImageData(x - parseInt(area.style.left, 10), y - parseInt(area.style.top, 10), 1, 1).data];
	}, [id, x, y]);
	const css = (page, id, name) => page.evaluate(([id, name]) =>
		getComputedStyle(window.editor.areas[id])[name], [id, name]);
	const ALL = `<area shape="rect" coords="20,20,80,60">${TRIANGLE}<area shape="circle" coords="300,150,40">`;
	const GREEN = [0, 255, 0, 255];
	const BLUE = [0, 0, 255, 255];

	test('looks as before by default', async ({ editor, page }) => {
		await editor.setMap(ALL);
		for (const id of [0, 1, 2]) {
			expect(await css(page, id, 'borderTopWidth')).toBe('1px');
			expect(await css(page, id, 'borderTopStyle')).toBe('solid');
			expect(await css(page, id, 'marginLeft')).toBe('0px');
			expect(await css(page, id, 'backgroundColor')).toBe('rgb(255, 255, 255)');
		}
		expect(await pixel(page, 1, 150, 130)).toEqual([0, 0, 0, 0]);
		expect(await pixel(page, 2, 320, 150)).toEqual([0, 0, 0, 0]);
		await editor.move(50, 40);
		await page.mouse.down();
		await editor.move(51, 40);
		expect(await css(page, 0, 'borderTopStyle')).toBe('dotted');
		await page.mouse.up();
	});

	test('fills only the shapes, following their state', async ({ editor, page }) => {
		await editor.open({ CL_NORM_FILL: '#0f0', CL_HIGHLIGHT_FILL: '#00f', CL_DRAW_FILL: '#f00' });
		await editor.setMap(ALL);
		expect(await css(page, 0, 'backgroundColor')).toBe('rgb(0, 255, 0)');
		expect(await pixel(page, 1, 150, 130)).toEqual(GREEN);
		expect(await pixel(page, 1, 105, 170)).toEqual([0, 0, 0, 0]);
		expect(await pixel(page, 2, 320, 150)).toEqual(GREEN);
		await editor.move(150, 130);
		expect(await pixel(page, 1, 150, 130)).toEqual(BLUE);
		await page.mouse.down();
		await editor.move(151, 130);
		await editor.move(152, 130);
		expect(await pixel(page, 1, 150, 130)).toEqual([255, 0, 0, 255]);
		await page.mouse.up();
		expect(await pixel(page, 1, 150, 130)).toEqual(GREEN);
	});

	test('line width applies to every shape', async ({ editor, page }) => {
		await editor.open({ line_width: 7, CL_NORM_SHAPE: '#0f0' });
		await editor.setMap(ALL);
		expect(await css(page, 0, 'borderTopWidth')).toBe('7px');
		expect(await css(page, 1, 'borderTopWidth')).toBe('1px');// bounding box
		expect(await pixel(page, 1, 150, 102)).toEqual(GREEN);
		expect(await pixel(page, 2, 264, 149)).toEqual(GREEN);
		expect(await editor.coords()).toEqual(['20,20,80,60', '100,100,200,100,150,180', '300,150,40']);
	});

	test('line width can be zero', async ({ editor, page }) => {
		await editor.open({ line_width: 0, CL_NORM_SHAPE: '#0f0' });
		await editor.setMap(ALL);
		expect(await css(page, 0, 'borderTopWidth')).toBe('0px');
		expect(await pixel(page, 1, 150, 100)).toEqual([0, 0, 0, 0]);
	});

	test('wide borders do not affect editing', async ({ editor, page }) => {
		const results = [];
		for (const line_width of [1, 9]) {
			await editor.open({ line_width });
			await editor.setMap('<area shape="rect" coords="100,100,200,180">');
			await editor.drag([150, 140], [170, 150]);
			await editor.drag([122, 150], [92, 150]);
			results.push(await editor.coords());
		}
		expect(results[1]).toEqual(results[0]);
		// the outer edge of the border still belongs to the rectangle
		const left = (await editor.areas())[0].box[0];
		await editor.clearEvents();
		await page.mouse.move(0, 0);
		await editor.click(left - 7, 150);
		expect(await editor.events('onSelectArea')).toEqual([0]);
	});

	test('border styles are configurable per state', async ({ editor, page }) => {
		await editor.open({ norm_border_style: 'dashed', highlight_border_style: 'double', draw_border_style: 'solid' });
		await editor.setMap(ALL);
		expect(await css(page, 0, 'borderTopStyle')).toBe('dashed');
		expect(await css(page, 1, 'borderTopStyle')).toBe('dashed');
		await editor.move(50, 40);
		expect(await css(page, 0, 'borderTopStyle')).toBe('double');
		await page.mouse.down();
		await editor.move(51, 40);
		expect(await css(page, 0, 'borderTopStyle')).toBe('solid');
		await page.mouse.up();
	});
});
