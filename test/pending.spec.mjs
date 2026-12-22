/**
 *	State set on an area before it is drawn, and which area a click on the image
 *	draws. Covers both the library and the example1 GUI.
 */
import { test, expect, Editor, ORIGIN } from './helpers.mjs';

const RECT = '<area shape="rect" coords="100,100,200,180" href="/old" alt="Old">';

test.describe('library', () => {
	const setAttributes = (page, id) => page.evaluate((i) => {
		Object.assign(window.editor.areas[i], { ahref: '/x', aalt: 'Alt', atitle: 'Title', atarget: '_blank' });
	}, id);
	const SET = { href: '/x', alt: 'Alt', title: 'Title', target: '_blank' };
	const EMPTY = { href: '', alt: '', title: '', target: '' };

	for (const shape of ['rect', 'circle', 'poly', 'bezier1']) {
		test(`attributes of a pending area survive drawing a ${shape}`, async ({ editor, page }) => {
			await editor.set('nextShape', shape);
			await setAttributes(page, 0);
			await editor.click(50, 50);
			await editor.move(150, 150);
			expect(await editor.areas()).toMatchObject([{ shape, ...SET }]);
			expect(await editor.call('getMapInnerHTML')).toContain('href="/x" target="_blank"');
		});
	}

	test('the next pending area starts out empty', async ({ editor, page }) => {
		await setAttributes(page, 0);
		await editor.click(50, 50);
		await editor.click(100, 100);
		await editor.click(150, 150);
		await editor.click(200, 200);
		expect(await editor.areas()).toMatchObject([SET, EMPTY]);
	});

	test('a removed pending area leaves nothing behind', async ({ editor, page }) => {
		await setAttributes(page, 0);
		await editor.call('removeArea', 0);
		expect(await editor.call('addNewArea')).toBe(0);
		await editor.click(50, 50);
		await editor.click(100, 100);
		expect(await editor.areas()).toMatchObject([EMPTY]);
	});

	test('setMapHTML does not inherit from a pending area', async ({ editor, page }) => {
		await setAttributes(page, 0);
		await editor.setMap('<area shape="rect" coords="1,2,3,4" target="">');
		expect(await editor.areas()).toMatchObject([EMPTY]);
	});

	test('initArea still resets an area that has been drawn', async ({ editor }) => {
		await editor.setMap(RECT);
		await editor.call('initArea', 0, 'rect');
		expect(await editor.areas()).toMatchObject([EMPTY]);
	});

	for (const [shape, coords] of [['rect', '100,100,200,180'], ['circle', '100,100,50'], ['poly', '100,100,200,100,150,180']]) {
		test(`clicking the image keeps a finished ${shape} and draws a new area`, async ({ editor }) => {
			await editor.setMap(`<area shape="${shape}" coords="${coords}" href="/old">`);
			expect(await editor.get('currentid')).toBe(0);
			await editor.click(300, 200);
			await editor.click(350, 260);
			expect(await editor.areas()).toMatchObject([
				{ shape, coords, href: '/old' },
				{ shape: 'rect', coords: '300,200,350,260', href: '' }
			]);
		});
	}

	test('after selecting a finished area, a click draws the pending one', async ({ editor }) => {
		await editor.click(10, 10);
		await editor.click(60, 60);
		await editor.click(30, 30);// selects area 0
		expect(await editor.get('currentid')).toBe(0);
		await editor.clearEvents();
		await editor.click(100, 100);
		expect(await editor.events('onSelectArea')).toEqual([1]);
		expect(await editor.events('onAddArea')).toEqual([]);
		await editor.click(150, 150);
		expect(await editor.coords()).toEqual(['10,10,60,60', '100,100,150,150']);
	});

	test('an area initialized by the integrator is drawn in its own shape', async ({ editor }) => {
		await editor.call('initArea', 0, 'poly');
		await editor.click(400, 300);// outside the new canvas, 300x150 by default
		expect(await editor.areas()).toMatchObject([{ id: 0, shape: 'poly' }]);
		expect(await editor.get('is_drawing')).toBe(3);
	});

	test('setMapHTML while drawing ends the drawing', async ({ editor }) => {
		await editor.click(50, 50);
		await editor.move(80, 80);
		await editor.setMap(RECT);
		await editor.move(300, 300);
		expect(await editor.get('is_drawing')).toBe(0);
		expect(await editor.coords()).toEqual(['100,100,200,180']);
	});
});

/** The example1 GUI; the image is loaded with its own "accept" link. */
class Gui extends Editor {
	async open() {
		await this.page.goto(`${ORIGIN}/examples/example1.html`);
		await this.page.waitForFunction(() => typeof window.imgmapStrings === 'object');
		await this.page.locator('.source_accept').last().click();
		await this.page.locator('#pic_container > img').waitFor();
		await this.page.evaluate(async () => {
			window.editor = window.myimgmap;
			window.editor.loadStrings(window.imgmapStrings);
			await window.editor.pic.decode();
		});
		await this.page.locator('#pic_container > img').scrollIntoViewIfNeeded();
	}
	row(id) { return this.page.locator(`#img_area_${id}`); }
	field(id, name) { return this.row(id).locator(`[name=img_${name}]`); }
	add() { return this.page.locator('#button_container img[title="Add new area"]').click(); }
	/** Selects like a user does: the click on the dropdown also selects the row. */
	async choose(id, name, value) {
		await this.field(id, name).click();
		await this.field(id, name).selectOption(value);
		await this.page.keyboard.press('Escape');
	}
	async type(id, name, value) {
		await this.field(id, name).click();
		await this.page.keyboard.type(value);
	}
	async polygon(x, y) {
		await this.click(x, y);
		await this.click(x + 30, y);
		await this.page.keyboard.down('Shift');
		await this.click(x + 30, y + 30);
		await this.page.keyboard.up('Shift');
	}
	code() { return this.page.locator('#html_container').inputValue(); }
}

test.describe('example1 GUI', () => {
	const guiTest = test.extend({
		gui: async ({ page }, use) => {
			await page.setViewportSize({ width: 1280, height: 1600 });
			const gui = new Gui(page);
			await gui.open();
			await use(gui);
		}
	});

	guiTest('values entered before drawing end up in the code (#46, #55, #85)', async ({ gui }) => {
		await gui.choose(0, 'target', '_blank');
		await gui.type(0, 'href', '/x');
		await gui.type(0, 'alt', 'Alt');
		// straight from the input to the image: its change event fires after the mousedown
		await gui.click(50, 50);
		await gui.click(100, 100);
		expect(await gui.code()).toContain('alt="Alt" title="Alt" coords="50,50,100,100" href="/x" target="_blank"');
		await expect(gui.field(0, 'href')).toHaveValue('/x');
		await expect(gui.field(1, 'href')).toHaveValue('');
		await gui.click(150, 50);
		await gui.click(200, 100);
		expect(await gui.code()).toContain('alt="" title="" coords="150,50,200,100" href="" target=""');
	});

	guiTest('target of a drawn area does not need an href (#85)', async ({ gui }) => {
		await gui.click(50, 50);
		await gui.click(100, 100);
		await gui.choose(0, 'target', '_blank');
		expect(await gui.code()).toContain('href="" target="_blank"');
		await gui.type(0, 'href', '/x');
		await gui.page.keyboard.press('Tab');
		expect(await gui.code()).toContain('href="/x" target="_blank"');
	});

	guiTest('several areas added first, then filled in, then drawn (#46)', async ({ gui }) => {
		await gui.add();
		await gui.add();
		for (const id of [0, 1, 2]) { await gui.type(id, 'alt', `A${id}`); }
		await gui.row(0).locator('.img_id').click();
		for (const id of [0, 1, 2]) {
			await gui.click(50 + id * 100, 50);
			await gui.click(100 + id * 100, 100);
		}
		expect((await gui.areas()).map((a) => [a.alt, a.coords]))
			.toEqual([['A0', '50,50,100,100'], ['A1', '150,50,200,100'], ['A2', '250,50,300,100']]);
	});

	for (const when of ['before', 'after']) {
		guiTest(`14 polygons with alt set ${when} drawing (#39)`, async ({ gui }) => {
			await gui.choose(0, 'shape', 'poly');
			for (let id = 0; id < 14; id++) {
				if (when === 'before') { await gui.type(id, 'alt', `alt ${id}`); }
				await gui.polygon(20 + (id % 7) * 50, 20 + Math.floor(id / 7) * 50);
			}
			if (when === 'after') {
				for (let id = 0; id < 14; id++) { await gui.type(id, 'alt', `alt ${id}`); }
				await gui.page.keyboard.press('Tab');
			}
			const code = await gui.code();
			expect([...code.matchAll(/shape="poly" alt="([^"]*)"/g)].map((m) => m[1]))
				.toEqual(Array.from({ length: 14 }, (_, i) => `alt ${i}`));
		});
	}

	guiTest('changing a finished rectangle to polygon, then drawing (#58)', async ({ gui }) => {
		await gui.click(50, 50);
		await gui.click(100, 100);
		await gui.choose(0, 'shape', 'poly');
		await expect(gui.field(1, 'shape')).toHaveValue('poly');
		await gui.polygon(200, 50);
		expect(await gui.areas()).toMatchObject([
			{ shape: 'poly', coords: '50,50,50,100,100,100,100,50' },
			{ shape: 'poly', coords: '200,50,225,45,225,75' }
		]);
	});

	guiTest('changing the pending row to polygon, then drawing (#58)', async ({ gui }) => {
		await gui.click(50, 50);
		await gui.click(100, 100);
		await gui.choose(1, 'shape', 'poly');
		await gui.polygon(200, 50);
		expect(await gui.areas()).toMatchObject([
			{ shape: 'rect', coords: '50,50,100,100' },
			{ shape: 'poly', coords: '200,50,225,45,225,75' }
		]);
	});

	guiTest('a type chosen for the pending row is kept', async ({ gui }) => {
		await gui.click(50, 50);
		await gui.click(100, 100);
		await gui.choose(1, 'shape', 'circle');
		await gui.choose(0, 'shape', 'poly');
		await gui.click(200, 50);
		await gui.click(260, 110);
		expect((await gui.areas()).map((a) => a.shape)).toEqual(['poly', 'circle']);
	});

	guiTest('each pending row is drawn with the type it shows', async ({ gui }) => {
		await gui.add();
		await gui.choose(0, 'shape', 'circle');
		await gui.row(1).locator('.img_id').click();
		await gui.click(50, 50);
		await gui.click(100, 100);
		expect(await gui.areas()).toMatchObject([{ id: 1, shape: 'rect' }]);
	});

	guiTest('clicking the image right after editing the code keeps the new code', async ({ gui, page }) => {
		await page.evaluate(() => window.gui_htmlShow());
		await page.locator('#html_container').fill(`<map name="m" id="m">${RECT}</map>`);
		await gui.click(300, 200);
		await gui.move(350, 260);
		expect(await gui.coords()).toEqual(['100,100,200,180']);
	});
});
