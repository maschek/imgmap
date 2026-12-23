/** What the code says about the image, and another image for the same areas. */
import { expect, IMAGE, test } from './helpers.mjs';

test('address and description are written, and undone with the map', async ({ page, editor }) => {
	await editor.clearEvents();
	expect(await page.evaluate(() => {
		const { editor } = window, img = () => /^<img src="([^"]*)" alt="([^"]*)"/m.exec(editor.getCode('html')).slice(1);
		const seen = [img()];
		editor.updatePicture({ alt: 'T' }, { commit: false });
		editor.updatePicture({ alt: 'Tools' });
		editor.updatePicture({ src: 'x.jpg' });
		seen.push(img());
		editor.undo();
		seen.push(img());
		editor.undo();
		seen.push(img(), editor.canUndo);
		editor.updatePicture({ alt: '' });// nothing new
		seen.push(editor.canRedo);
		return seen;
	})).toEqual([[IMAGE, ''], ['x.jpg', 'Tools'], [IMAGE, 'Tools'], [IMAGE, ''], false, true]);
});

test('another image with `keep` leaves the areas and the description', async ({ page, editor }) => {
	await editor.setMap('<area shape="rect" coords="20,20,160,130" href="/a">');
	const result = await page.evaluate(async (image) => {
		const { editor } = window, log = [];
		editor.updatePicture({ alt: 'Tools' });
		for (const type of ['change', 'load']) { editor.addEventListener(type, () => log.push(type)); }
		await editor.loadImage(image, { width: 350, keep: true });
		const kept = [editor.areas.map(({ coords }) => coords.join()), editor.picture, editor.imageSize.width, editor.canUndo];
		await editor.loadImage(image);
		return [kept, editor.areas.length, editor.picture.alt, log];
	}, IMAGE);
	expect(result).toEqual([[['20,20,160,130'], { src: IMAGE, alt: 'Tools' }, 350, false], 0, '', ['load', 'change', 'load']]);
});
