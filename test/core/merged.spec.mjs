/** Undo, the select tool, corners of polygons, the order of overlapping areas, and moving through them with the keyboard. */
import { test, expect, IMAGE, ORIGIN } from './helpers.mjs';

const LARGE = '<area shape="rect" coords="100,100,400,300" href="/large">';
const SMALL = '<area shape="rect" coords="200,150,300,250" href="/small">';
const POLY = '<area shape="poly" coords="100,100,300,100,300,300">';
const can = (editor) => editor.page.evaluate(() => [window.editor.canUndo, window.editor.canRedo]);
const ids = async (editor) => (await editor.areas()).map(({ id }) => id);
/** The areas on the screen, the topmost first. */
const stack = (editor) => editor.page.evaluate(() => [...document.querySelectorAll('.imgmap-area')].map((g) => Number(g.dataset.id)).reverse());

test.describe('undo', () => {
	test('goes back and forward through every kind of change, keeping ids', async ({ editor }) => {
		await editor.setMap(LARGE + SMALL);
		await editor.call('clearHistory');
		expect(await can(editor)).toEqual([false, false]);
		const states = [await editor.call('getMapHTML')];
		for (const change of [
			() => editor.drag([500, 50], [600, 150]),
			() => editor.call('updateArea', 0, { attributes: { href: '/x' } }),
			() => editor.call('moveArea', 1, 0),
			() => editor.set('name', 'other'),
			() => editor.call('removeArea', 0),
			() => editor.setMap(POLY),
			() => editor.call('clear')
		]) {
			await change();
			states.push(await editor.call('getMapHTML'));
		}
		expect(new Set(states).size).toBe(states.length);
		for (const state of states.slice(0, -1).reverse()) {
			await editor.call('undo');
			expect(await editor.call('getMapHTML')).toBe(state);
			expect(await stack(editor)).toEqual(await ids(editor));
		}
		expect(await ids(editor)).toEqual([0, 1]);
		expect(await can(editor)).toEqual([false, true]);
		for (const state of states.slice(1)) {
			await editor.call('redo');
			expect(await editor.call('getMapHTML')).toBe(state);
			expect(await stack(editor)).toEqual(await ids(editor));
		}
		expect(await can(editor)).toEqual([true, false]);
	});

	test('a new area never gets the id of one that came back', async ({ editor }) => {
		await editor.setMap(LARGE + SMALL + POLY);
		await editor.setMap(LARGE);
		await editor.call('undo');
		await editor.call('addArea', { shape: 'rect', coords: [1, 1, 9, 9] });
		expect(await ids(editor)).toEqual([0, 1, 2, 3]);
	});

	test('ids start again when the last area is removed, and stay unique with undo', async ({ editor }) => {
		await editor.setMap(LARGE + SMALL);
		await editor.call('removeArea', 0);
		await editor.call('removeArea', 1);
		await editor.call('addArea', { shape: 'rect', coords: [1, 1, 9, 9] });
		expect(await ids(editor)).toEqual([0]);
		for (let i = 0; i < 3; i++) { await editor.call('undo'); }
		expect(await ids(editor)).toEqual([0, 1]);
		expect(await editor.coords()).toEqual(['100,100,400,300', '200,150,300,250']);
		await editor.call('addArea', { shape: 'rect', coords: [1, 1, 9, 9] });
		expect(await ids(editor)).toEqual([0, 1, 2]);
	});

	test('changes that are not complete are one step, and are not lost', async ({ editor }) => {
		await editor.setMap(LARGE);
		await editor.clearEvents();
		for (const href of ['/a', '/ab', '/abc']) { await editor.call('updateArea', 0, { attributes: { href } }, { commit: false }); }
		expect(await editor.events('change')).toEqual([]);
		await editor.call('undo');
		expect((await editor.areas())[0].href).toBe('/large');
		await editor.call('redo');
		expect((await editor.areas())[0].href).toBe('/abc');
		// cancelling a drag does not take them back
		await editor.call('updateArea', 0, { attributes: { href: '/d' } }, { commit: false });
		await editor.set('tool', 'select');
		await editor.move(150, 120);
		await editor.page.mouse.down();
		await editor.move(180, 130);
		await editor.page.keyboard.press('Escape');
		await editor.page.mouse.up();
		expect(await editor.areas()).toMatchObject([{ href: '/d', coords: '100,100,400,300' }]);
	});

	test('a new change ends redo, and no change is no step', async ({ editor }) => {
		await editor.setMap(LARGE);
		await editor.call('clearHistory');
		await editor.call('updateArea', 0, { attributes: { href: '/large' } });
		expect(await can(editor)).toEqual([false, false]);
		await editor.call('updateArea', 0, { attributes: {} });
		await editor.call('undo');
		await editor.call('select', 0);
		expect(await can(editor)).toEqual([false, true]);
		await editor.call('updateArea', 0, { attributes: { alt: 'x' } });
		expect(await can(editor)).toEqual([true, false]);
	});

	test('takes back corners while drawing, and gives up a drag', async ({ editor, page }) => {
		await editor.setMap(LARGE);
		await editor.call('clearHistory');
		await editor.set('tool', 'poly');
		await editor.click(450, 50);
		await editor.click(550, 50);
		expect(await editor.get('drawing')).toEqual({ shape: 'poly', points: 2 });
		await editor.call('undo');
		expect(await editor.get('drawing')).toEqual({ shape: 'poly', points: 1 });
		await editor.call('undo');
		expect(await editor.get('drawing')).toBeNull();
		expect(await ids(editor)).toEqual([0]);
		await editor.set('tool', 'select');
		await editor.move(150, 120);
		await page.mouse.down();
		await editor.move(180, 130);
		expect(await can(editor)).toEqual([true, false]);
		await editor.call('undo');
		await page.mouse.up();
		expect(await editor.coords()).toEqual(['100,100,400,300']);
		expect(await can(editor)).toEqual([false, false]);
	});

	test('a change from outside while drawing gives up the drawing', async ({ editor, page }) => {
		await editor.setMap(LARGE);
		await editor.click(450, 50);
		await editor.move(500, 90);
		await editor.call('updateArea', 0, { attributes: { href: '/x' } });
		await page.keyboard.press('Escape');
		expect(await editor.areas()).toMatchObject([{ id: 0, href: '/x' }]);
		await editor.call('undo');
		expect(await editor.areas()).toMatchObject([{ id: 0, href: '/large' }]);
	});

	test('holding an arrow key is one step', async ({ editor, page }) => {
		await editor.setMap(LARGE);
		await editor.call('select', 0);
		await editor.call('focus');
		await editor.clearEvents();
		for (let i = 0; i < 4; i++) { await page.keyboard.down('ArrowRight'); }
		await page.keyboard.up('ArrowRight');
		expect(await editor.events('change')).toHaveLength(1);
		expect(await editor.coords()).toEqual(['116,100,416,300']);
		await editor.call('undo');
		expect(await editor.coords()).toEqual(['100,100,400,300']);
	});

	test('keeps the selection, and the keyboard focus in the editor', async ({ editor, page }) => {
		await editor.setMap(LARGE);
		await editor.drag([500, 50], [600, 150]);
		await editor.call('updateArea', 1, { attributes: { href: '/x' } });
		await editor.call('undo');
		expect(await editor.get('selected')).toMatchObject({ id: 1 });
		await editor.call('undo');
		expect(await editor.get('selected')).toBeNull();
		await expect(page.locator('.imgmap-overlay')).toBeFocused();
	});

	test('is limited, and starts again with another image', async ({ editor, page }) => {
		await editor.setMap(LARGE);
		const undone = await page.evaluate(() => {
			for (let i = 0; i < 250; i++) { window.editor.updateArea(0, { attributes: { href: String(i) } }); }
			let count = 0;
			while (window.editor.canUndo) { window.editor.undo(); count++; }
			return count;
		});
		expect(undone).toBe(200);
		await editor.call('loadImage', IMAGE);
		expect(await can(editor)).toEqual([false, false]);
		expect(await editor.get('imageSize')).toEqual({ width: 700, height: 396 });
	});
});

test.describe('order', () => {
	test('a small area drawn on a large one gets the click in the finished page', async ({ editor, page }) => {
		await editor.setMap(LARGE);
		await editor.set('tool', 'circle');
		await editor.drag([200, 150], [300, 250]);
		await editor.call('updateArea', 1, { attributes: { href: '/small' } });
		// and one around both of them
		await editor.set('tool', 'rect');
		await editor.call('select', null);
		await editor.drag([50, 50], [500, 350]);
		await editor.call('updateArea', 2, { attributes: { href: '/around' } });
		expect(await ids(editor)).toEqual([1, 0, 2]);
		expect(await stack(editor)).toEqual([1, 0, 2]);
		const map = await editor.call('getMapHTML');
		await page.route('**/result/**', (route) => route.fulfill({ contentType: 'text/html', body: `<body style="margin:0"><img src="${IMAGE}" usemap="#m">${map.replaceAll('href="/', 'href="/result/')}` }));
		for (const [x, y, target] of [[250, 200, 'small'], [120, 120, 'large'], [70, 70, 'around']]) {
			await page.goto(`${ORIGIN}/result/`);
			await page.mouse.click(x, y);
			await page.waitForURL(`**/result/${target}`);
		}
	});

	test('moveArea() changes markup and stack, and stays within the list', async ({ editor }) => {
		await editor.setMap(LARGE + SMALL + POLY);
		for (const [id, index, expected] of [[1, 0, [1, 0, 2]], [1, -1, [1, 0, 2]], [1, 99, [0, 2, 1]]]) {
			await editor.call('moveArea', id, index);
			expect(await ids(editor)).toEqual(expected);
			expect(await stack(editor)).toEqual(expected);
		}
	});

	test('an area that gets a shape later is put in its place', async ({ editor }) => {
		await editor.setMap(`<area shape="default">${LARGE}`);
		await editor.call('updateArea', 0, { shape: 'rect', coords: [200, 150, 300, 250] });
		expect(await stack(editor)).toEqual([0, 1]);
	});
});

test.describe('tools', () => {
	test('select: changes any area, draws nothing, and unselects next to them', async ({ editor }) => {
		await editor.setMap(SMALL + LARGE);
		await editor.set('tool', 'select');
		await editor.click(120, 120);
		expect(await editor.get('selected')).toMatchObject({ id: 1 });
		await editor.click(250, 200);// on top of the selected one
		expect(await editor.get('selected')).toMatchObject({ id: 0 });
		await editor.drag([500, 50], [600, 150]);
		expect(await editor.get('selected')).toBeNull();
		expect(await editor.areas()).toHaveLength(2);
	});

	test('a shape: draws on others, but the selected one can be changed', async ({ editor }) => {
		await editor.setMap(LARGE);
		await editor.drag([150, 150], [250, 250]);
		await editor.drag([200, 200], [210, 220]);
		await editor.drag([260, 270], [270, 280]);// its corner, from the inside
		expect((await editor.coords())[0]).toBe('160,170,270,280');
		expect(await editor.areas()).toHaveLength(2);
	});

	test('another one ends the drawing: a polygon with three corners is kept, else nothing is', async ({ editor }) => {
		await editor.set('tool', 'poly');
		for (const point of [[100, 100], [200, 100]]) { await editor.click(...point); }
		await editor.set('tool', 'select');
		expect([await editor.get('busy'), await editor.coords()]).toEqual([false, []]);
		await editor.set('tool', 'poly');
		for (const point of [[100, 100], [200, 100], [200, 200]]) { await editor.click(...point); }
		await editor.move(300, 300);
		await editor.set('tool', 'poly');// the same one changes nothing
		expect(await editor.get('busy')).toBe(true);
		await editor.set('tool', 'select');
		expect([await editor.get('busy'), await editor.get('tool'), await editor.coords()]).toEqual([false, 'select', ['100,100,200,100,200,200']]);
		await editor.set('tool', 'rect');
		await editor.click(300, 50);
		await editor.move(400, 90);
		await editor.set('tool', 'circle');
		expect([await editor.get('busy'), await editor.coords()]).toEqual([false, ['100,100,200,100,200,200']]);
	});

	test('anything else is an error', async ({ editor }) => {
		expect(await editor.page.evaluate(() => { try { window.editor.tool = 'bezier'; return null; } catch (error) { return error.name; } })).toBe('RangeError');
		expect(await editor.get('tool')).toBe('rect');
	});

	test('drawn tells what was used, once', async ({ editor, page }) => {
		await page.evaluate(() => { window.pointers = []; window.editor.addEventListener('drawn', ({ detail }) => window.pointers.push(detail.pointerType, detail.area.coords.join())); });
		await editor.drag([50, 50], [100, 100]);
		await editor.drag([60, 60], [70, 70]);
		expect(await page.evaluate(() => window.pointers)).toEqual(['mouse', '50,50,100,100']);
	});
});

test.describe('corners of polygons', () => {
	test.beforeEach(async ({ editor }) => {
		await editor.setMap(POLY);
		await editor.set('tool', 'select');
		await editor.call('select', 0);
		await editor.call('clearHistory');
	});

	test('dragging the middle of a side adds one, a double click removes it', async ({ editor }) => {
		await editor.drag([200, 100], [200, 50]);
		expect(await editor.coords()).toEqual(['100,100,200,50,300,100,300,300']);
		await editor.dblclick(200, 50);
		expect(await editor.coords()).toEqual(['100,100,300,100,300,300']);
		expect(await editor.events('areadblclick')).toEqual([]);
		await editor.dblclick(300, 100);// three are needed
		expect(await editor.coords()).toEqual(['100,100,300,100,300,300']);
		await editor.call('undo');
		await editor.call('undo');
		expect(await can(editor)).toEqual([false, true]);
	});

	test('only pressing there, or cancelling, adds nothing', async ({ editor, page }) => {
		await editor.click(200, 100);
		await editor.move(200, 100);
		await page.mouse.down();
		await editor.move(200, 60);
		await page.keyboard.press('Escape');
		await page.mouse.up();
		expect(await editor.coords()).toEqual(['100,100,300,100,300,300']);
		expect(await can(editor)).toEqual([false, false]);
	});

	test('Backspace removes the corner chosen with Enter, else the area', async ({ editor, page }) => {
		await editor.call('updateArea', 0, { coords: [100, 100, 300, 100, 300, 300, 100, 300] });
		await editor.call('focus');
		await page.keyboard.press('Enter');
		await page.keyboard.press('Backspace');
		expect(await editor.coords()).toEqual(['300,100,300,300,100,300']);
		await page.keyboard.press('Backspace');
		expect(await editor.areas()).toEqual([]);
	});

	test('stepBack(), finish() and cancel()', async ({ editor }) => {
		await editor.call('clear');
		await editor.set('tool', 'poly');
		for (const point of [[100, 100], [200, 100], [200, 200]]) { await editor.click(...point); }
		await editor.call('stepBack');
		await editor.call('finish');
		expect(await editor.get('busy')).toBe(true);
		await editor.click(150, 220);
		await editor.call('finish');
		expect(await editor.coords()).toEqual(['100,100,200,100,150,220']);
		await editor.click(400, 100);
		await editor.call('cancel');
		expect(await editor.areas()).toHaveLength(1);
	});
});

test('Tab goes through the areas in the order of the markup, and out again', async ({ editor, page }) => {
	await page.evaluate(() => {
		document.body.insertAdjacentHTML('afterbegin', '<button id="before">b</button>');
		document.body.insertAdjacentHTML('beforeend', '<button id="after" style="position: absolute; top: 500px">a</button>');
	});
	await editor.setMap(`${LARGE}<area shape="default">${SMALL}`);
	await page.locator('#before').focus();
	const focused = () => page.evaluate(() => document.activeElement.id || document.activeElement.dataset.id || 'image');
	for (const [key, expected] of [['Tab', ['image', '0', '2', 'after']], ['Shift+Tab', ['image', 'before']]]) {
		for (const name of expected) {
			await page.keyboard.press(key);
			expect(await focused()).toBe(name);
		}
	}
	await page.keyboard.press('Tab');
	await page.keyboard.press('Tab');
	for (const name of ['image', 'before']) {
		await page.keyboard.press('Shift+Tab');
		expect(await focused()).toBe(name);
	}
});
