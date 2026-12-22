/**
 *	Which callbacks integrations get for each user action, how many and in what order.
 */
import { test, expect } from './helpers.mjs';

/** The callbacks since the last call. Without onGetMap, which only tells that the html was read. */
const fired = (page) => page.evaluate(() => {
	const events = window.events.filter((e) => e.name !== 'onGetMap');
	window.events = [];
	return events.map((e) => e.name + (typeof e.arg === 'number' ? ` ${e.arg}` : ''));
});

/** What every change of a shape ends with. */
const CHANGED = ['onAreaChanged 0', 'onHtmlChanged'];
const RECT = '<area shape="rect" coords="100,100,200,200">';

test('drawing', async ({ editor, page }) => {
	await editor.click(50, 60);
	expect(await fired(page)).toEqual(['onStatusMessage']);
	for (const x of [100, 150]) {
		await editor.move(x, 140);
		expect(await fired(page)).toEqual(['onDrawArea 0', ...CHANGED]);
	}
	await page.mouse.down();
	expect(await fired(page)).toEqual(['onStatusMessage', 'onRelaxArea 0', 'onAddArea 1']);
	await page.mouse.up();
	expect(await fired(page)).toEqual([]);
});

for (const [name, from, event] of [['moving', [150, 150], 'onMoveArea 0'], ['resizing', [103, 150], 'onResizeArea 0']]) {
	test(name, async ({ editor, page }) => {
		await editor.setMap(RECT);
		await fired(page);
		await editor.move(...from);
		expect(await fired(page)).toEqual(['onFocusArea 0']);
		await page.mouse.down();
		expect(await fired(page)).toEqual(['onSelectArea 0']);
		// the first move only decides what the drag does
		await editor.move(from[0] + 1, from[1]);
		expect(await fired(page)).toEqual(['onStatusMessage']);
		for (const by of [10, 20]) {
			await editor.move(from[0] + by, from[1]);
			expect(await fired(page)).toEqual([event, ...CHANGED]);
		}
		await page.mouse.up();
		expect(await fired(page)).toEqual(['onStatusMessage', 'onRelaxArea 0']);
	});
}

test('selecting and deleting', async ({ editor, page }) => {
	await editor.setMap(RECT);
	await fired(page);
	await editor.click(150, 150);
	expect(await fired(page)).toEqual(['onFocusArea 0', 'onSelectArea 0']);
	await page.keyboard.press('Delete');
	expect(await fired(page)).toEqual(['onRemoveArea 0', 'onHtmlChanged']);
});

test('loading, zooming and removing a map', async ({ editor, page }) => {
	await editor.setMap(RECT + RECT);
	expect(await fired(page)).toEqual(['onSetMap', 'onRemoveArea 0', 'onHtmlChanged',
		'onAddArea 0', 'onRelaxArea 0', 'onAreaChanged 0',
		'onAddArea 1', 'onRelaxArea 1', 'onAreaChanged 1', 'onHtmlChanged']);
	await editor.call('scaleAllAreas', 2);
	expect(await fired(page)).toEqual(['onAreaChanged 0', 'onHtmlChanged', 'onAreaChanged 1', 'onHtmlChanged']);
	await editor.call('removeAllAreas');
	expect(await fired(page)).toEqual(['onRemoveArea 0', 'onRemoveArea 1', 'onHtmlChanged']);
});

test('switching the preview', async ({ editor, page }) => {
	await editor.call('togglePreview');
	expect(await fired(page)).toEqual(['onStatusMessage', 'onModeChanged 1']);
	await editor.call('togglePreview');
	expect(await fired(page)).toEqual(['onStatusMessage', 'onModeChanged 0']);
});
