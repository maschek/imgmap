/**
 *	Map markup in and out: what setMapHTML accepts and what the outputs contain.
 */
import { test, expect, ORIGIN } from '../helpers.mjs';

test.describe('escaping', () => {
	const VALUE = `a & b "c" <d> 'e' &amp; &copy=1`;

	/** Parses markup and returns the attributes of the first match, plus its text. */
	const parse = (page, html, selector) => page.evaluate(([h, s]) => {
		const node = new DOMParser().parseFromString(h, 'text/html').querySelector(s);
		const attributes = Object.fromEntries(Array.from(node.attributes, (a) => [a.name, a.value]));
		return { ...attributes, text: node.textContent };
	}, [html, selector]);

	const fill = (page) => page.evaluate((value) => {
		const { editor } = window, entities = value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
		editor.setMapHTML(`<map id="${entities}"><area shape="rect" coords="1,2,3,4"></map>`);
		editor.updateArea(0, { attributes: { href: value, alt: value, title: value, target: value } });
		editor.name = value;
	}, VALUE);

	// 3.0: no title is added, and the attributes keep their order
	test('writes entities for special characters', { tag: '@changed' }, async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4" href="?a=1&amp;b=2" alt="A &amp; &quot;B&quot; &lt;C&gt;">');
		expect(await editor.call('getMapHTML')).toBe('<map name="m" id="m"><area shape="rect" coords="1,2,3,4" href="?a=1&amp;b=2" alt="A &amp; &quot;B&quot; &lt;C&gt;"></map>');
	});

	test('every attribute, the name and the id survive', async ({ editor, page }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4">');
		await fill(page);
		const html = await editor.call('getMapHTML');
		expect(await parse(page, html, 'map')).toMatchObject({ id: VALUE, name: VALUE });
		expect(await parse(page, html, 'area')).toMatchObject({ href: VALUE, alt: VALUE, title: VALUE, target: VALUE });
	});

	test('repeated round trips do not escape twice', async ({ editor, page }) => {
		await editor.setMap('<area shape="rect" coords="1,2,3,4">');
		await fill(page);
		const html = await editor.call('getMapHTML');
		for (let i = 0; i < 3; i++) {
			await editor.call('setMapHTML', await editor.call('getMapHTML'));
		}
		expect(await editor.call('getMapHTML')).toBe(html);
	});

	// 3.0: such an area is kept in the markup but not shown, so there is no label
	test('unusable coordinates cannot break out of the attribute or the label', { tag: '@changed' }, async ({ editor, page }) => {
		await editor.setMap('<area shape="rect" coords="&quot;&gt;&lt;img src=x&gt;">');
		expect(await editor.call('getMapHTML')).toContain('coords="&quot;&gt;&lt;img src=x&gt;');
		await expect(page.locator('.imgmap-label')).toHaveCount(0);
	});

	// 3.0: labels are plain text altogether
	test('labels show area values as text, but keep markup of the format', { tag: '@changed' }, async ({ editor, page }) => {
		await editor.open({ label: ({ id, attributes: { href, alt, title } }) => `<b>${id}</b> ${href} ${alt} ${title}` });
		await editor.setMap('<area shape="rect" coords="1,2,3,4" href="&lt;i&gt;h" alt="&lt;img src=x onerror=window.hit=1&gt;" title="&lt;u&gt;t">');
		await expect(page.locator('.imgmap-label')).toHaveText('<b>0</b> <i>h <img src=x onerror=window.hit=1> <u>t');
		await expect(page.locator('.imgmap-label b')).toHaveCount(0);
		await expect(page.locator('.imgmap-label img')).toHaveCount(0);
	});
});

test.describe('self_closing config option', () => {
	const AREAS = '<area shape="rect" coords="1,2,3,4"><area shape="circle" coords="50,50,10">';

	// 3.0: there is no such option, tags are never self-closing
	test('is on by default', { tag: '@changed' }, async ({ editor }) => {
		await editor.setMap(AREAS);
		expect(await editor.call('getMapHTML')).not.toContain('/>');
	});

});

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
			expect(await editor.get('name')).toBe('new');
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
			expect(await editor.events('update')).toEqual([]);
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

	// 3.0: no empty target is added, and tags are not closed like XML
	test('survive the round trip', { tag: '@changed' }, async ({ editor }) => {
		const html = await editor.call('getMapHTML');
		expect(html).toContain(`href="#" onclick="hit('a &amp; &quot;b&quot;')" onmouseover="hit('over')" onmousedown="hit('down')">`);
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

});

