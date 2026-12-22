/**
 *	Drawing, moving and resizing with a real mouse. Drawing is click - move -
 *	click; moving and resizing is press - drag - release.
 */
import { test, expect } from './helpers.mjs';

test.describe('drawing', () => {
	test('rect', async ({ editor }) => {
		await editor.click(50, 60);
		await editor.move(150, 140);
		expect(await editor.get('is_drawing')).toBe(1);
		await editor.click(150, 140);
		expect(await editor.get('is_drawing')).toBe(0);
		expect(await editor.areas()).toMatchObject([{ id: 0, shape: 'rect', coords: '50,60,150,140' }]);
	});

	test('rect towards the top left', async ({ editor }) => {
		await editor.click(150, 140);
		await editor.click(50, 60);
		// the area is kept one pixel away from the cursor
		expect(await editor.coords()).toEqual(['51,61,151,141']);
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
		await editor.set('nextShape', 'circle');
		await editor.click(100, 100);
		await editor.click(200, 200);
		expect(await editor.areas()).toMatchObject([{ shape: 'circle', box: [100, 100, 100, 100] }]);
	});

	test('poly, closed with shift + click', async ({ editor, page }) => {
		await editor.set('nextShape', 'poly');
		await editor.click(50, 50);
		await editor.click(150, 50);
		await editor.click(150, 150);
		expect(await editor.get('is_drawing')).toBe(3);
		await page.keyboard.down('Shift');
		await editor.click(60, 150);
		await page.keyboard.up('Shift');
		expect(await editor.get('is_drawing')).toBe(0);
		expect(await editor.coords()).toEqual(['50,50,150,50,150,150,60,150']);
	});

	test('a new pending area follows each finished one', async ({ editor }) => {
		await editor.click(10, 10);
		await editor.click(40, 40);
		await editor.click(100, 100);
		await editor.click(140, 150);
		expect(await editor.coords()).toEqual(['10,10,40,40', '100,100,140,150']);
		expect(await editor.events('onAddArea')).toEqual([1, 2]);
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

	for (const [name, from, to, expected] of [
		['moves', [150, 140], [190, 170], [140, 130, 240, 210]],
		['resizes left', [102, 140], [72, 140], [72, 100, 200, 180]],
		['resizes right', [197, 140], [247, 140], [100, 100, 247, 180]],
		['resizes top', [150, 102], [150, 62], [100, 62, 200, 180]],
		['resizes bottom', [150, 177], [150, 217], [100, 100, 200, 217]]
	]) {
		test(`${name} a rect`, async ({ editor }) => {
			await editor.setMap(RECT);
			await editor.drag(from, to);
			expect(await editor.get('is_drawing')).toBe(0);
			await expectNear(editor, expected);
		});
	}

	test('moves a poly, keeping its outline', async ({ editor }) => {
		await editor.setMap('<area shape="poly" coords="100,100,200,100,150,180">');
		await editor.drag([150, 130], [190, 160]);
		await expectNear(editor, [140, 130, 240, 130, 190, 210]);
	});

	test('does not move an area out of the image', async ({ editor }) => {
		await editor.setMap(RECT);
		await editor.drag([150, 140], [10, 140]);
		await expectNear(editor, [0, 100, 100, 180]);
	});

	test('fires move and resize callbacks', async ({ editor }) => {
		await editor.setMap(RECT);
		await editor.clearEvents();
		await editor.drag([150, 140], [160, 150]);
		expect((await editor.events('onMoveArea')).length).toBeGreaterThan(0);
		expect(await editor.events('onSelectArea')).toEqual([0]);
		expect(await editor.events('onResizeArea')).toEqual([]);
	});

	test('double click fires onDblClickArea', async ({ editor, page }) => {
		await editor.setMap(RECT);
		await editor.move(150, 140);
		await page.mouse.dblclick(190, 170);
		expect(await editor.events('onDblClickArea')).toEqual([0]);
	});

	test('Delete removes the selected area only', async ({ editor, page }) => {
		await editor.setMap(`${RECT}<area shape="rect" coords="300,100,350,150">`);
		await page.keyboard.press('Delete');
		expect(await editor.areas()).toHaveLength(2);
		await editor.click(150, 140);
		await page.keyboard.press('Delete');
		expect(await editor.coords()).toEqual(['300,100,350,150']);
	});

	for (const [name, html, keeps] of [
		['a text field', '<input id="f" value="abc">', true],
		['a number field', '<input id="f" type="number" value="1">', true],
		['a textarea', '<textarea id="f">abc</textarea>', true],
		['editable content', '<div contenteditable><b id="f" tabindex="0">abc</b></div>', true],
		['a text field in a web component', '<div id="host"></div>', true],
		['a dropdown', '<select id="f"><option>x</option></select>', false],
		['a checkbox', '<input id="f" type="checkbox">', false],
		['a button', '<button id="f">x</button>', false]
	]) {
		test(`Delete in ${name} ${keeps ? 'keeps' : 'removes'} the selected area`, async ({ editor, page }) => {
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
			expect(await editor.areas()).toHaveLength(keeps ? 1 : 0);
		});
	}

	test('hovering highlights and leaving blurs', async ({ editor }) => {
		await editor.setMap(RECT);
		await editor.move(10, 10);
		await editor.clearEvents();
		await editor.move(150, 140);
		expect(await editor.events('onFocusArea')).toEqual([0]);
		await editor.move(10, 10);
		expect(await editor.events('onBlurArea')).toEqual([0]);
	});
});
