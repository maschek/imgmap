import { test, expect } from './helpers.mjs';

test.describe('_normShape', () => {
	for (const [input, expected] of [
		['rect', 'rect'], ['RECTANGLE', 'rect'], ['rectjunk', 'rect'],
		['circle', 'circle'], [' Circ ', 'circle'],
		['poly', 'poly'], ['polygon', 'poly'],
		['default', 'default'], [' DEFAULT ', 'default'],
		['', 'rect'], [null, 'rect'], ['nonsense', 'rect']
	]) {
		test(`${JSON.stringify(input)} -> ${expected}`, async ({ editor }) => {
			expect(await editor.call('_normShape', input)).toBe(expected);
		});
	}
});

test.describe('_normCoords', () => {
	for (const [name, args, expected] of [
		['keeps clean input', ['1,2,30,40', 'rect'], '1,2,30,40'],
		['returns empty for blank input', ['   ', 'rect'], ''],
		['strips leading zeros and accepts spaces', ['035,035 075,062', 'rect'], '35,35,75,62'],
		['strips spaces after commas', ['150,217, 190,257, 150,297,110,257', 'poly'], '150,217,190,257,150,297,110,257'],
		['strips junk', ['junk0,0, 020,20 junk', 'rect'], '0,0,20,20'],
		['strips a trailing comma', [' 0,00,20,20,0,100,', 'poly'], '0,0,20,20,0,100'],
		['strips junk before a radius', ['100  ,100,r100', 'circle'], '100,100,100'],
		['swaps reversed rect corners', ['50,60,10,20', 'rect'], '10,20,50,60'],
		['fills in missing rect corner', ['10,20', 'rect'], '10,20,20,30'],
		['fills in missing radius', ['10,20', 'circle'], '10,20,10'],
		['keeps a circle centred on the top edge', ['100,0,50', 'circle'], '100,0,50'],
		['keeps a circle centred on the left edge', ['0,100,50', 'circle'], '0,100,50'],
		['keeps negative rect coordinates', ['-10,-5,30,40', 'rect'], '-10,-5,30,40'],
		['keeps a rect entirely off the image', ['-30, -40, -10, -20', 'rect'], '-30,-40,-10,-20'],
		['keeps a negative circle centre', ['-10,-20,50', 'circle'], '-10,-20,50'],
		['keeps negative poly coordinates', ['-10,5 20,-007 0,30', 'poly'], '-10,5,20,-7,0,30'],
		['takes a dash between numbers for a separator', ['10-20 - 30-40', 'rect'], '10,20,30,40'],
		['separates single digits', ['1 2 3 4', 'rect'], '1,2,3,4'],
		['keeps decimals', ['0.5,-1.25,30,40.75', 'rect'], '0.5,-1.25,30,40.75'],
		['leaves text without any number alone', ['junk', 'rect'], 'junk'],
		['converts a circle over the corner to rect', ['10,5,20', 'rect', 'fromcircle'], '-10,-15,30,25'],
		['converts circle to rect', ['50,60,20', 'rect', 'fromcircle'], '30,40,70,80'],
		['converts poly to its bounding rect', ['10,50,60,5,30,90', 'rect', 'frompoly'], '10,5,60,90'],
		['converts rect to inscribed circle', ['10,10,110,60', 'circle', 'fromrect'], '35,35,25'],
		['converts poly to circle', ['0,0,100,0,100,40', 'circle', 'frompoly'], '20,20,20'],
		['converts rect to poly', ['10,20,30,40', 'poly', 'fromrect'], '10,20,10,40,30,40,30,20'],
		['preserve returns fixable input untouched', ['50,60,10,20', 'rect', 'preserve'], '50,60,10,20']
	]) {
		test(name, async ({ editor }) => {
			expect(await editor.call('_normCoords', ...args)).toBe(expected);
		});
	}

	test('converts circle to a polygon that lies on the circle', async ({ editor }) => {
		const points = (await editor.call('_normCoords', '100,100,50', 'poly', 'fromcircle')).split(',').map(Number);
		expect(points.length).toBe(124);
		for (let i = 0; i < points.length; i += 2) {
			const r = Math.hypot(points[i] - 100, points[i + 1] - 100);
			expect(Math.abs(r - 50)).toBeLessThan(1);
		}
	});
});

test.describe('_recalculate', () => {
	test('applies new coordinates to an existing area', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="10,10,20,20">');
		await editor.call('_recalculate', 0, '30,40,130,90');
		expect((await editor.areas())[0]).toMatchObject({ coords: '30,40,130,90', box: [30, 40, 100, 50] });
	});

	test('rejects invalid coordinates and keeps the area as it was', async ({ editor }) => {
		await editor.setMap('<area shape="rect" coords="10,10,20,20">');
		await editor.clearEvents();
		await editor.call('_recalculate', 0, '50,50,20,20');
		expect((await editor.areas())[0]).toMatchObject({ coords: '10,10,20,20', box: [10, 10, 10, 10] });
		expect(await editor.events('onStatusMessage')).toEqual(['Invalid coordinates.']);
	});
});
