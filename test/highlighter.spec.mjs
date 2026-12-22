import { test, expect, ORIGIN } from './helpers.mjs';

test.beforeEach(async ({ page }) => {
	await page.goto(`${ORIGIN}/test/fixtures/highlighter.html`);
	await expect(page.locator('canvas')).toHaveCount(3);
});

test('puts areas over each image that has a map', async ({ page }) => {
	await expect(page.locator('.pic_container')).toHaveCount(2);
	await expect(page.locator('.pic_container:has(#img1) canvas')).toHaveCount(2);
	await expect(page.locator('.pic_container:has(#img2) canvas')).toHaveCount(1);
});

test('clicking an area fires onSelectArea', async ({ page }) => {
	await page.mouse.click(30, 30);
	expect(await page.evaluate(() => window.selected)).toEqual(['#a']);
});

test('hovering fades an area in, leaving fades it out', async ({ page }) => {
	const area = page.locator('canvas').first();
	await expect(area).toHaveCSS('opacity', '0.5');
	await page.mouse.move(30, 30);
	await expect(area).toHaveCSS('opacity', '0.7');
	await page.mouse.move(340, 220);
	await expect(area).toHaveCSS('opacity', '0.5');
});
