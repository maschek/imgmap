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
