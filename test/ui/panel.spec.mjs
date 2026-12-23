/** Drawing, editing and reading the code with the interface. */
import { expect, MAP, tag, test } from './helpers.mjs';

test('draw three areas and type their links', async ({ ui, page }) => {
	await ui.open(tag('', 'alt="Tools"'));
	await ui.drag(20, 20, 160, 130);
	await page.keyboard.type('/feather');// the field has the focus
	await page.keyboard.press('Tab');
	await page.keyboard.type('Feather & "quill"');
	await ui.choose('Circle');
	await ui.drag(350, 40, 450, 140);
	await page.keyboard.type('/compass');
	await ui.choose('Polygon');
	for (const point of [[386, 230], [440, 240], [428, 315], [386, 230]]) { await ui.click(...point); }// closed with a click
	await page.keyboard.type('/stamps');
	await page.keyboard.press('Enter');
	const value = await ui.get('value');
	expect(value.replace(/name="[^"]*"/, '')).toBe('<map ><area shape="rect" coords="20,20,160,130" href="/feather" alt="Feather &amp; &quot;quill&quot;">' +
		'<area shape="circle" coords="400,90,50" href="/compass"><area shape="poly" coords="386,230,440,240,428,315" href="/stamps"></map>');
	await ui.button('Area 2 has no link text').click();
	await page.keyboard.type('Compass');
	await expect(ui.button('Area 3 has no link text')).toBeVisible();
	await expect(ui.row(2)).toContainText('Compass');
});

test('typing is one step of undo, and no shortcut', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	await page.evaluate(() => { window.keys = 0; window.addEventListener('keydown', () => { window.keys++; }); });
	await ui.row(1).click();
	await ui.field('Link').fill('');
	await ui.field('Link').pressSequentially('rcp1');
	await ui.field('Link').press('Backspace');
	await ui.field('Link').press('Delete');
	expect(await page.evaluate(() => window.keys)).toBe(0);
	await expect(ui.host.getByRole('radio', { name: 'Select' })).toBeChecked();
	await expect(ui.row(1)).toContainText('rcp');
	await ui.field('Link').press('Enter');
	await page.keyboard.press('Control+z');
	await expect(ui.field('Link')).toHaveValue('/feather');
	await page.keyboard.press('Control+Shift+Z');
	await expect(ui.field('Link')).toHaveValue('rcp');
	await expect(ui.button('Redo')).toBeDisabled();
});

test('an emptied field removes the attribute, others stay in their order', async ({ ui }) => {
	await ui.open(tag('<map name="m"><area shape="rect" coords="20,20,90,90" onclick="x()" href="/a" alt="A" rel="help"></map>'));
	await ui.row(1).click();
	await ui.field('Link').fill('/b');
	await ui.field('Link text').fill('');
	await ui.field('Open in').selectOption('_blank');
	expect(await ui.get('value')).toBe('<map name="m"><area shape="rect" coords="20,20,90,90" onclick="x()" href="/b" rel="help" target="_blank"></map>');
});

test('the keys work again after typing, wherever the click to leave the field goes', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	const tool = () => page.evaluate(() => document.getElementById('a').editor.tool);
	const click = async (selector) => { const box = await ui.host.locator(selector).boundingBox(); await page.mouse.click(box.x + 3, box.y + 3); };
	const ways = { stage: () => click('.stage'), side: () => click('.details'), hint: () => click('.hint'), bar: () => click('.bar'),
		Escape: () => page.keyboard.press('Escape'), Enter: () => page.keyboard.press('Enter'),
		undo: async () => { while (await ui.button('Undo').isEnabled()) { await ui.button('Undo').click(); } } };
	for (const [name, leave] of Object.entries(ways)) {
		await ui.row(1).click();
		await ui.field('Link').click();
		await page.keyboard.type('c');
		await leave();
		await page.keyboard.press('c');
		expect(await tool(), name).toBe('circle');
	}
	expect((await ui.coords()).length).toBe(2);
});

test('the target: names that browsers know, or any other one', async ({ ui, page }) => {
	await ui.open(tag(MAP.replace('alt="Compass"', 'alt="Compass" target="map"')));
	const target = () => page.evaluate(() => document.getElementById('a').editor.selected.attributes.target);
	const name = ui.field('Name of the window or frame');
	await ui.row(1).click();
	await expect(ui.field('Open in')).toHaveValue('');
	await expect(name).toBeHidden();
	await ui.field('Open in').selectOption('_top');
	expect(await target()).toBe('_top');
	await ui.field('Open in').selectOption('Other…');
	await expect(name).toBeFocused();
	await page.keyboard.type('side');
	await page.keyboard.press('Enter');
	expect(await target()).toBe('side');
	await ui.row(2).click();
	await expect(ui.field('Open in')).toHaveValue('other');
	await expect(name).toHaveValue('map');
	await ui.field('Open in').selectOption('Default');
	expect(await target()).toBeUndefined();
	await expect(name).toBeHidden();
});

test('position in numbers and corners', async ({ ui }) => {
	await ui.open(tag(MAP));
	await ui.row(1).click();
	const change = async (name, value) => { await ui.field(name).fill(value); await ui.field(name).blur(); };
	await change('Width', '200');
	await change('Y', '-5');
	expect((await ui.coords())[0]).toBe('20,-5,220,105');
	await change('Height', '');
	await expect(ui.field('Height')).toHaveValue('110');
	await ui.row(2).click();
	await change('Radius', '30');
	expect((await ui.coords())[1]).toBe('400,90,30');
	await expect(ui.field('Width')).toBeHidden();
	await ui.set({ value: '<map name="p"><area shape="poly" coords="10,10,90,10,50,80"></map>' });
	await ui.row(1).click();
	await change('Corners', '10,10  90,10  50,99');
	expect(await ui.coords()).toEqual(['10,10,90,10,50,99']);
	await change('Corners', '1,2');
	await expect(ui.field('Corners')).toHaveValue('10,10  90,10  50,99');
});

test('list: keys, order, duplicate, delete', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	await ui.host.getByRole('listbox').focus();
	await page.keyboard.press('ArrowDown');
	await expect(ui.row(1)).toHaveAttribute('aria-selected', 'true');
	await ui.button('Move down').click();
	expect(await ui.coords()).toEqual(['400,90,50', '20,20,160,130']);
	await expect(ui.host.locator('.imgmap-area[data-id="0"] .imgmap-label')).toHaveText('2');// the number in the list
	await expect(ui.button('Move down')).toBeDisabled();
	await ui.button('Duplicate').click();
	expect((await ui.coords())[2]).toBe('160,20,300,130');
	await ui.button('Delete').click();
	await expect(ui.host.locator('.list li')).toHaveCount(2);
	await ui.host.getByRole('listbox').focus();
	await page.keyboard.press('End');
	await page.keyboard.press('Delete');
	expect(await ui.coords()).toEqual(['400,90,50']);
	await page.keyboard.press('Enter');
	await expect(ui.field('Link')).toBeFocused();
});

test('buttons while a polygon is drawn, and undo takes back a corner', async ({ ui }) => {
	await ui.open(tag());
	await expect(ui.button('Finish')).toBeHidden();
	await ui.choose('Polygon');
	await ui.click(100, 100);
	await ui.click(200, 100);
	await expect(ui.button('Finish')).toBeDisabled();
	await ui.click(200, 200);
	await ui.click(50, 300);
	await ui.button('Remove last corner').click();
	await ui.button('Finish').click();
	expect(await ui.coords()).toEqual(['100,100,200,100,200,200']);
	await ui.host.locator('.imgmap-overlay').focus();
	await ui.click(400, 300);
	await ui.button('Cancel').click();
	expect(await ui.coords()).toHaveLength(1);
});

test('testing links shows where they go, and changes nothing', async ({ ui, page }) => {
	await ui.open(tag(MAP.replace('href="/compass"', 'href="/compass" target="_blank"')));
	await ui.choose('Test links');
	await ui.click(80, 60);
	const hint = ui.host.locator('.hint');
	await expect(hint).toHaveText('Opens /feather');
	await ui.click(400, 90);
	await expect(hint).toHaveText('Opens /compass in a new tab');
	await expect(ui.host.getByRole('radio', { name: 'Circle' })).toBeDisabled();
	await page.keyboard.press('Escape');
	await expect(ui.host.getByRole('radio', { name: 'Edit' })).toBeChecked();
	expect(await ui.get('value')).toContain('coords="20,20,160,130"');
	expect(await ui.log()).toEqual(['load']);
});

test('the code in all formats, with what is said about the image', async ({ ui }) => {
	await ui.open(tag(MAP));
	await ui.button('The image has no description').click();
	await expect(ui.field('Description')).toBeFocused();
	await ui.field('Description').fill('Tools');
	await ui.field('Address in the HTML').fill('tools.jpg');
	await ui.host.getByRole('tab', { name: 'HTML' }).click();
	const code = ui.field('HTML').and(ui.host.locator('textarea'));
	await expect(code).toHaveValue(/^<!-- .+ -->\n<img src="tools\.jpg" alt="Tools" width="700" height="396" usemap="#m">\n<map name="m">\n {2}<area/);
	for (const [format, text] of [['responsive', 'ResizeObserver'], ['svg', '<svg viewBox'], ['wiki', 'File:tools.jpg|alt=Tools']]) {
		await ui.field('Format').selectOption(format);
		expect(await code.inputValue()).toContain(text);
		await expect(code).not.toBeEditable();
	}
	expect(await ui.get('alt')).toBe('Tools');
});

test('editing the code is one step; text without a map changes nothing', async ({ ui }) => {
	await ui.open(tag(MAP));
	await ui.host.getByRole('tab', { name: 'HTML' }).click();
	const code = ui.host.locator('.code'), before = await code.inputValue();
	await code.fill('<img src="small.jpg" alt="Small" width="350" usemap="#n"><map name="n"><area shape="rect" coords="10,10,80,65" href="/half" data-x="1"></map>');
	await code.blur();
	// the areas are those of an image of half the width
	expect(await ui.get('value')).toBe('<map name="n"><area shape="rect" coords="20,20,160,130" href="/half" data-x="1"></map>');
	await expect(code).toHaveValue(/^<!-- .+ -->\n<img src="small\.jpg" alt="Small" width="700"/);
	await ui.button('Undo').click();
	await expect(code).toHaveValue(before);
	await expect(ui.button('Undo')).toBeDisabled();
	await code.fill('<b>nothing</b>');
	await code.blur();
	await expect(ui.host.getByText('There is no <map> in this text')).toBeVisible();
	await expect(code).toHaveValue('<b>nothing</b>');
	expect(await ui.get('value')).toBe(MAP);
	await code.fill('');
	await code.blur();
	await expect(code).toHaveValue(before);
});

test('copies the code, or selects it where that is not allowed', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	await ui.host.getByRole('tab', { name: 'HTML' }).click();
	const clipboard = (works) => page.evaluate((works) => {
		Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text) => { if (!works) { throw new Error('no'); } window.copied = text; } } });
	}, works);
	await clipboard(true);
	await ui.button('Copy').click();
	await expect(ui.button('Copied')).toBeVisible();
	expect(await page.evaluate(() => window.copied)).toBe(await ui.host.locator('.code').inputValue());
	await clipboard(false);
	await ui.button('Copied').click();
	await expect(ui.host.getByText('press Ctrl+C')).toBeVisible();
	await expect(ui.host.locator('.code')).toBeFocused();
});

test('zoom: fits, with buttons, keys and the wheel; the place under the pointer stays', async ({ ui, page, browserName }) => {
	await ui.open(`<div style="width: 700px">${tag(MAP)}</div>`);
	const percent = ui.host.locator('.percent');
	await expect(percent).not.toHaveText('100 %');
	await page.evaluate(() => { document.querySelector('div').style.width = '1200px'; });
	await expect(percent).toHaveText('100 %');// still fits
	await ui.button('Zoom in').click();
	await expect(percent).toHaveText('150 %');
	await ui.host.locator('.imgmap-overlay').focus();
	await page.keyboard.press('+');
	await expect(percent).toHaveText('200 %');
	if (browserName !== 'webkit') {// Playwright does not send ctrlKey with the wheel there
		const place = await ui.at(300, 200);
		await page.mouse.move(...place);
		await page.keyboard.down('Control');
		await page.mouse.wheel(0, -100);
		await expect(percent).not.toHaveText('200 %');
		await page.keyboard.up('Control');
		const after = await ui.at(300, 200);
		expect(Math.hypot(after[0] - place[0], after[1] - place[1])).toBeLessThan(2);
	}
	await ui.choose('Rectangle');
	await ui.drag(300, 200, 340, 230);
	expect(await ui.coords()).toContain('300,200,340,230');
	await percent.click();
	await expect(percent).toHaveText('100 %');
});

test('dragging the background moves the view, and keeps the areas', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	for (let i = 0; i < 3; i++) { await ui.button('Zoom in').click(); }
	const stage = ui.host.locator('.stage'), left = () => stage.evaluate((element) => element.scrollLeft), before = await left();
	const [x, y] = await ui.at(300, 250);
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x - 60, y, { steps: 3 });
	await page.mouse.up();
	expect(await left()).toBe(before + 60);
	await page.mouse.move(x - 160, y);
	expect(await left()).toBe(before + 60);
	expect(await ui.coords()).toEqual(['20,20,160,130', '400,90,50']);
});

test('the image does not move when areas are drawn or selected', async ({ ui, page }) => {
	for (const width of [1200, 700, 390]) {
		await page.setViewportSize({ width, height: 720 });
		await ui.open(tag(MAP));
		const before = await ui.at(0, 0);
		await ui.choose('Polygon');
		for (const point of [[300, 250], [400, 250], [350, 350]]) { await ui.click(...point); }
		expect(await ui.at(0, 0), `drawing, ${width}`).toEqual(before);
		await ui.button('Finish').click();
		expect(await ui.at(0, 0), `selected, ${width}`).toEqual(before);
	}
});

for (const [lang, width] of [['en', 320], ['de', 320], ['de', 560], ['de', 960], ['de', 1100]]) {
	test(`everything fits: ${lang}, ${width} pixels`, async ({ ui, page }) => {
		await page.setViewportSize({ width, height: 700 });
		// the font of the system may be a wide one
		await ui.open(`<style>#a { --imgmap-font: 'DejaVu Sans', Verdana, sans-serif; }</style>${tag(MAP, 'openable')}`, false);
		if (lang === 'de') { await page.evaluate(async () => { document.getElementById('a').strings = (await import('/src/ui/lang/de.js')).default; }); }
		await ui.define();
		await ui.ready();
		const tooWide = () => page.evaluate(() => [...document.getElementById('a').shadowRoot.querySelectorAll('.bar, .side, .panel, .details, .head, .tabs')]
			.filter((element) => element.scrollWidth > element.clientWidth + 1).map((element) => element.className));
		expect(await tooWide()).toEqual([]);
		await ui.row(1).click();
		expect(await tooWide()).toEqual([]);
		await ui.host.locator('input[value=poly]').click();
		for (const point of [[300, 250], [400, 250], [350, 350]]) { await ui.click(...point); }
		expect(await tooWide()).toEqual([]);
	});
}

test('two fingers zoom, and take back only what the first one has begun', async ({ ui, page }) => {
	await ui.open(tag());
	/** @param {[string, number, number, number][]} events  type, finger, x, y */
	const touch = async (events) => {
		const sent = [];
		for (const [type, id, x, y] of events) { sent.push([type, id, ...await ui.at(x, y)]); }
		await page.evaluate((events) => {
			const root = document.getElementById('a').shadowRoot, overlay = root.querySelector('.imgmap-overlay');
			overlay.setPointerCapture = root.querySelector('.stage').setPointerCapture = () => {};// not for events of a script
			for (const [type, id, clientX, clientY] of events) {
				overlay.dispatchEvent(new PointerEvent(type, { pointerId: id + 10, isPrimary: id === 1, pointerType: 'touch', button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX, clientY, bubbles: true, cancelable: true, composed: true }));
			}
		}, sent);
	};
	const zoom = () => page.evaluate(() => document.getElementById('a').editor.zoom), before = await zoom();
	const pinch = [['pointerdown', 1, 300, 150], ['pointerdown', 2, 400, 150], ['pointermove', 1, 250, 150], ['pointermove', 2, 450, 150], ['pointerup', 1, 250, 150], ['pointermove', 2, 500, 200], ['pointerup', 2, 500, 200]];
	await touch(pinch);
	expect(await zoom()).toBeCloseTo(before * 2, 1);
	expect(await ui.coords()).toEqual([]);
	await ui.button('Zoom out').click();
	await ui.choose('Polygon');
	for (const [x, y] of [[300, 100], [400, 100]]) { await touch([['pointerdown', 1, x, y], ['pointerup', 1, x, y]]); }
	await touch(pinch);
	expect(await page.evaluate(() => document.getElementById('a').editor.drawing)).toEqual({ shape: 'poly', points: 2 });
});

test('a finger draws without the keyboard coming up', async ({ ui, page }) => {
	await ui.open(tag());
	await page.evaluate(() => document.getElementById('a').editor.dispatchEvent(new CustomEvent('drawn', { detail: { pointerType: 'touch' } })));
	await expect(ui.field('Link')).not.toBeFocused();
});

test('500 areas: a step of dragging is quick', async ({ ui, page }) => {
	const areas = Array.from({ length: 500 }, (_, i) => `<area shape="rect" coords="${i % 25 * 28},${Math.floor(i / 25) * 19},${i % 25 * 28 + 20},${Math.floor(i / 25) * 19 + 15}" href="/${i}">`);
	await ui.open(tag(`<map name="m">${areas.join('')}</map>`));
	const ms = await page.evaluate(() => {
		const { editor } = document.getElementById('a'), start = performance.now();
		editor.select(7);
		for (let i = 0; i < 100; i++) { editor.updateArea(7, { coords: [i, i, i + 20, i + 20] }, { commit: false }); }
		return (performance.now() - start) / 100;
	});
	test.info().annotations.push({ type: 'ms per step', description: ms.toFixed(2) });
	expect(ms).toBeLessThan(50);// generous, as other tests run at the same time
});

test('what is missing is also said where the code is copied', async ({ ui }) => {
	await ui.open(tag('<map name="m"><area shape="rect" coords="20,20,160,130" alt="Feather"></map>'));
	await ui.host.getByRole('tab', { name: 'HTML' }).click();
	await ui.host.locator('.code-foot').getByRole('button', { name: 'Area 1 has no link' }).click();
	await expect(ui.field('Link')).toBeFocused();
	await ui.page.keyboard.type('/feather');
	await ui.host.getByRole('tab', { name: 'HTML' }).click();
	await expect(ui.host.locator('.code-foot .issue')).toHaveText('The image has no description');
});

test('the preview shows the link of the area under the mouse', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	await ui.choose('Test links');
	const hint = ui.host.locator('.hint');
	await page.mouse.move(...await ui.at(90, 80));
	await expect(hint).toHaveText('Opens /feather');
	await page.mouse.move(...await ui.at(300, 300));
	await expect(hint).toHaveText('Click an area to see its link. Nothing is opened here.');
});

test('the copy button is in view on small phones, and the hint does not cover the image', async ({ ui, page }) => {
	await page.setViewportSize({ width: 320, height: 560 });
	await ui.open(tag(MAP));
	const [hint, image] = await Promise.all(['.hint', '.imgmap-overlay'].map((part) => ui.host.locator(part).boundingBox()));
	expect(hint.y).toBeGreaterThanOrEqual(image.y + image.height);
	await ui.host.getByRole('tab', { name: 'HTML' }).click();
	await expect(ui.button('Copy')).toBeInViewport({ ratio: 1 });
});

test('shows the size of the image, and where the mouse is at any zoom', async ({ ui, page }) => {
	await ui.open(tag(MAP));
	const size = ui.host.locator('.size'), position = ui.host.locator('.position');
	await expect(size).toHaveText('700 × 396 px');
	await expect(position).toHaveText('X –Y –');
	for (const zoom of [1, .5]) {
		await page.evaluate((z) => { document.getElementById('a').editor.zoom = z; }, zoom);
		await page.mouse.move(...await ui.at(300, 200));
		await expect(position).toHaveText('X 300Y 200');
	}
	await ui.choose('Test links');
	await page.mouse.move(...await ui.at(90, 80));
	await expect(position).toHaveText('X 90Y 80');
	await page.mouse.move(5, 5);
	await expect(position).toHaveText('X –Y –');
	await page.setViewportSize({ width: 600, height: 700 });
	await expect(size).toBeHidden();
});
