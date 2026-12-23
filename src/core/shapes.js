/**
 *	What the editor knows about each shape, as pure functions of its coordinates.
 *
 *	Coordinates are flat lists like in the `coords` attribute, in pixels of the unscaled image:
 *	rect [x1, y1, x2, y2], circle [cx, cy, radius], poly [x1, y1, x2, y2, ...].
 */

/** @typedef {'rect' | 'circle' | 'poly'} ShapeName */
/** @typedef {readonly number[]} Coords */
/** A point that can be dragged to change the shape. @typedef {{ name: string, x: number, y: number, cursor: string, insert?: number }} Handle */

/**
 *	@typedef {object} Shape
 *	@property {(numbers: number[]) => number[] | null} read  Tidies up numbers from markup; null if they do not make a shape.
 *	@property {(start: Coords, x: number, y: number, square: boolean) => number[]} draw
 *		The new shape while drawing: from the clicked point(s) to the cursor.
 *	@property {(coords: Coords, handle: string, x: number, y: number, square: boolean) => number[]} resize  Puts a handle at x, y.
 *	@property {(coords: Coords, dx: number, dy: number) => number[]} move
 *	@property {(coords: Coords) => Handle[]} handles  The last one is what the keyboard resizes with at first.
 *	@property {(coords: Coords) => Handle[]} [between]  Where corners can be added by dragging; `insert` is the index of the new coordinates.
 *	@property {(coords: Coords, handle: string) => number[] | null} [removeHandle]  Without this corner; null if too few would be left.
 *	@property {(coords: Coords, x: number, y: number, reach: number) => Handle | undefined} grab
 *		The handle to drag when the area is pressed at x, y; `reach` is how far away the cursor may be.
 *	@property {(coords: Coords) => [number, number, number, number]} bounds  Left, top, right, bottom.
 *	@property {string} element  The SVG element that draws the shape, and
 *	@property {(coords: Coords) => Record<string, number | string>} svg  its attributes.
 */

/** @type {Shape['move']} */
const moveAll = (coords, dx, dy) => coords.map((v, i) => v + (i % 2 ? dy : dx));

/** @type {Shape} */
const rect = {
	read(numbers) {
		if (numbers.length < 4) { return null; }
		const [x1, y1, x2, y2] = numbers;
		return [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)];
	},
	draw: ([x0, y0], x, y, square) => rect.resize([x0, y0, x0, y0], 'se', x, y, square),
	resize([x1, y1, x2, y2], handle, x, y, square) {
		if (square && handle.length === 2) {
			const fixedX = handle.includes('w') ? x2 : x1, fixedY = handle.includes('n') ? y2 : y1;
			const side = Math.min(Math.abs(x - fixedX), Math.abs(y - fixedY));
			x = fixedX + Math.sign(x - fixedX) * side;
			y = fixedY + Math.sign(y - fixedY) * side;
		}
		if (handle.includes('w')) { x1 = x; }
		if (handle.includes('e')) { x2 = x; }
		if (handle.includes('n')) { y1 = y; }
		if (handle.includes('s')) { y2 = y; }
		// dragged past the opposite side
		return [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)];
	},
	move: moveAll,
	handles([x1, y1, x2, y2]) {
		const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
		return [
			{ name: 'nw', x: x1, y: y1 }, { name: 'n', x: cx, y: y1 }, { name: 'ne', x: x2, y: y1 }, { name: 'e', x: x2, y: cy },
			{ name: 'sw', x: x1, y: y2 }, { name: 's', x: cx, y: y2 }, { name: 'w', x: x1, y: cy }, { name: 'se', x: x2, y: y2 }
		].map((handle) => ({ ...handle, cursor: `${handle.name}-resize` }));
	},
	grab(coords, x, y, reach) {
		const [x1, y1, x2, y2] = coords;
		// leave the middle of small rectangles for moving
		const reachX = Math.min(reach, (x2 - x1) / 4), reachY = Math.min(reach, (y2 - y1) / 4);
		const name = (y - y1 < reachY ? 'n' : y2 - y < reachY ? 's' : '') + (x - x1 < reachX ? 'w' : x2 - x < reachX ? 'e' : '');
		return rect.handles(coords).find((handle) => handle.name === name);
	},
	bounds: ([x1, y1, x2, y2]) => [x1, y1, x2, y2],
	element: 'rect',
	svg: ([x1, y1, x2, y2]) => ({ x: x1, y: y1, width: x2 - x1, height: y2 - y1 })
};

/** @type {Shape} */
const circle = {
	read: ([cx, cy, r]) => r > 0 ? [cx, cy, r] : null,
	/** Fits the circle between the clicked corner and the cursor. */
	draw([x0, y0], x, y) {
		const r = Math.floor(Math.min(Math.abs(x - x0), Math.abs(y - y0)) / 2);
		return [x0 + Math.sign(x - x0) * r, y0 + Math.sign(y - y0) * r, r];
	},
	/** The opposite side stays where it is. */
	resize([cx, cy, r], handle, x, y) {
		if (handle === 'e' || handle === 'w') {
			const fixed = handle === 'e' ? cx - r : cx + r, half = Math.round((x - fixed) / 2);
			return [fixed + half, cy, Math.abs(half)];
		}
		const fixed = handle === 's' ? cy - r : cy + r, half = Math.round((y - fixed) / 2);
		return [cx, fixed + half, Math.abs(half)];
	},
	move: ([cx, cy, r], dx, dy) => [cx + dx, cy + dy, r],
	handles: ([cx, cy, r]) => [
		{ name: 'n', x: cx, y: cy - r, cursor: 'n-resize' }, { name: 'w', x: cx - r, y: cy, cursor: 'w-resize' },
		{ name: 's', x: cx, y: cy + r, cursor: 's-resize' }, { name: 'e', x: cx + r, y: cy, cursor: 'e-resize' }
	],
	/** Anywhere along the line, not only at the handles. */
	grab(coords, x, y, reach) {
		const [cx, cy, r] = coords, dx = x - cx, dy = y - cy;
		if (r - Math.hypot(dx, dy) > Math.min(reach, r / 2)) { return undefined; }
		const name = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : (dy > 0 ? 's' : 'n');
		return circle.handles(coords).find((handle) => handle.name === name);
	},
	bounds: ([cx, cy, r]) => [cx - r, cy - r, cx + r, cy + r],
	element: 'circle',
	svg: ([cx, cy, r]) => ({ cx, cy, r })
};

/** Some programs repeat the first corner at the end, which has to stay closed. @param {Coords} coords */
const isClosed = (coords) => coords[0] === coords.at(-2) && coords[1] === coords.at(-1);

/** @type {Shape} Its handles are the corners, named by the index of their x coordinate. */
const poly = {
	read(numbers) {
		const complete = numbers.slice(0, numbers.length - numbers.length % 2);
		return complete.length < 6 ? null : complete;
	},
	draw: (points, x, y) => [...points, x, y],
	resize(coords, handle, x, y) {
		const index = Number(handle), last = coords.length - 2, moved = [index];
		if ((index === 0 || index === last) && isClosed(coords)) { moved.push(0, last); }
		return coords.map((v, i) => moved.includes(i) ? x : moved.includes(i - 1) ? y : v);
	},
	move: moveAll,
	handles(coords) {
		const handles = [];
		for (let i = 0; i < coords.length; i += 2) {
			handles.push({ name: String(i), x: coords[i], y: coords[i + 1], cursor: 'pointer' });
		}
		return handles;
	},
	between(coords) {
		const middles = [];
		for (let i = 0; i < coords.length; i += 2) {
			const next = (i + 2) % coords.length, [x1, y1, x2, y2] = [coords[i], coords[i + 1], coords[next], coords[next + 1]];
			if (x1 === x2 && y1 === y2) { continue; }
			middles.push({ name: String(i + 2), insert: i + 2, x: Math.round((x1 + x2) / 2), y: Math.round((y1 + y2) / 2), cursor: 'copy' });
		}
		return middles;
	},
	removeHandle(coords, handle) {
		const index = Number(handle), closed = isClosed(coords);
		const corners = closed ? coords.slice(0, -2) : [...coords];
		if (corners.length <= 6) { return null; }
		corners.splice(index % corners.length, 2);
		return closed ? [...corners, corners[0], corners[1]] : corners;
	},
	/** The nearest corner. */
	grab(coords, x, y, reach) {
		const distance = (/** @type {Handle} */ handle) => Math.hypot(handle.x - x, handle.y - y);
		return poly.handles(coords).filter((handle) => distance(handle) <= reach)
			.sort((a, b) => distance(a) - distance(b))[0];
	},
	bounds(coords) {
		const xs = coords.filter((_, i) => i % 2 === 0), ys = coords.filter((_, i) => i % 2 === 1);
		return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
	},
	element: 'polygon',
	svg: (coords) => ({ points: coords.join(' ') })
};

export const shapes = { rect, circle, poly };

/** Left, top, right and bottom of an area, or null if it has no coordinates. @param {{ shape: ShapeName | 'default', coords: Coords }} area */
export const boundsOf = ({ shape, coords }) => shape === 'default' || !coords.length ? null : shapes[shape].bounds(coords);

/**
 *	Where the label goes: the middle, or for polygons the centre of gravity, as the middle of a
 *	triangle may be on its side. @param {ShapeName} shape @param {Coords} coords @returns {[number, number]}
 */
export function centerOf(shape, coords) {
	const [left, top, right, bottom] = shapes[shape].bounds(coords);
	if (shape === 'poly') {
		let area = 0, x = 0, y = 0;
		for (let i = 0; i < coords.length; i += 2) {
			const next = (i + 2) % coords.length, cross = coords[i] * coords[next + 1] - coords[next] * coords[i + 1];
			area += cross;
			x += (coords[i] + coords[next]) * cross;
			y += (coords[i + 1] + coords[next + 1]) * cross;
		}
		const center = /** @type {[number, number]} */ ([x / (3 * area), y / (3 * area)]);
		// not if the sides cross, when it can be anywhere
		if (center[0] > left && center[0] < right && center[1] > top && center[1] < bottom) { return center; }
	}
	return [(left + right) / 2, (top + bottom) / 2];
}

/** @param {number} value @param {number} min @param {number} max */
export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/**
 *	Shortens a move so that the area does not leave the image. An area that is partly outside
 *	already may stay there, but not go further.
 *	@param {readonly number[]} bounds
 *	@param {number} dx @param {number} dy
 *	@param {number} width @param {number} height  of the image
 *	@returns {[number, number]}
 */
export function limitMove([left, top, right, bottom], dx, dy, width, height) {
	return [
		clamp(dx, Math.min(0, -left), Math.max(0, width - right)),
		clamp(dy, Math.min(0, -top), Math.max(0, height - bottom))
	];
}

/**
 *	Where a new area belongs in the list, so that it can be clicked in the finished page: of
 *	overlapping areas the first one gets the click. So it comes before those that it overlaps, but
 *	not before smaller ones inside of it, which could not be clicked any more.
 *	@param {{ shape: ShapeName, coords: Coords }} area
 *	@param {readonly { shape: ShapeName | 'default', coords: Coords }[]} others
 */
export function placeFor({ shape, coords }, others) {
	const [left, top, right, bottom] = shapes[shape].bounds(coords);
	const index = others.findIndex((other) => {
		if (other.shape === 'default') { return true; }// covers the whole image
		if (!other.coords.length) { return false; }
		const [l, t, r, b] = shapes[other.shape].bounds(other.coords);
		const overlaps = left < r && l < right && top < b && t < bottom;
		const isInside = l >= left && t >= top && r <= right && b <= bottom && (r - l < right - left || b - t < bottom - top);
		return overlaps && !isInside;
	});
	return index < 0 ? others.length : index;
}
