/**
 *	Drawing, moving and resizing with a real mouse. Drawing is click - move -
 *	click; moving and resizing is press - drag - release.
 */
import { test, expect } from '../helpers.mjs';

test.describe('drawing', () => {
	test('rect', async ({ editor }) => {
		await editor.click(50, 60);
		await editor.move(150, 140);
		expect(await editor.isDrawing()).toBe(true);
		await editor.click(150, 140);
		expect(await editor.isDrawing()).toBe(false);
		expect(await editor.areas()).toMatchObject([{ id: 0, shape: 'rect', coords: '50,60,150,140' }]);
	});

	// 3.0: the area is exactly where the cursor was, without the one pixel gap
	test('rect towards the top left', { tag: '@changed' }, async ({ editor }) => {
		await editor.click(150, 140);
		await editor.click(50, 60);
		expect(await editor.coords()).toEqual(['50,60,150,140']);
	});

	test('shift makes a square', async ({ editor, page }) => {
		await editor.click(50, 60);
		await editor.move(100, 100);
		await page.keyboard.down('Shift');
		await editor.move(150, 120);
		expect(await editor.coords()).toEqual(['50,60,110,120']);
		await page.keyboard.up('Shift');
		await editor.move(151, 120);
		expect(await editor.coords()).toEqual(['50,60,151,120']);
	});

	test('circle', async ({ editor }) => {
		await editor.set('tool', 'circle');
		await editor.click(100, 100);
		await editor.click(200, 200);
		expect(await editor.areas()).toMatchObject([{ shape: 'circle', box: [100, 100, 100, 100] }]);
	});

	test('poly, closed with shift + click', async ({ editor, page }) => {
		await editor.set('tool', 'poly');
		await editor.click(50, 50);
		await editor.click(150, 50);
		await editor.click(150, 150);
		expect(await editor.isDrawing()).toBe(true);
		await page.keyboard.down('Shift');
		await editor.click(60, 150);
		await page.keyboard.up('Shift');
		expect(await editor.isDrawing()).toBe(false);
		expect(await editor.coords()).toEqual(['50,50,150,50,150,150,60,150']);
	});

	// 3.0: there are no pending areas; each finished one is a change
	test('a new pending area follows each finished one', { tag: '@changed' }, async ({ editor }) => {
		await editor.click(10, 10);
		await editor.click(40, 40);
		await editor.click(100, 100);
		await editor.click(140, 150);
		expect(await editor.coords()).toEqual(['10,10,40,40', '100,100,140,150']);
		expect(await editor.events('change')).toHaveLength(2);
	});
});

test.describe('editing', () => {
	const RECT = '<area shape="rect" coords="100,100,200,180">';

	/** Asserts coordinates, allowing for the library's one pixel cursor gap. */
	async function expectNear(editor, expected) {
		const actual = (await editor.coords())[0].split(',').map(Number);
		expect(actual).toHaveLength(expected.length);
		actual.forEach((v, i) => {
			expect(Math.abs(v - expected[i]), `${actual} vs ${expected}`).toBeLessThanOrEqual(2);
		});
	}

	for (const [name, from, to, expected, tag] of [
		['moves', [150, 140], [190, 170], [140, 130, 240, 210]],
		['resizes left', [102, 140], [72, 140], [72, 100, 200, 180]],
		// 3.0: the side keeps its distance from the cursor (3 pixels here), as corners of polygons always did
		['resizes right', [197, 140], [247, 140], [100, 100, 250, 180], '@changed'],
		['resizes top', [150, 102], [150, 62], [100, 62, 200, 180]],
		['resizes bottom', [150, 177], [150, 217], [100, 100, 200, 220], '@changed']
	]) {
		test(`${name} a rect`, { tag: tag ?? [] }, async ({ editor }) => {
			await editor.set('tool', 'select');
			await editor.setMap(RECT);
			await editor.drag(from, to);
			expect(await editor.isDrawing()).toBe(false);
			await expectNear(editor, expected);
		});
	}

	test('moves a poly, keeping its outline', async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap('<area shape="poly" coords="100,100,200,100,150,180">');
		await editor.drag([150, 130], [190, 160]);
		await expectNear(editor, [140, 130, 240, 130, 190, 210]);
	});

	test('does not move an area out of the image', async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap(RECT);
		await editor.drag([150, 140], [10, 140]);
		await expectNear(editor, [0, 100, 100, 180]);
	});

	// 3.0: one `change` event instead of a callback per kind of change
	test('fires move and resize callbacks', { tag: '@changed' }, async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap(RECT);
		await editor.clearEvents();
		await editor.drag([150, 140], [160, 150]);
		expect((await editor.events('update')).length).toBeGreaterThan(0);
		expect(await editor.events('select')).toEqual([0]);
		expect(await editor.events('change')).toHaveLength(1);
	});

	test('double click fires onDblClickArea', async ({ editor, page }) => {
		await editor.set('tool', 'select');
		await editor.setMap(RECT);
		await editor.move(150, 140);
		await page.mouse.dblclick(190, 170);
		expect(await editor.events('areadblclick')).toEqual([0]);
	});

	test('Delete removes the selected area only', async ({ editor, page }) => {
		await editor.set('tool', 'select');
		await editor.setMap(`${RECT}<area shape="rect" coords="300,100,350,150">`);
		await page.keyboard.press('Delete');
		expect(await editor.areas()).toHaveLength(2);
		await editor.click(150, 140);
		await page.keyboard.press('Delete');
		expect(await editor.coords()).toEqual(['300,100,350,150']);
	});

	// 3.0: keys only do something while the focus is in the editor
	for (const [name, html, keeps, tag] of [
		['a text field', '<input id="f" value="abc">', true],
		['a number field', '<input id="f" type="number" value="1">', true],
		['a textarea', '<textarea id="f">abc</textarea>', true],
		['editable content', '<div contenteditable><b id="f" tabindex="0">abc</b></div>', true],
		['a text field in a web component', '<div id="host"></div>', true],
		['a dropdown', '<select id="f"><option>x</option></select>', false, '@changed'],
		['a checkbox', '<input id="f" type="checkbox">', false, '@changed'],
		['a button', '<button id="f">x</button>', false, '@changed']
	]) {
		test(`Delete in ${name} ${keeps ? 'keeps' : 'removes'} the selected area`, { tag: tag ?? [] }, async ({ editor, page }) => {
			await editor.set('tool', 'select');
			await editor.setMap(RECT);
			await editor.click(150, 140);
			await page.evaluate((code) => {
				document.body.insertAdjacentHTML('beforeend', code);
				let field = document.getElementById('f');
				if (!field) {
					const root = document.getElementById('host').attachShadow({ mode: 'open' });
					root.innerHTML = '<input value="abc">';
					field = root.firstChild;
				}
				field.focus();
			}, html);
			await page.keyboard.press('Delete');
			expect(await editor.areas()).toHaveLength(1);
		});
	}

	// 3.0: highlighting is done by CSS, there are no events for it
	test('hovering highlights and leaving blurs', { tag: '@changed' }, async ({ editor }) => {
		await editor.setMap(RECT);
		await editor.move(10, 10);
		await expect(editor.outline(0)).toHaveCSS('fill-opacity', '0.5');
		await editor.move(150, 140);
		await expect(editor.outline(0)).toHaveCSS('fill-opacity', '0.7');
		await editor.move(10, 10);
		await expect(editor.outline(0)).toHaveCSS('fill-opacity', '0.5');
	});
});
