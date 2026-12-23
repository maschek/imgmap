import { test, expect, Editor, IMAGE } from '../helpers.mjs';

// 3.0: far fewer options, and no files to find
test('has sensible defaults', { tag: '@changed' }, async ({ editor }) => {
	expect(await editor.get('tool')).toBe('rect');
	expect(await editor.get('zoom')).toBe(1);
	expect(await editor.get('selected')).toBeNull();
});

// 3.0: an error, and already when the editor is made
test('loadImage needs a container', { tag: '@changed' }, async ({ page }) => {
	await new Editor(page).openPage();
	await expect(page.evaluate(() => { new window.ImageMapEditor(); })).rejects.toThrow();
});

test('loadImage leaves data: urls alone', async ({ editor, page }) => {
	const url = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
	await editor.call('loadImage', url);
	expect(await page.evaluate(() => document.querySelector('.imgmap img').src)).toBe(url);
});

test('loadImage clears existing areas and applies the given size', async ({ editor, page }) => {
	await editor.setMap('<area shape="rect" coords="1,2,3,4">');
	await editor.call('loadImage', IMAGE, { width: 350, height: 198 });
	expect(await editor.areas()).toEqual([]);
	await expect(page.locator('.imgmap img')).toHaveCSS('width', '350px');
	await expect(page.locator('.imgmap img')).toHaveCSS('height', '198px');
});

test('editor2 mode does not create a pending area', async ({ editor, page }) => {// 3.0: the only mode
	expect(await editor.get('areas')).toEqual([]);
	await editor.click(20, 20);
	await editor.click(80, 60);
	expect(await editor.areas()).toHaveLength(1);
	expect(await page.evaluate(() => window.editor.areas.length)).toBe(1);
});
