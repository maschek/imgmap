/** Geometry, without a browser. Run with `npm run test:unit`. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { limitMove, placeFor, shapes } from '../../src/core/shapes.js';

const { rect, circle, poly } = shapes;
const RECT = [100, 100, 200, 180], CIRCLE = [150, 150, 50], POLY = [100, 100, 200, 100, 150, 180];

test('rect: every handle moves only its own sides', () => {
	for (const [name, expected] of Object.entries({
		n: [100, 70, 200, 180], s: [100, 100, 200, 70 + 80], w: [60, 100, 200, 180], e: [100, 100, 260, 180],
		nw: [60, 70, 200, 180], ne: [100, 70, 260, 180], sw: [60, 100, 200, 150], se: [100, 100, 260, 150]
	})) {
		const x = name.includes('w') ? 60 : 260, y = name.includes('n') ? 70 : 150;
		assert.deepEqual(rect.resize(RECT, name, x, y, false), expected, name);
	}
});

test('rect: resizing past the opposite side turns it over', () => {
	assert.deepEqual(rect.resize(RECT, 'w', 230, 0, false), [200, 100, 230, 180]);
	assert.deepEqual(rect.resize(RECT, 'se', 50, 40, false), [50, 40, 100, 100]);
});

test('rect: square by the shorter side, in every direction', () => {
	assert.deepEqual(rect.draw([50, 60], 150, 120, true), [50, 60, 110, 120]);
	assert.deepEqual(rect.draw([50, 60], 0, 40, true), [30, 40, 50, 60]);
	assert.deepEqual(rect.resize(RECT, 'nw', 110, 150, true), [170, 150, 200, 180]);
	assert.deepEqual(rect.resize(RECT, 'e', 300, 0, true), [100, 100, 300, 180], 'a side is not a corner');
});

test('rect: sides and corners are grabbed from inside, the middle moves', () => {
	const grab = (x, y, coords = RECT) => rect.grab(coords, x, y, 6)?.name;
	assert.deepEqual([grab(102, 140), grab(197, 140), grab(150, 102), grab(150, 177)], ['w', 'e', 'n', 's']);
	assert.deepEqual([grab(101, 101), grab(199, 101), grab(101, 179), grab(199, 179)], ['nw', 'ne', 'sw', 'se']);
	assert.equal(grab(150, 140), undefined);
	assert.equal(grab(15, 15, [10, 10, 20, 20]), undefined, 'a small one can still be moved');
});

test('circle: drawn into the corner that was clicked first', () => {
	assert.deepEqual(circle.draw([100, 100], 200, 200, false), [150, 150, 50]);
	assert.deepEqual(circle.draw([200, 200], 100, 60, false), [150, 150, 50]);
	assert.deepEqual(circle.draw([100, 100], 101, 101, false), [100, 100, 0]);
});

test('circle: the opposite side stays when resizing, on all four sides', () => {
	assert.deepEqual(circle.resize(CIRCLE, 'e', 220, 0, false), [160, 150, 60]);
	assert.deepEqual(circle.resize(CIRCLE, 'w', 80, 0, false), [140, 150, 60]);
	assert.deepEqual(circle.resize(CIRCLE, 's', 0, 220, false), [150, 160, 60]);
	assert.deepEqual(circle.resize(CIRCLE, 'n', 0, 80, false), [150, 140, 60]);
	assert.deepEqual(circle.resize(CIRCLE, 'e', 60, 0, false), [80, 150, 20], 'past the opposite side');
});

test('circle: grabbed anywhere along the line', () => {
	const grab = (x, y) => circle.grab(CIRCLE, x, y, 6)?.name;
	assert.deepEqual([grab(198, 150), grab(102, 150), grab(150, 102), grab(150, 198)], ['e', 'w', 'n', 's']);
	assert.equal(grab(184, 184), 's');
	assert.equal(grab(170, 170), undefined);
});

test('poly: a corner moves alone, but takes a repeated closing point with it', () => {
	assert.deepEqual(poly.resize(POLY, '4', 260, 250, false), [100, 100, 200, 100, 260, 250]);
	assert.deepEqual(poly.resize([...POLY, 100, 100], '0', 80, 90, false), [80, 90, 200, 100, 150, 180, 80, 90]);
	assert.deepEqual(poly.resize([...POLY, 100, 100], '6', 80, 90, false), [80, 90, 200, 100, 150, 180, 80, 90]);
});

test('poly: grabs the nearest corner within reach', () => {
	assert.equal(poly.grab([0, 0, 4, 0, 50, 50], 3, 0, 6)?.name, '2');
	assert.equal(poly.grab(POLY, 150, 130, 6), undefined);
});

test('moving keeps the size, and decimals of imported maps', () => {
	assert.deepEqual(rect.move([1.5, 2, 3, 4], 10, 20), [11.5, 22, 13, 24]);
	assert.deepEqual(circle.move(CIRCLE, 10, 20), [160, 170, 50]);
	assert.deepEqual(poly.move(POLY, 10, 20), [110, 120, 210, 120, 160, 200]);
});

test('bounds', () => {
	assert.deepEqual(rect.bounds(RECT), RECT);
	assert.deepEqual(circle.bounds(CIRCLE), [100, 100, 200, 200]);
	assert.deepEqual(poly.bounds([5, 90, 60, 5, 30, 40]), [5, 5, 60, 90]);
});

test('a move stops at the edge of the image, but may start outside', () => {
	assert.deepEqual(limitMove(RECT, -500, 500, 700, 396), [-100, 216]);
	assert.deepEqual(limitMove([630, 100, 730, 180], -10, 20, 700, 396), [-10, 20]);
	assert.deepEqual(limitMove([630, 100, 730, 180], 10, 0, 700, 396), [0, 0]);
	assert.deepEqual(limitMove([-30, -30, 50, 50], 5, -5, 700, 396), [5, 0]);
});

test('corners of polygons can be added and removed', () => {
	const { between, removeHandle } = shapes.poly, square = [0, 0, 10, 0, 10, 10, 0, 10];
	assert.deepEqual(between(square).map(({ insert, x, y }) => [insert, x, y]), [[2, 5, 0], [4, 10, 5], [6, 5, 10], [8, 0, 5]]);
	assert.deepEqual(removeHandle(square, '2'), [0, 0, 10, 10, 0, 10]);
	assert.equal(removeHandle([0, 0, 10, 0, 10, 10], '2'), null);
	// with the first corner repeated at the end, which is no side and stays closed
	const closed = [...square, 0, 0];
	assert.equal(between(closed).length, 4);
	for (const corner of ['0', '8']) { assert.deepEqual(removeHandle(closed, corner), [10, 0, 10, 10, 0, 10, 10, 0]); }
	assert.equal(removeHandle([0, 0, 10, 0, 10, 10, 0, 0], '0'), null);
});

test('a new area is placed so that it and others can be clicked', () => {
	const area = (...coords) => ({ shape: 'rect', coords }), large = area(0, 0, 100, 100), small = area(20, 20, 40, 40);
	assert.equal(placeFor(small, [area(200, 0, 300, 50), large]), 1);
	assert.equal(placeFor(large, [small]), 1, 'around a smaller one');
	assert.equal(placeFor(large, [small, area(50, 50, 150, 150)]), 1);
	assert.equal(placeFor(small, [small]), 0, 'of the same size');
	assert.equal(placeFor(small, [area(40, 20, 60, 40)]), 1, 'side by side');
	assert.equal(placeFor(small, [{ shape: 'rect', coords: [] }, { shape: 'default', coords: [] }]), 1, 'default covers everything');
});
