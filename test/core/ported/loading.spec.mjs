/** Loading images. */
import { test, expect, IMAGE, ORIGIN } from '../helpers.mjs';

test('cache_busting: false loads the url as it is', async ({ editor, page }) => {// 3.0: always
	for (const url of [IMAGE, `${IMAGE}?a=1`]) {
		await editor.call('loadImage', url);
		expect(await page.evaluate(() => document.querySelector('.imgmap img').src)).toBe(ORIGIN + url);
	}
});

test('loadImage drops the size forced on the previous image', async ({ editor, page }) => {
	await editor.call('loadImage', IMAGE, { width: 350, height: 198 });
	await editor.call('loadImage', '/examples/example_files/sample2.jpg');
	await expect(page.locator('.imgmap img')).toHaveCSS('width', '380px');
	await expect(page.locator('.imgmap img')).toHaveCSS('height', '562px');
});

test('loading an image while drawing abandons the drawing', async ({ editor }) => {
	await editor.set('tool', 'poly');
	await editor.click(200, 100);
	await editor.click(250, 100);
	await editor.call('loadImage', IMAGE);
	expect(await editor.isDrawing()).toBe(false);
	await editor.set('tool', 'rect');
	await editor.click(20, 20);
	await editor.move(50, 50);
	await editor.click(80, 60);
	expect(await editor.areas()).toHaveLength(1);
});
