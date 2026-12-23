/** Translations of the core. */
import { test, expect, IMAGE } from './helpers.mjs';

test('given texts are used, and English for the others', async ({ editor, page }) => {
	await editor.openPage();
	const labels = await page.evaluate(async (src) => {
		const editor = new window.ImageMapEditor(document.getElementById('pic_container'), {
			label: () => '', strings: { editor: 'Editor für Bilder', area: 'Bereich {id}', rect: 'Rechteck', place: '{width} × {height} bei {left}, {top}' }
		});
		await editor.loadImage(src);
		editor.setMapHTML('<map name="m"><area shape="rect" coords="1,2,31,42"><area shape="circle" coords="50,60,10" alt="{id} $&"></map>');
		return ['.imgmap-overlay', '[data-id="0"]', '[data-id="1"]'].map((selector) => document.querySelector(selector).getAttribute('aria-label'));
	}, IMAGE);
	expect(labels).toEqual(['Editor für Bilder', 'Bereich 0, Rechteck, 30 × 40 bei 1, 2', '{id} $&, circle, 20 × 20 bei 40, 50']);
});
