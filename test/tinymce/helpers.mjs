/** An editor with the plugin. Coordinates are those of the image. */
import { test as base, expect, IMAGE, ORIGIN } from '../helpers.mjs';

export { expect, IMAGE };

export const AREAS = '<area shape="rect" coords="10,20,110,120" href="/one" alt="One" rel="nofollow"><area shape="circle" coords="300,200,50" href="two.html" alt="Two"><area shape="default" href="/rest" alt="Rest">';
export const PLAIN = `<p>Before</p><p><img src="${IMAGE}" alt="x" width="700" height="396"></p><p>After</p>`;
export const MAPPED = `<p>Before</p><p><img src="${IMAGE}" alt="x" width="700" height="396" usemap="#m"><map name="m" id="m">${AREAS}</map></p><p>After</p>`;

export class Tiny {
	constructor(page) {
		this.page = page;
		this.content = page.frameLocator('iframe.tox-edit-area__iframe');
		this.button = page.getByRole('button', { name: /image map|imagemap bearbeiten/i });
		this.dialog = page.getByRole('dialog', { name: /^image ?map$/i });
		this.tag = this.dialog.locator('imgmap-editor');
	}

	/** @param {string} html @param {{ build?: string, options?: object, strings?: object }} [settings] */
	async open(html, { build = 'tinymce', options = {}, strings } = {}) {
		const name = build === 'hugerte' ? build : 'tinymce';
		await this.page.goto(`${ORIGIN}/test/fixtures/tinymce.html`);
		await this.page.addScriptTag({ url: `/node_modules/${build}/${name}.js` });
		await this.page.evaluate(async ({ name, options, strings, html }) => {
			const { imgmap } = await import('/src/tinymce/index.js'), manager = window[name];
			manager.PluginManager.add('imgmap', imgmap);
			if (strings) { manager.addI18n(options.language, strings); }
			[window.tiny] = await manager.init({
				selector: '#content', license_key: 'gpl', promotion: false, height: 560, plugins: 'imgmap image code',
				toolbar: 'undo | image imgmap', contextmenu: 'imgmap', ...options
			});
			window.tiny.setContent(html);
			window.tiny.undoManager.clear();
			window.tiny.undoManager.add();
		}, { name, options, strings, html });
	}

	image(n = 0) { return (this.page.locator('iframe.tox-edit-area__iframe')).contentFrame().locator('img').nth(n); }
	html() { return this.page.evaluate(() => window.tiny.getContent()); }

	/** Selects the image with a click and opens the dialog. */
	async edit({ n = 0, position = { x: 500, y: 60 } } = {}) {
		await this.image(n).click({ position });
		await this.button.click();
		await this.ready();
	}
	ready() { return expect.poll(() => this.tag.evaluate(({ editor }) => editor?.imageSize ?? null)).not.toBeNull(); }
	save() { return this.dialog.getByRole('button', { name: /^(save|speichern)$/i }).click(); }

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

export const test = base.extend({ tiny: async ({ page }, use) => { await page.setViewportSize({ width: 1280, height: 900 }); await use(new Tiny(page)); } });
