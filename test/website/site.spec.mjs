/** The website, as it is built and with its headers. */
import { answer, buildWebsite } from '../../scripts/website.mjs';
import { test as base, expect } from '@playwright/test';

const SITE = 'http://imgmap.test/imagemap/', PHOTO = 'https://photos.test/office.svg';
const svg = (width, height) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="50%" height="50%"/></svg>`;
const FILE = { name: 'plan.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg(600, 400)) };

const test = base.extend({
	files: [async ({}, use) => { await use(await buildWebsite()); }, { scope: 'worker' }],// eslint-disable-line no-empty-pattern
	/** The page, which must not break its own policy nor ask anybody else. */
	page: async ({ page, files }, use) => {
		const problems = [];
		page.on('pageerror', (error) => problems.push(error.message));
		page.on('console', (message) => { if (/content.security.policy/i.test(message.text())) { problems.push(message.text()); } });
		await page.route('**/*', (route) => {
			const url = new URL(route.request().url());
			if (url.protocol === 'blob:') { return route.continue(); }
			if (url.href === PHOTO) { return route.fulfill({ contentType: 'image/svg+xml', body: svg(500, 300) }); }
			if (url.pathname === '/large.svg') { return route.fulfill({ contentType: 'image/svg+xml', body: svg(1760, 1120) }); }
			if (url.hostname === 'photos.test') { return route.fulfill({ status: 404 }); }
			if (url.origin !== new URL(SITE).origin) { problems.push(`asked ${url}`); return route.abort(); }
			const { status, headers, body } = answer(files, url.pathname);
			return route.fulfill({ status, headers, body: Buffer.from(body) });
		});
		await use(page);
		expect(problems).toEqual([]);
	}
});

const open = async (page, address = SITE) => { await page.goto(address); await page.waitForSelector('html.ready'); };
const areas = (page) => page.locator('#editor .imgmap-area');
const picture = (page) => page.evaluate(() => { const { editor } = document.getElementById('editor'); return { ...editor.picture, width: editor.imageSize?.width }; });
/** What will be there after a reload. */
const saved = (page) => page.evaluate(() => new Promise((resolve) => {
	indexedDB.open('image-map-editor', 1).onsuccess = ({ target }) => {
		const request = target.result.transaction('last').objectStore('last').get('map');
		request.onsuccess = () => { target.result.close(); resolve(request.result ?? null); };
	};
}));

test('the example comes back after a reload, until another image is opened', async ({ page }) => {
	await open(page);
	await expect(page.getByRole('heading', { name: 'Make parts of an image clickable' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Open image' })).toHaveCount(1);
	await page.getByRole('button', { name: 'Try an example' }).click();
	await expect(areas(page)).toHaveCount(3);
	await expect(page.locator('#front')).toBeHidden();
	await page.keyboard.press('p');
	await expect(page.getByRole('radio', { name: 'Polygon' })).toBeChecked();
	expect(await picture(page)).toEqual({ src: 'floor-plan.svg', alt: 'Floor plan of a flat', width: 880 });

	await page.evaluate(() => {
		const { editor } = document.getElementById('editor');
		editor.updatePicture({ src: '/pics/plan.svg' });
		editor.removeArea(editor.areas[0].id);
	});
	await expect.poll(async () => { const map = await saved(page); return [map?.src, map?.value.match(/<area/g).length]; }).toEqual(['/pics/plan.svg', 2]);
	await page.reload();
	await expect(page.getByText('Your last map is back.')).toBeVisible();
	await expect(areas(page)).toHaveCount(2);
	expect(await picture(page)).toEqual({ src: '/pics/plan.svg', alt: 'Floor plan of a flat', width: 880 });
	expect(await page.evaluate(() => document.getElementById('editor').editor.canUndo)).toBe(false);

	// the ways to start again, and back
	const another = page.getByRole('button', { name: 'Open image' }).first(), address = page.getByLabel('or from the web');
	await another.click();
	await expect(page.getByRole('button', { name: 'Already have a map? Import it' })).toBeHidden();
	await address.press('Escape');
	await expect(address).toBeHidden();
	await expect(another).toBeFocused();
	await another.click();
	const question = page.getByRole('dialog', { name: 'Keep the areas?' }), remove = page.getByRole('button', { name: 'Remove areas' });
	await address.fill(PHOTO);
	await address.press('Enter');
	await question.getByRole('button', { name: 'Cancel' }).click();
	await expect(question).toBeHidden();
	await expect(areas(page)).toHaveCount(2);
	// the map stays if the image is missing
	await address.fill('https://photos.test/missing.jpg');
	await address.press('Enter');
	await remove.click();
	await expect(page.getByText('cannot be loaded from this address')).toBeVisible();
	await expect(areas(page)).toHaveCount(2);
	await address.fill(PHOTO);
	await address.press('Enter');
	await remove.click();
	await expect(areas(page)).toHaveCount(0);
	expect(await picture(page)).toEqual({ src: PHOTO, alt: '', width: 500 });
	await expect(address).toBeHidden();
	await expect.poll(async () => (await saved(page))?.value).toBe('');
});

const MAP = '<img src="/pics/a.svg" alt="Pic" usemap="#mine"><map name="mine"><area shape="rect" coords="1,2,100,90" href="/x" alt="X"></map>';
const value = (page) => page.evaluate(() => document.getElementById('editor').value);

test('a map that was imported first is for the image from the web, and the example asks before', async ({ page }) => {
	await open(page);
	await page.getByRole('button', { name: 'Already have a map? Import it' }).click();
	await page.locator('#editor .code').fill(MAP);
	await page.locator('#editor .code').blur();
	await page.getByRole('button', { name: 'Try an example' }).click();
	const question = page.getByRole('dialog', { name: 'Replace your map?' });
	await expect(question.getByRole('button', { name: 'Keep areas' })).toBeHidden();
	await question.getByRole('button', { name: 'Cancel' }).click();
	await page.getByLabel('or from the web').fill(PHOTO);
	await page.getByRole('button', { name: 'Open', exact: true }).click();
	await expect(areas(page)).toHaveCount(1);
	expect(await value(page)).toContain('name="mine"');
	expect(await picture(page)).toEqual({ src: '/pics/a.svg', alt: 'Pic', width: 500 });
	await expect.poll(async () => (await saved(page))?.value).toContain('/x');
});

test('an image from the web can keep the areas, and ends the test of the links', async ({ page }) => {
	await open(page);
	await page.getByRole('button', { name: 'Try an example' }).click();
	await expect(areas(page)).toHaveCount(3);
	const address = page.getByLabel('or from the web'), another = page.getByRole('button', { name: 'Open image' }).first();
	await page.keyboard.press('t');
	await another.click();
	await address.fill('https://photos.test/large.svg');
	await address.press('Enter');
	await page.getByRole('button', { name: 'Keep areas' }).click();
	await expect.poll(async () => (await picture(page)).width).toBe(1760);
	expect(await value(page)).toContain('coords="100,80,760,560"');// twice as large
	await expect(page.getByRole('radio', { name: 'Edit' })).toBeChecked();
	await expect(page.getByRole('radio', { name: 'Rectangle' })).toBeEnabled();
});

test('the settings close with Escape or when they are left, and their keys are not for the editor', async ({ page }) => {
	await open(page);
	await page.getByRole('button', { name: 'Try an example' }).click();
	await page.locator('#editor .list li').first().click();
	const cog = page.locator('#settings summary'), menu = page.locator('#settings .themes'), chosen = page.locator('#editor .list [aria-selected=true]');
	await cog.click();
	await page.keyboard.press('r');
	await page.keyboard.press('Escape');
	await expect(menu).toBeHidden();
	await expect(chosen).toHaveCount(1);
	await expect(page.getByRole('radio', { name: 'Select' })).toBeChecked();
	await cog.click();
	await page.getByRole('button', { name: 'Help' }).focus();
	await expect(menu).toBeHidden();
});

test('a file from the computer is kept with its image', async ({ page }) => {
	await open(page);
	await page.locator('#editor input[accept="image/*"]').setInputFiles(FILE);
	await expect(page.locator('html.working')).toBeAttached();
	await expect.poll(async () => (await saved(page))?.src).toBe('plan.svg');
	await page.reload();
	await expect(page.getByText('Your last map is back.')).toBeVisible();
	expect(await picture(page)).toEqual({ src: 'plan.svg', alt: '', width: 600 });
});

test('opens an image by its address, and says if there is none', async ({ page }) => {
	await open(page);
	const address = page.getByLabel('or from the web'), button = page.getByRole('button', { name: 'Open', exact: true });
	await address.fill('https://photos.test/missing.jpg');
	await button.click();
	await expect(page.getByText('cannot be loaded from this address')).toBeVisible();
	await expect(address).toHaveAttribute('aria-invalid', 'true');
	await expect(page.locator('#editor .message')).toBeEmpty();// said once
	await address.fill(PHOTO);
	await button.click();
	await expect(page.locator('html.working')).toBeAttached();
	await expect.poll(async () => (await saved(page))?.src).toBe(PHOTO);
	await page.reload();
	await expect(page.getByText('Your last map is back.')).toBeVisible();
	expect(await picture(page)).toEqual({ src: PHOTO, alt: '', width: 500 });
});

test('an image that is dropped next to the editor is opened', async ({ page }) => {
	await open(page);
	await page.evaluate((text) => {
		const dataTransfer = new DataTransfer();
		dataTransfer.items.add(new File([text], 'dropped.svg', { type: 'image/svg+xml' }));
		document.getElementById('front').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
	}, svg(300, 200));
	await expect.poll(async () => (await picture(page)).width).toBe(300);
});

test('the help has a menu that follows the text', async ({ page }) => {
	await open(page);
	await page.getByRole('button', { name: 'Help' }).click();
	const help = page.getByRole('dialog', { name: 'Help' }), current = help.locator('[aria-current]');
	await expect(current).toHaveText('Quick start');
	const links = help.locator('#topics a');
	for (const name of await links.allTextContents()) {
		await links.filter({ hasText: name }).click();
		await expect(current).toHaveText(name);
		await expect(help.getByRole('heading', { name, exact: true })).toBeInViewport();
	}
	expect(new URL(page.url()).hash).toBe('');
	await page.getByRole('button', { name: 'Close' }).click();
	await expect(help).toBeHidden();
});

test('works at the address without a slash, on phones, and in German', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 640 });
	await open(page, `${SITE.slice(0, -1)}?lang=de`);
	await expect(page.locator('#editor').getByRole('button', { name: 'Bild öffnen' }).first()).toBeVisible();
	const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
	expect(await overflow()).toBeLessThanOrEqual(0);
	await page.getByRole('button', { name: 'Beispiel ausprobieren' }).click();
	await expect(areas(page)).toHaveCount(3);
	expect(await overflow()).toBeLessThanOrEqual(0);
});

for (const [languages, address, name] of [
	[['ko-KR', 'en'], SITE, '이미지 열기'],
	[['nl', 'fr-CA', 'en'], SITE, 'Ouvrir une image'],
	[['en-GB', 'de'], SITE, 'Open image'],
	[['nl'], SITE, 'Open image'],
	[['ko-KR'], `${SITE}?lang=hu`, 'Kép megnyitása']
]) {
	test(`the language for ${languages}${address.slice(SITE.length)}`, async ({ page }) => {
		await page.addInitScript((languages) => Object.defineProperty(Navigator.prototype, 'languages', { get: () => languages }), languages);
		await open(page, address);
		await expect(page.locator('#editor').getByRole('button', { name, exact: true }).first()).toBeVisible();
	});
}

test('light, dark or like the device, and remembered', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await open(page);
	const isDark = () => page.evaluate(() => [document.body, document.getElementById('editor').shadowRoot.querySelector('.ui')]
		.map((part) => getComputedStyle(part).backgroundColor === 'rgb(28, 30, 34)'));
	const cog = page.locator('#settings summary'), choose = (name) => page.getByRole('radio', { name }).click();
	expect(await isDark()).toEqual([false, false]);
	await cog.click();
	await choose('Dark');
	expect(await isDark()).toEqual([true, true]);
	await page.reload();
	await page.waitForSelector('html.ready');
	expect(await isDark()).toEqual([true, true]);
	await cog.click();
	await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
	await choose('Like the device');
	expect(await isDark()).toEqual([false, false]);
	await page.emulateMedia({ colorScheme: 'dark' });
	expect(await isDark()).toEqual([true, true]);
	await choose('Light');
	expect(await isDark()).toEqual([false, false]);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('radio', { name: 'Light' })).toBeHidden();
	await expect(cog).toBeFocused();
});

test('one row at the top has everything, at any width', async ({ page }) => {
	await open(page);
	await page.getByRole('button', { name: 'Try an example' }).click();
	await expect(areas(page)).toHaveCount(3);
	await expect(page.locator('#editor .empty')).toBeHidden();// it fades out
	for (const [width, height] of [[1280, 720], [1100, 720], [960, 600], [844, 390], [560, 700], [390, 844], [320, 640]]) {
		await page.setViewportSize({ width, height });
		for (const part of [page.getByRole('button', { name: 'Open image' }), page.getByRole('radio', { name: 'Polygon' }), page.getByRole('button', { name: 'Help' }), page.locator('#settings summary')]) {
			await expect(part).toBeInViewport({ ratio: 1 });
			expect((await part.boundingBox()).y).toBeLessThan(52);
		}
		await expect(page.getByRole('radio', { name: 'Test links' })).toBeInViewport({ ratio: 1 });
	}
});
