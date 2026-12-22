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

/**
 *	Stands in for upload.php, as there is no PHP here: the same markup, and the
 *	same url for every upload of a session. The n-th upload "stores" sample n+1.
 */
async function fakeUploader(page, answer) {
	let uploads = 0;
	await page.route('**/example1_files/upload.php', (route) => {
		const html = (body) => route.fulfill({ contentType: 'text/html', body: `<html><body>${body}</body></html>` });
		if (route.request().method() !== 'POST') {
			return html(`<form accept="image/*" enctype="multipart/form-data" method="post">
				<input type="file" name="file_src" size="13"/>
				<input type="submit" name="btn_add" value="Upload" />
				</form>`);
		}
		uploads++;
		return html(answer || `Uploaded <span id='src' rel='example1_files/temp/sessionid'>photo.jpg</span>
			- <a href='javascript:history.go(-1)'>upload another</a>`);
	});
	await page.route('**/example1_files/temp/sessionid*', (route) =>
		route.fulfill({ path: `examples/${SAMPLE(uploads + 1)}` }));
}

async function upload(page) {
	const frame = page.frameLocator('#iframe_uploader');
	await frame.locator('input[type=file]').setInputFiles(`examples/${SAMPLE(2)}`);
	await frame.locator('input[type=submit]').click();
}

const picWidth = (page) => page.evaluate(() => window.myimgmap.pic && window.myimgmap.pic.width);

test('an uploaded image is used without further clicks', async ({ page }) => {
	await fakeUploader(page);
	await page.goto(EXAMPLE);
	expect(await picWidth(page)).toBeFalsy();
	await upload(page);
	await expect.poll(() => picWidth(page)).toBe(380);
	await expect(page.locator('#pic_container > img')).toHaveAttribute('src', /temp\/sessionid\?\d+$/);
	await expect(page.locator('.img_area')).toHaveCount(1);
});

test('a failed upload leaves the current image alone', async ({ page }) => {
	await fakeUploader(page, 'File too big (limit: 2M). <a href=\'javascript:history.go(-1)\'>Try again</a>');
	await page.goto(EXAMPLE);
	await guiLoad(page, SAMPLE(1));
	await upload(page);
	await expect(page.frameLocator('#iframe_uploader').locator('body')).toContainText('File too big');
	await expect(page.locator('#pic_container > img')).toHaveAttribute('src', /sample1\.jpg/);
});

test('a second upload replaces the first image, its areas and the zoom', async ({ page }) => {
	await fakeUploader(page);
	await page.goto(EXAMPLE);
	await upload(page);
	await expect.poll(() => picWidth(page)).toBe(380);
	await page.evaluate(() => window.myimgmap.setMapHTML('<map name="m"><area shape="rect" coords="10,10,90,90"></map>'));
	await page.selectOption('#dd_zoom', '2');
	expect(await picWidth(page)).toBe(760);

	// "upload another" goes back in history, which in Firefox does not get along
	// with request interception, so open the form directly
	await page.frame('uploader').goto(`${ORIGIN}/examples/example1_files/upload.php`);
	await upload(page);
	await expect.poll(() => picWidth(page)).toBe(530);
	await expect(page.locator('#pic_container > img')).toHaveCount(1);
	await expect(page.locator('#pic_container canvas')).toHaveCount(0);
	await expect(page.locator('#dd_zoom')).toHaveValue('1');
	await page.selectOption('#dd_zoom', '2');
	expect(await picWidth(page)).toBe(1060);
});

test('loadImage drops the size forced on the previous image', async ({ editor, page }) => {
	await editor.call('loadImage', IMAGE, 350, 198);
	await editor.call('loadImage', '/examples/example_files/sample2.jpg');
	// poll: in Firefox decode() may still resolve with the previous image
	await expect.poll(() => page.evaluate(() => [window.editor.pic.width, window.editor.pic.height])).toEqual([380, 562]);
});

test('loadImage leaves preview mode, so that the old areas go away', async ({ editor, page }) => {
	await editor.setMap('<area shape="rect" coords="10,10,110,110">');
	await editor.call('togglePreview');
	await editor.call('loadImage', IMAGE);
	expect(await editor.get('viewmode')).toBe(0);
	expect(await editor.areas()).toEqual([]);
	await expect(page.locator('#pic_container canvas')).toHaveCount(0);
	await expect(page.locator('#pic_container > img')).not.toHaveAttribute('usemap');
});

test('loading an image in the GUI leaves preview mode', async ({ page }) => {
	await page.goto(EXAMPLE);
	await guiLoad(page, SAMPLE(1));
	await page.evaluate(() => window.myimgmap.setMapHTML('<map name="m"><area shape="rect" coords="10,10,90,90"></map>'));
	await page.click('#i_preview');
	await guiLoad(page, SAMPLE(2));
	await expect(page.locator('#pic_container canvas')).toHaveCount(0);
	await expect(page.locator('.img_area')).toHaveCount(1);
	await expect(page.locator('.img_area .img_coords')).toHaveValue('');
	await expect(page.locator('#dd_zoom')).toBeEnabled();
});

test('loading an image while drawing abandons the drawing', async ({ editor, page }) => {
	await editor.set('nextShape', 'poly');
	await editor.click(200, 100);
	await editor.click(250, 100);
	await editor.call('loadImage', IMAGE);
	await page.evaluate(() => window.editor.pic.decode());
	expect(await editor.get('is_drawing')).toBe(0);
	await editor.set('nextShape', 'rect');
	await editor.click(20, 20);
	await editor.move(50, 50);
	await editor.click(80, 60);
	expect(await editor.areas()).toHaveLength(1);
});

test('zooming before the image has arrived is applied once it has', async ({ page }) => {
	let arrive;
	const wait = new Promise((resolve) => { arrive = resolve; });
	await page.route('**/sample2.jpg*', async (route) => {
		await wait;
		await route.fallback();
	});
	await page.goto(EXAMPLE);
	await page.evaluate((url) => window.gui_loadImage(url), SAMPLE(2));
	await page.selectOption('#dd_zoom', '2');
	arrive();
	await expect.poll(() => picWidth(page)).toBe(760);
	await page.selectOption('#dd_zoom', '1');
	expect(await picWidth(page)).toBe(380);
});
