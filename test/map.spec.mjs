import { test, expect } from './helpers.mjs';

test.describe('setMapHTML', () => {
	for (const [name, shape, coords, expected] of [
		['rect', 'rect', '10,20,110,70', { shape: 'rect', coords: '10,20,110,70', box: [10, 20, 100, 50] }],
		['circle', 'circle', '100,120,50', { shape: 'circle', coords: '100,120,50', box: [50, 70, 100, 100] }],
		['poly', 'poly', '10,20,60,20,30,120', { shape: 'poly', coords: '10,20,60,20,30,120', box: [10, 20, 50, 100] }],
		['circle on the top edge', 'circle', '100,0,50', { shape: 'circle', coords: '100,0,50', box: [50, -50, 100, 100] }],
		['rect over the edge', 'rect', '-10,5,30,40', { shape: 'rect', coords: '-10,5,30,40', box: [-10, 5, 40, 35] }],
		['poly over the edge', 'poly', '-10,20,60,-20,30,120', { shape: 'poly', coords: '-10,20,60,-20,30,120', box: [-10, -20, 70, 140] }],
		['malformed rect', 'rectjunk', 'junk0,0, 020,20 junk', { shape: 'rect', coords: '0,0,20,20', box: [0, 0, 20, 20] }],
		['malformed circle', 'circlejunk', '100  ,100,r100', { shape: 'circle', coords: '100,100,100', box: [0, 0, 200, 200] }],
		['malformed poly', 'polyjunk', ' 0,00,20,20,0,100,', { shape: 'poly', coords: '0,0,20,20,0,100', box: [0, 0, 20, 100] }]
	]) {
		test(`reads ${name}`, async ({ editor }) => {
			expect(await editor.setMap(`<area shape="${shape}" coords="${coords}">`)).toBe(true);
			expect(await editor.areas()).toMatchObject([expected]);
		});
	}

	test('reads attributes, name and id', async ({ editor }) => {
		await editor.call('setMapHTML', '<map name="nav" id="nav-id"><area shape="rect" coords="1,2,3,4" href="/x" alt="Alt" title="Title" target="_BLANK"></map>');
		expect(await editor.areas()).toMatchObject([{ href: '/x', alt: 'Alt', title: 'Title', target: '_blank' }]);
		expect(await editor.call('getMapName')).toBe('nav');
		expect(await editor.call('getMapId')).toBe('nav-id');
	});

	test('uses alt when title is missing', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4" alt="Alt">');
		expect((await editor.areas())[0].title).toBe('Alt');
	});

	test('accepts a DOM map element', async ({ editor, page }) => {
		const result = await page.evaluate(() => {
			const holder = document.createElement('div');
			holder.innerHTML = '<map name="dom"><area shape="rect" coords="1,2,3,4"></map>';
			return window.editor.setMapHTML(holder.firstChild);
		});
		expect(result).toBe(true);
		expect(await editor.coords()).toEqual(['1,2,3,4']);
	});

	test('replaces the previous map', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4"><area shape="rect" coords="5,6,7,8">');
		await editor.setMap('<area shape="circle" coords="50,50,10">');
		expect(await editor.coords()).toEqual(['50,50,10']);
	});

	test('returns false for something that is not a map', async ({ editor }) => {
		expect(await editor.call('setMapHTML', '<p>no map</p>')).toBe(false);
	});
});

test.describe('getMapHTML', () => {
	test('produces the expected markup', async ({ editor }) => {
		await editor.call('setMapHTML', '<map name="m" id="m"><area shape="rect" coords="1,2,3,4" href="/x" alt="A" title="T" target="_top"></map>');
		const html = await editor.call('getMapHTML');
		expect(html).toContain('<map id="m" name="m"><area shape="rect" alt="A" title="T" coords="1,2,3,4" href="/x" target="_top" />');
		expect(html).toMatch(/<\/map>$/);
	});

	test('round-trips through setMapHTML', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="1,2,30,40" href="a" alt="r" target=""><area shape="circle" coords="60,60,20" href="b" alt="c" target=""><area shape="poly" coords="5,5,50,5,20,90" href="c" alt="p" target="">');
		const html = await editor.call('getMapHTML');
		await editor.call('setMapHTML', html);
		expect(await editor.call('getMapHTML')).toBe(html);
	});

	test('skips the pending, not yet drawn area', async ({ editor }) => {
		expect(await editor.call('getMapInnerHTML')).toBe('');
	});

	test('generates one name and uses it for the id', async ({ editor }) => {
		const id = await editor.call('getMapId');
		expect(id).toMatch(/^imgmap\d+$/);
		expect(await editor.call('getMapName')).toBe(id);
	});

	test('leaves the target empty when the area has none', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4">');
		expect(await editor.call('getMapInnerHTML')).toContain('target=""');
	});

	test('keeps quotes in attributes intact', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4" alt="say &quot;hi&quot;">');
		await editor.call('setMapHTML', await editor.call('getMapHTML'));
		expect((await editor.areas())[0].alt).toBe('say "hi"');
	});
});

test.describe('areas', () => {
	const TWO = '<area shape="rect" coords="1,2,3,4"><area shape="rect" coords="5,6,7,8">';

	test('removeArea removes the canvas and label and reports it', async ({ editor, page }) => {
		await editor.setMap(TWO);
		await editor.clearEvents();
		await editor.call('removeArea', 0);
		expect(await editor.coords()).toEqual(['5,6,7,8']);
		await expect(page.locator('#pic_container canvas')).toHaveCount(1);
		await expect(page.locator('.imgmap_label')).toHaveCount(1);
		expect(await editor.events('onRemoveArea')).toEqual([0]);
		expect(await editor.events('onHtmlChanged')).toHaveLength(1);
	});

	test('removeAllAreas updates the html only once', async ({ editor, page }) => {
		await editor.setMap(TWO);
		await editor.clearEvents();
		await editor.call('removeAllAreas');
		expect(await editor.areas()).toEqual([]);
		await expect(page.locator('#pic_container canvas')).toHaveCount(0);
		expect(await editor.events('onRemoveArea')).toEqual([0, 1]);
		expect(await editor.events('onHtmlChanged')).toHaveLength(1);
	});

	test('labels and hints follow the configured format', async ({ editor, page }) => {
		await page.evaluate(() => {
			window.editor.config.label = '%n|%c|%a';
			window.editor.config.hint = '%h %t';
		});
		await editor.setMap('<area shape="rect" coords="1,2,3,4" href="u" alt="A" title="T">');
		await expect(page.locator('.imgmap_label')).toHaveText('0|1,2,3,4|A');
		await expect(page.locator('#pic_container canvas')).toHaveAttribute('title', 'u T');
	});

	test('handles a hundred areas', async ({ editor }) => {
		const expected = Array.from({ length: 100 }, (_, i) => {
			const x = (i % 10) * 30, y = Math.floor(i / 10) * 30;
			return `${x},${y},${x + 30},${y + 30}`;
		});
		await editor.setMap(expected.map((c) => `<area shape="rect" coords="${c}">`).join(''));
		expect(await editor.coords()).toEqual(expected);
	});
});

test.describe('scaleAllAreas', () => {
	test('scales the drawing but not the resulting coordinates', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="10,20,110,70"><area shape="poly" coords="10,20,60,20,30,120">');
		await editor.call('scaleAllAreas', 2);
		const areas = await editor.areas();
		expect(areas.map((a) => a.coords)).toEqual(['10,20,110,70', '10,20,60,20,30,120']);
		expect(areas.map((a) => a.box)).toEqual([[20, 40, 200, 100], [20, 40, 100, 200]]);
	});

	test('noscale output uses the on-screen coordinates', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="10,20,110,70">');
		await editor.call('scaleAllAreas', 2);
		expect(await editor.call('getMapInnerHTML', 'noscale')).toContain('coords="20,40,220,140"');
	});

	test('keeps circle coordinates', async ({ editor }) => {
		await editor.setMap('<area shape="circle" coords="100,100,50">');
		await editor.call('scaleAllAreas', 2);
		await editor.call('scaleAllAreas', 1);
		expect(await editor.coords()).toEqual(['100,100,50']);
	});
});
