import { test, expect } from '../helpers.mjs';
import { parseCoords, parseShape } from '../../../src/core/html.js';

test.describe('_normShape', () => {
	for (const [input, expected] of [
		['rect', 'rect'], ['RECTANGLE', 'rect'], ['rectjunk', 'rect'],
		['circle', 'circle'], [' Circ ', 'circle'],
		['poly', 'poly'], ['polygon', 'poly'],
		['default', 'default'], [' DEFAULT ', 'default'],
		['', 'rect'], [null, 'rect'], ['nonsense', 'rect']
	]) {
		test(`${JSON.stringify(input)} -> ${expected}`, () => {
			expect(parseShape(input)).toBe(expected);
		});
	}
});

test.describe('_normCoords', () => {
	for (const [name, args, expected, tag] of [
		['keeps clean input', ['1,2,30,40', 'rect'], '1,2,30,40'],
		['returns empty for blank input', ['   ', 'rect'], ''],
		['strips leading zeros and accepts spaces', ['035,035 075,062', 'rect'], '35,35,75,62'],
		['strips spaces after commas', ['150,217, 190,257, 150,297,110,257', 'poly'], '150,217,190,257,150,297,110,257'],
		['strips junk', ['junk0,0, 020,20 junk', 'rect'], '0,0,20,20'],
		['strips a trailing comma', [' 0,00,20,20,0,100,', 'poly'], '0,0,20,20,0,100'],
		['strips junk before a radius', ['100  ,100,r100', 'circle'], '100,100,100'],
		['swaps reversed rect corners', ['50,60,10,20', 'rect'], '10,20,50,60'],
		// 3.0: nothing is made up; browsers ignore such areas, too
		['fills in missing rect corner', ['10,20', 'rect'], '', '@changed'],
		['fills in missing radius', ['10,20', 'circle'], '', '@changed'],
		['keeps a circle centred on the top edge', ['100,0,50', 'circle'], '100,0,50'],
		['keeps a circle centred on the left edge', ['0,100,50', 'circle'], '0,100,50'],
		['keeps negative rect coordinates', ['-10,-5,30,40', 'rect'], '-10,-5,30,40'],
		['keeps a rect entirely off the image', ['-30, -40, -10, -20', 'rect'], '-30,-40,-10,-20'],
		['keeps a negative circle centre', ['-10,-20,50', 'circle'], '-10,-20,50'],
		['keeps negative poly coordinates', ['-10,5 20,-007 0,30', 'poly'], '-10,5,20,-7,0,30'],
		['takes a dash between numbers for a separator', ['10-20 - 30-40', 'rect'], '10,20,30,40'],
		['separates single digits', ['1 2 3 4', 'rect'], '1,2,3,4'],
		['keeps decimals', ['0.5,-1.25,30,40.75', 'rect'], '0.5,-1.25,30,40.75'],
		// 3.0: the text is kept as an attribute, but is not taken for coordinates
		['leaves text without any number alone', ['junk', 'rect'], '', '@changed']
	]) {
		test(name, { tag: tag ?? [] }, () => {
			expect(parseCoords(...args)?.join() ?? '').toBe(expected);
		});
	}
});

test.describe('_recalculate', () => {
	test('applies new coordinates to an existing area', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="10,10,20,20">');
		await editor.call('updateArea', 0, { coords: parseCoords('30,40,130,90', 'rect') });
		expect((await editor.areas())[0]).toMatchObject({ coords: '30,40,130,90', box: [30, 40, 100, 50] });
	});

	// 3.0: parseCoords() says whether they are usable, and corners in another order are
	test('rejects invalid coordinates and keeps the area as it was', { tag: '@changed' }, async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="10,10,20,20">');
		expect(parseCoords('50,50,20', 'rect')).toBeNull();
		await editor.call('updateArea', 0, { coords: parseCoords('50,50,20,20', 'rect') });
		expect((await editor.areas())[0]).toMatchObject({ coords: '20,20,50,50', box: [20, 20, 30, 30] });
	});
});
