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
