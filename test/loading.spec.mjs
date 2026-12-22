/**
 *	Loading images: the library's loadImage, and the ways to get there in the
 *	GUI of example 1.
 */
import { test, expect, Editor, IMAGE, ORIGIN } from './helpers.mjs';

const EXAMPLE = `${ORIGIN}/examples/example1.html`;
const SAMPLE = (n) => `example_files/sample${n}.jpg`;

/** Loads an image through the GUI and waits until it is there. */
async function guiLoad(page, src) {
	await page.evaluate(async (url) => {
		window.gui_loadImage(url);
		await window.myimgmap.pic.decode();
	}, src);
}

test('cache_busting: false loads the url as it is', async ({ page }) => {
	const editor = new Editor(page);
	await editor.open({ cache_busting: false });
	for (const url of [IMAGE, `${IMAGE}?a=1`]) {
		await editor.call('loadImage', url);
		expect(await page.evaluate(() => window.editor.pic.src)).toBe(ORIGIN + url);
	}
});

for (const cacheBusting of [true, false]) {
	test(`wiki output has the url without timestamp, cache_busting: ${cacheBusting}`, async ({ page }) => {
		await page.goto(EXAMPLE);
		await page.evaluate((value) => { window.myimgmap.config.cache_busting = value; }, cacheBusting);
		await page.selectOption('#dd_output', 'wiki');
		for (const url of [SAMPLE(1), `${SAMPLE(1)}?a=1`, `${SAMPLE(1)}?a=1&2`]) {
			// with cache busting off a trailing number belongs to the url
			await guiLoad(page, url);
			const wiki = await page.evaluate(() => window.output_wiki());
			expect(wiki).toContain(`Image:${ORIGIN}/examples/${url}|`);
		}
	});
}
