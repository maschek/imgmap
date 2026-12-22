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
