/** Icons that move, and the little pictures in the list. */
import { expect, MAP, tag, test } from './helpers.mjs';

/** The icons and rows that are moving now. */
const moving = (ui) => ui.host.evaluate(({ shadowRoot }) => shadowRoot.getAnimations().filter((each) => !('animationName' in each || 'transitionProperty' in each))
	.map(({ effect: { target } }) => target.closest('[data-icon]')?.dataset.icon ?? target.localName));
/** The outline in the picture of a row, and the colour in its middle. */
const thumb = (ui, n) => ui.row(n).locator('.thumb').evaluate((element) => {
	const canvas = element.querySelector('canvas'), { data } = canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1);
	return { d: element.querySelector('path').getAttribute('d'), isPainted: data[3] === 255 };
});

test('icons move once, with the mouse and with the keys', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	await expect.poll(() => moving(ui)).toEqual([]);
	await ui.button('Zoom in').click();
	expect(await moving(ui)).toEqual(['plus']);
	await expect.poll(() => moving(ui)).toEqual([]);
	await page.keyboard.press('c');
	expect(await moving(ui)).toEqual(['circle']);
	await expect.poll(() => moving(ui)).toEqual([]);
});

test('nothing moves for people who want less motion', async ({ ui, page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await ui.open(tag(MAP, 'openable'));
	await ui.button('Zoom in').click();
	await page.keyboard.press('c');
	await ui.row(1).click();
	expect(await ui.host.evaluate(({ shadowRoot }) => shadowRoot.getAnimations().length)).toBe(0);
});

test('the list shows the part of the image in each area, and follows changes', async ({ ui, page }) => {
	await ui.open(tag(MAP.replace('</map>', '<area shape="default" href="/rest" alt="Rest"></map>')));
	for (const n of [1, 2, 3]) { await expect.poll(async () => (await thumb(ui, n)).isPainted).toBe(true); }
	const [rect, circle, rest] = [await thumb(ui, 1), await thumb(ui, 2), await thumb(ui, 3)];
	expect(rect.d).toMatch(/^M[^a]*z$/);
	expect(circle.d).toContain('a14 14');
	expect(rest.d).toBe('');
	await page.evaluate(() => { const { editor } = document.getElementById('a'); editor.updateArea(editor.areas[0].id, { coords: [20, 20, 60, 300] }); });
	await expect.poll(async () => (await thumb(ui, 1)).d).not.toBe(rect.d);
	expect(await thumb(ui, 2)).toEqual(circle);
});

test('the pictures show only their part, without asking for a part of the image itself', async ({ ui, page }) => {
	// Safari on the iPhone then draws all of an SVG
	await page.addInitScript(() => {
		const { drawImage } = CanvasRenderingContext2D.prototype;
		CanvasRenderingContext2D.prototype.drawImage = function (image, ...numbers) {
			if (image instanceof HTMLImageElement && numbers.length === 8) { return drawImage.call(this, image, ...numbers.slice(4)); }
			return drawImage.call(this, image, ...numbers);
		};
	});
	const half = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="200" height="200" fill="#f00"/><rect x="200" width="200" height="200" fill="#00f"/></svg>')}`;
	const area = (x, name) => `<area shape="rect" coords="${x},50,${x + 100},150" href="/" alt="${name}">`;
	await ui.open(`<imgmap-editor id="a" src="${half}" value='<map name="m">${area(50, 'red')}${area(250, 'blue')}</map>'></imgmap-editor>`);
	/** In the area, near its left and right side. */
	const colors = (n) => ui.row(n).locator('canvas').evaluate((canvas) => [.38, .62].map((x) => [...canvas.getContext('2d').getImageData(canvas.width * x, canvas.height / 2, 1, 1).data].join()));
	await expect.poll(() => colors(1)).toEqual(['255,0,0,255', '255,0,0,255']);
	await expect.poll(() => colors(2)).toEqual(['0,0,255,255', '0,0,255,255']);
});
