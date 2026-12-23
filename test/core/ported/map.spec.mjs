import { test, expect } from '../helpers.mjs';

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

	// 3.0: `target` keeps its case (audit B5), and the id is an attribute like any other
	test('reads attributes, name and id', { tag: '@changed' }, async ({ editor }) => {
		await editor.call('setMapHTML', '<map name="nav" id="nav-id"><area shape="rect" coords="1,2,3,4" href="/x" alt="Alt" title="Title" target="_BLANK"></map>');
		expect(await editor.areas()).toMatchObject([{ href: '/x', alt: 'Alt', title: 'Title', target: '_BLANK' }]);
		expect(await editor.get('name')).toBe('nav');
		expect(await editor.call('getMapHTML')).toContain('<map name="nav" id="nav-id">');
	});

	// 3.0: nothing is added to the markup
	test('uses alt when title is missing', { tag: '@changed' }, async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4" alt="Alt">');
		expect((await editor.areas())[0].title).toBe('');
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
	// 3.0: coords come first, other attributes keep their order, and tags are not closed like XML
	test('produces the expected markup', { tag: '@changed' }, async ({ editor }) => {
		await editor.call('setMapHTML', '<map name="m" id="m"><area shape="rect" coords="1,2,3,4" href="/x" alt="A" title="T" target="_top"></map>');
		const html = await editor.call('getMapHTML');
		expect(html).toContain('<map name="m" id="m"><area shape="rect" coords="1,2,3,4" href="/x" alt="A" title="T" target="_top">');
		expect(html).toMatch(/<\/map>$/);
	});

	test('round-trips through setMapHTML', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="1,2,30,40" href="a" alt="r" target=""><area shape="circle" coords="60,60,20" href="b" alt="c" target=""><area shape="poly" coords="5,5,50,5,20,90" href="c" alt="p" target="">');
		const html = await editor.call('getMapHTML');
		await editor.call('setMapHTML', html);
		expect(await editor.call('getMapHTML')).toBe(html);
	});

	test('skips the pending, not yet drawn area', async ({ editor }) => {
		expect(await editor.call('getMapHTML')).toMatch(/^<map name="[^"]*"><\/map>$/);
	});

	// 3.0: the id is optional and not generated
	test('generates one name and uses it for the id', { tag: '@changed' }, async ({ editor }) => {
		const name = await editor.get('name');
		expect(name).toMatch(/^imgmap\d+$/);
		expect(await editor.call('getMapHTML')).toBe(`<map name="${name}"></map>`);
	});

	// 3.0: attributes that are not there are not written
	test('leaves the target empty when the area has none', { tag: '@changed' }, async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4">');
		expect(await editor.call('getMapHTML')).toContain('<area shape="rect" coords="1,2,3,4">');
	});

	test('keeps quotes in attributes intact', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4" alt="say &quot;hi&quot;">');
		await editor.call('setMapHTML', await editor.call('getMapHTML'));
		expect((await editor.areas())[0].alt).toBe('say "hi"');
	});
});

test.describe('areas', () => {
	const TWO = '<area shape="rect" coords="1,2,3,4"><area shape="rect" coords="5,6,7,8">';

	// 3.0: one `change` instead of onRemoveArea and onHtmlChanged
	test('removeArea removes the canvas and label and reports it', { tag: '@changed' }, async ({ editor, page }) => {
		await editor.setMap(TWO);
		await editor.clearEvents();
		await editor.call('removeArea', 0);
		expect(await editor.coords()).toEqual(['5,6,7,8']);
		await expect(page.locator('.imgmap-area')).toHaveCount(1);
		await expect(page.locator('.imgmap-label')).toHaveCount(1);
		expect(await editor.events('change')).toHaveLength(1);
	});

	// 3.0: one `change` instead of onRemoveArea for each area
	test('removeAllAreas updates the html only once', { tag: '@changed' }, async ({ editor, page }) => {
		await editor.setMap(TWO);
		await editor.clearEvents();
		await editor.call('clear');
		expect(await editor.areas()).toEqual([]);
		await expect(page.locator('.imgmap-area')).toHaveCount(0);
		expect(await editor.events('update')).toHaveLength(1);
		expect(await editor.events('change')).toHaveLength(1);
	});

	// 3.0: a function instead of a format string; no hints
	test('labels and hints follow the configured format', { tag: '@changed' }, async ({ editor, page }) => {
		await editor.open({ label: ({ id, coords, attributes }) => `${id}|${coords}|${attributes.alt}` });
		await editor.setMap('<area shape="rect" coords="1,2,3,4" href="u" alt="A" title="T">');
		await expect(page.locator('.imgmap-label')).toHaveText('0|1,2,3,4|A');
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
		await editor.zoom(2);
		const areas = await editor.areas();
		expect(areas.map((a) => a.coords)).toEqual(['10,20,110,70', '10,20,60,20,30,120']);
		expect(areas.map((a) => a.box)).toEqual([[20, 40, 200, 100], [20, 40, 100, 200]]);
	});

	test('keeps circle coordinates', async ({ editor }) => {
		await editor.setMap('<area shape="circle" coords="100,100,50">');
		await editor.zoom(2);
		await editor.zoom(1);
		expect(await editor.coords()).toEqual(['100,100,50']);
	});
});

test.describe('getMapHTML', () => {
	const areas = async (editor) => (await editor.call('getMapHTML')).replace(/^<map[^>]*>|<\/map>$/g, '');

	// 3.0: nothing is added
	test('keeps attributes it does not know', { tag: '@changed' }, async ({ editor }) => {
		const attributes = 'rel="noopener nofollow" class="a b" id="x1" data-id="7" data-json="{&quot;a&quot;:1}" aria-label="A &amp; B" download="" hreflang="de" onclick="go()"';
		await editor.set('tool', 'select');
		await editor.setMap(`<area shape="rect" coords="1,2,31,42" alt="A" ${attributes}>`);
		for (let i = 0; i < 2; i++) {
			expect(await areas(editor)).toBe(`<area shape="rect" coords="1,2,31,42" alt="A" ${attributes}>`);
			await editor.call('setMapHTML', await editor.call('getMapHTML'));
		}
		// moving the area does not change them
		await editor.drag([15, 20], [115, 120]);
		expect(await areas(editor)).toBe(`<area shape="rect" coords="101,102,131,142" alt="A" ${attributes}>`);
	});

	test('drops the working copies of attributes made by rich text editors', { tag: '@changed' }, async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4" href="new" mce_href="old" data-mce-href="old" data-cke-saved-href="old" _moz_x="1" a"b="2">');
		expect(await areas(editor)).toBe('<area shape="rect" coords="1,2,3,4" href="new">');
	});

	// 3.0: the case of keywords is not touched either; browsers do not mind
	test('keeps the case of window names, but not of keywords', { tag: '@changed' }, async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4" target="MyFrame"><area shape="rect" coords="1,2,3,4" target="_TOP">');
		expect((await editor.areas()).map((a) => a.target)).toEqual(['MyFrame', '_TOP']);
	});
});

test.describe('areas without coordinates', () => {
	const RECT = '<area shape="rect" coords="10,20,110,70" href="a">', DEFAULT = '<area shape="default" href="b" alt="All">';
	const areas = async (editor) => (await editor.call('getMapHTML')).replace(/^<map[^>]*>|<\/map>$/g, '');

	for (const [name, html] of [
		['the default shape', RECT + DEFAULT],
		['the default shape at the front', DEFAULT + RECT],
		['a rect', `${RECT}<area shape="rect" href="c">`],
		['a circle and a polygon', `<area shape="circle" href="c"><area shape="poly" href="d">${RECT}`]
	]) {
		test(`keeps ${name}, but shows nothing for it`, async ({ editor, page }) => {
			await editor.setMap(html);
			await editor.zoom(2);
			expect(await areas(editor)).toBe(html);
			await expect(page.locator('.imgmap-area')).toHaveCount(1);
			await expect(page.locator('.imgmap-label')).toHaveCount(1);
		});
	}

	// 3.0: kept as they are
	test('ignores coordinates given for the default shape', { tag: '@changed' }, async ({ editor, page }) => {
		await editor.setMap('<area shape="default" coords="1,2,3,4" href="b">');
		expect(await areas(editor)).toBe('<area shape="default" coords="1,2,3,4" href="b">');
		await expect(page.locator('.imgmap-area')).toHaveCount(0);
	});

	// 3.0: before it, because the default shape covers the whole image
	test('a new area can be drawn next to the default shape', { tag: '@changed' }, async ({ editor }) => {
		await editor.setMap(RECT + DEFAULT);
		await editor.drag([200, 100], [260, 150]);
		expect(await editor.areas()).toMatchObject([{ shape: 'rect' }, { shape: 'rect', box: [200, 100, 60, 50] }, { shape: 'default' }]);
		expect(await areas(editor)).toBe(`${RECT}<area shape="rect" coords="200,100,260,150">${DEFAULT}`);
	});

	test('a missing rect can be given coordinates', async ({ editor, page }) => {
		// also instead of unusable ones
		await editor.setMap('<area shape="rect" coords="10,20" href="c">');
		await editor.call('updateArea', 0, { coords: [200, 100, 260, 150] });
		expect(await areas(editor)).toBe('<area shape="rect" coords="200,100,260,150" href="c">');
		await expect(page.locator('.imgmap-area')).toHaveCount(1);
	});
});
