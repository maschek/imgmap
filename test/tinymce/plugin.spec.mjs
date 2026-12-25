/** The plugin in the current TinyMCE and HugeRTE, and briefly in older versions. */
import { AREAS, expect, IMAGE, MAPPED, PLAIN, test } from './helpers.mjs';

// loading a whole text editor, sometimes several times, takes long in WebKit on a busy computer
test.describe.configure({ timeout: 45000 });

const RECT = /^\d+,\d+,\d+,\d+$/;

for (const build of ['tinymce', 'hugerte', 'tinymce7', 'tinymce6']) {
	test(`${build}: draws a new map, and edits it`, async ({ tiny }) => {
		await tiny.open(PLAIN, { build, options: { convert_urls: false } });
		await tiny.edit();
		await tiny.drag(50, 60, 150, 160);
		await tiny.tag.getByLabel('Link', { exact: true }).fill('/new?a=1&b="2"');
		await tiny.save();
		await expect(tiny.dialog).toHaveCount(0);
		const [{ name, areas }] = await tiny.maps();
		expect(name).toMatch(/^imgmap\d+$/);
		expect(areas).toEqual([{ shape: 'rect', coords: expect.stringMatching(RECT), href: '/new?a=1&b="2"' }]);

		// a click on an area selects the image
		await tiny.edit({ position: { x: 100, y: 100 } });
		expect(await tiny.tag.evaluate((element) => element.editor.areas.length)).toBe(1);
		await tiny.tag.getByRole('radio', { name: 'Rectangle' }).click();
		await tiny.drag(300, 200, 400, 300);
		await tiny.save();
		await expect.poll(async () => (await tiny.maps())[0].areas.length).toBe(2);
		expect((await tiny.maps())[0].name).toBe(name);
	});
}

for (const build of ['tinymce', 'hugerte']) {
	test.describe(build, () => {
		test('leaves maps as they are', async ({ tiny }) => {
			await tiny.open(MAPPED, { build });
			const before = await tiny.html();
			expect(before).toContain('usemap="#m"');
			expect(before).not.toContain('data-mce');
			await tiny.edit();
			await tiny.save();
			await expect(tiny.dialog).toHaveCount(0);
			expect(await tiny.html()).toBe(before);
			expect(await tiny.page.evaluate(() => window.tiny.undoManager.hasUndo())).toBe(false);
		});

		test('cancel changes nothing, save is one step to undo', async ({ tiny }) => {
			await tiny.open(MAPPED, { build });
			const before = await tiny.html();
			await tiny.edit();
			await tiny.tag.evaluate((element) => { element.editor.addArea({ shape: 'rect', coords: [400, 20, 500, 90] }); });
			await tiny.dialog.getByRole('button', { name: 'Cancel' }).last().click();
			await expect(tiny.dialog).toHaveCount(0);
			expect(await tiny.html()).toBe(before);

			await tiny.edit();
			await tiny.tag.evaluate((element) => {
				element.editor.addArea({ shape: 'rect', coords: [400, 20, 500, 90] });
				element.editor.updatePicture({ alt: 'Better' });
			});
			await tiny.save();
			await expect.poll(async () => (await tiny.maps())[0].areas.length).toBe(4);
			expect(await tiny.html()).toContain('alt="Better"');
			await tiny.page.evaluate(() => window.tiny.undoManager.undo());
			expect(await tiny.html()).toBe(before);
			await tiny.page.evaluate(() => window.tiny.undoManager.redo());
			expect((await tiny.maps())[0].areas).toHaveLength(4);
		});

		test('without areas there is no map', async ({ tiny }) => {
			await tiny.open(MAPPED, { build });
			await tiny.edit();
			await tiny.tag.evaluate((element) => element.editor.clear());
			await tiny.save();
			await expect(tiny.dialog).toHaveCount(0);
			expect(await tiny.html()).not.toMatch(/map/);
		});

		test('a copied image gets its own map', async ({ tiny }) => {
			await tiny.open(MAPPED.replace('<p>After</p>', `<p><img src="${IMAGE}" alt="copy" width="700" height="396" usemap="#m"></p>`), { build });
			await tiny.edit({ n: 1 });
			await tiny.tag.evaluate(({ editor }) => editor.removeArea(editor.areas[0].id));
			await tiny.save();
			await expect(tiny.dialog).toHaveCount(0);
			const maps = await tiny.maps();
			expect(maps.map(({ name, areas }) => [name, areas.length])).toEqual([['m', 3], ['m-2', 2]]);
			expect(await tiny.html()).toContain('id="m-2"');
		});

		test('a map that was copied with its image is replaced', async ({ tiny }) => {
			await tiny.open(MAPPED + MAPPED, { build });
			await tiny.edit({ n: 1 });
			await tiny.tag.evaluate(({ editor }) => editor.removeArea(editor.areas[0].id));
			await tiny.save();
			await expect(tiny.dialog).toHaveCount(0);
			expect((await tiny.maps()).map(({ name, areas }) => [name, areas.length])).toEqual([['m', 3], ['m-2', 2]]);
			expect((await tiny.html()).match(/<map/g)).toHaveLength(2);
		});

		test('no scripts get in', async ({ tiny }) => {
			await tiny.open(PLAIN, { build });
			await tiny.edit();
			await tiny.tag.evaluate(({ editor }) => editor.addArea({
				shape: 'rect', coords: [1, 2, 30, 40], attributes: { href: ' java\tscript:alert(1)', onclick: 'alert(1)', alt: 'a' }
			}));
			await tiny.save();
			await expect(tiny.dialog).toHaveCount(0);
			expect(await tiny.html()).not.toMatch(/script|onclick/);
			expect(await tiny.page.evaluate(() => window.tiny.getBody().innerHTML)).not.toMatch(/script:|onclick/);
			expect((await tiny.maps())[0].areas).toEqual([{ shape: 'rect', coords: '1,2,30,40', alt: 'a' }]);
		});

		test('the button follows the selection', async ({ tiny }) => {
			await tiny.open(MAPPED + PLAIN, { build });
			await tiny.content.getByText('Before').first().click();
			await expect(tiny.button).toBeDisabled();
			await tiny.image(0).click();
			await expect(tiny.button).toBeEnabled();
			await expect(tiny.button).toHaveAttribute('aria-pressed', 'true');
			await tiny.image(1).click();
			await expect(tiny.button).toHaveAttribute('aria-pressed', 'false');
			await tiny.page.evaluate(() => window.tiny.mode.set('readonly'));
			await expect(tiny.button).toBeDisabled();
		});

		test('is in the context menu', async ({ tiny }) => {
			await tiny.open(MAPPED, { build });
			await tiny.image().click({ button: 'right', position: { x: 60, y: 60 } });
			await tiny.page.getByRole(/** @type {any} */ ('menuitemcheckbox'), { name: /^Image map/ }).click();
			await tiny.ready();
		});

		test('is German in a German editor', async ({ tiny }) => {
			await tiny.open(PLAIN, { build, options: { language: 'de' }, strings: { Save: 'Speichern', Cancel: 'Abbrechen' } });
			await tiny.edit();
			await expect(tiny.dialog).toHaveAccessibleName('Imagemap');
			await expect(tiny.tag.getByRole('radio', { name: 'Rechteck' })).toBeVisible();
			await tiny.drag(50, 60, 150, 160);
			await tiny.save();
			await expect.poll(async () => (await tiny.maps())[0].areas?.length).toBe(1);
		});
	});
}

test('has the language of the editor, also with a region', async ({ tiny }) => {
	await tiny.open(PLAIN, { options: { language: 'ko_KR' }, strings: { Save: '저장' } });
	await tiny.image().click({ position: { x: 500, y: 60 } });
	await tiny.page.getByRole('button', { name: '이미지 맵 편집' }).click();
	await expect(tiny.page.getByRole('dialog', { name: '이미지 맵' }).getByRole('radio', { name: '사각형' })).toBeVisible();
});

test('images with a caption or a link', async ({ tiny }) => {
	const image = `<img src="${IMAGE}" alt="x" width="700" height="396">`;
	await tiny.open(`<figure class="image">${image}<figcaption>Caption</figcaption></figure><p><a href="/x">${image}</a></p>`, { options: { image_caption: true } });
	for (const n of [0, 1]) {
		await tiny.edit({ n });
		await tiny.tag.evaluate(({ editor }) => { editor.addArea({ shape: 'rect', coords: [1, 2, 30, 40] }); });
		await tiny.save();
		await expect(tiny.dialog).toHaveCount(0);
	}
	expect((await tiny.maps()).map(({ areas }) => areas?.length)).toEqual([1, 1]);
	expect(await tiny.html()).toMatch(/<\/a><map/);
});

test('the address of the image is that of the source, and can be changed', async ({ tiny }) => {
	await tiny.open(MAPPED, { options: { convert_urls: false } });
	await tiny.edit();
	const address = tiny.tag.getByLabel('Address in the HTML', { exact: true });
	await expect(address).toHaveValue(IMAGE);
	await address.fill('/demo/sample2.jpg');
	await tiny.save();
	await expect(tiny.dialog).toHaveCount(0);
	expect(await tiny.html()).toContain('src="/demo/sample2.jpg"');
});

for (const build of ['tinymce', 'hugerte', 'tinymce6']) {
	test(`${build}: fills the dialog, with its title and buttons in view`, async ({ tiny }) => {
		for (const size of [{ width: 1280, height: 900 }, { width: 1280, height: 600 }, { width: 390, height: 800 }, { width: 844, height: 390 }]) {
			await tiny.page.setViewportSize(size);
			await tiny.open(PLAIN, { build, options: { toolbar: 'imgmap' } });
			await tiny.edit({ position: { x: 100, y: 60 } });
			// before anything scrolls to them
			for (const name of ['Close', 'Cancel', 'Save']) {
				await expect(tiny.dialog.getByRole('button', { name, exact: true }), `${name} at ${size.width} x ${size.height}`).toBeInViewport({ ratio: 1 });
			}
			const [body, tag] = await tiny.tag.evaluate((element) => {
				const content = element.closest('.tox-dialog__body-content');
				return [{ width: content.clientWidth, scrolls: content.scrollHeight > content.clientHeight }, { width: element.offsetWidth }];
			});
			// the editor needs 320 pixels, so on a phone held sideways it scrolls
			expect(body.scrolls).toBe(size.height < 400);
			expect(body.width - tag.width).toBeLessThan(40);
		}
	});
}

test('coordinates are for the size in the page', async ({ tiny }) => {
	const sizes = { 'width="350"': [350, 198], 'style="width: 350px"': [350, 198], 'style="width: 50%"': [700, 396], '': [700, 396] };
	for (const [attributes, [width, height]] of Object.entries(sizes)) {
		await tiny.open(`<p><img src="${IMAGE}" alt="x" ${attributes}></p>`);
		await tiny.edit({ position: { x: 20, y: 20 } });
		expect(await tiny.tag.evaluate(({ editor }) => editor.imageSize)).toEqual({ width, height });
	}
});

test('with restricted elements it needs those of maps', async ({ tiny }) => {
	const options = { valid_elements: 'p,img[src|alt|width|height]' };
	const warnings = [];
	tiny.page.on('console', (message) => { if (message.text().startsWith('imgmap:')) { warnings.push(message.text()); } });
	await tiny.open(MAPPED, { options });
	await tiny.image().click();
	await expect(tiny.button).toBeDisabled();
	expect(warnings).toHaveLength(1);
	await tiny.open(MAPPED, { options: { ...options, extended_valid_elements: 'img[src|alt|width|height|usemap],map[name|id],area[shape|coords|href|alt|title|target|rel]' } });
	await tiny.edit();
	await tiny.save();
	await expect(tiny.dialog).toHaveCount(0);
	expect((await tiny.maps())[0].areas).toHaveLength(AREAS.match(/<area/g).length);
	expect(warnings).toHaveLength(1);
});

test('Escape in the editor does not close the dialog, which would lose the changes', async ({ tiny }) => {
	await tiny.open(PLAIN);
	await tiny.edit();
	await tiny.tag.getByRole('radio', { name: 'Polygon' }).click();
	await tiny.drag(50, 60, 50, 60);
	const drawing = () => tiny.tag.evaluate(({ editor }) => editor.drawing);
	expect(await drawing()).not.toBeNull();
	for (let i = 0; i < 3; i++) { await tiny.page.keyboard.press('Escape'); }
	expect(await drawing()).toBeNull();
	await expect(tiny.dialog).toBeVisible();
	await tiny.dialog.getByRole('button', { name: 'Cancel' }).last().focus();
	await tiny.page.keyboard.press('Escape');
	await expect(tiny.dialog).toHaveCount(0);
});

test('Tab reaches the editor and the buttons', async ({ tiny, browserName }) => {
	test.skip(browserName === 'webkit', 'Safari leaves out buttons');
	await tiny.open(PLAIN);
	await tiny.edit();
	const focused = () => tiny.page.evaluate(() => {
		const element = document.activeElement;
		return element?.localName === 'imgmap-editor' ? 'editor' : element?.textContent || element?.getAttribute('aria-label');
	});
	for (const [key, order] of Object.entries({ Tab: ['editor', 'Cancel', 'Save', 'Close', 'editor'], 'Shift+Tab': ['Close', 'Save', 'Cancel', 'editor'] })) {
		await tiny.tag.evaluate((element) => element.focus());
		const visited = ['editor'];
		let inside = 0;
		for (let i = 0; i < 80 && visited.length < order.length + (key === 'Tab' ? 0 : 1); i++) {
			await tiny.page.keyboard.press(key);
			const now = await focused();
			if (now !== visited.at(-1)) { visited.push(now); }
			else { inside++; }
		}
		expect(visited).toEqual(key === 'Tab' ? order : ['editor', ...order]);
		if (key === 'Tab') { expect(inside).toBeGreaterThan(5); }// the controls of the editor
	}
});
