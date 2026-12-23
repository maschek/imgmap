/** A page with `<imgmap-editor>`, used like a person does. Coordinates are those of the image, at any zoom. */
import { test as base, expect, IMAGE, ORIGIN } from '../helpers.mjs';

export { expect, IMAGE, ORIGIN };

export const MAP = '<map name="m"><area shape="rect" coords="20,20,160,130" href="/feather" alt="Feather"><area shape="circle" coords="400,90,50" href="/compass" alt="Compass"></map>';

/** @param {string} text */
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** The tag in HTML. */
export const tag = (value = '', attributes = '') => `<imgmap-editor id="a" name="map" src="${IMAGE}" value="${escape(value)}" ${attributes}></imgmap-editor>`;

export class Ui {
	constructor(page) { this.page = page; this.host = page.locator('#a'); }

	/** @param {string} body @param {boolean} [define]  Whether to load the script. */
	async open(body, define = true) {
		await this.page.goto(`${ORIGIN}/test/fixtures/ui.html`);
		await this.page.evaluate((html) => {
			window.log = [];
			for (const type of ['change', 'load', 'error', 'input']) {
				document.addEventListener(type, (event) => { if (event.target.id === 'a') { window.log.push(type); } }, type !== 'input');// load and error do not bubble
			}
			document.body.innerHTML = html;
		}, body);
		if (define) { await this.define(); await this.ready(); }
	}

	define() { return this.page.addScriptTag({ type: 'module', url: '/src/ui/index.js' }); }
	ready() { return this.page.waitForFunction(() => window.log.includes('load')); }
	log() { return this.page.evaluate(() => window.log.splice(0)); }
	get(property) { return this.page.evaluate((p) => document.getElementById('a')[p], property); }
	set(properties) { return this.page.evaluate((p) => { Object.assign(document.getElementById('a'), p); }, properties); }
	coords() { return this.page.evaluate(() => document.getElementById('a').editor.areas.map(({ coords }) => coords.join())); }
	button(name) { return this.host.getByRole('button', { name, exact: true }); }
	choose(name) { return this.host.getByRole('radio', { name, exact: true }).click(); }
	field(name) { return this.host.getByLabel(name, { exact: true }); }
	row(n) { return this.host.locator('.list li').nth(n - 1); }

	async at(x, y) {
		return this.host.locator('.imgmap-overlay').evaluate((overlay, [x, y]) => {
			const box = overlay.getBoundingClientRect(), scale = box.width / overlay.viewBox.baseVal.width;
			return [box.left + x * scale, box.top + y * scale];
		}, [x, y]);
	}
	async click(x, y) { await this.page.mouse.click(...await this.at(x, y)); }
	async drag(x1, y1, x2, y2) {
		const [from, to] = [await this.at(x1, y1), await this.at(x2, y2)];
		await this.page.mouse.move(...from);
		await this.page.mouse.down();
		await this.page.mouse.move(...to, { steps: 3 });
		await this.page.mouse.up();
	}
}

export const test = base.extend({ ui: async ({ page }, use) => { await page.setViewportSize({ width: 1280, height: 720 }); await use(new Ui(page)); } });
