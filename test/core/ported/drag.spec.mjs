/**
 *	Moving and drawing areas by dragging.
 */
import { test, expect } from '../helpers.mjs';

/** Draws a polygon by hand and returns its coordinates. */
async function drawPoly(editor, points) {
	await editor.set('tool', 'poly');
	for (const point of points.slice(0, -1)) { await editor.click(...point); }
	await editor.page.keyboard.down('Shift');
	await editor.click(...points[points.length - 1]);
	await editor.page.keyboard.up('Shift');
	return (await editor.coords())[0];
}

/** Drags in small steps, like a real mouse does. */
async function dragSlowly(editor, [x1, y1], [x2, y2], steps = 20) {
	await editor.move(x1, y1);
	await editor.page.mouse.down();
	for (let i = 1; i <= steps; i++) {
		await editor.move(x1 + Math.round((x2 - x1) * i / steps), y1 + Math.round((y2 - y1) * i / steps));
	}
	await editor.page.mouse.up();
}

/** The distance of every point from the original, which has to be the same. */
function shift(before, after) {
	const [a, b] = [before, after].map((c) => c.split(',').map(Number));
	expect(b).toHaveLength(a.length);
	const d = b.map((v, i) => v - a[i]);
	d.forEach((v, i) => expect(v, `${before} -> ${after}`).toBe(d[i % 2]));
	return d.slice(0, 2);
}

/** Dragging starts with the first mousemove, so its distance may be missing. */
function expectShift(before, after, [x, y], tolerance = 3) {
	const [dx, dy] = shift(before, after);
	expect(Math.abs(dx - x), `${before} -> ${after}`).toBeLessThanOrEqual(tolerance);
	expect(Math.abs(dy - y), `${before} -> ${after}`).toBeLessThanOrEqual(tolerance);
}

test.describe('moving', () => {
	test('a polygon drawn by hand, repeatedly', async ({ editor }) => {
		let before = await drawPoly(editor, [[100, 100], [200, 110], [190, 200], [110, 190]]);
		let at = [150, 150];
		for (const [dx, dy] of [[40, 20], [-30, 40], [60, -50], [-40, -30]]) {
			const to = [at[0] + dx, at[1] + dy];
			await dragSlowly(editor, at, to);
			const after = (await editor.coords())[0];
			expectShift(before, after, [dx, dy]);
			before = after;
			at = to;
		}
	});

	test('a polygon that is zoomed', async ({ editor }) => {
		const before = await drawPoly(editor, [[60, 60], [120, 60], [120, 120], [60, 120]]);
		await editor.zoom(2);
		await dragSlowly(editor, [180, 180], [260, 240]);
		expectShift(before, (await editor.coords())[0], [40, 30]);
	});

	// the image is 700x396
	for (const [name, points, from, to, expected] of [
		['along the top edge', [[100, 0], [200, 0], [150, 90]], [150, 30], [190, 26], [40, 0]],
		['along the left edge', [[0, 100], [90, 150], [0, 200]], [30, 150], [26, 190], [0, 40]],
		['along the bottom edge', [[100, 395], [200, 395], [150, 300]], [150, 370], [190, 376], [40, 1]],
		['as high as the image', [[100, 0], [200, 0], [200, 395], [100, 395]], [150, 200], [190, 206], [40, 1]],
		['beyond the edge', [[100, 100], [200, 100], [150, 180]], [150, 130], [30, 130], [-100, 0]]
	]) {
		test(`a polygon ${name}`, async ({ editor }) => {
			const before = await drawPoly(editor, points);
			await dragSlowly(editor, from, to);
			expectShift(before, (await editor.coords())[0], expected);
		});
	}

	test('a polygon that reaches out of the image', async ({ editor }) => {
		await editor.set('tool', 'select');
		const before = '630,100,730,100,680,180';
		await editor.setMap(`<area shape="poly" coords="${before}">`);
		await dragSlowly(editor, [670, 130], [660, 150]);
		expectShift(before, (await editor.coords())[0], [-10, 20]);
	});

	test('a thin polygon', async ({ editor }) => {
		await editor.set('tool', 'select');
		const before = '100,100,110,100,105,200';
		await editor.setMap(`<area shape="poly" coords="${before}">`);
		await dragSlowly(editor, [105, 130], [105, 170], 40);
		expectShift(before, (await editor.coords())[0], [0, 40]);
	});

	test('a rect back and forth does not make it drift', async ({ editor }) => {
		await editor.set('tool', 'select');
		await editor.setMap('<area shape="rect" coords="100,100,200,180">');
		for (let i = 0; i < 4; i++) {
			await editor.drag([150, 140], [170, 160]);
			await editor.drag([170, 160], [151, 140]);
		}
		expectShift('100,100,200,180', (await editor.coords())[0], [0, 0], 4);
	});
});

test.describe('dragging in the image', () => {
	for (const shift of [false, true]) {
		test(`does not drag the image itself${shift ? ' with shift held' : ''}`, async ({ editor, page }) => {
			// a page that accepts images by drag and drop: a drop loads the dropped url
			await page.evaluate(() => {
				window.native = [];
				const container = document.getElementById('pic_container');
				for (const type of ['dragenter', 'dragover']) {
					container.addEventListener(type, (e) => e.preventDefault());
				}
				container.addEventListener('drop', (e) => {
					e.preventDefault();
					window.native.push('drop');
					window.editor.loadImage(e.dataTransfer.getData('text/uri-list'));
				});
				container.addEventListener('dragstart', (e) => {
					setTimeout(() => { if (!e.defaultPrevented) { window.native.push('dragstart'); } });
				});
				document.body.insertAdjacentHTML('afterbegin', '<p>before</p>');
				document.body.insertAdjacentHTML('beforeend', '<p>after</p>');
				getSelection().collapse(document.querySelector('p').firstChild, 2);
			});
			await editor.setMap('<area shape="rect" coords="300,200,400,280">');
			for (const [from, to] of [[[200, 200], [100, 90]], [[100, 300], [250, 380]]]) {
				if (shift) { await page.keyboard.down('Shift'); }
				await dragSlowly(editor, from, to);
				await page.keyboard.up('Shift');
				expect(await page.evaluate(() => getSelection().containsNode(document.querySelector('.imgmap img'), true))).toBe(false);
			}
			expect(await page.evaluate(() => window.native)).toEqual([]);
			expect((await editor.coords())[0]).toBe('300,200,400,280');
		});
	}
});

test.describe('drawing by press - drag - release', () => {
	const drawn = async (editor) => [await editor.isDrawing(), await editor.coords()];

	// 3.0: always on, since touch needs it
	test('is off by default', { tag: '@changed' }, async ({ editor }) => {
		await dragSlowly(editor, [50, 60], [150, 140]);
		expect(await drawn(editor)).toEqual([false, ['50,60,150,140']]);
	});

	for (const mode of ['editor']) {// 3.0: the only one
		test.describe(mode, () => {
			// 3.0: no one pixel gap when drawing towards the top left
			test('rects, one after the other', { tag: '@changed' }, async ({ editor }) => {
				await dragSlowly(editor, [50, 60], [150, 140]);
				expect(await drawn(editor)).toEqual([false, ['50,60,150,140']]);
				await dragSlowly(editor, [400, 300], [300, 200]);
				expect(await drawn(editor)).toEqual([false, ['50,60,150,140', '300,200,400,300']]);
				// moving is not affected (3.0: needs the select tool, except for the selected area)
				await editor.set('tool', 'select');
				await dragSlowly(editor, [100, 100], [130, 100]);
				expect((await editor.coords())[0]).toMatch(/^(7[789]|80),60,/);
				expect(await editor.areas()).toHaveLength(2);
			});

			test('circle', async ({ editor }) => {
				await editor.set('tool', 'circle');
				await dragSlowly(editor, [100, 100], [200, 200]);
				expect(await editor.isDrawing()).toBe(false);
				expect(await editor.areas()).toMatchObject([{ shape: 'circle', box: [100, 100, 100, 100] }]);
			});

			test('click - move - click still works', async ({ editor }) => {
				// with a slightly unsteady hand
				await dragSlowly(editor, [50, 60], [53, 64], 3);
				expect(await editor.isDrawing()).toBe(true);
				await editor.move(150, 140);
				expect(await editor.isDrawing()).toBe(true);
				await dragSlowly(editor, [150, 140], [170, 160]);
				expect(await drawn(editor)).toEqual([false, ['50,60,150,140']]);
			});

			test('polygons are still drawn by clicking', async ({ editor }) => {
				await editor.set('tool', 'poly');
				await dragSlowly(editor, [50, 50], [150, 60]);
				expect(await editor.isDrawing()).toBe(true);
				await drawPoly(editor, [[150, 150], [50, 150]]);
				expect(await drawn(editor)).toEqual([false, ['50,50,150,150,50,150']]);
			});
		});
	}

	// 3.0: releasing finishes it at the edge of the image (audit B9)
	test('releasing outside of the image leaves the area to be finished by a click', { tag: '@changed' }, async ({ editor, page }) => {
		await editor.move(600, 300);
		await page.mouse.down();
		await editor.move(650, 350);
		await editor.move(750, 420);
		await page.mouse.up();
		expect(await drawn(editor)).toEqual([false, ['600,300,700,396']]);
	});
});
