/**
 *	Zooming. The stored coordinates belong to the unscaled image, so they must
 *	survive any sequence of zoom levels, and only editing may change them.
 */
import { test, expect } from '../helpers.mjs';

const CIRCLE = '<area shape="circle" coords="101,103,37">';

test.describe('circle coordinates', () => {
	test('match the box that was drawn', async ({ editor }) => {
		await editor.set('tool', 'circle');
		await editor.click(100, 100);
		await editor.click(200, 200);
		expect(await editor.areas()).toMatchObject([{ coords: '150,150,50', box: [100, 100, 100, 100] }]);
	});

	test('are never negative while drawing', async ({ editor }) => {
		await editor.set('tool', 'circle');
		await editor.click(100, 100);
		await editor.move(101, 101);
		expect(await editor.coords()).toEqual(['100,100,0']);
	});

	test('keep their radius when the circle is moved repeatedly', async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap(CIRCLE);
		await editor.drag([101, 103], [141, 133]);
		await editor.drag([141, 133], [201, 153]);
		await editor.drag([201, 153], [221, 163]);
		const [x, y, r] = (await editor.coords())[0].split(',').map(Number);
		expect(r).toBe(37);
		// every move adds the library's one pixel cursor gap
		expect(Math.abs(x - 221)).toBeLessThanOrEqual(6);
		expect(Math.abs(y - 163)).toBeLessThanOrEqual(6);
	});
});

const zoom = (editor, scale) => editor.zoom(scale);

const SHAPES = [
	['rect', '101,53,203,107'],
	['circle', '101,103,37'],
	['poly', '203,151,101,53,155,201,77,99,61,177']
];

/** Creates one area of each shape. */
async function addShapes(editor, shapes = SHAPES) {
	await editor.page.evaluate((shapes) => {
		for (const [shape, coords] of shapes) {
			window.editor.addArea({ shape, coords: coords.split(',').map(Number) });
		}
	}, shapes);
}

const numbers = (coords) => coords.split(',').map(Number);

test.describe('zooming', () => {
	for (const sequence of [
		[0.25, 1], [0.5, 1], [0.5, 0.25, 1], [0.25, 0.5, 1, 2, 3, 1], [3, 0.25, 2, 0.5, 3, 1],
		[0.25, 3, 0.25, 3, 0.25, 1], [0.33, 1.7, 0.1, 1], ['0.25', '3', '0.5', '1']
	]) {
		test(`${JSON.stringify(sequence)} keeps the coordinates`, async ({ editor }) => {
			await addShapes(editor);
			const before = await editor.areas();
			for (const scale of sequence) {
				await zoom(editor, scale);
				expect(await editor.coords(), `at ${scale}`).toEqual(SHAPES.map((s) => s[1]));
			}
			expect((await editor.areas()).map((a) => a.box)).toEqual(before.map((a) => a.box));
		});
	}

	test('the coordinates from the issue survive', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="542,154,603,208">');
		await zoom(editor, 0.25);
		expect(await editor.areas()).toMatchObject([{ coords: '542,154,603,208', box: [135.5, 38.5, 15.25, 13.5] }]);
		await zoom(editor, 1);
		expect(await editor.areas()).toMatchObject([{ coords: '542,154,603,208', box: [542, 154, 61, 54] }]);
	});

	for (const scale of [0.25, 0.5, 1, 2, 3]) {
		test(`the drawing is the scaled outline at ${scale}`, async ({ editor }) => {
			await addShapes(editor);
			await zoom(editor, 3);
			await zoom(editor, 0.25);
			await zoom(editor, scale);
			const boxes = (await editor.areas()).map((a) => a.box);
			const expected = [[101, 53, 102, 54], [64, 66, 74, 74], [61, 53, 142, 148]];
			expected.forEach((box, i) => box.forEach((v, j) => {
				expect(boxes[i][j], `${SHAPES[i][0]} ${boxes[i]}`).toBeCloseTo(v * scale, 2);
			}));
		});
	}

	test('works with a scale given as a string', async ({ editor }) => {
		await addShapes(editor);
		await zoom(editor, '0.5');
		expect(await editor.get('zoom')).toBe(0.5);
	});

	// 3.0: it is an error, but still changes nothing
	test('ignores an invalid scale', { tag: '@changed' }, async ({ editor }) => {
		await addShapes(editor);
		await zoom(editor, 2);
		const before = await editor.areas();
		for (const scale of [0, -1, 'x', '', null]) {
			await expect(zoom(editor, scale)).rejects.toThrow('Invalid zoom');
		}
		expect(await editor.get('zoom')).toBe(2);
		expect(await editor.areas()).toEqual(before);
	});

	// 3.0: zooming changes nothing in the map, so there is nothing to report
	test('still reports every area to the GUI', { tag: '@changed' }, async ({ editor }) => {
		await addShapes(editor);
		await editor.clearEvents();
		await zoom(editor, 2);
		expect(await editor.events('change')).toEqual([]);
	});

	test('leaves an area without coordinates alone', async ({ editor }) => {
		await editor.setMap('<area shape="default"><area shape="rect" coords="101,53,203,107">');
		await editor.clearEvents();
		await zoom(editor, 0.25);
		expect((await editor.coords())[1]).toBe('101,53,203,107');
		expect((await editor.coords())[0]).toBeFalsy();
		expect(await editor.events('change')).toEqual([]);
	});
});

test.describe('editing while zoomed', () => {
	for (const [name, scale, from, to] of [
		['rect', 0.25, [40, 20], [90, 50]], ['rect', 0.5, [75, 40], [150, 90]],
		['rect', 2, [300, 160], [401, 233]], ['rect', 3, [450, 240], [604, 395]],
		['circle', 0.5, [50, 51], [150, 90]], ['circle', 2, [202, 206], [305, 333]],
		['circle', 3, [303, 309], [404, 410]],
		['poly', 0.5, [65, 65], [150, 90]], ['poly', 2, [260, 260], [361, 333]],
		['poly', 3, [390, 390], [491, 493]]
	]) {
		test(`moving a ${name} at ${scale} keeps its size`, async ({ editor }) => {
			await editor.set('tool', 'select');
			const shape = SHAPES.find((s) => s[0] === name);
			await addShapes(editor, [shape]);
			await zoom(editor, scale);
			await editor.drag(from, to);
			const old = numbers(shape[1]);
			const now = numbers((await editor.coords())[0]);
			const dx = now[0] - old[0], dy = now[1] - old[1];
			// the shape as a whole follows the mouse, give or take two screen pixels
			expect(Math.abs(dx - (to[0] - from[0]) / scale)).toBeLessThanOrEqual(2 / scale + 1);
			expect(Math.abs(dy - (to[1] - from[1]) / scale)).toBeLessThanOrEqual(2 / scale + 1);
			expect(now).toEqual(old.map((v, i) => (name === 'circle' && i === 2) ? v : v + (i % 2 ? dy : dx)));
			// and zooming afterwards does not change it any more
			for (const s of [0.25, 3, 0.5, 1]) {
				await zoom(editor, s);
				expect(numbers((await editor.coords())[0])).toEqual(now);
			}
		});
	}

	// 3.0: the side keeps its distance from the cursor
	test('resizing one side at 0.5 leaves the others alone', { tag: '@changed' }, async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap('<area shape="rect" coords="101,53,203,107">');
		await zoom(editor, 0.5);
		await editor.drag([99, 40], [150, 40]);
		const [left, top, right, bottom] = numbers((await editor.coords())[0]);
		expect([left, top, bottom]).toEqual([101, 53, 107]);
		expect(Math.abs(right - 305)).toBeLessThanOrEqual(1);
	});

	// 3.0: the side keeps its distance from the cursor, and there is no gap
	test('resizing the left side at 0.5 keeps the right side within the cursor gap', { tag: '@changed' }, async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap('<area shape="rect" coords="101,53,203,107">');
		await zoom(editor, 0.5);
		await editor.drag([53, 40], [20, 40]);
		const [left, top, right, bottom] = numbers((await editor.coords())[0]);
		expect(Math.abs(left - 35)).toBeLessThanOrEqual(1);
		expect([top, bottom]).toEqual([53, 107]);
		expect(right).toBe(203);
	});

	for (const scale of [0.25, 0.5, 2, 3]) {
		test(`areas drawn at ${scale} keep their coordinates`, async ({ editor, page }) => {
			await zoom(editor, scale);
			await editor.click(11, 13);
			await editor.click(48, 50);
			await editor.set('tool', 'circle');
			await editor.click(61, 13);
			await editor.click(92, 44);
			await editor.set('tool', 'poly');
			await editor.click(101, 13);
			await editor.click(133, 13);
			await editor.click(133, 51);
			await page.keyboard.down('Shift');
			await editor.click(108, 51);
			await page.keyboard.up('Shift');
			const drawn = await editor.coords();
			expect(drawn).toHaveLength(3);
			expect(numbers(drawn[0])[0]).toBe(Math.round(11 / scale));
			for (const s of [1, 0.25, 3, 0.5, 2, 1]) {
				await zoom(editor, s);
				expect(await editor.coords()).toEqual(drawn);
			}
		});
	}
});

test.describe('zooming with an unfinished area', () => {
	test('a pending area is skipped and can be drawn afterwards', async ({ editor }) => {
		await zoom(editor, 0.5);
		expect(await editor.areas()).toEqual([]);
		await editor.click(50, 60);
		await editor.click(150, 140);
		await zoom(editor, 3);// the next pending area exists now
		expect(await editor.coords()).toEqual(['100,120,300,280']);
	});

	test('a rect can be finished at another zoom level', async ({ editor }) => {
		await editor.click(50, 60);
		await editor.move(100, 100);
		await zoom(editor, 2);
		expect(await editor.coords()).toEqual(['50,60,100,100']);
		await editor.move(302, 282);
		await editor.click(302, 282);
		expect(await editor.coords()).toEqual(['50,60,151,141']);
	});

	test('a poly keeps a point that was only just clicked', async ({ editor, page }) => {
		await editor.set('tool', 'poly');
		await editor.click(51, 50);
		await editor.click(156, 50);
		await zoom(editor, 2);
		expect(await editor.coords()).toEqual(['51,50,156,50']);
		await page.keyboard.down('Shift');
		await editor.click(305, 305);
		await page.keyboard.up('Shift');
		expect(await editor.coords()).toEqual(['51,50,156,50,153,153']);
	});

	test('a rect that was only just started has no size', async ({ editor }) => {
		await editor.click(51, 61);
		await zoom(editor, 0.5);
		expect(await editor.coords()).toEqual(['51,61,51,61']);
		// browsers do not say where an outline without a size is, so look at its attributes
		for (const [name, value] of [['x', '51'], ['y', '61'], ['width', '0'], ['height', '0']]) {
			await expect(editor.outline(0)).toHaveAttribute(name, value);
		}
	});
});
