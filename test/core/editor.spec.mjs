/**
 *	What is new or was wrong in 2.x: regression tests for the bugs of the audit (B1-B14, H1-H9),
 *	touch, keyboard, cancelling, events and loading. The unit tests cover the rest of B1-B6.
 */
import { test, expect, Editor, IMAGE, ORIGIN } from './helpers.mjs';

const RECT = '<area shape="rect" coords="100,100,200,180">';
const CIRCLE = '<area shape="circle" coords="150,150,50">';
const POLY = '<area shape="poly" coords="100,100,200,100,150,180">';

const input = (page) => page.evaluate(() => {
	document.body.insertAdjacentHTML('beforeend', '<input id="field" value="abc" style="position: fixed; left: 0; bottom: 0">');
	document.getElementById('field').focus();
	document.getElementById('field').setSelectionRange(0, 0);
});

test.describe('audit', () => {
	test('B3: shape="default" is kept, not shown and in nobody\'s way', async ({ editor, page }) => {
		await editor.set('tool', 'select');
		await editor.setMap(`<area shape="default" href="/d">${RECT}`);
		await expect(page.locator('.imgmap-area')).toHaveCount(1);
		await editor.drag([150, 140], [160, 140]);
		expect(await editor.call('getMapHTML')).toBe('<map name="m" id="m"><area shape="default" href="/d"><area shape="rect" coords="110,100,210,180"></map>');
	});

	test('B7: Delete in a text field does not remove the selected area', async ({ editor, page }) => {
		await editor.set('tool', 'select');
		await editor.setMap(RECT);
		await editor.click(150, 140);
		await input(page);
		await page.keyboard.press('Delete');
		await page.keyboard.press('ArrowRight');
		await expect(page.locator('#field')).toHaveValue('bc');
		expect(await editor.coords()).toEqual(['100,100,200,180']);
		expect(await editor.get('selected')).toMatchObject({ id: 0 });
	});

	test('B9: releasing the button outside of the image ends the drag', async ({ editor, page }) => {
		await editor.set('tool', 'select');
		await editor.setMap('<area shape="rect" coords="600,100,690,180">');
		await editor.move(650, 140);
		await page.mouse.down();
		await editor.move(660, 140);
		await editor.move(900, 140);
		await page.mouse.up();
		expect(await editor.isDrawing()).toBe(false);
		await editor.move(300, 300);
		expect(await editor.coords()).toEqual(['610,100,700,180']);
	});

	test('B9: also when dragging back in without having released it', async ({ editor, page }) => {
		await editor.set('tool', 'select');
		await editor.setMap(RECT);
		await editor.move(150, 140);
		await page.mouse.down();
		await editor.move(900, 140);
		await editor.move(160, 145);
		await page.mouse.up();
		expect(await editor.coords()).toEqual(['110,105,210,185']);
	});

	for (const button of ['right', 'middle']) {
		test(`B10: the ${button} button neither draws nor drags, nor ends a drawing`, async ({ editor, page }) => {
			await editor.setMap(RECT);
			for (const at of [[150, 140], [300, 200]]) {
				await editor.move(...at);
				await page.mouse.down({ button });
				await editor.move(at[0] + 20, at[1] + 20);
				await page.mouse.up({ button });
			}
			expect(await editor.coords()).toEqual(['100,100,200,180']);
			await page.keyboard.press('Escape');// a context menu
			await editor.click(300, 200);
			await editor.move(350, 250);
			await page.mouse.down({ button });
			await page.mouse.up({ button });
			expect(await editor.isDrawing()).toBe(true);
		});
	}

	test('B11: an area that is entered again while it fades is highlighted', async ({ editor }) => {
		await editor.setMap(RECT);
		await editor.move(150, 140);
		await editor.move(10, 10);
		await editor.move(150, 140);
		await expect(editor.outline(0)).toHaveCSS('fill-opacity', '0.7');
	});

	test('B12: draws at the cursor under a CSS transform', async ({ editor, page }) => {
		await page.evaluate(() => {
			const { style } = document.getElementById('pic_container');
			style.transform = 'scale(0.5)';
			style.transformOrigin = '0 0';
		});
		await editor.click(50, 50);
		await editor.click(100, 90);
		expect(await editor.coords()).toEqual(['100,100,200,180']);
	});

	test('B14: special replacement patterns in values are just text', async ({ editor, page }) => {
		await editor.open({ label: ({ attributes }) => attributes.href });
		await editor.setMap('<area shape="rect" coords="0,0,300,300" href="?price=$&amp;x=1">');
		await expect(page.locator('.imgmap-label')).toHaveText('?price=$&x=1');
	});

	test('H1: the page keeps its own Function.prototype.bind', async ({ editor, page }) => {
		await editor.setMap(RECT);
		expect(await page.evaluate(() => (function (a, b) { return `${a},${b}`; }).bind(null, 1)(2))).toBe('1,2');
	});

	test('H2: destroy() removes everything, also in the middle of a drag', async ({ editor, page }) => {
		await editor.setMap(RECT);
		await editor.move(150, 140);
		await page.mouse.down();
		await editor.move(160, 145);
		await editor.clearEvents();
		await editor.call('destroy');
		await page.mouse.move(300, 300);
		await page.mouse.up();
		await page.keyboard.press('Delete');
		expect(await page.evaluate(() => window.events)).toEqual([]);
		expect(await page.evaluate(() => [document.getElementById('pic_container').innerHTML, document.adoptedStyleSheets.length])).toEqual(['', 0]);
		await editor.call('destroy');// closing a dialog twice does no harm
	});

	test('H2: an editor adds nothing to document or window', async ({ page }) => {
		const editor = new Editor(page);
		await editor.openPage();
		expect(await page.evaluate(() => {
			const added = [], { addEventListener } = EventTarget.prototype;
			EventTarget.prototype.addEventListener = function (...args) {
				if (this === window || this === document) { added.push(args[0]); }
				return addEventListener.apply(this, args);
			};
			for (let i = 0; i < 20; i++) { new window.ImageMapEditor(document.body); }
			return added;
		})).toEqual([]);
	});

	test('H5: two editors on a page do not know each other', async ({ editor, page }) => {
		const names = await page.evaluate(async (image) => {
			const box = document.createElement('div');
			box.style.cssText = 'position: absolute; top: 500px';
			document.body.append(box);
			const second = window.second = new window.ImageMapEditor(box);
			await second.loadImage(image, { width: 300 });
			for (const each of [window.editor, second]) { each.addArea({ shape: 'rect', coords: [10, 10, 60, 60] }); }
			second.select(0);
			window.editor.tool = 'select';
			second.addEventListener('change', () => { window.committed = true; });
			return [window.editor.name, second.name];
		}, IMAGE);
		expect(names[0]).not.toBe(names[1]);
		await editor.clearEvents();
		await page.mouse.click(70, 60);// in the first one
		expect(await editor.events('select')).toEqual([0]);
		await page.keyboard.press('Delete');
		expect(await page.evaluate(() => [window.editor.areas.length, window.second.areas.length, window.committed])).toEqual([0, 1, undefined]);
	});

	test('H6: links and handlers of a map are never live in the editor', async ({ editor, page }) => {
		await editor.setMap('<area shape="rect" coords="0,0,300,300" href="javascript:void(window.hit = 1)" onclick="window.hit = 2" onfocus="window.hit = 3">');
		await editor.click(50, 50);
		await page.keyboard.press('Enter');
		expect(await page.locator('.imgmap a, .imgmap [href], .imgmap [onclick], .imgmap [onfocus], .imgmap area').count()).toBe(0);
		expect(await page.evaluate(() => window.hit)).toBeUndefined();
	});
});

test.describe('drawing', () => {
	test('Shift held from the beginning makes a square', async ({ editor, page }) => {
		await page.keyboard.down('Shift');
		await editor.drag([60, 70], [162, 120]);
		await page.keyboard.up('Shift');
		expect(await editor.coords()).toEqual(['60,70,110,120']);
	});

	for (const tool of ['rect', 'circle', 'poly']) {
		test(`Escape cancels drawing a ${tool}`, async ({ editor, page }) => {
			await editor.setMap(RECT);
			await editor.set('tool', tool);
			await editor.clearEvents();
			await editor.click(300, 200);
			await editor.move(350, 250);
			expect(await editor.areas()).toHaveLength(2);
			await page.keyboard.press('Escape');
			await editor.move(380, 280);
			expect(await editor.isDrawing()).toBe(false);
			expect(await editor.coords()).toEqual(['100,100,200,180']);
			expect(await editor.events('change')).toEqual([]);
		});
	}

	for (const [how, finish] of [
		['clicking the first corner', async (editor) => { await editor.click(150, 150); await editor.click(52, 51); }],
		['a double click', async (editor) => { await editor.dblclick(150, 150); }],
		['Enter', async (editor) => { await editor.click(150, 150); await editor.move(300, 300); await editor.page.keyboard.press('Enter'); }]
	]) {
		test(`a polygon is closed by ${how}`, async ({ editor }) => {
			await editor.set('tool', 'poly');
			for (const point of [[50, 50], [150, 50]]) { await editor.click(...point); }
			await editor.clearEvents();
			await finish(editor);
			expect(await editor.isDrawing()).toBe(false);
			expect(await editor.coords()).toEqual(['50,50,150,50,150,150']);
			expect(await editor.events('change')).toHaveLength(1);
			expect(await editor.events('areadblclick')).toEqual([]);
		});
	}

	test('a polygon cannot be closed before it has three corners', async ({ editor, page }) => {
		await editor.set('tool', 'poly');
		await editor.click(50, 50);
		await editor.click(50, 50);
		await editor.click(150, 50);
		await page.keyboard.press('Enter');
		await editor.click(51, 50);
		expect(await editor.isDrawing()).toBe(true);
	});

	test('clicking twice at the same place leaves nothing behind', async ({ editor }) => {
		await editor.click(50, 50);
		await editor.click(50, 50);
		expect(await editor.isDrawing()).toBe(false);
		expect(await editor.areas()).toEqual([]);
		expect(await editor.events('change')).toEqual([]);
	});

	test('finishing on top of another area selects the new one, not that', async ({ editor, page }) => {
		await editor.setMap(RECT);
		await editor.click(50, 50);
		// a square of 60 pixels, so the click is on the other area only
		await page.keyboard.down('Shift');
		await editor.click(190, 110);
		await page.keyboard.up('Shift');
		expect(await editor.get('selected')).toMatchObject({ id: 1 });
		await page.keyboard.press('Delete');
		expect(await editor.coords()).toEqual(['100,100,200,180']);
	});

	test('the focus wandering off does not disturb it', async ({ editor, page }) => {
		await editor.setMap(RECT);
		await editor.click(300, 200);
		await editor.move(330, 230);
		await page.keyboard.press('Tab');
		expect(await editor.get('selected')).toMatchObject({ id: 1 });
		await editor.click(350, 250);
		expect(await editor.coords()).toEqual(['100,100,200,180', '300,200,350,250']);
	});

	test('a double click that draws is not one on the area selected before', async ({ editor }) => {
		await editor.setMap(RECT);
		await editor.call('select', 0);
		await editor.set('tool', 'poly');
		for (const point of [[300, 50], [350, 50]]) { await editor.click(...point); }
		await editor.dblclick(350, 99);
		expect(await editor.areas()).toHaveLength(2);
		expect(await editor.events('areadblclick')).toEqual([]);
	});

	test('a new area can start right next to the last one', async ({ editor }) => {
		await editor.drag([50, 50], [150, 150]);
		await editor.drag([157, 50], [250, 150]);
		expect(await editor.coords()).toEqual(['50,50,150,150', '157,50,250,150']);
	});
});

test.describe('editing', () => {
	for (const [what, area, from, to, expected] of [
		['a corner of a rect', RECT, [199, 179], [249, 199], '100,100,250,200'],
		['a rect past its opposite side', RECT, [102, 140], [252, 140], '200,100,250,180'],
		['a circle, right', CIRCLE, [199, 150], [219, 150], '160,150,60'],
		['a circle, left', CIRCLE, [101, 150], [81, 150], '140,150,60'],
		['a circle, bottom', CIRCLE, [150, 199], [150, 219], '150,160,60'],
		['a circle, top', CIRCLE, [150, 101], [150, 81], '150,140,60']
	]) {
		test(`resizes ${what}`, async ({ editor }) => {
			await editor.set('tool', 'select');
			await editor.setMap(area);
			await editor.drag(from, to);
			expect(await editor.coords()).toEqual([expected]);
		});
	}

	test('nothing drifts, however often and slowly it is moved', async ({ editor, page }) => {
		await editor.setMap(RECT + CIRCLE.replace('150,150', '400,150'));
		for (const x of [150, 400]) {
			for (let i = 0; i < 3; i++) {
				await editor.move(x, 150);
				await page.mouse.down();
				for (const d of [1, 3, 8, 20, 19, 7, 2, 0]) { await editor.move(x + d, 150 + d); }
				await page.mouse.up();
			}
		}
		expect(await editor.coords()).toEqual(['100,100,200,180', '400,150,50']);
		expect(await editor.events('change'), 'only of setMapHTML').toHaveLength(1);
	});

	for (const [what, area, from] of [['moving', RECT, [150, 140]], ['resizing', RECT, [198, 140]], ['reshaping', POLY, [150, 180]]]) {
		test(`Escape cancels ${what}`, async ({ editor, page }) => {
			await editor.setMap(area);
			const before = await editor.coords();
			await editor.clearEvents();
			await editor.move(...from);
			await page.mouse.down();
			await editor.move(from[0] + 30, from[1] + 30);
			expect(await editor.coords()).not.toEqual(before);
			await page.keyboard.press('Escape');
			await editor.move(from[0] + 40, from[1] + 40);
			await page.mouse.up();
			expect(await editor.coords()).toEqual(before);
			expect(await editor.events('change')).toEqual([]);
		});
	}

	test('changes from outside in the middle of a drag', async ({ editor, page }) => {
		for (const change of [['removeArea', 0], ['clear'], ['setMapHTML', `<map>${POLY}</map>`]]) {
			await editor.setMap(RECT);
			await editor.move(150, 140);
			await page.mouse.down();
			await editor.move(160, 150);
			await editor.call(...change);
			await editor.move(180, 170);
			await page.mouse.up();
			expect(await editor.coords()).toEqual(change[0] === 'setMapHTML' ? ['100,100,200,100,150,180'] : []);
		}
	});
});

test.describe('keyboard', () => {
	test('goes on from the area that was clicked', async ({ editor, page }) => {
		await editor.set('tool', 'select');
		await editor.setMap(POLY.replaceAll('100,', '300,') + RECT + CIRCLE.replace('150,150', '400,150'));
		await editor.click(150, 140);
		await expect(page.locator('.imgmap-area[data-id="1"]')).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(page.locator('.imgmap-area[data-id="2"]')).toBeFocused();
	});

	test('selects, moves and resizes', async ({ editor, page }) => {
		await editor.setMap(RECT + CIRCLE.replace('150,150', '400,150') + POLY);
		await page.keyboard.press('Tab');// the image
		await page.keyboard.press('Tab');
		expect(await editor.get('selected')).toMatchObject({ id: 0 });
		for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'Shift+ArrowRight', 'Shift+ArrowUp']) { await page.keyboard.press(key); }
		await page.keyboard.press('Tab');
		expect(await editor.get('selected')).toMatchObject({ id: 1 });
		for (const key of ['ArrowLeft', 'Shift+ArrowRight', 'Shift+ArrowRight']) { await page.keyboard.press(key); }
		await page.keyboard.press('Tab');
		// the last corner first; Enter is done with it, and the next one goes on to the first corner
		for (const key of ['Shift+ArrowDown', 'Enter', 'Enter', 'Shift+ArrowLeft', 'Enter', 'Enter', 'Shift+ArrowUp']) { await page.keyboard.press(key); }
		expect(await editor.coords()).toEqual(['102,101,203,180', '401,150,52', '99,100,200,99,150,181']);
		expect(await editor.events('select')).toEqual([0, 1, 2]);
	});

	for (const key of ['Enter', 'Escape']) {
		test(`${key} ends resizing`, async ({ editor, page }) => {
			const handle = () => page.evaluate(() => document.querySelector('.imgmap-handle').getAttribute('d'));
			await editor.setMap(POLY);
			await page.keyboard.press('Tab');// the image
			await page.keyboard.press('Tab');
			await page.keyboard.press('Enter');
			await page.keyboard.press('Shift+ArrowLeft');
			expect(await handle()).not.toBe('');
			await page.keyboard.press(key);
			expect(await handle()).toBe('');
			// no corner is chosen any more, so this removes the area
			await page.keyboard.press('Backspace');
			expect(await editor.areas()).toEqual([]);
		});
	}

	test('a key that is held moves faster', async ({ editor, page }) => {
		await editor.setMap(RECT);
		await page.keyboard.press('Tab');// the image
		await page.keyboard.press('Tab');
		for (let i = 0; i < 3; i++) { await page.keyboard.down('ArrowRight'); }
		await page.keyboard.up('ArrowRight');
		expect(await editor.coords()).toEqual(['111,100,211,180']);
	});

	test('stays inside the image', async ({ editor, page }) => {
		await editor.setMap('<area shape="rect" coords="1,0,50,50">');
		await page.keyboard.press('Tab');// the image
		await page.keyboard.press('Tab');
		for (const key of ['ArrowUp', 'ArrowLeft', 'ArrowLeft']) { await page.keyboard.press(key); }
		expect(await editor.coords()).toEqual(['0,0,49,50']);
	});

	test('Delete removes one area, and Tab goes on from there', async ({ editor, page }) => {
		await editor.setMap(RECT + CIRCLE);
		await page.keyboard.press('Tab');// the image
		await page.keyboard.press('Tab');
		await page.keyboard.press('Delete');
		await page.keyboard.press('Delete');
		expect(await editor.coords()).toEqual(['150,150,50']);
		await page.keyboard.press('Tab');
		expect(await editor.get('selected')).toMatchObject({ id: 1 });
	});

	test('leaves shortcuts of the browser and other keys alone', async ({ editor, page }) => {
		await editor.setMap(RECT);
		await page.keyboard.press('Tab');// the image
		await page.keyboard.press('Tab');
		await page.evaluate(() => {
			window.keys = [];
			document.addEventListener('keydown', (event) => window.keys.push([event.key, event.defaultPrevented]));
		});
		for (const key of ['a', 'Escape', 'ArrowLeft']) { await page.keyboard.press(key); }
		expect(await page.evaluate(() => window.keys.map(String))).toEqual(['a,false', 'Escape,false']);
	});

	test('screen readers are told the new place, once it is final', async ({ editor, page }) => {
		const status = page.getByRole('status');
		await editor.setMap(RECT);
		await editor.set('tool', 'select');
		await page.keyboard.press('Tab');// the image
		await page.keyboard.press('Tab');
		await expect(status).toHaveText('');
		await page.keyboard.down('ArrowRight');
		await expect(status).toHaveText('');
		await page.keyboard.up('ArrowRight');
		await expect(status).toHaveText('left 101, top 100, width 100, height 80');
		await page.keyboard.press('Shift+ArrowDown');
		await expect(status).toHaveText('left 101, top 100, width 100, height 81');
		await editor.drag([150, 140], [160, 150]);
		await expect(status).toHaveText('left 111, top 110, width 100, height 81');
		// the same place again is also read out
		const text = () => status.evaluate((element) => element.textContent), before = await text();
		await editor.call('undo');
		await editor.drag([150, 140], [160, 150]);
		expect(await text()).not.toBe(before);
		await expect(status).toHaveText('left 111, top 110, width 100, height 81');
	});

	test('H8: areas have a role, a name and a description of their place', async ({ editor, page }) => {
		await editor.setMap(`<area shape="rect" coords="10,20,60,50" href="/a" alt="Home">${CIRCLE}`);
		await expect(page.getByRole('application', { name: 'Image map editor' })).toBeVisible();
		await expect(page.getByRole('button', { name: '0 Home, rect, left 10, top 20, width 50, height 30' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Area 1, circle, left 100, top 100, width 100, height 100' })).toBeVisible();
	});
});

test.describe('touch', () => {
	test.use({ hasTouch: true });

	test('a drag whose end got lost does not disturb the next one', async ({ editor }) => {
		await editor.page.evaluate(() => {
			window.editor.tool = 'select';
			window.editor.setMapHTML('<map name="m"><area shape="poly" coords="100,100,200,100,200,200,100,200" href="/a"></map>');
			const overlay = document.querySelector('.imgmap-overlay'), box = overlay.getBoundingClientRect();
			overlay.setPointerCapture = () => {};// there is no such pointer
			const send = (type, x, y) => document.elementFromPoint(box.left + 150, box.top + 150).dispatchEvent(new PointerEvent(type, { clientX: box.left + x, clientY: box.top + y, button: type === 'pointermove' ? -1 : 0, pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true }));
			send('pointerdown', 150, 150);
			send('pointermove', 170, 150);// and no pointerup
			send('pointerdown', 150, 150);
			send('pointermove', 150, 180);
			send('pointerup', 150, 180);
		});
		expect(await editor.coords()).toEqual(['120,130,220,130,220,230,120,230']);
	});

	test('every tapped corner of a polygon is shown at once', async ({ editor }) => {
		const box = await editor.page.locator('.imgmap-overlay').boundingBox();
		const shown = () => editor.page.evaluate(() => new Set(document.querySelector('.imgmap-handles').getAttribute('d').match(/M[^h]+/g)).size);
		await editor.page.evaluate(() => { window.editor.tool = 'poly'; });
		for (const [i, [x, y]] of [[100, 60], [300, 50], [400, 160], [300, 300]].entries()) {
			await editor.page.touchscreen.tap(box.x + x, box.y + y);
			expect(await shown()).toBe(i + 1);
		}
	});

	const tap = async (editor, x, y) => {
		const box = await editor.page.locator('.imgmap img').boundingBox();
		await editor.page.touchscreen.tap(box.x + x, box.y + y);
	};

	test('draws by tapping', async ({ editor }) => {
		await tap(editor, 50, 50);
		await tap(editor, 120, 110);
		await editor.set('tool', 'poly');
		for (const point of [[200, 50], [300, 50], [300, 150], [209, 58]]) { await tap(editor, ...point); }
		expect(await editor.coords()).toEqual(['50,50,120,110', '200,50,300,50,300,150']);
		await editor.set('tool', 'select');
		await tap(editor, 80, 80);
		expect(await editor.get('selected')).toMatchObject({ id: 0 });
	});

	test('H7: draws, moves and resizes by dragging, without scrolling the page', async ({ editor, page, browserName }) => {
		test.skip(browserName !== 'chromium', 'only Chromium can be sent real touch input that moves');
		await page.evaluate(() => { document.body.style.height = '3000px'; });
		const client = await page.context().newCDPSession(page);
		const box = await page.locator('.imgmap img').boundingBox();
		const send = (type, points) => client.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x: box.x + x, y: box.y + y, id })) });
		const drag = async ([x1, y1], [x2, y2]) => {
			await send('touchStart', [[x1, y1]]);
			for (let i = 1; i <= 10; i++) { await send('touchMove', [[x1 + (x2 - x1) * i / 10, y1 + (y2 - y1) * i / 10]]); }
			await send('touchEnd', []);
		};
		await drag([50, 50], [150, 130]);
		expect(await editor.coords()).toEqual(['50,50,150,130']);
		await drag([100, 90], [120, 170]);
		expect(await editor.coords()).toEqual(['70,130,170,210']);
		// a finger needs more room than a mouse
		await drag([158, 170], [208, 170]);
		expect(await editor.coords()).toEqual(['70,130,220,210']);
		// and is never quite still
		await drag([145, 170], [148, 172]);
		expect(await editor.coords()).toEqual(['70,130,220,210']);
		expect(await page.evaluate(() => scrollY)).toBe(0);

		// two fingers belong to the browser
		await send('touchStart', [[300, 200]]);
		await send('touchStart', [[300, 200], [400, 300]]);
		for (let i = 1; i <= 10; i++) { await send('touchMove', [[300 - i * 5, 200 - i * 5], [400 + i * 5, 300 + i * 5]]); }
		await send('touchEnd', []);
		expect(await editor.coords()).toEqual(['70,130,220,210']);
		expect(await editor.isDrawing()).toBe(false);
	});
});

test.describe('loading', () => {
	const load = (page, ...args) => page.evaluate((a) => window.editor.loadImage(...a).then(() => 'loaded', (error) => `${error.name}: ${error.message}`), args);

	test('a missing image is an error and leaves everything as it was', async ({ editor, page }) => {
		await editor.setMap(RECT);
		expect(await load(page, '/missing.png')).toBe('Error: Cannot load the image /missing.png');
		expect(await editor.coords()).toEqual(['100,100,200,180']);
		await expect(page.locator('.imgmap img')).toHaveJSProperty('complete', true);
		await expect(page.locator('.imgmap img')).toHaveCSS('width', '700px');
	});

	test('the last of several images wins, whatever arrives first', async ({ editor, page }) => {
		await page.route('**/sample2.jpg', async (route) => {
			await new Promise((resolve) => { setTimeout(resolve, 300); });
			await route.fallback();
		});
		const results = await page.evaluate((image) => Promise.all(['/examples/example_files/sample2.jpg', image].map((src) =>
			window.editor.loadImage(src).then(() => 'loaded', (error) => error.name))), IMAGE);
		expect(results).toEqual(['AbortError', 'loaded']);
		await expect(page.locator('.imgmap img')).toHaveCount(1);
		await expect(page.locator('.imgmap img')).toHaveCSS('width', '700px');
		expect(await editor.areas()).toEqual([]);
	});

	test('one given side keeps the proportions, and coordinates belong to that size', async ({ editor, page }) => {
		await editor.call('loadImage', IMAGE, { width: 350 });
		await expect(page.locator('.imgmap img')).toHaveCSS('height', '198px');
		await editor.setMap('<area shape="rect" coords="0,0,350,198">');
		expect((await editor.areas())[0].box).toEqual([0, 0, 350, 198]);
	});

	test('rules of the page for images do not disturb it', async ({ editor, page }) => {
		await editor.css('img { max-width: 100px; height: auto; margin: 20px; border: 5px solid; padding: 3px }');
		await editor.setMap(RECT);
		await expect(page.locator('.imgmap img')).toHaveCSS('width', '700px');
		expect((await editor.areas())[0].box).toEqual([100, 100, 100, 80]);
		await editor.zoom(2);
		expect((await editor.areas())[0].box).toEqual([200, 200, 200, 160]);
	});

	for (const [where, prepare] of [
		['a shadow root', () => {
			const host = document.createElement('div');
			document.body.append(host);
			const box = document.createElement('div');
			host.attachShadow({ mode: 'open' }).append(box);
			return [box];
		}],
		['an iframe', () => {
			const frame = document.createElement('iframe');
			frame.style.cssText = 'width: 800px; height: 500px';
			document.body.append(frame);
			return [frame.contentDocument.body];
		}],
		['a container that is added to the page later', () => {
			const box = document.createElement('div');
			return [box, () => document.body.append(box)];
		}]
	]) {
		test(`works in ${where}`, async ({ page }) => {
			await new Editor(page).openPage();
			expect(await page.evaluate(async ([source, image]) => {
				const [box, attach] = (0, eval)(source)();
				const editor = new window.ImageMapEditor(box);
				await editor.loadImage(image);
				editor.setMapHTML('<map><area shape="rect" coords="10,10,60,60"></map>');
				attach?.();
				const outline = box.querySelector('.imgmap-area rect');
				return [outline.getBoundingClientRect().width > 49, getComputedStyle(outline).fillOpacity];
			}, [`(${prepare})`, IMAGE])).toEqual([true, '0.5']);
		});
	}

	test('works with a strict content security policy', async ({ page }) => {
		await page.route('**/csp.html', (route) => route.fulfill({
			contentType: 'text/html', headers: { 'content-security-policy': 'default-src \'self\'' },
			body: '<!DOCTYPE html><div id="box"></div><script type="module" src="/test/fixtures/csp.js"></script>'
		}));
		const violations = [];
		page.on('console', (message) => { if (/content.security.policy/i.test(message.text())) { violations.push(message.text()); } });
		await page.goto(`${ORIGIN}/csp.html`);
		await expect(page.locator('.imgmap-area rect:not(.imgmap-line)')).toHaveCSS('fill-opacity', '0.5');
		await expect(page.locator('.imgmap img')).toHaveCSS('width', '700px');
		expect(violations).toEqual([]);
	});
});

test.describe('events', () => {
	test('one change for each complete one, and updates in between', async ({ editor, page }) => {
		const log = async () => { const all = await page.evaluate(() => window.events.map((e) => e.name)); await editor.clearEvents(); return all; };
		await editor.click(50, 50);
		await editor.move(90, 90);
		expect(await log()).toEqual(['update', 'select', 'update', 'update', 'update']);
		await editor.click(100, 100);
		expect(await log()).toEqual(['update', 'update', 'update', 'change', 'drawn']);
		await editor.click(75, 75);
		expect(await log()).toEqual(['update']);
		await page.keyboard.press('ArrowLeft');
		expect(await log()).toEqual(['update', 'update', 'change']);
		await editor.call('updateArea', 0, { attributes: { href: '/x' } });
		expect(await log()).toEqual(['update', 'change']);
		await editor.call('updateArea', 0, { attributes: { href: '/x' } });// the same again
		expect(await log()).toEqual(['update']);
		await editor.call('updateArea', 0, { attributes: { href: '/y' } }, { commit: false });
		expect(await log()).toEqual(['update']);
		await page.keyboard.press('Delete');
		expect(await log()).toEqual(['select', 'update', 'update', 'change']);
	});

	test('areas are read-only, and a list of them stays as it was', async ({ editor, page }) => {
		await editor.setMap(RECT);
		expect(await page.evaluate(() => {
			const { editor } = window, before = editor.areas;
			editor.updateArea(0, { coords: [1, 2, 3, 4] });
			before[0].coords[0] = 5;
			before[0].attributes.href = 'x';
			return [String(before[0].coords), String(editor.areas[0].coords), 'href' in before[0].attributes];
		})).toEqual(['100,100,200,180', '1,2,3,4', false]);
	});

	test('an area can be changed into another shape', async ({ editor, page }) => {
		await editor.setMap(RECT);
		await editor.call('updateArea', 0, { shape: 'circle', coords: [50, 60, 20] });
		await expect(page.locator('.imgmap-area circle:not(.imgmap-line)')).toHaveCount(1);
		await expect(page.locator('.imgmap-area circle.imgmap-line')).toHaveAttribute('r', '20');
		await expect(page.locator('.imgmap-area rect')).toHaveCount(0);
		expect(await editor.areas()).toMatchObject([{ shape: 'circle', box: [30, 40, 40, 40] }]);
	});
});
