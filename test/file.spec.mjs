/**
 *	Opening an image from the user's computer in example 1.
 */
import { readFileSync } from 'node:fs';
import { test, expect, ORIGIN } from './helpers.mjs';

const EXAMPLE = `${ORIGIN}/examples/example1.html`;
const KEY = 'imgmap_example1';
const MAP = '<map name="m" id="m"><area shape="rect" coords="10,10,90,90" href="/a" alt="A"></map>';

/** A file with the given name and the content of a sample image. */
const photo = (name, sample = 2) => ({
	name, mimeType: 'image/jpeg', buffer: readFileSync(`examples/example_files/sample${sample}.jpg`)
});

const choose = (page, file) => page.locator('#source_file').setInputFiles(file);
const picWidth = (page) => page.evaluate(() => window.myimgmap.pic && window.myimgmap.pic.width);
const coords = (page) => page.evaluate(() => window.gui_getState().areas.map((a) => a.coords));
const saved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
const setMap = (page) => page.evaluate((map) => window.myimgmap.setMapHTML(map), MAP);

async function open(page) {
	await page.goto(EXAMPLE);
	await page.waitForFunction(() => window.myimgmap && window.myimgmap.isLoaded);
}

/** Leaves saved work on a file behind, and comes back to the page. */
async function comeBack(page, name = 'photo.jpg') {
	await open(page);
	await choose(page, photo(name));
	await expect.poll(() => picWidth(page)).toBe(380);
	await setMap(page);
	await expect.poll(async () => (await saved(page))?.areas.length).toBe(1);
	await page.reload();
	await page.waitForFunction(() => window.myimgmap && window.myimgmap.isLoaded);
}

test('a chosen file is used without further clicks', async ({ page }) => {
	await open(page);
	await choose(page, photo('photo.jpg'));
	await expect.poll(() => picWidth(page)).toBe(380);
	await expect(page.locator('#pic_container > img')).toHaveAttribute('src', /^blob:/);
	await expect(page.locator('.img_area')).toHaveCount(1);
});

test('another file replaces the first one and its areas, undo brings them back', async ({ page }) => {
	await open(page);
	await choose(page, photo('photo.jpg'));
	await expect.poll(() => picWidth(page)).toBe(380);
	await setMap(page);
	await choose(page, photo('other.jpg', 3));
	await expect.poll(() => picWidth(page)).toBe(530);
	expect(await coords(page)).toEqual([]);
	await page.click('#b_undo');
	await expect.poll(() => picWidth(page)).toBe(380);
	await expect.poll(() => coords(page)).toEqual(['10,10,90,90']);
	expect(await page.evaluate(() => window.gui_getImageUrl())).toBe('photo.jpg');
});

test('a file that is not an image leaves the current work alone, and its name is shown as text', async ({ page }) => {
	await open(page);
	await choose(page, photo('photo.jpg'));
	await expect.poll(() => picWidth(page)).toBe(380);
	await setMap(page);
	const name = '<img src=x onerror=alert(1)>.jpg';
	await choose(page, { name, mimeType: 'image/jpeg', buffer: Buffer.from('not an image') });
	await expect(page.locator('#status_container')).toContainText(name);
	await expect(page.locator('#status_container img')).toHaveCount(0);
	expect(await picWidth(page)).toBe(380);
	expect(await coords(page)).toEqual(['10,10,90,90']);
});

test('the output has the file name instead of the local url', async ({ page }) => {
	await open(page);
	await choose(page, photo('photo 1.jpg'));
	await expect.poll(() => picWidth(page)).toBe(380);
	await setMap(page);
	expect(await page.evaluate(() => window.output_wiki())).toContain('Image:photo 1.jpg|');
	expect(await page.evaluate(() => window.output_aspnet())).toContain('ImageUrl="photo 1.jpg"');
});

test('loading a sample clears the file name', async ({ page }) => {
	await open(page);
	await choose(page, photo('photo.jpg'));
	await expect.poll(() => picWidth(page)).toBe(380);
	await page.evaluate(() => window.gui_loadImage('example_files/sample3.jpg'));
	await expect.poll(() => picWidth(page)).toBe(530);
	await expect(page.locator('#source_file')).toHaveValue('');
	expect(await page.evaluate(() => window.output_wiki())).toContain('sample3.jpg|');
});

test.describe('after a reload', () => {
	test('choosing the file again brings back its areas', async ({ page }) => {
		await comeBack(page, '<b>photo</b>.jpg');
		const notice = page.locator('#restore_notice');
		await expect(notice).toContainText('choose its image again: <b>photo</b>.jpg');
		await expect(page.locator('#restore_text')).toBeHidden();
		await expect(page.locator('#pic_container > img')).toHaveCount(0);
		await choose(page, photo('<b>photo</b>.jpg'));
		await expect.poll(() => coords(page)).toEqual(['10,10,90,90']);
		expect(await picWidth(page)).toBe(380);
		await expect(page.locator('#restore_text')).toBeVisible();
		await expect(page.locator('#restore_file')).toBeHidden();
		// and it is saved again
		await page.reload();
		await expect(page.locator('#restore_file')).toBeVisible();
	});

	test('the saved work is kept until there is something new to save', async ({ page }) => {
		await comeBack(page);
		await choose(page, photo('other.jpg', 3));
		await expect.poll(() => picWidth(page)).toBe(530);
		expect(await coords(page)).toEqual([]);
		await page.evaluate(() => window.gui_save());
		expect((await saved(page)).file).toBe('photo.jpg');

		await setMap(page);
		await expect.poll(async () => (await saved(page)).file).toBe('other.jpg');
		await expect(page.locator('#restore_notice')).toBeHidden();
		// too late for the old one
		await choose(page, photo('photo.jpg'));
		await expect.poll(() => picWidth(page)).toBe(380);
		expect(await coords(page)).toEqual([]);
	});
});
