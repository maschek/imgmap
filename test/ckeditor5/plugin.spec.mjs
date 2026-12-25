/** The plugin in the current CKEditor 5. */
import { expect, IMAGE, img, MAP, MAPPED, PLAIN, test } from './helpers.mjs';

// loading a whole text editor, sometimes several times, takes long in WebKit on a busy computer
test.describe.configure({ timeout: 45000 });

const ONE = '<map name="m"><area shape="rect" coords="1,2,30,40" href="/x" alt="X"></map>';

test('draws a new map, and edits it', async ({ ck }) => {
	await ck.open(PLAIN);
	await ck.edit();
	await ck.drag(50, 60, 150, 160);
	await ck.tag.getByLabel('Link', { exact: true }).fill('/new?a=1&b="2"');
	await ck.save();
	const [{ name, areas }] = await ck.maps();
	expect(name).toMatch(/^imgmap\d+$/);
	expect(areas).toEqual([{ shape: 'rect', coords: expect.stringMatching(/^\d+,\d+,\d+,\d+$/), href: '/new?a=1&b="2"' }]);

	await ck.edit({ position: { x: 100, y: 100 } });
	await ck.tag.getByRole('radio', { name: 'Rectangle' }).click();
	await ck.drag(300, 200, 400, 300);
	await ck.save();
	const [after] = await ck.maps();
	expect(after.areas).toHaveLength(2);
	expect(after.name).toBe(name);
});

test('leaves maps as they are', async ({ ck }) => {
	await ck.open(MAPPED);
	const before = await ck.html();
	expect(before).toContain(MAP);
	expect(before).toContain('usemap="#m"');
	await ck.edit();
	expect(await ck.tag.evaluate(({ value }) => value)).toBe(MAP);
	await ck.save();
	expect(await ck.html()).toBe(before);
	expect(await ck.page.evaluate(() => window.ck.commands.get('undo').isEnabled)).toBe(false);
});

const allow = ['img', 'map', 'area'].map((name) => ({ name, attributes: true, classes: true, styles: true }));
for (const [name, settings] of [
	['alone', {}],
	['with General HTML Support', { plugins: ['GeneralHtmlSupport'], config: { htmlSupport: { allow } } }]
]) {
	test(`maps survive wherever they are, ${name}`, async ({ ck }) => {
		await ck.open('', settings);
		const image = img('usemap="#m"');
		const sources = {
			figure: `<figure class="image">${image}${ONE}<figcaption>Caption</figcaption></figure>`,
			text: `<p>a${image}${ONE}b</p>`,
			before: `${ONE}<p>${image}</p>`,
			after: `<p>a${image}</p><p>b</p>${ONE}`,
			formatted: `<p>a${image}<map name="m">\n  <area shape="rect" coords="1,2,30,40" href="/x" alt="X">\n</map>b</p>`,
			link: `<figure class="image"><a href="/y">${image}</a>${ONE}</figure>`,
			inlineLink: `<p>a<a href="/y">${image}</a>${ONE}b</p>`,
			picture: `<figure class="image"><picture><source srcset="${IMAGE}" type="image/jpeg">${image}</picture>${ONE}</figure>`
		};
		for (const [key, html] of Object.entries(sources)) {
			const [one, two] = await ck.page.evaluate((html) => {
				window.ck.setData(html);
				const first = window.ck.getData();
				window.ck.setData(first);
				return [first, window.ck.getData()];
			}, html);
			expect(two, key).toBe(one);
			expect(one.match(/<map/g), `${key}: ${one}`).toHaveLength(1);
			expect(one, key).toContain(ONE);
			expect(one, key).not.toMatch(/<a [^>]*><img[^>]*><map|&nbsp;/);
			expect(one, key).toContain('usemap="#m"');
		}
	});
}

test('a map around the image, or with a text, loses only its place', async ({ ck }) => {
	await ck.open(`<p>a</p><map name="m"><p>${img('usemap="#m"')}</p><p>Text <a href="/z">link</a></p><area shape="rect" coords="1,2,30,40" href="/x" alt="X"></map>`);
	const html = await ck.html();
	expect(html).toContain(ONE);
	expect(html).toContain('Text <a href="/z">link</a>');
	expect(html.match(/<img/g)).toHaveLength(1);
});

test('a map that is elsewhere in the page stays connected', async ({ ck }) => {
	await ck.open(PLAIN.replace('<img', '<img usemap="#other"'));
	expect(await ck.maps()).toEqual([{ name: 'other', areas: null }]);
	await ck.image().click({ position: { x: 300, y: 60 } });
	await expect(ck.button).toHaveAttribute('aria-pressed', 'false');
});

test('cancel changes nothing, save is one step to undo', async ({ ck }) => {
	await ck.open(MAPPED);
	const before = await ck.html();
	await ck.edit();
	await ck.add();
	await ck.dialog.getByRole('button', { name: 'Cancel' }).last().click();
	await expect(ck.dialog).toHaveCount(0);
	expect(await ck.html()).toBe(before);

	await ck.edit();
	await ck.add();
	await ck.tag.evaluate(({ editor }) => { editor.updatePicture({ alt: 'Better', src: '/demo/sample2.jpg' }); });
	await ck.save();
	const after = await ck.html();
	expect((await ck.maps())[0].areas).toHaveLength(4);
	expect(after).toContain('alt="Better"');
	expect(after).toContain('src="/demo/sample2.jpg"');
	await ck.page.evaluate(() => window.ck.execute('undo'));
	expect(await ck.html()).toBe(before);
	await ck.page.evaluate(() => window.ck.execute('redo'));
	expect(await ck.html()).toBe(after);
});

test('without areas there is no map', async ({ ck }) => {
	await ck.open(MAPPED);
	await ck.edit();
	await ck.tag.evaluate(({ editor }) => editor.clear());
	await ck.save();
	expect(await ck.html()).not.toMatch(/map/);
});

test('deleting the image deletes its map', async ({ ck }) => {
	await ck.open(MAPPED);
	await ck.image().click({ position: { x: 300, y: 60 } });
	await ck.page.keyboard.press('Delete');
	await expect.poll(() => ck.html()).not.toMatch(/img|map|area/);
});

test('a copied image gets its own map', async ({ ck }) => {
	await ck.open(MAPPED);
	await ck.page.evaluate(() => {
		const { model } = window.ck, image = model.document.getRoot().getChild(1);
		model.change((writer) => { writer.insert(writer.cloneElement(image), image, 'after'); });
	});
	await ck.edit({ n: 1 });
	await ck.tag.evaluate(({ editor }) => editor.removeArea(editor.areas[0].id));
	await ck.save();
	expect((await ck.maps()).map(({ name, areas }) => [name, areas.length])).toEqual([['m', 3], ['m-2', 2]]);
	expect(await ck.html()).toContain('<map name="m-2" id="m-2">');
});

test('the map is copied and pasted with the image', async ({ ck, browserName }) => {
	test.skip(browserName !== 'chromium', 'only Chromium has a clipboard event with data here');
	await ck.open(MAPPED);
	await ck.image().click({ position: { x: 300, y: 60 } });
	const pasted = await ck.page.evaluate(() => {
		const element = document.querySelector('.ck-editor__editable'), data = new DataTransfer();
		element.dispatchEvent(new ClipboardEvent('copy', { clipboardData: data, bubbles: true, cancelable: true }));
		window.ck.setData('<p>Empty</p>');
		element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
		return data.getData('text/html');
	});
	expect(pasted).toContain('<area');
	expect((await ck.maps()).map(({ areas }) => areas.length)).toEqual([3]);
});

test('no scripts get in', async ({ ck }) => {
	const bad = '<area shape="rect" coords="1,2,30,40" alt="a" href="java\tscript:alert(1)" onclick="alert(1)">';
	await ck.open(PLAIN.replace('<img', '<img usemap="#m"') + `<map name="m" onclick="alert(1)">${bad}</map>`);
	const clean = [{ shape: 'rect', coords: '1,2,30,40', alt: 'a' }];
	expect(await ck.html()).not.toMatch(/script|onclick/);
	expect((await ck.maps())[0].areas).toEqual(clean);
	await ck.edit();
	await ck.tag.evaluate(({ editor }) => editor.addArea({ shape: 'rect', coords: [5, 6, 70, 80], attributes: { href: ' JavaScript:alert(1)', onfocus: 'alert(1)' } }));
	await ck.save();
	expect(await ck.html()).not.toMatch(/script|onclick|onfocus/i);
	expect((await ck.maps())[0].areas).toHaveLength(2);
});

test('the button follows the selection', async ({ ck }) => {
	await ck.open(MAPPED + PLAIN);
	await ck.page.locator('.ck-editor__editable').getByText('Before').first().click();
	await expect(ck.button).toBeDisabled();
	await ck.image(0).click();
	await expect(ck.button).toBeEnabled();
	await expect(ck.button).toHaveAttribute('aria-pressed', 'true');
	await ck.image(1).click();
	await expect(ck.button).toHaveAttribute('aria-pressed', 'false');
	await ck.page.evaluate(() => window.ck.enableReadOnlyMode('test'));
	await expect(ck.button).toBeDisabled();
});

test('is in the toolbar of images and in the menu bar', async ({ ck }) => {
	await ck.open(MAPPED, { config: { menuBar: { isVisible: true } } });
	await ck.image().click({ position: { x: 300, y: 60 } });
	await ck.page.locator('.ck-balloon-panel').getByRole('button', { name: 'Edit image map' }).click();
	await ck.ready();
	await ck.dialog.getByRole('button', { name: 'Cancel' }).last().click();
	await ck.page.getByRole('menuitem', { name: 'Insert' }).click();
	await ck.page.locator('.ck-menu-bar').getByRole('menuitemcheckbox', { name: 'Image map' }).click();
	await ck.ready();
});

test('is German in a German editor', async ({ ck }) => {
	await ck.open(PLAIN, { config: { language: 'de', translations: [{ de: { dictionary: { Save: 'Speichern', Cancel: 'Abbrechen' } } }] } });
	await ck.edit();
	await expect(ck.dialog).toHaveAccessibleName('Imagemap');
	await expect(ck.tag.getByRole('radio', { name: 'Rechteck' })).toBeVisible();
	await ck.add();
	await ck.save();
	expect((await ck.maps())[0].areas).toHaveLength(1);
});

test('has the language of the editor, also with a region', async ({ ck }) => {
	await ck.open(PLAIN, { config: { language: 'pt-br' } });
	await ck.image().click({ position: { x: 300, y: 60 } });
	await ck.page.locator('.ck-toolbar').first().getByRole('button', { name: 'Editar mapa de imagem' }).click();
	await expect(ck.page.getByRole('dialog', { name: 'Mapa de imagem' }).getByRole('radio', { name: 'Retângulo' })).toBeVisible();
});

test('images in a text, with a link', async ({ ck }) => {
	await ck.open(`<p>a <a href="/x">${img()}</a> b</p>`);
	await ck.edit();
	await ck.add();
	await ck.save();
	expect((await ck.maps())[0].areas).toHaveLength(1);
	// somewhere after the link, not in it
	expect(await ck.html()).toMatch(/<\/a>.*<map/);
});

test('coordinates are for the size in the page', async ({ ck }) => {
	const image = (attributes) => `<img src="${IMAGE}" alt="x" ${attributes}>`;
	const sizes = [
		[`<p>${image('width="350" height="198"')}</p>`, 350, 198],
		[`<figure class="image image_resized" style="width:350px">${image('width="700" height="396"')}</figure>`, 350, 198],
		[`<figure class="image image_resized" style="width:50%">${image('width="700" height="396"')}</figure>`, 700, 396],
		[`<p>${image('')}</p>`, 700, 396]
	];
	for (const [html, width, height] of sizes) {
		await ck.open(html);
		await ck.edit({ position: { x: 100, y: 20 } });
		expect(await ck.tag.evaluate(({ editor }) => editor.imageSize), html).toEqual({ width, height });
	}
});

for (const [width, height] of [[1280, 900], [1280, 600], [390, 800], [844, 390]]) {
	test(`fills the dialog, with its title and buttons in view, ${width} x ${height}`, async ({ ck }) => {
		await ck.page.setViewportSize({ width, height });
		await ck.open(PLAIN);
		await ck.edit({ position: { x: 100, y: 60 } });
		for (const button of [ck.dialog.locator('.ck-form__header button'), ck.dialog.getByRole('button', { name: 'Cancel' }).last(), ck.dialog.getByRole('button', { name: 'Save' })]) {
			await expect(button).toBeInViewport({ ratio: 1 });
		}
		expect(await ck.tag.evaluate((element) => element.offsetWidth)).toBeGreaterThanOrEqual(Math.min(1160, width - 40));
	});
}

test('Escape in the editor does not close the dialog, which would lose the changes', async ({ ck }) => {
	await ck.open(PLAIN);
	await ck.edit();
	await ck.tag.getByRole('radio', { name: 'Polygon' }).click();
	await ck.drag(50, 60, 50, 60);
	const drawing = () => ck.tag.evaluate(({ editor }) => editor.drawing);
	expect(await drawing()).not.toBeNull();
	for (let i = 0; i < 3; i++) { await ck.page.keyboard.press('Escape'); }
	expect(await drawing()).toBeNull();
	await expect(ck.dialog).toBeVisible();
	await ck.dialog.getByRole('button', { name: 'Cancel' }).last().focus();
	await ck.page.keyboard.press('Escape');
	await expect(ck.dialog).toHaveCount(0);
});

test('Tab reaches the editor and the buttons', async ({ ck, browserName }) => {
	test.skip(browserName === 'webkit', 'Safari leaves out buttons');
	await ck.open(PLAIN);
	await ck.edit();
	const focused = () => ck.page.evaluate(() => document.activeElement?.localName === 'imgmap-editor' ? 'editor' : document.activeElement?.textContent.trim());
	for (const [key, order] of Object.entries({ Tab: ['editor', 'Cancel', 'Save', 'Close', 'editor'], 'Shift+Tab': ['editor', 'Close', 'Save', 'Cancel', 'editor'] })) {
		await ck.tag.evaluate((element) => element.focus());
		const visited = ['editor'];
		for (let i = 0; i < 80 && visited.length < order.length; i++) {
			await ck.page.keyboard.press(key);
			const now = await focused();
			if (now !== visited.at(-1)) { visited.push(now); }
		}
		expect(visited).toEqual(order);
	}
});
