/**
 *	Shift pressed before drawing starts, not in the middle of it.
 */
import { test, expect } from './helpers.mjs';

test.beforeEach(async ({ editor, page }) => {
	expect(await editor.areas()).toEqual([]);
	await page.keyboard.down('Shift');
});

test('makes a square', async ({ editor, browserName }) => {
	// the state of the key is only read from mouse events in WebKit and Chromium; in Firefox
	// it takes a keydown after the first click, eg. a repeated one
	test.fail(browserName === 'firefox', 'known bug: draws a rect in Firefox');
	await editor.click(60, 70);
	await editor.click(162, 120);
	expect(await editor.get('is_drawing')).toBe(0);
	expect(await editor.coords()).toEqual(['60,70,110,120']);
});

test('does not matter for circles', async ({ editor }) => {
	await editor.set('nextShape', 'circle');
	await editor.click(60, 70);
	await editor.click(162, 120);
	expect(await editor.get('is_drawing')).toBe(0);
	expect(await editor.areas()).toMatchObject([{ shape: 'circle', box: [60, 70, 50, 50] }]);
});

test('starts a polygon, and the next click closes it', async ({ editor }) => {
	await editor.set('nextShape', 'poly');
	await editor.click(60, 70);
	expect(await editor.get('is_drawing')).not.toBe(0);
	await editor.click(162, 120);
	expect(await editor.get('is_drawing')).toBe(0);
	expect(await editor.coords()).toEqual(['60,70,162,120']);
});
