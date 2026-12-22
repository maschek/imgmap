/**
 *	The example GUI: examples/example1.html with default_interface.js.
 */
import { test as base, expect, Editor, ORIGIN } from './helpers.mjs';

const GUI = `${ORIGIN}/examples/example1.html`;
const SAMPLE = 'example_files/sample1.jpg';// 700x396

const test = base.extend({
	page: async ({ page }, use) => {
		// there is no php to run the uploader
		await page.route('**/upload.php', (route) => route.fulfill({ contentType: 'text/html', body: '' }));
		await use(page);
	},

	/** The GUI with sample1.jpg loaded. */
	gui: async ({ page }, use) => {
		const gui = new Gui(page);
		await gui.open();
		await gui.loadImage(SAMPLE);
		await use(gui);
	}
});

class Gui extends Editor {
	async open() {
		await this.page.goto(GUI);
		await this.ready();
	}

	/** Lets the Editor helpers work on the instance of the GUI. */
	async ready() {
		await this.page.waitForFunction(() => window.myimgmap && window.myimgmap.isLoaded);
		await this.page.evaluate(() => { window.editor = window.myimgmap; });
	}

	async loadImage(src) {
		await this.page.evaluate(async (s) => {
			window.gui_loadImage(s);
			await window.myimgmap.pic.decode();
		}, src);
	}

	/** A form field in the row of an area. */
	field(id, name) { return this.page.locator(`#img_area_${id} [name=img_${name}]`); }

	async fill(id, name, value) {
		await this.field(id, name).fill(value);
		await this.field(id, name).blur();
	}

	/** Draws a rectangle: click at one corner, click at the other. */
	async rect([x1, y1], [x2, y2]) {
		await this.click(x1, y1);
		await this.move(x2, y2);
		await this.click(x2, y2);
	}

	html() { return this.page.locator('#html_container').inputValue(); }
}

test.describe('title field', () => {
	test('sets the title of an area', async ({ gui }) => {
		await gui.rect([20, 20], [80, 80]);
		await gui.fill(0, 'title', 'Tip');
		expect(await gui.areas()).toMatchObject([{ alt: '', title: 'Tip' }]);
		expect(await gui.html()).toContain('title="Tip"');
	});

	test('shows the title of an imported map', async ({ gui }) => {
		await gui.setMap('<area shape="rect" coords="1,2,3,4" href="/x" alt="A" title="T" target="_top">');
		await expect(gui.field(0, 'title')).toHaveValue('T');
		await expect(gui.field(0, 'href')).toHaveValue('/x');
		await expect(gui.field(0, 'alt')).toHaveValue('A');
		await expect(gui.field(0, 'target')).toHaveValue('_top');
	});

	test('follows alt until it is edited', async ({ gui }) => {
		await gui.rect([20, 20], [80, 80]);
		await gui.fill(0, 'alt', 'One');
		await expect(gui.field(0, 'title')).toHaveValue('One');
		await gui.fill(0, 'alt', 'Two');
		expect(await gui.html()).toContain('alt="Two" title="Two"');
		await gui.fill(0, 'title', 'Tip');
		await gui.fill(0, 'alt', 'Three');
		expect(await gui.areas()).toMatchObject([{ alt: 'Three', title: 'Tip' }]);
	});

	test('stays empty once cleared', async ({ gui }) => {
		await gui.rect([20, 20], [80, 80]);
		await gui.fill(0, 'alt', 'One');
		await gui.fill(0, 'title', '');
		await gui.fill(0, 'alt', 'Two');
		await gui.drag([50, 50], [90, 90]);
		await expect(gui.field(0, 'title')).toHaveValue('');
		expect(await gui.areas()).toMatchObject([{ alt: 'Two', title: '' }]);
	});

	test('is used in the CSS output', async ({ gui, page }) => {
		await gui.rect([20, 20], [80, 80]);
		await gui.fill(0, 'alt', 'One');
		await gui.fill(0, 'title', 'Tip');
		page.on('dialog', (dialog) => dialog.accept());
		await page.locator('#dd_output').selectOption('css');
		expect(await gui.html()).toContain('alt="One" title="Tip"');
	});
});

test.describe('scrolling', () => {
	// a small window, as with a zoomed browser: the rows are above the visible part
	test.use({ viewport: { width: 500, height: 260 } });

	const scrollY = (page) => page.evaluate(() => window.scrollY);

	test.beforeEach(async ({ gui, page }) => {
		await page.evaluate(() => window.scrollTo(0, 320));
		expect(await scrollY(page)).toBe(320);
		expect(await gui.areas()).toEqual([]);
	});

	test('the page stays put when a shape is finished', async ({ gui, page }) => {
		await gui.rect([20, 20], [80, 80]);
		expect(await gui.areas()).toHaveLength(1);
		expect(await scrollY(page)).toBe(320);
	});

	test('the page stays put when an area is selected, and delete still works', async ({ gui, page }) => {
		await gui.rect([20, 20], [80, 80]);
		await gui.click(50, 50);
		expect(await scrollY(page)).toBe(320);
		await page.keyboard.press('Delete');
		expect(await gui.areas()).toEqual([]);
		expect(await scrollY(page)).toBe(320);
	});

	test('delete works from the selector of a row', async ({ gui, page }) => {
		await gui.rect([20, 20], [80, 80]);
		await gui.rect([100, 20], [150, 80]);
		await page.locator('#img_active_0').click();
		await page.keyboard.press('Delete');
		expect(await gui.areas()).toMatchObject([{ id: 1 }]);
	});

	test('the list of areas scrolls to the selected row', async ({ gui, page }) => {
		for (let i = 0; i < 7; i++) { await gui.rect([10 + i * 30, 20], [30 + i * 30, 60]); }
		const visible = (id) => page.evaluate((i) => {
			const list = document.getElementById('form_container').getBoundingClientRect();
			const row = document.getElementById('img_area_' + i).getBoundingClientRect();
			return row.top >= list.top && row.bottom <= list.bottom;
		}, id);
		expect(await visible(7)).toBe(true);
		expect(await visible(0)).toBe(false);
		await gui.click(20, 40);
		expect(await visible(0)).toBe(true);
		expect(await scrollY(page)).toBe(320);
	});
});

test('links open in a new tab', async ({ gui, page }) => {
	page.on('dialog', (dialog) => dialog.accept());
	expect(await gui.areas()).toEqual([]);
	for (const output of ['css', 'wiki', 'imagemap']) {
		await page.locator('#dd_output').selectOption(output);
		const links = await page.locator('a[href^="http"]').evaluateAll((all) => all.map((a) => [a.target, a.rel]));
		expect(links, output).toEqual([['_blank', 'noopener'], ['_blank', 'noopener']]);
	}
});

test.describe('autosave', () => {
	const KEY = 'imgmap_example1';
	const saved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);
	const notice = (page) => page.locator('#restore_notice');

	async function reload(gui) {
		await gui.page.reload();
		await gui.ready();
	}

	test('the map survives a reload', async ({ gui, page }) => {
		await gui.rect([20, 20], [80, 80]);
		await gui.fill(0, 'href', '/a');
		await gui.fill(0, 'alt', 'say "hi"');
		await gui.fill(0, 'title', '');
		await gui.field(0, 'target').selectOption('_blank');
		await gui.field(1, 'shape').selectOption('bezier1');
		await gui.click(100, 100);
		await gui.click(200, 100);
		await page.keyboard.down('Shift');
		await gui.click(200, 200);
		await page.keyboard.up('Shift');
		const [areas, html] = [await gui.areas(), await gui.html()];
		expect(areas).toMatchObject([{ alt: 'say "hi"', title: '', target: '_blank' }, { shape: 'bezier1' }]);
		await expect(notice(page)).toBeHidden();

		await reload(gui);// at once: there was no pause to save in
		await expect(notice(page)).toBeVisible();
		await expect.poll(() => gui.areas()).toEqual(areas);
		expect(await gui.html()).toBe(html);
		await expect(gui.field(0, 'title')).toHaveValue('');

		// and is ready to go on
		await gui.rect([300, 20], [380, 80]);
		await reload(gui);
		await expect.poll(async () => (await gui.areas()).length).toBe(3);
	});

	test('the map survives leaving the page and a new tab', async ({ gui, page, context }) => {
		await gui.rect([20, 20], [80, 80]);
		const areas = await gui.areas();
		await page.goto(`${ORIGIN}/test/fixtures/editor.html`);
		await page.goBack();
		await gui.ready();
		await expect.poll(() => gui.areas()).toEqual(areas);
		expect((await saved(page)).image).toBe(SAMPLE);
		expect(await context.storageState()).toMatchObject({ origins: [{ localStorage: [{ name: KEY }] }] });

		await page.evaluate(() => sessionStorage.clear());// what a new tab would have
		await reload(gui);
		await expect.poll(() => gui.areas()).toEqual(areas);
	});

	test('a tab keeps its own map', async ({ gui, page }) => {
		await gui.rect([20, 20], [80, 80]);
		const areas = await gui.areas();
		await expect.poll(() => saved(page)).toMatchObject({ areas: [{ shape: 'rect' }] });
		await page.evaluate((key) => {// as saved by another tab
			const state = JSON.parse(localStorage.getItem(key));
			state.areas = [];
			localStorage.setItem(key, JSON.stringify(state));
		}, KEY);
		await reload(gui);
		await expect.poll(() => gui.areas()).toEqual(areas);
	});

	test('opening another image does not replace the saved map', async ({ gui, page }) => {
		await gui.rect([20, 20], [80, 80]);
		await gui.loadImage('example_files/sample2.jpg');
		await page.waitForTimeout(500);
		expect(await saved(page)).toMatchObject({ image: SAMPLE, areas: [{ shape: 'rect' }] });
		await gui.rect([30, 30], [90, 90]);
		await expect.poll(async () => (await saved(page)).image).toBe('example_files/sample2.jpg');
	});

	test('leaving before the image is back does not lose the saved map', async ({ gui, page }) => {
		await gui.rect([20, 20], [80, 80]);
		await expect.poll(() => saved(page)).toBeTruthy();
		await page.route('**/sample1.jpg*', () => {});// never answers
		await page.reload({ waitUntil: 'commit' });
		await expect(notice(page)).toBeVisible();
		await page.waitForTimeout(500);
		await page.goto(`${ORIGIN}/test/fixtures/editor.html`);
		expect((await saved(page)).areas).toHaveLength(1);
	});

	test('a missing image does not lose the areas', async ({ gui, page }) => {
		await gui.rect([20, 20], [80, 80]);
		await page.route('**/sample1.jpg*', (route) => route.fulfill({ status: 404 }));
		await reload(gui);
		await expect.poll(() => gui.coords()).toHaveLength(1);
		await expect(page.locator('#status_container')).toContainText('could not be loaded: example_files/sample1.jpg');
	});

	test('deleting all areas is saved too', async ({ gui, page }) => {
		await gui.rect([20, 20], [80, 80]);
		await expect.poll(() => saved(page)).toBeTruthy();
		await gui.call('removeAllAreas');
		await reload(gui);
		await expect(notice(page)).toBeHidden();
		expect(await gui.areas()).toEqual([]);
	});

	test('the saved map can be discarded', async ({ gui, page }) => {
		await gui.rect([20, 20], [80, 80]);
		await reload(gui);
		await expect.poll(() => gui.coords()).toHaveLength(1);

		page.once('dialog', (dialog) => dialog.dismiss());
		await notice(page).locator('a').click();
		expect(await gui.coords()).toHaveLength(1);

		page.once('dialog', (dialog) => dialog.accept());
		await Promise.all([page.waitForEvent('load'), notice(page).locator('a').click()]);
		await gui.ready();
		await expect(notice(page)).toBeHidden();
		await expect(page.locator('#pic_container > img')).toHaveCount(0);
		expect(await saved(page)).toBeNull();
	});

	const area = { shape: 'rect', coords: '1,2,3,4', href: '', alt: '', title: '', target: '' };
	const state = { image: SAMPLE, name: 'm', id: 'm', areas: [area] };
	for (const [name, value] of Object.entries({
		'broken JSON': '{"image":',
		'null': 'null',
		'no areas': JSON.stringify({ ...state, areas: 5 }),
		'an unknown shape': JSON.stringify({ ...state, areas: [{ ...area, shape: 'star' }] }),
		'missing coords': JSON.stringify({ ...state, areas: [{ ...area, coords: undefined }] })
	})) {
		test(`copes with ${name} in the storage`, async ({ page }) => {
			await page.goto(`${ORIGIN}/test/fixtures/editor.html`);
			await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, value]);
			const gui = new Gui(page);
			await gui.open();
			await expect(notice(page)).toBeHidden();
			await gui.loadImage(SAMPLE);
			await gui.rect([20, 20], [80, 80]);
			await expect.poll(() => saved(page).catch(() => null)).toMatchObject({ areas: [{ shape: 'rect' }] });
		});
	}

	test('works without storage', async ({ page }) => {
		await page.addInitScript(() => {
			for (const name of ['localStorage', 'sessionStorage']) {
				Object.defineProperty(window, name, { get() { throw new Error('denied'); } });
			}
		});
		const gui = new Gui(page);
		await gui.open();
		await gui.loadImage(SAMPLE);
		await gui.rect([20, 20], [80, 80]);
		await page.waitForTimeout(500);
		expect(await gui.areas()).toHaveLength(1);
	});
});

test('changing the output keeps bezier shapes and cleared titles', async ({ gui, page }) => {
	await gui.setMap('<area shape="poly" coords="10,10,90,20,60,80" alt="One">');
	await gui.fill(0, 'title', '');
	await gui.field(0, 'shape').selectOption('bezier1');
	await page.locator('#dd_output').selectOption('wiki');
	expect(await gui.areas()).toMatchObject([{ shape: 'bezier1', alt: 'One', title: '' }]);
	expect(await gui.html()).toContain('bezier1 10 10 90 20 60 80 [[|One]]');
});

test('event handlers survive changing the output and a reload', async ({ gui, page }) => {
	await gui.setMap('<area shape="rect" coords="10,10,60,60" onclick="go(&quot;x&quot;)">');
	await page.selectOption('#dd_output', 'wiki');
	await page.selectOption('#dd_output', 'imagemap');
	expect(await gui.html()).toContain('onclick="go(&quot;x&quot;)"');
	await page.reload();
	await gui.ready();
	await expect.poll(() => gui.html()).toContain('onclick="go(&quot;x&quot;)"');
});
