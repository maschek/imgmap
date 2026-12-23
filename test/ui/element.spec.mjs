/** `<imgmap-editor>` as an element of a page and a field of a form. */
import { expect, IMAGE, MAP, tag, test } from './helpers.mjs';

const sent = (page) => page.evaluate(() => Object.fromEntries(new FormData(document.querySelector('form'))));

test('is a field of a form: sends the map and nothing else, and resets', async ({ ui, page }) => {
	await ui.open(`<form>${tag(MAP, 'alt="Tools"')}</form>`);
	expect(await sent(page)).toEqual({ map: MAP });
	expect(await ui.log()).toEqual(['load']);
	await ui.row(1).click();
	await ui.field('Link').fill('/other');
	await ui.field('Link').press('Enter');// must not send the form
	expect(await sent(page)).toEqual({ map: MAP.replace('/feather', '/other') });
	expect(await ui.log()).toEqual(['change']);
	await page.evaluate(() => document.querySelector('form').reset());
	expect(await sent(page)).toEqual({ map: MAP });
	expect(await ui.get('alt')).toBe('Tools');
	expect(await ui.log()).toEqual([]);
	await expect(ui.button('Undo')).toBeDisabled();
	expect(page.url()).not.toContain('?');
});

test('the property is the current value, the attribute the one at first', async ({ ui, page }) => {
	await ui.open(tag());
	expect(await ui.get('value')).toBe('');
	const attribute = (value) => page.evaluate((v) => document.getElementById('a').setAttribute('value', v), value);
	await attribute(MAP);
	expect(await ui.get('value')).toBe(MAP);
	await ui.set({ value: '' });
	expect(await ui.get('value')).toBe('');
	await attribute(MAP.replace('/feather', '/late'));
	expect(await ui.get('value')).toBe('');
	expect(await ui.log()).toEqual(['load']);
});

test('works before the script is there, and with properties in any order', async ({ ui, page }) => {
	await ui.open('<imgmap-editor id="a"></imgmap-editor>', false);
	await ui.set({ value: MAP, alt: 'Tools', src: IMAGE, strings: { undo: 'Kumoa' } });
	await ui.define();
	await ui.ready();
	expect(await ui.get('value')).toBe(MAP);
	expect(await ui.get('alt')).toBe('Tools');
	await expect(ui.button('Kumoa')).toBeVisible();
	await expect(ui.button('Redo')).toBeVisible();
	await ui.set({ strings: { undo: 'Tagasi' } });
	await expect(ui.button('Tagasi')).toBeVisible();
	await expect(ui.host.locator('.imgmap-area')).toHaveCount(2);
	expect(await ui.get('value')).toBe(MAP);
	expect(await page.evaluate(() => document.getElementById('a').shadowRoot.querySelectorAll('.ui').length)).toBe(1);
});

test('takes the language of the page', async ({ ui, page }) => {
	await ui.open(`<div lang="de-AT">${tag(MAP)}</div>`, false);
	await page.evaluate(async () => {
		const [{ ImgmapEditorElement, define }, { default: de }] = await Promise.all([import('/src/ui/element.js'), import('/src/ui/lang/de.js')]);
		ImgmapEditorElement.translations = { de };
		define();
	});
	await ui.ready();
	await expect(ui.button('Rückgängig')).toBeVisible();
	await expect(ui.host.getByRole('tab', { name: 'Bereiche 2' })).toBeVisible();
});

test('another image keeps the areas; one that fails changes nothing', async ({ ui }) => {
	await ui.open(tag(MAP, 'alt="Tools"'));
	await ui.log();
	await ui.set({ src: '/nothing.png' });
	await expect(ui.host.getByRole('alert')).toHaveText('The image cannot be loaded.');
	expect(await ui.log()).toEqual(['error']);
	await ui.choose('Rectangle');
	await ui.drag(200, 200, 300, 300);
	expect(await ui.get('value')).toContain('200,200,300,300');
	await ui.log();
	const before = await ui.get('value');
	await ui.set({ src: IMAGE.replace('1', '2') });
	await expect.poll(() => ui.log()).toEqual(['load']);
	expect(await ui.get('value')).toBe(before);
	expect(await ui.get('alt')).toBe('Tools');
	await expect(ui.host.locator('.message')).toBeHidden();
});

test('width and height are the size on the page', async ({ ui, page }) => {
	await ui.open(tag(MAP, 'width="350"'));
	expect(await page.evaluate(() => document.getElementById('a').editor.imageSize)).toEqual({ width: 350, height: 198 });
});

test('keeps its state when it is moved, and nothing is left when it is removed', async ({ ui, page }) => {
	await page.addInitScript(() => {
		window.left = 0;
		for (const target of [window, Document.prototype]) {
			const { addEventListener } = target;
			target.addEventListener = function (type, ...rest) { if (window.counting) { window.left++; } return addEventListener.call(this, type, ...rest); };
		}
	});
	await ui.open(`${tag(MAP)}<div id="there"></div>`);
	await ui.row(1).click();
	await ui.host.locator('.imgmap-area[data-id="0"]').focus();
	await page.keyboard.press('ArrowRight');
	await page.evaluate(() => document.getElementById('there').append(document.getElementById('a')));
	expect((await ui.coords())[0]).toBe('21,20,161,130');
	await ui.drag(80, 60, 100, 60);
	expect((await ui.coords())[0]).toBe('41,20,181,130');
	await expect(ui.button('Undo')).toBeEnabled();
	const rest = await page.evaluate(async (image) => {
		window.counting = true;
		const element = Object.assign(document.createElement('imgmap-editor'), { src: image });
		document.body.append(element);
		await new Promise((resolve) => { element.addEventListener('load', resolve); });
		element.remove();
		return [window.left, document.adoptedStyleSheets.length];
	}, IMAGE);
	expect(rest).toEqual([0, 0]);
});

test('styles of the page do not get in, only the custom properties', async ({ ui }) => {
	await ui.open(`<style>* { letter-spacing: 9px !important; } button, input, svg, svg * { display: none !important; font-size: 40px !important; }
		body { font: 30px serif; text-transform: uppercase; --imgmap-mark: rgb(0, 90, 0); } #a { letter-spacing: normal !important; height: 600px; }</style>${tag(MAP)}`);
	await ui.row(1).click();
	await expect(ui.row(1).locator('.number')).toHaveCSS('background-color', 'rgb(0, 90, 0)');
	await expect(ui.button('Undo')).toBeVisible();
	await expect(ui.host.getByRole('tab', { name: 'HTML' })).toHaveCSS('text-transform', 'none');
	await expect(ui.host.getByRole('tab', { name: 'HTML' })).toHaveCSS('font-size', '14px');
	expect((await ui.host.locator('.ui').boundingBox()).height).toBe(600);
});

test('in a dialog that fits its content; Escape first cancels, then closes', async ({ ui, page }) => {
	await ui.open(`<dialog>${tag()}</dialog>`);
	await page.evaluate(() => document.querySelector('dialog').showModal());
	expect((await ui.host.boundingBox()).width).toBeGreaterThan(700);
	await ui.choose('Polygon');
	await ui.click(100, 100);
	await ui.click(200, 100);
	await page.keyboard.press('Escape');
	expect(await ui.coords()).toEqual([]);
	await expect(page.locator('body > dialog')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.locator('body > dialog')).toBeHidden();
});

test('works with a strict content security policy, and shows buttons of the page', async ({ ui, page }) => {
	const problems = [];
	page.on('console', (message) => { if (/Content.Security.Policy/i.test(message.text())) { problems.push(message.text()); } });
	await page.route('**/csp.html', (route) => route.fulfill({
		contentType: 'text/html', headers: { 'content-security-policy': "default-src 'none'; script-src 'self'; img-src 'self'" },
		body: `<!DOCTYPE html>${tag(MAP).replace('</', '<button slot="actions">Save</button></')}<script type="module" src="/src/ui/index.js"></script>`
	}));
	await page.goto('http://imgmap.test/csp.html');
	await expect(ui.host.locator('.imgmap-area')).toHaveCount(2);
	await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
	await expect(ui.host.locator('.bar')).toHaveCSS('display', 'flex');
	expect(problems).toEqual([]);
});

test('the page can say itself that an image is missing', async ({ ui, page }) => {
	await ui.open(tag(), false);
	await page.evaluate(() => document.getElementById('a').addEventListener('error', (event) => event.preventDefault()));
	await ui.define();
	await ui.ready();
	await ui.set({ src: '/missing.jpg' });
	await expect.poll(() => ui.log()).toContain('error');
	await expect(ui.host.locator('.message')).toBeEmpty();
});
