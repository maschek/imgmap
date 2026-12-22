/**
 *	Zooming. The stored coordinates belong to the unscaled image, so they must
 *	survive any sequence of zoom levels, and only editing may change them.
 */
import { test, expect } from './helpers.mjs';

const CIRCLE = '<area shape="circle" coords="101,103,37">';

test.describe('circle coordinates', () => {
	test('match the box that was drawn', async ({ editor }) => {
		await editor.set('nextShape', 'circle');
		await editor.click(100, 100);
		await editor.click(200, 200);
		expect(await editor.areas()).toMatchObject([{ coords: '150,150,50', box: [100, 100, 100, 100] }]);
	});

	test('are never negative while drawing', async ({ editor }) => {
		await editor.set('nextShape', 'circle');
		await editor.click(100, 100);
		await editor.move(101, 101);
		expect(await editor.coords()).toEqual(['100,100,0']);
	});

	test('are unchanged by _updatecoords', async ({ editor }) => {
		await editor.setMap(CIRCLE);
		await editor.call('_updatecoords', 0);
		expect(await editor.areas()).toMatchObject([{ coords: '101,103,37', box: [64, 66, 74, 74] }]);
	});

	test('keep their radius when the circle is moved repeatedly', async ({ editor }) => {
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

/** Zooms like the example GUI does: resizes the image, then scales the areas. */
function zoom(editor, scale) {
	return editor.page.evaluate((s) => {
		const pic = window.editor.pic;
		pic.width = 700 * s;
		pic.height = 396 * s;
		window.editor.scaleAllAreas(s);
	}, scale);
}

const SHAPES = [
	['rect', '101,53,203,107'],
	['circle', '101,103,37'],
	['poly', '203,151,101,53,155,201,77,99,61,177'],
	['bezier1', '101,53,203,57,205,151,99,157']
];

/** Creates one area of each shape. Map HTML has no bezier, so it is set directly. */
async function addShapes(editor, shapes = SHAPES) {
	await editor.page.evaluate((shapes) => {
		for (const [shape, coords] of shapes) {
			const id = window.editor.addNewArea();
			window.editor.initArea(id, shape);
			window.editor._recalculate(id, coords);
			window.editor.relaxArea(id);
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
			const expected = [[101, 53, 102, 54], [64, 66, 74, 74], [61, 53, 142, 148], [99, 53, 106, 104]];
			expected.forEach((box, i) => box.forEach((v, j) => {
				expect(boxes[i][j], `${SHAPES[i][0]} ${boxes[i]}`).toBeCloseTo(v * scale, 2);
			}));
		});
	}

	test('works with a scale given as a string', async ({ editor }) => {
		await addShapes(editor);
		await zoom(editor, '0.5');
		expect(await editor.get('globalscale')).toBe(0.5);
	});

	test('ignores an invalid scale', async ({ editor }) => {
		await addShapes(editor);
		await editor.call('scaleAllAreas', 2);
		const before = await editor.areas();
		for (const scale of [0, -1, 'x', '', null]) {
			await editor.call('scaleAllAreas', scale);
		}
		expect(await editor.get('globalscale')).toBe(2);
		expect(await editor.areas()).toEqual(before);
	});

	test('still reports every area to the GUI', async ({ editor }) => {
		await addShapes(editor);
		await editor.clearEvents();
		await zoom(editor, 2);
		expect(await editor.events('onAreaChanged')).toEqual(await editor.areas().then((a) => a.map((o) => o.id)));
		expect(await editor.events('onStatusMessage')).toEqual([]);
	});

	test('leaves an area without coordinates alone', async ({ editor }) => {
		await editor.setMap('<area shape="default"><area shape="rect" coords="101,53,203,107">');
		await editor.clearEvents();
		await zoom(editor, 0.25);
		expect((await editor.coords())[1]).toBe('101,53,203,107');
		expect((await editor.coords())[0]).toBeFalsy();
		expect(await editor.events('onStatusMessage')).toEqual([]);
	});
});

test.describe('editing while zoomed', () => {
	for (const [name, scale, from, to] of [
		['rect', 0.25, [40, 20], [90, 50]], ['rect', 0.5, [75, 40], [150, 90]],
		['rect', 2, [300, 160], [401, 233]], ['rect', 3, [450, 240], [604, 395]],
		['circle', 0.5, [50, 51], [150, 90]], ['circle', 2, [202, 206], [305, 333]],
		['circle', 3, [303, 309], [404, 410]],
		['poly', 0.5, [65, 65], [150, 90]], ['poly', 2, [260, 260], [361, 333]],
		['poly', 3, [390, 390], [491, 493]],
		['bezier1', 0.5, [75, 50], [150, 90]], ['bezier1', 2, [300, 200], [403, 301]]
	]) {
		test(`moving a ${name} at ${scale} keeps its size`, async ({ editor }) => {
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

	test('resizing one side at 0.5 leaves the others alone', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="101,53,203,107">');
		await zoom(editor, 0.5);
		await editor.drag([99, 40], [150, 40]);
		const [left, top, right, bottom] = numbers((await editor.coords())[0]);
		expect([left, top, bottom]).toEqual([101, 53, 107]);
		expect(Math.abs(right - 300)).toBeLessThanOrEqual(4);
	});

	test('resizing the left side at 0.5 keeps the right side within the cursor gap', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="101,53,203,107">');
		await zoom(editor, 0.5);
		await editor.drag([53, 40], [20, 40]);
		const [left, top, right, bottom] = numbers((await editor.coords())[0]);
		expect(Math.abs(left - 40)).toBeLessThanOrEqual(4);
		expect([top, bottom]).toEqual([53, 107]);
		// one screen pixel of gap is two image pixels, plus rounding
		expect(right).toBeGreaterThanOrEqual(203);
		expect(right).toBeLessThanOrEqual(206);
	});

	for (const scale of [0.25, 0.5, 2, 3]) {
		test(`areas drawn at ${scale} keep their coordinates`, async ({ editor, page }) => {
			await zoom(editor, scale);
			await editor.click(11, 13);
			await editor.click(48, 50);
			await editor.set('nextShape', 'circle');
			await editor.click(61, 13);
			await editor.click(92, 44);
			for (const [shape, left] of [['poly', 101], ['bezier1', 141]]) {
				await editor.set('nextShape', shape);
				await editor.click(left, 13);
				await editor.click(left + 32, 13);
				await editor.click(left + 32, 51);
				await page.keyboard.down('Shift');
				await editor.click(left + 7, 51);
				await page.keyboard.up('Shift');
			}
			const drawn = await editor.coords();
			expect(drawn).toHaveLength(4);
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
		await editor.set('nextShape', 'poly');
		await editor.click(51, 50);
		await editor.click(156, 50);
		await zoom(editor, 2);
		expect(await editor.coords()).toEqual(['51,50,151,45']);
		await page.keyboard.down('Shift');
		await editor.click(305, 305);
		await page.keyboard.up('Shift');
		expect(await editor.coords()).toEqual(['51,50,151,45,150,150']);
	});

	test('a rect that was only just started has no size', async ({ editor }) => {
		await editor.click(51, 61);
		await zoom(editor, 0.5);
		expect(await editor.areas()).toMatchObject([{ coords: '51,61,51,61', box: [25.5, 30.5, 0, 0] }]);
	});
});
