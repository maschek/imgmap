/** An editor with the plugin. Coordinates are those of the image. */
import { test as base, expect, IMAGE, ORIGIN } from '../helpers.mjs';

export { expect, IMAGE };

export const AREAS = '<area shape="rect" coords="10,20,110,120" href="/one" alt="One" rel="nofollow"><area shape="circle" coords="300,200,50" href="two.html" alt="Two"><area shape="default" href="/rest" alt="Rest">';
export const MAP = `<map name="m" id="m">${AREAS}</map>`;
export const img = (attributes = '') => `<img src="${IMAGE}" alt="x" width="700" height="396"${attributes && ` ${attributes}`}>`;
export const PLAIN = `<p>Before</p><figure class="image">${img()}</figure><p>After</p>`;
export const MAPPED = `<p>Before</p><figure class="image">${img('usemap="#m"')}${MAP}</figure><p>After</p>`;

export class Ck {
	constructor(page) {
		this.page = page;
		this.button = page.locator('.ck-toolbar').first().getByRole('button', { name: /edit image map|imagemap bearbeiten/i });
		this.dialog = page.getByRole('dialog', { name: /^image ?map$/i });
		this.tag = this.dialog.locator('imgmap-editor');
	}

	/** @param {string} html @param {{ plugins?: string[], config?: object }} [settings] */
	async open(html, { plugins = [], config = {} } = {}) {
		await this.page.goto(`${ORIGIN}/test/fixtures/ckeditor5.html`);
		await this.page.evaluate(async ({ plugins, config, html }) => {
			const ck = await import('ckeditor5'), { ImageMap } = await import('/src/ckeditor5/index.js');
			const names = ['Essentials', 'Paragraph', 'Image', 'ImageCaption', 'ImageStyle', 'ImageToolbar', 'ImageResize', 'Link', 'LinkImage', 'PictureEditing', ...plugins];
			window.ck = await ck.ClassicEditor.create(document.querySelector('#content'), {
				licenseKey: 'GPL', plugins: [...names.map((name) => ck[name]), ImageMap], toolbar: ['undo', 'redo', 'imageMap'],
				image: { toolbar: ['imageMap'] }, ...config
			});
			window.ck.setData(html);
		}, { plugins, config, html });
	}

	image(n = 0) { return this.page.locator('.ck-editor__editable img').nth(n); }
	html() { return this.page.evaluate(() => window.ck.getData()); }

	/** Selects the image with a click and opens the dialog. */
	async edit({ n = 0, position = { x: 300, y: 60 } } = {}) {
		await this.image(n).click({ position });
		await this.button.click();
		await this.ready();
	}
	ready() { return expect.poll(() => this.tag.evaluate(({ editor }) => editor?.imageSize ?? null)).not.toBeNull(); }
	async save() {
		await this.dialog.getByRole('button', { name: /^(save|speichern)$/i }).click();
		await expect(this.dialog).toHaveCount(0);
	}
	add() { return this.tag.evaluate(({ editor }) => { editor.addArea({ shape: 'rect', coords: [400, 20, 500, 90] }); }); }

	async drag(x1, y1, x2, y2) {
		const at = (x, y) => this.tag.locator('.imgmap-overlay').evaluate((overlay, [x, y]) => {
			const box = overlay.getBoundingClientRect(), scale = box.width / overlay.viewBox.baseVal.width;
			return [box.left + x * scale, box.top + y * scale];
		}, [x, y]);
		const [from, to] = [await at(x1, y1), await at(x2, y2)];
		await this.page.mouse.move(...from);
		await this.page.mouse.down();
		await this.page.mouse.move(...to, { steps: 3 });
		await this.page.mouse.up();
	}

	/** The images with their maps, so that tests do not depend on formatting. */
	async maps() {
		return this.page.evaluate((html) => {
			const page = new DOMParser().parseFromString(html, 'text/html');
			return [...page.images].map((image) => {
				const name = image.getAttribute('usemap')?.slice(1) ?? null;
				const map = [...page.querySelectorAll('map')].find((one) => one.name === name);
				return { name, areas: map ? [...map.areas].map((area) => Object.fromEntries([...area.attributes].map((a) => [a.name, a.value]))) : null };
			});
		}, await this.html());
	}
}

export const test = base.extend({ ck: async ({ page }, use) => { await page.setViewportSize({ width: 1280, height: 900 }); await use(new Ck(page)); } });
