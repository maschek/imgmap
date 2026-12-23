/**
 *	Shift pressed before drawing starts, not in the middle of it.
 */
import { test, expect } from '../helpers.mjs';

test.beforeEach(async ({ editor, page }) => {
	expect(await editor.areas()).toEqual([]);
	await page.keyboard.down('Shift');
});

test('makes a square', async ({ editor }) => {
	await editor.click(60, 70);
	await editor.click(162, 120);
	expect(await editor.isDrawing()).toBe(false);
	expect(await editor.coords()).toEqual(['60,70,110,120']);
});

test('does not matter for circles', async ({ editor }) => {
	await editor.set('tool', 'circle');
	await editor.click(60, 70);
	await editor.click(162, 120);
	expect(await editor.isDrawing()).toBe(false);
	expect(await editor.areas()).toMatchObject([{ shape: 'circle', box: [60, 70, 50, 50] }]);
});

// 3.0: only from the third corner on, because browsers ignore polygons with fewer
test('starts a polygon, and the next click closes it', { tag: '@changed' }, async ({ editor }) => {
	await editor.set('tool', 'poly');
	await editor.click(60, 70);
	expect(await editor.isDrawing()).toBe(true);
	await editor.click(162, 120);
	expect(await editor.isDrawing()).toBe(true);
	await editor.click(100, 200);
	expect(await editor.isDrawing()).toBe(false);
	expect(await editor.coords()).toEqual(['60,70,162,120,100,200']);
});
