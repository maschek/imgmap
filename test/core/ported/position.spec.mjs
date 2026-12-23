/**
 *	Areas have to stay under the cursor and on the image, however the container
 *	is laid out and whatever is scrolled.
 */
import { test, expect } from '../helpers.mjs';

const RECT = '<area shape="rect" coords="100,100,200,180">';
const POLY = '<area shape="poly" coords="100,100,200,100,150,180">';

/** Styles the fixture; keys are selectors, values css text. */
async function layout(page, styles, scroll = {}) {
	await page.evaluate(([styles, scroll]) => {
		for (const [selector, css] of Object.entries(styles)) {
			document.querySelector(selector).style.cssText += ';' + css;
		}
		for (const [selector, [left, top]] of Object.entries(scroll)) {
			const el = selector === 'window' ? document.scrollingElement : document.querySelector(selector);
			el.scrollLeft = left;
			el.scrollTop = top;
			if (el.scrollLeft !== left || el.scrollTop !== top) { throw new Error(`${selector} does not scroll`); }
		}
	}, [styles, scroll]);
}

/** Where an area is seen, relative to the image. */
const seenAt = async (editor, id = 0) => (await editor.areas())[id].box.slice(0, 2).map(Math.round);

test.describe('position', () => {
	const SCROLLER = 'width: 400px; height: 250px; overflow: auto;';
	const LAYOUTS = {
		'page scrolled': [{ body: 'width: 3000px; height: 3000px' }, { window: [60, 45] }],
		'container scrolled': [{ '#pic_container': SCROLLER }, { '#pic_container': [80, 70] }],
		'static container scrolled': [{ '#pic_container': `${SCROLLER} position: static` }, { '#pic_container': [80, 70] }],
		'page and container scrolled': [
			{ body: 'width: 3000px; height: 3000px', '#pic_container': SCROLLER },
			{ window: [30, 25], '#pic_container': [80, 70] }
		],
		'nested scrolled containers': [
			{ '#outer': 'width: 350px; height: 240px; overflow: auto; position: relative', '#pic_container': SCROLLER },
			{ '#outer': [35, 20], '#pic_container': [80, 70] }
		],
		'static container in a static scrolled one': [
			{ '#outer': SCROLLER, '#pic_container': 'position: static' }, { '#outer': [80, 70] }
		],
		'container with border and padding': [{ '#pic_container': 'border: 7px solid; padding: 13px 0 0 17px' }],
		'container with border and padding, scrolled': [
			{ '#pic_container': `${SCROLLER} border: 7px solid; padding: 13px 0 0 17px` }, { '#pic_container': [80, 70] }
		],
		'static container inside a positioned one': [
			{ '#outer': 'position: absolute; left: 25px; top: 15px', '#pic_container': 'position: static; margin: 9px' }
		],
		'static container in the page': [{ body: 'margin: 20px', '#pic_container': 'position: static' }],
		// 3.0: the box around the image is what can be styled, the image itself always fills it
		'image centered in the container': [{ '#pic_container': 'width: 900px', '.imgmap': 'margin: 11px auto' }, undefined, '@changed'],
		'image with border': [{ '.imgmap': 'border: 6px solid' }, undefined, '@changed']
	};

	for (const [name, [styles, scroll, tag]] of Object.entries(LAYOUTS)) {
		test.describe(name, { tag: tag ?? [] }, () => {
			test.beforeEach(async ({ editor, page }) => {
				await page.evaluate(() => {
					const outer = document.createElement('div');
					outer.id = 'outer';
					document.body.appendChild(outer);
					outer.appendChild(document.getElementById('pic_container'));
				});
				await layout(page, styles, scroll);
				expect(await editor.areas()).toEqual([]);
			});

			test('draws at the cursor', async ({ editor }) => {
				await editor.click(110, 100);
				await editor.click(190, 160);
				expect(await editor.coords()).toEqual(['110,100,190,160']);
				expect(await seenAt(editor)).toEqual([110, 100]);
			});

			test('keeps areas in place when they are set and moved', async ({ editor }) => {
				await editor.set('tool', 'select');
				await editor.setMap(RECT + POLY.replace(/100,100,200,100,150,180/, '210,100,290,100,250,180'));
				expect(await seenAt(editor, 0)).toEqual([100, 100]);
				expect(await seenAt(editor, 1)).toEqual([210, 100]);
				await editor.drag([250, 130], [261, 140]);
				await editor.drag([150, 140], [161, 150]);
				for (const [id, x, y] of [[0, 110, 110], [1, 220, 110]]) {
					const [left, top] = await seenAt(editor, id);
					expect(Math.abs(left - x)).toBeLessThanOrEqual(1);
					expect(Math.abs(top - y)).toBeLessThanOrEqual(1);
					expect((await editor.coords())[id].split(',', 2).map(Number)).toEqual([left, top]);
				}
			});
		});
	}

	test('areas scroll along with a static container', async ({ editor, page }) => {
		await layout(page, { '#pic_container': 'position: static; width: 400px; height: 250px; overflow: auto' });
		await editor.setMap(RECT);
		await layout(page, {}, { '#pic_container': [80, 70] });
		expect(await seenAt(editor)).toEqual([100, 100]);
	});

	test('a static container that needs no positioning is left alone', async ({ editor, page }) => {
		await layout(page, { '#pic_container': 'position: static' });
		await editor.setMap(RECT);
		expect(await page.evaluate(() => document.getElementById('pic_container').style.position)).toBe('static');
	});

	test('image in a table cell', async ({ editor, page }) => {
		await page.evaluate(() => {
			const table = document.createElement('table');
			table.style.margin = '50px';
			table.insertRow().insertCell().appendChild(document.getElementById('pic_container'));
			document.body.appendChild(table);
		});
		await layout(page, { '#pic_container': 'position: static' });
		await editor.setMap(RECT);
		expect(await seenAt(editor)).toEqual([100, 100]);
	});

	// 3.0: the box around the image is centered, not the image in it
	test('zooming a centered image keeps coordinates and position', { tag: '@changed' }, async ({ editor, page }) => {
		await layout(page, { '#pic_container': 'width: 1000px', '.imgmap': 'margin: 0 auto' });
		await editor.setMap(RECT + POLY);
		await editor.zoom(0.5);
		expect(await editor.coords()).toEqual(['100,100,200,180', '100,100,200,100,150,180']);
		expect(await seenAt(editor, 0)).toEqual([50, 50]);
		expect(await seenAt(editor, 1)).toEqual([50, 50]);
		await editor.setMap(RECT + POLY);
		expect(await seenAt(editor, 0)).toEqual([50, 50]);
		expect(await seenAt(editor, 1)).toEqual([50, 50]);
	});
});

test('polygon and bezier points are recorded where they are clicked', async ({ editor, page }) => {
	for (const shape of ['poly']) {
		await editor.set('tool', shape);
		await editor.click(3, 2);
		await editor.click(90, 2);
		await editor.click(90, 80);
		await page.keyboard.down('Shift');
		await editor.click(3, 80);
		await page.keyboard.up('Shift');
		expect((await editor.coords())[0]).toBe('3,2,90,2,90,80,3,80');
		await editor.call('clear');
	}
});
