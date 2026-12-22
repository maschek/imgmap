/**
 *	Areas have to stay under the cursor and on the image, however the container
 *	is laid out and whatever is scrolled.
 */
import { test, expect } from './helpers.mjs';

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

/** Where an area is seen, relative to the inside of the image. */
function seenAt(page, id = 0) {
	return page.evaluate((id) => {
		const { pic, areas } = window.editor;
		const p = pic.getBoundingClientRect();
		const a = areas[id].getBoundingClientRect();
		return [a.left - p.left - pic.clientLeft, a.top - p.top - pic.clientTop].map(Math.round);
	}, id);
}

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
		'image centered in the container': [{ '#pic_container': 'width: 900px', 'img': 'margin: 11px auto' }],
		'image with border': [{ img: 'border: 6px solid' }]
	};

	for (const [name, [styles, scroll]] of Object.entries(LAYOUTS)) {
		test.describe(name, () => {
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

			/** Mouse position relative to the inside of the image border. */
			const inside = async (page, [x, y]) => {
				const b = await page.evaluate(() => window.editor.pic.clientLeft);
				return [x + b, y + b];
			};

			test('draws at the cursor', async ({ editor, page }) => {
				await editor.click(...await inside(page, [110, 100]));
				await editor.click(...await inside(page, [190, 160]));
				expect(await editor.coords()).toEqual(['110,100,190,160']);
				expect(await seenAt(page)).toEqual([110, 100]);
			});

			test('keeps areas in place when they are set and moved', async ({ editor, page }) => {
				await editor.setMap(RECT + POLY.replace(/100,100,200,100,150,180/, '210,100,290,100,250,180'));
				expect(await seenAt(page, 0)).toEqual([100, 100]);
				expect(await seenAt(page, 1)).toEqual([210, 100]);
				await editor.drag(await inside(page, [250, 130]), await inside(page, [261, 140]));
				await editor.drag(await inside(page, [150, 140]), await inside(page, [161, 150]));
				for (const [id, x, y] of [[0, 110, 110], [1, 220, 110]]) {
					const [left, top] = await seenAt(page, id);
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
		expect(await seenAt(page)).toEqual([100, 100]);
	});

	test('a static container that needs no positioning is left alone', async ({ editor, page }) => {
		await layout(page, { '#pic_container': 'position: static' });
		await editor.setMap(RECT);
		expect(await page.evaluate(() => window.editor.pic_container.style.position)).toBe('static');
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
		expect(await seenAt(page)).toEqual([100, 100]);
	});

	test('zooming a centered image keeps coordinates and position', async ({ editor, page }) => {
		await layout(page, { '#pic_container': 'width: 1000px', img: 'margin: 0 auto' });
		await editor.setMap(RECT + POLY);
		await page.evaluate(() => {
			window.editor.pic.width = 350;
			window.editor.pic.height = 198;
			window.editor.scaleAllAreas(0.5);
		});
		expect(await editor.coords()).toEqual(['100,100,200,180', '100,100,200,100,150,180']);
		expect(await seenAt(page, 0)).toEqual([50, 50]);
		expect(await seenAt(page, 1)).toEqual([50, 50]);
		await editor.setMap(RECT + POLY);
		expect(await seenAt(page, 0)).toEqual([50, 50]);
		expect(await seenAt(page, 1)).toEqual([50, 50]);
	});
});

test('polygon and bezier points are recorded where they are clicked', async ({ editor, page }) => {
	for (const shape of ['poly', 'bezier1']) {
		await editor.set('nextShape', shape);
		await editor.click(3, 2);
		await editor.click(90, 2);
		await editor.click(90, 80);
		await page.keyboard.down('Shift');
		await editor.click(3, 80);
		await page.keyboard.up('Shift');
		expect((await editor.coords())[0]).toBe('3,2,90,2,90,80,3,80');
		await editor.call('removeAllAreas');
		await editor.call('addNewArea');
	}
});

test.describe('when the page moves the image while many areas are placed', () => {
	/** Differences between the areas and where they should be on the image. */
	const errors = (editor, scale) => editor.page.evaluate((scale) => window.editor.areas.map((a, i) =>
		parseFloat(a.style.left) - window.editor.pic.offsetLeft - (10 + 50 * i) * scale), scale);
	const AREAS = [0, 1, 2].map((i) => `<area shape="rect" coords="${10 + 50 * i},10,${40 + 50 * i},40">`).join('');
	/** Shifts the image by 5px for each of the first two calls of a callback. */
	const shiftOn = (editor, name) => editor.page.evaluate((name) => {
		let calls = 0;
		window.editor.config.custom_callbacks[name] = () => {
			if (calls++ < 2) { window.editor.pic.style.marginLeft = calls * 5 + 'px'; }
		};
	}, name);

	test('areas are on the image after loading a map', async ({ editor }) => {
		await shiftOn(editor, 'onAreaChanged');
		await editor.setMap(AREAS);
		expect(await errors(editor, 1)).toEqual([0, 0, 0]);
	});

	test('areas are on the image after zooming', async ({ editor }) => {
		await editor.setMap(AREAS);
		await shiftOn(editor, 'onAreaChanged');
		await editor.call('scaleAllAreas', 2);
		expect(await errors(editor, 2)).toEqual([0, 0, 0]);
	});
});
