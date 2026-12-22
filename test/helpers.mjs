/**
 *	Shared fixtures. Pages are served straight from the working tree by request
 *	interception, so the tests need neither a web server nor network access.
 */
import { test as base, expect } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';

const root = join(import.meta.dirname, '..');

export { expect };

export const ORIGIN = 'http://imgmap.test';
export const IMAGE = '/examples/example_files/sample1.jpg';// 700x396

/**
 *	Replaces the script tag of the library with the ES modules, published as the
 *	same globals. The scripts after it become modules too, to run in order.
 */
function useModule(html) {
	const module = `<script type="module">
		import { imgmap, imgmap_spawnObjects } from '/dist/index.js';
		import en from '/dist/lang/en.js';
		Object.assign(window, { imgmap, imgmap_spawnObjects, imgmapStrings: en });
	</script>`;
	const tag = /<script[^>]*src="[^"]*\bimgmap\.js\??"[^>]*><\/script>/;
	const at = html.search(tag);
	return html.slice(0, at) + module + html.slice(at).replace(tag, '')
		.replace(/<script(?: type="text\/javascript")? src=/g, '<script defer src=')
		.replace(/<script>/g, '<script type="module">');
}

export const test = base.extend({
	/** Which build to test: 'script' or 'esm'; set per project. */
	build: ['script', { option: true }],

	/** A page with file serving set up. Fails the test on uncaught page errors. */
	page: async ({ page, build }, use) => {
		const errors = [];
		page.on('pageerror', (err) => errors.push(err.message));
		await page.route('**/*', (route) => {
			const url = new URL(route.request().url());
			// local files; only WebKit intercepts these
			if (url.protocol === 'blob:') { return route.continue(); }
			if (url.origin !== ORIGIN) { return route.abort(); }
			const name = normalize(url.pathname);
			// the fixtures load the library from the root of the site
			const path = join(root, /^\/(imgmap|lang_\w+)\.js$/.test(name) ? `dist/script${name}` : name);
			if (!existsSync(path)) { return route.fulfill({ status: 404 }); }
			if (build === 'esm' && name.endsWith('.html')) {
				return route.fulfill({ contentType: 'text/html', body: useModule(readFileSync(path, 'utf8')) });
			}
			return route.fulfill({ path });
		});
		await use(page);
		expect(errors, 'uncaught errors in the page').toEqual([]);
	},

	/** An editor with sample1.jpg loaded, driven through the Editor class. */
	editor: async ({ page }, use) => {
		const editor = new Editor(page);
		await editor.open();
		await use(editor);
	}
});

export class Editor {
	constructor(page) { this.page = page; }

	async open(config = {}) {
		await this.page.goto(`${ORIGIN}/test/fixtures/editor.html`);
		await this.page.evaluate(async ({ config, image }) => {
			window.events = [];
			const callbacks = {};
			const names = ['onModeChanged', 'onHtmlChanged', 'onAddArea', 'onRemoveArea', 'onDrawArea',
				'onResizeArea', 'onRelaxArea', 'onFocusArea', 'onBlurArea', 'onMoveArea', 'onLoadImage',
				'onSetMap', 'onGetMap', 'onSelectArea', 'onDblClickArea', 'onStatusMessage', 'onAreaChanged'];
			for (const name of names) {
				callbacks[name] = (arg) => {
					window.events.push({ name, arg: arg && arg.nodeType ? arg.aid : arg });
				};
			}
			window.editor = new window.imgmap({
				pic_container: document.getElementById('pic_container'),
				custom_callbacks: callbacks,
				...config
			});
			window.editor.loadImage(image);
			await window.editor.pic.decode();
		}, { config, image: IMAGE });
		// the language file arrives asynchronously
		await this.page.waitForFunction(() => typeof window.imgmapStrings === 'object');
		await this.page.evaluate(() => window.editor.loadStrings(window.imgmapStrings));
		await this.clearEvents();
	}

	/** Calls a method of the imgmap instance. Arguments must be serializable. */
	call(method, ...args) {
		return this.page.evaluate(([m, a]) => window.editor[m](...a), [method, args]);
	}

	get(property) {
		return this.page.evaluate((p) => window.editor[p], property);
	}

	set(property, value) {
		return this.page.evaluate(([p, v]) => { window.editor[p] = v; }, [property, value]);
	}

	/** The initialized areas, as plain data. */
	areas() {
		return this.page.evaluate(() => window.editor.areas
			.filter((a) => a && a.shape !== 'undefined')
			.map((a) => ({
				id: a.aid, shape: a.shape, coords: a.lastInput, href: a.ahref,
				alt: a.aalt, title: a.atitle, target: a.atarget,
				box: ['left', 'top', 'width', 'height'].map((k) => parseFloat(a.style[k]))
			})));
	}

	async coords() { return (await this.areas()).map((a) => a.coords); }

	setMap(areas) {
		return this.call('setMapHTML', `<map name="m" id="m">${areas}</map>`);
	}

	async events(name) {
		const all = await this.page.evaluate(() => window.events);
		return all.filter((e) => e.name === name).map((e) => e.arg);
	}

	clearEvents() { return this.page.evaluate(() => { window.events = []; }); }

	/** Mouse actions, in image coordinates. */
	async move(x, y) {
		const box = await this.page.locator('#pic_container > img').boundingBox();
		await this.page.mouse.move(box.x + x, box.y + y);
	}

	async click(x, y) {
		await this.move(x, y);
		await this.page.mouse.down();
		await this.page.mouse.up();
	}

	/**
	 *	Presses at one point and releases at another. The one pixel nudge is
	 *	needed because imgmap decides between move and resize on the first
	 *	mousemove after the press.
	 */
	async drag([x1, y1], [x2, y2]) {
		await this.move(x1, y1);
		await this.page.mouse.down();
		await this.move(x1 + 1, y1);
		await this.move(x2, y2);
		await this.page.mouse.up();
	}
}
