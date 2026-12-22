/**
 *	Map markup in and out: what setMapHTML accepts and what the outputs contain.
 */
import { test, expect, ORIGIN, IMAGE } from './helpers.mjs';

/** Opens the example GUI with sample1.jpg loaded. Confirm dialogs are accepted. */
async function openExample(page) {
	page.on('dialog', (dialog) => dialog.accept());
	await page.goto(`${ORIGIN}/examples/example1.html`);
	await page.evaluate(async (image) => {
		window.gui_loadImage(image);
		await window.myimgmap.pic.decode();
		window.toggleFieldset(document.getElementById('fieldset_html'), 1);
	}, IMAGE);
}

const setExampleMap = (page, areas) => page.evaluate(
	(html) => window.myimgmap.setMapHTML(html), `<map name="m" id="m">${areas}</map>`);

test.describe('escaping', () => {
	const VALUE = `a & b "c" <d> 'e' &amp; &copy=1`;

	/** Parses markup and returns the attributes of the first match, plus its text. */
	const parse = (page, html, selector) => page.evaluate(([h, s]) => {
		const node = new DOMParser().parseFromString(h, 'text/html').querySelector(s);
		const attributes = Object.fromEntries(Array.from(node.attributes, (a) => [a.name, a.value]));
		return { ...attributes, text: node.textContent };
	}, [html, selector]);

	const fill = (page, name) => page.evaluate(([n, value]) => {
		const area = window[n].areas[0];
		area.ahref = area.aalt = area.atitle = area.atarget = value;
		window[n].mapname = window[n].mapid = value;
	}, [name, VALUE]);

	test('writes entities for special characters', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4" href="?a=1&amp;b=2" alt="A &amp; &quot;B&quot; &lt;C&gt;">');
		expect(await editor.call('getMapInnerHTML')).toBe('<area shape="rect" alt="A &amp; &quot;B&quot; &lt;C&gt;" title="A &amp; &quot;B&quot; &lt;C&gt;" coords="1,2,3,4" href="?a=1&amp;b=2" target="" />');
	});

	test('every attribute, the name and the id survive', async ({ editor, page }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4">');
		await fill(page, 'editor');
		const html = await editor.call('getMapHTML');
		expect(await parse(page, html, 'map')).toMatchObject({ id: VALUE, name: VALUE });
		expect(await parse(page, html, 'area')).toMatchObject({ href: VALUE, alt: VALUE, title: VALUE, target: VALUE });
	});

	test('repeated round trips do not escape twice', async ({ editor, page }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4">');
		await fill(page, 'editor');
		const html = await editor.call('getMapHTML');
		for (let i = 0; i < 3; i++) {
			await editor.call('setMapHTML', await editor.call('getMapHTML'));
		}
		// target names are case-insensitive and lowercased on input, as is VALUE
		expect(await editor.call('getMapHTML')).toBe(html);
	});

	test('unusable coordinates cannot break out of the attribute or the label', async ({ editor, page }) => {
		await page.evaluate(() => { window.editor.config.label = '%c'; });
		await editor.setMap('<area shape="rect" coords="&quot;&gt;&lt;img src=x&gt;">');
		expect(await editor.call('getMapInnerHTML')).toContain('coords="&quot;&gt;&lt;img src=x&gt;');
		await expect(page.locator('.imgmap_label')).toContainText('"><img src=x>');
	});

	test('preview still finds a map with a special name', async ({ editor, page }) => {
		await editor.call('setMapHTML', '<map name="a &amp; &quot;b&quot;"><area shape="rect" coords="1,2,3,4"></map>');
		await editor.call('togglePreview');
		expect(await page.evaluate(() => window.editor.pic.getAttribute('usemap') === '#' + window.editor.preview.querySelector('map').name)).toBe(true);
	});

	test('css output is escaped', async ({ page }) => {
		await openExample(page);
		await setExampleMap(page, '<area shape="rect" coords="1,2,30,40">');
		await fill(page, 'myimgmap');
		const html = await page.evaluate(() => window.output_css());
		expect(await parse(page, html, 'div')).toMatchObject({ id: VALUE });
		expect(await parse(page, html, 'a')).toMatchObject({ href: VALUE, alt: VALUE, title: VALUE, target: VALUE, text: VALUE });
	});

	test('labels show area values as text, but keep markup of the format', async ({ editor, page }) => {
		await page.evaluate(() => { window.editor.config.label = '<b>%n</b> %h %a %t'; });
		await editor.setMap('<area shape="rect" coords="1,2,3,4" href="&lt;i&gt;h" alt="&lt;img src=x onerror=window.hit=1&gt;" title="&lt;u&gt;t">');
		await expect(page.locator('.imgmap_label')).toHaveText('0 <i>h <img src=x onerror=window.hit=1> <u>t');
		await expect(page.locator('.imgmap_label b')).toHaveCount(1);
		await expect(page.locator('.imgmap_label img')).toHaveCount(0);
	});
});

test.describe('self_closing config option', () => {
	const AREAS = '<area shape="rect" coords="1,2,3,4"><area shape="circle" coords="50,50,10">';

	test('is on by default', async ({ editor }) => {
		await editor.setMap(AREAS);
		expect((await editor.call('getMapInnerHTML')).match(/ \/>/g)).toHaveLength(2);
	});

	test('can be turned off for HTML 4', async ({ editor }) => {
		await editor.open({ self_closing: false });
		await editor.setMap(AREAS);
		const html = await editor.call('getMapHTML');
		expect(html).not.toContain('/>');
		expect(html).toContain('target=""><area');
		await editor.call('setMapHTML', html);
		expect(await editor.coords()).toEqual(['1,2,3,4', '50,50,10']);
	});
});

const exampleShapes = (page) => page.evaluate(() => window.myimgmap.areas
	.filter((a) => a && a.shape !== 'undefined').map((a) => `${a.shape} ${a.lastInput}`));

const code = (page) => page.locator('#html_container');

test.describe('setMapHTML input', () => {
	const MAP = '<map name="new" id="new"><area shape="rect" coords="5,6,70,80"></map>';

	for (const [name, before] of [
		['whitespace', '\n\t '],
		['a comment', '<!-- my map -->'],
		['an image', '<img src="x.jpg" usemap="#new">'],
		['a wrapper element', '<div><p>text</p>']
	]) {
		test(`finds the map after ${name}`, async ({ editor }) => {
			expect(await editor.call('setMapHTML', before + MAP)).toBe(true);
			expect(await editor.coords()).toEqual(['5,6,70,80']);
			expect(await editor.call('getMapName')).toBe('new');
		});
	}

	for (const [name, input] of [
		['other markup', '<p>no map</p>'],
		['a lone area', '<area shape="rect" coords="5,6,70,80">'],
		['plain text', 'oops'],
		['an empty string', ''],
		['null', null]
	]) {
		test(`keeps the areas when given ${name}`, async ({ editor }) => {
			await editor.setMap('<area shape="rect" coords="1,2,30,40" href="/x">');
			const html = await editor.call('getMapHTML');
			await editor.clearEvents();
			expect(await editor.call('setMapHTML', input)).toBe(false);
			expect(await editor.call('getMapHTML')).toBe(html);
			expect(await editor.events('onRemoveArea')).toEqual([]);
		});
	}

	test('an empty map still clears the areas', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="1,2,30,40">');
		expect(await editor.setMap('')).toBe(true);
		expect(await editor.areas()).toEqual([]);
	});

	test('does not load or run anything in the markup', async ({ editor, page }) => {
		const requests = [];
		page.on('request', (request) => requests.push(request.url()));
		await editor.call('setMapHTML', '<img src="/missing.png" onerror="window.hit = 1">' + MAP);
		// a second image, requested later, tells when the first would have failed
		await page.evaluate(() => new Promise((resolve) => {
			const img = new Image();
			img.onerror = resolve;
			img.src = '/marker.png';
		}));
		expect(requests).toEqual([`${ORIGIN}/marker.png`]);
		expect(await page.evaluate(() => window.hit)).toBeUndefined();
	});
});

test.describe('editing the code in example1', () => {
	const AREA = '<area shape="rect" coords="200,20,260,60" href="b" alt="b" />';

	test.beforeEach(async ({ page }) => {
		await openExample(page);
		await setExampleMap(page, '<area shape="rect" coords="10,20,110,70" href="a">');
	});

	/** Types into the code box and leaves it. */
	async function edit(page, change) {
		await code(page).focus();
		await code(page).fill(change(await code(page).inputValue()));
		await code(page).blur();
	}

	test('a copied area is added', async ({ page }) => {
		await edit(page, (html) => html.replace('<!--', AREA + '<!--'));
		expect(await exampleShapes(page)).toEqual(['rect 10,20,110,70', 'rect 200,20,260,60']);
	});

	test('a line break before the map does not lose the shapes', async ({ page }) => {
		await edit(page, (html) => '\n' + html.replace('<!--', AREA + '<!--'));
		expect(await exampleShapes(page)).toEqual(['rect 10,20,110,70', 'rect 200,20,260,60']);
	});

	for (const [name, change] of [
		['before', (html) => AREA + html],
		['after', (html) => html + AREA]
	]) {
		test(`an area pasted ${name} the map does not lose the shapes`, async ({ page }) => {
			await edit(page, change);
			expect(await exampleShapes(page)).toEqual(['rect 10,20,110,70']);
		});
	}

	test('pasting over everything with a lone area keeps the shapes and says so', async ({ page }) => {
		await edit(page, () => AREA);
		expect(await exampleShapes(page)).toEqual(['rect 10,20,110,70']);
		await expect(page.locator('#status_container')).toContainText('No image map found');
		await expect(code(page)).toHaveValue(AREA);
	});
});

test.describe('event handler attributes', () => {
	const AREA = `<area shape="rect" coords="10,10,200,200" href="#" onclick="hit('a &amp; &quot;b&quot;')" onmouseover="hit('over')" onmousedown="hit('down')">`;

	test.beforeEach(async ({ editor, page }) => {
		await page.evaluate(() => {
			window.hits = [];
			window.hit = (what) => window.hits.push(what);
		});
		await editor.setMap(AREA);
	});

	const hits = (page) => page.evaluate(() => window.hits);

	test('survive the round trip', async ({ editor }) => {
		const html = await editor.call('getMapHTML');
		expect(html).toContain(`target="" onclick="hit('a &amp; &quot;b&quot;')" onmouseover="hit('over')" onmousedown="hit('down')" />`);
		await editor.call('setMapHTML', html);
		expect(await editor.call('getMapHTML')).toBe(html);
	});

	test('survive moving the area', async ({ editor }) => {
		await editor.drag([100, 100], [150, 130]);
		expect(await editor.coords()).not.toEqual(['10,10,200,200']);
		expect(await editor.call('getMapHTML')).toContain('onclick=');
	});

	test('are read from a DOM map', async ({ editor, page }) => {
		await page.evaluate((area) => {
			const holder = document.createElement('div');
			holder.innerHTML = `<map name="dom">${area}</map>`;
			window.editor.setMapHTML(holder.firstChild);
		}, AREA);
		expect(await editor.call('getMapHTML')).toContain(`onmouseover="hit('over')"`);
	});

	test('do not run in the editor', async ({ editor, page }) => {
		await editor.click(100, 100);
		await editor.drag([100, 100], [120, 120]);
		expect(await hits(page)).toEqual([]);
	});

	test('do not run in preview mode and are back afterwards', async ({ editor, page }) => {
		await editor.call('togglePreview');
		await editor.click(100, 100);
		expect(await page.evaluate(() => document.querySelector('#pic_container area').outerHTML)).not.toMatch(/ on\w+=/);
		expect(await hits(page)).toEqual([]);
		await editor.call('togglePreview');
		expect(await editor.call('getMapHTML')).toContain('onclick=');
	});
});

test.describe('ASP.NET output', () => {
	test('writes a hot spot for each shape', async ({ page }) => {
		await openExample(page);
		await setExampleMap(page, '<area shape="rect" coords="8,9,172,72" href="~/a.aspx?x=1&amp;y=2" alt="A &quot;1&quot;" target="_blank">' +
			'<area shape="circle" coords="100,120,50" href="b">' +
			'<area shape="poly" coords="10,20,60,20,30,120">');
		await page.locator('#dd_output').selectOption('aspnet');
		const lines = (await code(page).inputValue()).split('\n');
		expect(lines[0]).toMatch(/^<asp:ImageMap ID="m" runat="server" ImageUrl="http[^"]+sample1\.jpg">$/);
		expect(lines.slice(1, 5)).toEqual([
			'\t<asp:RectangleHotSpot Left="8" Top="9" Right="172" Bottom="72" HotSpotMode="Navigate" NavigateUrl="~/a.aspx?x=1&amp;y=2" AlternateText="A &quot;1&quot;" Target="_blank" />',
			'\t<asp:CircleHotSpot X="100" Y="120" Radius="50" HotSpotMode="Navigate" NavigateUrl="b" AlternateText="" Target="" />',
			'\t<asp:PolygonHotSpot Coordinates="10,20,60,20,30,120" HotSpotMode="Inactive" AlternateText="" Target="" />',
			'</asp:ImageMap>'
		]);
		await expect(page.locator('#output_help')).toContainText('ASP.NET');
	});

	test('makes a valid control ID out of the map name', async ({ page }) => {
		await openExample(page);
		await page.evaluate(() => window.myimgmap.setMapHTML('<map id="1 my-map"></map>'));
		await page.locator('#dd_output').selectOption('aspnet');
		expect(await code(page).inputValue()).toContain('ID="_1_my_map"');
	});
});

test.describe('CSS output in percentages', () => {
	const AREAS = '<area shape="rect" coords="70,99,350,198" href="a"><area shape="rect" coords="10,20,110,70" href="b">';

	test('is relative to the image, whatever the zoom', async ({ page }) => {
		await openExample(page);// image is 700x396
		await setExampleMap(page, AREAS);
		await page.locator('#dd_output').selectOption('css_percent');
		const html = await code(page).inputValue();
		expect(html).toContain('top: 25%; left: 10%; width: 40%; height: 25%;');
		expect(html).not.toContain('px');
		await page.locator('#dd_zoom').selectOption('2');
		expect(await code(page).inputValue()).toBe(html);
	});

	test('follows a resized image', async ({ page }) => {
		await openExample(page);
		await setExampleMap(page, AREAS);
		await page.locator('#dd_output').selectOption('css_percent');
		const boxes = await page.evaluate(([html, image]) => {
			document.body.innerHTML = `<div style="position: relative; width: 350px"><img src="${image}" style="display: block; width: 100%; height: 198px">${html}</div>`;
			const origin = document.querySelector('img').getBoundingClientRect();
			return Array.from(document.querySelectorAll('a'), (a) => {
				const box = a.getBoundingClientRect();
				return [box.left - origin.left, box.top - origin.top, box.width, box.height].map(Math.round);
			});
		}, [await code(page).inputValue(), IMAGE]);
		expect(boxes).toEqual([[35, 50, 140, 50], [5, 10, 50, 25]]);
	});

	test('new areas are limited to rectangles, as in the pixel output', async ({ page }) => {
		await openExample(page);
		await setExampleMap(page, '<area shape="circle" coords="100,100,50">');
		await page.locator('#dd_output').selectOption('css_percent');
		expect(await exampleShapes(page)).toEqual(['rect 50,50,150,150']);
		await expect(page.locator('.img_shape').first().locator('option')).toHaveCount(1);
	});

	test('the pixel output is unchanged', async ({ page }) => {
		await openExample(page);
		await setExampleMap(page, AREAS);
		await page.locator('#dd_output').selectOption('css');
		expect(await code(page).inputValue()).toContain('top: 99px; left: 70px; width: 280px; height: 99px;');
	});
});
