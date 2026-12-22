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
