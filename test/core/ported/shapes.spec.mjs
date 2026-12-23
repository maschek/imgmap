/**
 *	Reshaping polygons, hit testing against the true shapes, and line/fill styling.
 */
import { test, expect } from '../helpers.mjs';

const TRIANGLE = '<area shape="poly" coords="100,100,200,100,150,180">';

test.describe('polygon vertices', () => {
	// 3.0: one `change` event for every kind of change, and no status messages
	test('dragging a vertex moves only that vertex', { tag: '@changed' }, async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap(TRIANGLE);
		await editor.clearEvents();
		await editor.drag([150, 180], [260, 250]);
		expect(await editor.isDrawing()).toBe(false);
		expect(await editor.areas()).toMatchObject([
			{ coords: '100,100,200,100,260,250', box: [100, 100, 160, 150] }
		]);
		expect(await editor.events('update')).not.toEqual([]);
		expect(await editor.events('change')).toHaveLength(1);
	});

	for (const bounding_box of [false]) {// 3.0: there are no bounding boxes
		test(`an outermost vertex can be grabbed from outside, bounding_box ${bounding_box}`, async ({ editor, page }) => {
			await editor.set('tool', 'select');
			await editor.setMap(TRIANGLE);
			await editor.move(150, 184);
			expect(await editor.cursor()).toBe('pointer');
			await editor.drag([150, 184], [160, 224]);
			expect(await editor.isDrawing()).toBe(false);
			expect(await editor.coords()).toEqual(['100,100,200,100,160,220']);
			expect(await editor.events('select')).toEqual([0]);
			await editor.move(400, 300);
			expect(await editor.cursor()).toBe('crosshair');
			await page.keyboard.press('Delete');
			expect(await editor.coords()).toEqual([]);
		});
	}

	test('the vertex keeps its distance from the cursor', async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap(TRIANGLE);
		await editor.drag([152, 176], [162, 146]);
		expect(await editor.coords()).toEqual(['100,100,200,100,160,150']);
	});

	test('the vertex under the label can be dragged, and the box shrinks', async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap(TRIANGLE);
		await editor.drag([101, 101], [131, 121]);
		expect(await editor.areas()).toMatchObject([
			{ coords: '130,120,200,100,150,180', box: [130, 100, 70, 80] }
		]);
	});

	test('the vertex stays inside the image', async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap(TRIANGLE);
		// grabbed off center, so following the cursor exactly would leave the image
		await editor.drag([103, 103], [1, 2]);
		expect(await editor.coords()).toEqual(['0,0,200,100,150,180']);
	});

	test('works on a zoomed image', async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap(TRIANGLE);
		await editor.zoom(2);
		await editor.drag([300, 360], [400, 300]);
		expect(await editor.areas()).toMatchObject([
			{ coords: '100,100,200,100,200,150', box: [200, 200, 200, 100] }
		]);
	});

	test('a repeated closing point moves together with the first', async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap('<area shape="poly" coords="100,100,200,100,150,180,100,100">');
		await editor.drag([102, 102], [82, 92]);
		expect(await editor.coords()).toEqual(['80,90,200,100,150,180,80,90']);
	});

});

test('a vertex stays inside an image that is offset in its container', async ({ editor, page }) => {
	await editor.set('tool', 'select');
	await page.evaluate(() => { document.getElementById('pic_container').style.padding = '30px 0 0 40px'; });
	await editor.setMap('<area shape="poly" coords="20,20,100,20,100,100">');
	const box = await page.locator('.imgmap img').boundingBox();
	await editor.move(20, 20);
	await page.mouse.down();
	for (let i = 18; i >= 0; i -= 2) { await page.mouse.move(box.x + i, box.y + i); }
	await page.mouse.up();
	expect(await editor.coords()).toEqual(['0,0,100,20,100,100']);
});

test.describe('hit testing', () => {
	const CIRCLE = '<area shape="circle" coords="150,150,50">';// box is 100,100 - 200,200
	for (const [name, area, corner] of [
		['circle', CIRCLE, [105, 105]],
		['poly', TRIANGLE, [105, 170]]
	]) {
		// 3.0: the new area is selected, and comes first because it covers the other one
		test(`a new shape can start in the empty corner of a ${name}`, { tag: '@changed' }, async ({ editor }) => {
			await editor.setMap(area);
			const [before] = await editor.coords();
			await editor.click(...corner);
			expect(await editor.isDrawing()).toBe(true);
			await editor.click(corner[0] + 60, corner[1] + 70);
			expect(await editor.coords()).toEqual([[...corner, corner[0] + 60, corner[1] + 70].join(), before]);
			expect(await editor.events('select')).toEqual([1]);
		});
	}

	// 3.0: highlighting is done by CSS
	test('the empty corner reaches the area below', { tag: '@changed' }, async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap(`<area shape="rect" coords="90,150,130,200">${TRIANGLE}`);
		await editor.clearEvents();
		await editor.move(110, 175);
		await expect(editor.outline(0)).toHaveCSS('fill-opacity', '0.7');
		await expect(editor.outline(1)).toHaveCSS('fill-opacity', '0.5');
		await editor.drag([110, 175], [130, 185]);
		expect(await editor.events('select')).toEqual([0]);
		const [rect, poly] = await editor.areas();
		expect(rect.box[0]).toBeGreaterThan(105);
		expect(poly.coords).toBe('100,100,200,100,150,180');
	});

	// 3.0: that is the first one, as in browsers
	test('the topmost shape wins where shapes overlap', { tag: '@changed' }, async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap(`<area shape="rect" coords="90,90,220,200">${TRIANGLE}`);
		await editor.click(150, 130);
		expect(await editor.events('select')).toEqual([0]);
	});

	// 3.0: highlighting is done by CSS, and there are no hints
	test('highlight, cursor and hint follow the shape, not the canvas', { tag: '@changed' }, async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap(TRIANGLE);
		await editor.move(105, 175);
		await expect(editor.outline(0)).toHaveCSS('fill-opacity', '0.5');
		expect(await editor.cursor()).toBe('crosshair');
		await editor.move(150, 130);
		await editor.move(150, 135);
		await expect(editor.outline(0)).toHaveCSS('fill-opacity', '0.7');
		expect(await editor.cursor()).toBe('move');
		await editor.move(105, 175);
		await expect(editor.outline(0)).toHaveCSS('fill-opacity', '0.5');
	});

	test('missing the shape of the selected area starts a new one', { tag: '@changed' }, async ({ editor }) => {
		await editor.setMap(TRIANGLE);
		await editor.call('select', 0);
		await editor.click(105, 170);
		await editor.click(115, 190);
		expect(await editor.coords()).toEqual(['105,170,115,190', '100,100,200,100,150,180']);
	});
});

// 3.0: the look is set by CSS rules of the page instead of config options
test.describe('styling', { tag: '@changed' }, () => {
	const ALL = `<area shape="rect" coords="20,20,80,60">${TRIANGLE}<area shape="circle" coords="300,150,40">`;
	const GREEN = 'rgb(0, 255, 0)', BLUE = 'rgb(0, 0, 255)', RED = 'rgb(255, 0, 0)';

	// 3.0: slightly wider lines, all solid, and no box around circles and polygons
	test('looks as before by default', async ({ editor, page }) => {
		await editor.setMap(ALL);
		for (const id of [0, 1, 2]) {
			await expect(editor.outline(id)).toHaveCSS('stroke', 'rgb(221, 0, 0)');
			await expect(editor.outline(id)).toHaveCSS('stroke-width', '1.5px');
			await expect(editor.outline(id)).toHaveCSS('fill', 'rgb(255, 255, 255)');
		}
		await expect(page.locator('.imgmap-area > :not(text, .imgmap-line, .imgmap-badge)')).toHaveCount(3);
		// only for styles that want a second colour
		for (const line of await page.locator('.imgmap-line').all()) { await expect(line).toBeHidden(); }
	});

	test('fills only the shapes, following their state', async ({ editor, page }) => {
		await editor.set('tool', 'select');
		await editor.css('.imgmap-area { fill: #0f0 } .imgmap-area:hover { fill: #00f } .imgmap-busy .imgmap-selected { fill: #f00 }');
		await editor.setMap(ALL);
		for (const id of [0, 1, 2]) { await expect(editor.outline(id)).toHaveCSS('fill', GREEN); }
		await editor.move(105, 170);
		await expect(editor.outline(1)).toHaveCSS('fill', GREEN);
		await editor.move(150, 130);
		await expect(editor.outline(1)).toHaveCSS('fill', BLUE);
		await page.mouse.down();
		await editor.move(151, 130);
		await editor.move(152, 130);
		await expect(editor.outline(1)).toHaveCSS('fill', RED);
		await page.mouse.up();
		await editor.move(400, 300);
		await expect(editor.outline(1)).toHaveCSS('fill', GREEN);
	});

	test('line width applies to every shape', async ({ editor }) => {
		await editor.css('.imgmap-area { stroke-width: 7px }');
		await editor.setMap(ALL);
		for (const id of [0, 1, 2]) { await expect(editor.outline(id)).toHaveCSS('stroke-width', '7px'); }
		expect(await editor.coords()).toEqual(['20,20,80,60', '100,100,200,100,150,180', '300,150,40']);
	});

	test('line width can be zero', async ({ editor }) => {
		await editor.css('.imgmap-area { stroke-width: 0 }');
		await editor.setMap(ALL);
		await expect(editor.outline(0)).toHaveCSS('stroke-width', '0px');
	});

	test('wide borders do not affect editing', async ({ editor, page }) => {
		const results = [];
		for (const width of [1, 9]) {
			await editor.open();
			await editor.set('tool', 'select');
			await editor.css(`.imgmap-area { stroke-width: ${width}px }`);
			await editor.setMap('<area shape="rect" coords="100,100,200,180">');
			await editor.drag([150, 140], [170, 150]);
			await editor.drag([122, 150], [92, 150]);
			results.push(await editor.coords());
		}
		expect(results[1]).toEqual(results[0]);
		// the outer edge of the border still belongs to the rectangle (3.0: half of the line is outside)
		const left = (await editor.areas())[0].box[0];
		await editor.call('select', null);
		await editor.clearEvents();
		await page.mouse.move(0, 0);
		await editor.click(left - 4, 150);
		expect(await editor.events('select')).toEqual([0]);
	});

	test('border styles are configurable per state', async ({ editor, page }) => {
		await editor.set('tool', 'select');
		await editor.css(`.imgmap-area { stroke-dasharray: 4 } .imgmap-area:hover { stroke-dasharray: 1 }
			.imgmap-busy .imgmap-selected { stroke-dasharray: none }`);
		await editor.setMap(ALL);
		for (const id of [0, 1]) { await expect(editor.outline(id)).toHaveCSS('stroke-dasharray', '4px'); }
		await editor.move(50, 40);
		await expect(editor.outline(0)).toHaveCSS('stroke-dasharray', '1px');
		await page.mouse.down();
		await editor.move(51, 40);
		await expect(editor.outline(0)).toHaveCSS('stroke-dasharray', 'none');
		await page.mouse.up();
	});
});
