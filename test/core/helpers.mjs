/**
 *	Fixtures for the tests of the new core. The Editor class offers the same actions as the one
 *	for the 2.x library, so that its specs could be ported with their assertions intact.
 */
import { test as base, expect, Editor as OldEditor, IMAGE, ORIGIN } from '../helpers.mjs';

export { expect, IMAGE, ORIGIN };

export class Editor extends OldEditor {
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

	zoom(scale) { return this.page.evaluate((s) => { window.editor.zoom = s; }, scale); }

	isDrawing() { return this.page.evaluate(() => document.querySelector('.imgmap-busy') !== null); }

	/** In coordinates of the image as it is shown. */
	async move(x, y) {
		const box = await this.page.locator('.imgmap img').boundingBox();
		await this.page.mouse.move(box.x + x, box.y + y);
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
