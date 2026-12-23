/** The code for a page, used in one. */
import { test, expect, IMAGE } from './helpers.mjs';

// opens the page
test.beforeEach(({ editor }) => editor);

const MAP = `<map name="it's &quot;m&quot;"><area shape="rect" coords="100,50,200,150" href="#top" alt="Top"><area shape="rect" coords="50,20,300,200" href="#below" alt="Below">
	<area shape="circle" coords="400,100,50" href="#circle" alt="Circle"><area shape="poly" coords="500,200,600,200,600,300" href="#poly" alt="Poly"></map>`;
/** In coordinates of the map. */
const POINTS = { top: [150, 100], below: [70, 40], circle: [430, 110], poly: [590, 215] };

for (const [format, widths] of [['html', [1000]], ['responsive', [1000, 350, 525]], ['svg', [1000, 350, 525]]]) {
	test(`${format}: every area can be clicked where it is`, async ({ page }) => {
		const code = await page.evaluate(([map, format]) => {
			window.editor.setMapHTML(map);
			return window.editor.getCode(format, { alt: 'Picture' });
		}, [MAP, format]);
		const { width } = await page.evaluate(() => window.editor.imageSize);
		await page.setContent(`<!DOCTYPE html><body style="margin: 0"><div id="page">${code}</div>`);
		for (const available of widths) {
			await page.evaluate((w) => { document.getElementById('page').style.width = `${w}px`; }, available);
			const image = page.getByRole('img', { name: 'Picture' }).or(page.locator('img')).first();
			const shown = Math.min(available, width);
			await expect(image).toHaveJSProperty('clientWidth', shown);
			// the script runs after the layout
			await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
			for (const [name, [x, y]] of Object.entries(POINTS)) {
				await page.mouse.click(x * shown / width, y * shown / width);
				await expect.poll(() => page.evaluate(() => location.hash), `${name} at ${available}`).toBe(`#${name}`);
			}
		}
	});
}

test('the address is the one that was loaded, or a given one', async ({ page }) => {
	await page.evaluate((src) => window.editor.loadImage(src, { width: 350 }), IMAGE);
	const code = (...args) => page.evaluate((args) => window.editor.getCode(...args), args);
	expect(await code('html')).toContain(`<img src="${IMAGE}" alt="" width="350"`);
	expect(await code('html', { src: 'x.jpg', alt: 'X' })).toContain('<img src="x.jpg" alt="X" width="350"');
	await expect(code('css')).rejects.toThrow('Invalid format: css');
});

test('wiki: coordinates refer to the file, not to the size on the page', async ({ page }) => {
	const code = await page.evaluate(async (src) => {
		const { width } = window.editor.imageSize;
		await window.editor.loadImage(src, { width: width / 2 });
		window.editor.addArea({ shape: 'rect', coords: [10, 20, 30, 40], attributes: { href: 'A' } });
		return window.editor.getCode('wiki');
	}, IMAGE);
	expect(code).toContain('\nrect 20 40 60 80 [[A]]\n');
});
