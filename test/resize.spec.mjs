/**
 *	Resizing circles and rects by their edges, also past the opposite edge.
 */
import { test, expect } from './helpers.mjs';

/**
 *	Presses at one point and moves by the given distance in small steps, like a real
 *	mouse does. Resizing continues on the other side when the area is turned inside
 *	out, and the size of the step at that point shows in the result.
 */
async function resize(editor, [x, y], [dx, dy]) {
	const steps = Math.max(Math.abs(dx), Math.abs(dy)) / 2;
	await editor.move(x, y);
	await editor.page.mouse.down();
	for (let i = 1; i <= steps; i++) {
		await editor.move(x + Math.round(dx * i / steps), y + Math.round(dy * i / steps));
	}
	await editor.page.mouse.up();
	expect(await editor.get('is_drawing')).toBe(0);
}

/** Edges are kept a few pixels away from the cursor, depending on where they were grabbed. */
async function expectNear(editor, expected, tolerance) {
	const actual = (await editor.coords())[0].split(',').map(Number);
	expect(actual).toHaveLength(expected.length);
	actual.forEach((v, i) => {
		expect(Math.abs(v - expected[i]), `${actual} vs ${expected}`).toBeLessThanOrEqual(tolerance);
	});
}

// both areas fill the box from 100,100 to 200,200
for (const [shape, coords, cases] of [
	['circle', '150,150,50', [
		// the opposite edge stays where it is, and so does the centre in the other direction
		['left edge outwards', [103, 150], [-40, 0], [130, 150, 70]],
		['left edge inwards', [103, 150], [40, 0], [170, 150, 30]],
		['right edge outwards', [197, 150], [40, 0], [170, 150, 70]],
		['right edge inwards', [197, 150], [-40, 0], [130, 150, 30]],
		['top edge outwards', [150, 103], [0, -40], [150, 130, 70]],
		['top edge inwards', [150, 103], [0, 40], [150, 170, 30]],
		['bottom edge outwards', [150, 197], [0, 40], [150, 170, 70]],
		['bottom edge inwards', [150, 197], [0, -40], [150, 130, 30]]
	]],
	['circle', '150,150,50', [
		['left edge past the right', [103, 150], [150, 0], [225, 150, 25], true],
		['right edge past the left', [197, 150], [-150, 0], [75, 150, 25], true],
		['top edge past the bottom', [150, 103], [0, 150], [150, 225, 25], true],
		['bottom edge past the top', [150, 197], [0, -150], [150, 75, 25], true]
	]],
	['rect', '100,100,200,200', [
		['left edge past the right', [103, 150], [150, 0], [200, 100, 250, 200], true],
		['right edge past the left', [197, 150], [-150, 0], [50, 100, 100, 200], true],
		['top edge past the bottom', [150, 103], [0, 150], [100, 200, 200, 250], true],
		['bottom edge past the top', [150, 197], [0, -150], [100, 50, 200, 100], true]
	]]
]) {
	for (const [name, from, by, expected, turned] of cases) {
		test(`${shape}: ${name}`, async ({ editor }) => {
			await editor.setMap(`<area shape="${shape}" coords="${coords}">`);
			await editor.clearEvents();
			await resize(editor, from, by);
			await expectNear(editor, expected, turned ? 4 : 2);
			expect(await editor.events('onMoveArea')).toEqual([]);
			expect(await editor.events('onResizeArea')).not.toEqual([]);
		});
	}
}
