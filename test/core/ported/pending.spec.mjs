/** Which area a click on the image draws. */
import { test, expect } from '../helpers.mjs';

const RECT = '<area shape="rect" coords="100,100,200,180" href="/old" alt="Old">';

test.describe('library', () => {
	for (const [shape, coords] of [['rect', '100,100,200,180'], ['circle', '100,100,50'], ['poly', '100,100,200,100,150,180']]) {
		test(`clicking the image keeps a finished ${shape} and draws a new area`, async ({ editor }) => {
			await editor.setMap(`<area shape="${shape}" coords="${coords}" href="/old">`);
			await editor.click(300, 200);
			await editor.click(350, 260);
			expect(await editor.areas()).toMatchObject([
				{ shape, coords, href: '/old' },
				{ shape: 'rect', coords: '300,200,350,260', href: '' }
			]);
		});
	}

	test('after selecting a finished area, a click draws the pending one', async ({ editor }) => {
		await editor.click(10, 10);
		await editor.click(60, 60);
		await editor.click(30, 30);// selects area 0
		expect(await editor.get('selected')).toMatchObject({ id: 0 });
		await editor.clearEvents();
		await editor.click(100, 100);
		expect(await editor.events('select')).toEqual([1]);
		await editor.click(150, 150);
		expect(await editor.coords()).toEqual(['10,10,60,60', '100,100,150,150']);
	});

	test('setMapHTML while drawing ends the drawing', async ({ editor }) => {
		await editor.click(50, 50);
		await editor.move(80, 80);
		await editor.setMap(RECT);
		await editor.move(300, 300);
		expect(await editor.isDrawing()).toBe(false);
		expect(await editor.coords()).toEqual(['100,100,200,180']);
	});
});
