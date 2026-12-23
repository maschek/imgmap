/**
 *	Fixtures for the tests of the core. The specs in ported/ come from 2.x; those tagged @changed
 *	expect something else than they did there.
 */
import { test as base, expect, IMAGE, ORIGIN } from '../helpers.mjs';

export { expect, IMAGE, ORIGIN };

export class Editor {
	constructor(page) { this.page = page; }

	async openPage() {
		await this.page.goto(`${ORIGIN}/test/fixtures/core.html`);
		await this.page.waitForFunction(() => window.ImageMapEditor);
	}

	/** @param {{ label?: Function }} options  The function is sent as source, so it cannot use the test's variables. */
	async open({ label } = {}) {
		await this.openPage();
		await this.page.evaluate(async ([image, label]) => {
			window.events = [];
			window.editor = new window.ImageMapEditor(document.getElementById('pic_container'), label ? { label: (0, eval)(label) } : {});
			for (const name of ['update', 'change', 'select', 'drawn', 'areadblclick']) {
				window.editor.addEventListener(name, ({ detail }) => window.events.push({ name, arg: detail?.area?.id ?? null }));
			}
			await window.editor.loadImage(image);
		}, [IMAGE, label && String(label)]);
		await this.clearEvents();
	}

	/** The shown areas; box is where the outline is on the screen, relative to the image. */
	areas() {
		return this.page.evaluate(() => {
			const image = document.querySelector('.imgmap img').getBoundingClientRect();
			return window.editor.areas.map((area) => {
				const outline = document.querySelector(`.imgmap-area[data-id="${area.id}"] > :first-child`);
				const box = outline?.getBBox(), matrix = outline?.getScreenCTM();
				const { href = '', alt = '', title = '', target = '' } = area.attributes;
				return {
					id: area.id, shape: area.shape, coords: area.coords.join(','), href, alt, title, target,
					box: box && [box.x * matrix.a + matrix.e - image.x, box.y * matrix.d + matrix.f - image.y, box.width * matrix.a, box.height * matrix.d]
						.map((v) => Math.round(v * 1000) / 1000)
				};
			});
		});
	}

	async coords() { return (await this.areas()).map((a) => a.coords); }

	/** Calls a method of the editor. Arguments must be serializable. */
	call(method, ...args) {
		return this.page.evaluate(([m, a]) => window.editor[m](...a), [method, args]);
	}

	get(property) { return this.page.evaluate((p) => window.editor[p], property); }

	set(property, value) {
		return this.page.evaluate(([p, v]) => { window.editor[p] = v; }, [property, value]);
	}

	setMap(areas) { return this.call('setMapHTML', `<map name="m" id="m">${areas}</map>`); }

	async events(name) {
		const all = await this.page.evaluate(() => window.events);
		return all.filter((e) => e.name === name).map((e) => e.arg);
	}

	clearEvents() { return this.page.evaluate(() => { window.events = []; }); }

	zoom(scale) { return this.page.evaluate((s) => { window.editor.zoom = s; }, scale); }

	isDrawing() { return this.page.evaluate(() => document.querySelector('.imgmap-busy') !== null); }

	/** In coordinates of the image as it is shown. */
	async move(x, y) {
		const box = await this.page.locator('.imgmap img').boundingBox();
		await this.page.mouse.move(box.x + x, box.y + y);
	}

	async click(x, y) {
		await this.move(x, y);
		await this.page.mouse.down();
		await this.page.mouse.up();
	}

	/** Presses at one point and releases at another, with a small move first, as a hand does. */
	async drag([x1, y1], [x2, y2]) {
		await this.move(x1, y1);
		await this.page.mouse.down();
		await this.move(x1 + 1, y1);
		await this.move(x2, y2);
		await this.page.mouse.up();
	}

	/** Like editor.click() twice, but such that the browser reports a double click. */
	async dblclick(x, y) {
		const box = await this.page.locator('.imgmap img').boundingBox();
		await this.page.mouse.dblclick(box.x + x, box.y + y);
	}

	/** Rules of the page for the look of the editor. */
	async css(rules) { await this.page.addStyleTag({ content: rules }); }

	/** The outline of an area. */
	outline(id) { return this.page.locator(`.imgmap-area[data-id="${id}"] > :first-child`); }

	/** What the cursor looks like where it is. */
	cursor() { return this.page.evaluate(() => getComputedStyle(document.querySelector('.imgmap-overlay')).cursor); }
}

export const test = base.extend({
	editor: async ({ page }, use) => {
		const editor = new Editor(page);
		await editor.open();
		await use(editor);
	}
});
