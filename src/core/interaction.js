/**
 *	Editing with mouse, touch, pen and keyboard.
 *
 *	There is at most one gesture at a time. It always starts from the original coordinates and applies
 *	the whole distance to the cursor, so that nothing adds up over many small movements.
 */
import { clamp, limitMove, placeFor, shapes } from './shapes.js';

/** @typedef {import('./shapes.js').Handle} Handle */
/** @typedef {import('./shapes.js').ShapeName} ShapeName */
/** @typedef {import('./editor.js').ImageMapEditor} ImageMapEditor */
/** @typedef {import('./html.js').Area & { shape: ShapeName }} ShownArea */
/** @typedef {{ x: number, y: number }} Point */

/**
 *	@typedef {object} Gesture
 *	@property {'draw' | 'move' | 'resize'} type
 *	@property {number} id  Of the area.
 *	@property {ShapeName} shape
 *	@property {readonly number[]} original  The coordinates before, with the corner that is added; while drawing, the points clicked so far.
 *	@property {Handle} [handle]  The one that is dragged.
 *	@property {Point} start  Where the button was pressed, in the image
 *	@property {Point} pressed  and on the screen.
 *	@property {string} pointerType  Of the last press.
 *	@property {boolean} dragged  Whether the pointer has moved far enough since to be sure that it is meant.
 */

/** How far from a side or corner it can be grabbed, and how far a click may slip, in screen pixels. */
const REACH = 6, TOUCH_REACH = 16, SLIP = 5;

/** @type {Record<string, [number, number]>} */
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export class Interaction {
	/** @type {Gesture | null} */
	#gesture = null;
	/** Index of the handle that the keyboard moves. */
	#handleIndex = -1;
	/** Whether that handle is shown, so that Enter or Escape can end resizing. */
	#handleShown = false;
	/** Whether it has been moved since it was chosen. */
	#handleMoved = false;
	/** Whether an arrow key is held that has changed something. */
	#nudged = false;
	/** The area that the last click was on; not set by clicks that draw. @type {number | undefined} */
	#clickedId;
	#editor;
	#view;

	/** @param {ImageMapEditor} editor @param {import('./view.js').View} view @param {AbortSignal} signal ends it */
	constructor(editor, view, signal) {
		this.#editor = editor;
		this.#view = view;
		/** @type {<K extends keyof SVGElementEventMap>(type: K, listener: (event: SVGElementEventMap[K]) => void) => void} */
		const on = (type, listener) => view.overlay.addEventListener(type, listener, { signal });
		on('pointerdown', (event) => this.#press(event));
		on('pointermove', (event) => this.#move(event));
		on('pointerup', (event) => this.#release(event));
		on('pointercancel', () => this.cancel());
		on('dblclick', (event) => this.#doubleClick(/** @type {PointerEvent} */ (event)));
		on('keydown', (event) => this.#key(event));
		// holding a key is one change
		for (const type of /** @type {const} */ (['keyup', 'focusout'])) { on(type, () => this.#endNudge()); }
		on('focusin', (event) => {
			const id = view.areaAt(event.target);
			if (id !== undefined && !this.#gesture && !editor.preview) { editor.select(id); }
		});
		on('click', (event) => { if (editor.preview) { this.#follow(this.#linkAt(event.target)); } });
	}

	get busy() { return this.#gesture !== null; }

	get drawing() {
		if (this.#gesture?.type !== 'draw') { return null; }
		const { shape, original } = this.#gesture;
		return { shape, points: original.length / 2 };
	}

	/** Forgets the current gesture and leaves everything as it is. */
	reset() {
		this.#nudged = false;
		this.#gesture = null;
		this.#view.setBusy(false);
	}

	/** To be called when another area is selected. */
	resetHandle() {
		this.#handleIndex = -1;
		this.#handleShown = this.#handleMoved = false;
	}

	/** @param {ShownArea} area @returns {Handle} */
	#keyboardHandle(area) {
		return /** @type {Handle} */ (shapes[area.shape].handles(area.coords).at(this.#handleIndex));
	}

	#showKeyboardHandle() {
		const area = /** @type {ShownArea} */ (this.#editor.selected);
		this.#view.select(area, this.#keyboardHandle(area));
		this.#handleShown = true;
	}

	/** Ends resizing with the keyboard. The next Enter goes on with the next handle. */
	#hideKeyboardHandle() {
		this.#view.select(this.#editor.selected);
		this.#handleShown = this.#handleMoved = false;
	}

	/** Selects the shown area with this id. @param {number} id */
	#select(id) {
		this.#editor.select(id);
		return /** @type {ShownArea} */ (this.#editor.selected);
	}

	/**
	 *	What is under the pointer: an area, and the handle that would be dragged there.
	 *	@param {PointerEvent} event @param {EventTarget | null} [target]
	 *	@returns {{ area?: ShownArea, handle?: Handle }}
	 */
	#hit(event, target = event.target) {
		const { x, y, unit } = this.#view.locate(event);
		const reach = (event.pointerType === 'touch' ? TOUCH_REACH : REACH) * unit;
		const selected = /** @type {ShownArea | null} */ (this.#editor.selected);
		if (selected?.coords.length) {
			// its handles can be seen, so they come first, whatever lies on top, and also from outside
			const handle = this.#handleAt(selected, x, y, reach);
			if (handle) { return { area: selected, handle }; }
		}
		if (this.#editor.tool !== 'select') {
			// the others are not in the way of drawing
			return selected?.coords.length && this.#view.contains(selected.id, x, y) ?
				{ area: selected, handle: shapes[selected.shape].grab(selected.coords, x, y, reach) } : {};
		}
		const id = this.#view.areaAt(target);
		if (id !== undefined) {
			const area = /** @type {ShownArea} */ (this.#editor.getArea(id));
			return { area, handle: shapes[area.shape].grab(area.coords, x, y, reach) };
		}
		// corners of polygons can be too sharp to hit, so they can also be grabbed from outside
		for (const area of this.#editor.areas) {
			const handle = area.shape === 'poly' && shapes.poly.grab(area.coords, x, y, reach);
			if (handle) { return { area: /** @type {ShownArea} */ (area), handle }; }
		}
		return {};
	}

	/** In the preview, the area with a link that gets a click, like in browsers. @param {EventTarget | null} target */
	#linkAt(target) {
		const id = this.#view.areaAt(target);
		const area = id === undefined ? this.#editor.areas.find(({ shape }) => shape === 'default') : this.#editor.getArea(id);
		return area?.attributes.href ? area : undefined;
	}

	/** @param {import('./html.js').Area} [area] @returns {boolean} whether there is a link */
	#follow(area) {
		if (area) { this.#editor.emit('follow', { area }); }
		return area !== undefined;
	}

	/** The nearest handle of the selected area. @param {ShownArea} area @param {number} x @param {number} y @param {number} reach */
	#handleAt({ id, shape, coords }, x, y, reach) {
		const [left, top, right, bottom] = shapes[shape].bounds(coords);
		// leave the middle of small areas for moving
		if (this.#view.contains(id, x, y)) { reach = Math.min(reach, Math.min(right - left, bottom - top) / 4); }
		const distance = (/** @type {Handle} */ handle) => Math.hypot(handle.x - x, handle.y - y);
		return [...shapes[shape].handles(coords), ...(shapes[shape].between?.(coords) ?? [])]
			.filter((handle) => distance(handle) <= reach).sort((a, b) => distance(a) - distance(b))[0];
	}

	/** Whether pressing here would change an area. @param {PointerEvent} event */
	isGrabbable(event) { return !this.#editor.preview && (this.busy || this.#hit(event).area !== undefined); }

	/** On a corner of a polygon it removes that. @param {PointerEvent} event */
	#doubleClick(event) {
		const area = this.#clickedId !== undefined && this.#editor.getArea(this.#clickedId);
		if (!area || this.#editor.preview) { return; }
		const { area: hit, handle } = this.#hit(event);
		if (hit === area && handle && handle.insert === undefined && this.#removeCorner(hit, handle)) { return; }
		this.#editor.emit('areadblclick', { area });
	}

	/** @param {ShownArea} area @param {Handle} handle @returns {boolean} whether there was one that could be removed */
	#removeCorner({ id, shape, coords }, { name }) {
		const rest = shapes[shape].removeHandle?.(coords, name);
		if (!rest) { return false; }
		this.resetHandle();
		this.#view.announce(this.#editor.updateArea(id, { coords: rest }));
		return true;
	}

	/** @param {PointerEvent} event */
	#press(event) {
		if (event.button !== 0 || !event.isPrimary || this.#editor.preview) { return; }
		// keeps the pointer when it leaves the image, or is released outside of it
		this.#view.overlay.setPointerCapture(event.pointerId);
		this.#clickedId = undefined;
		// dragging ends when the button or finger is lifted, but Safari does not always tell
		const lost = this.#gesture && this.#gesture.type !== 'draw' ? this.#gesture : null;
		if (lost) { this.#finish(lost); }
		if (this.#gesture) { this.#drawNext(this.#gesture, event); return; }

		// what was not completed must not get lost if this is cancelled
		this.#editor.commit();
		const start = this.#view.locate(event), pressed = { x: event.clientX, y: event.clientY };
		// the other areas could not be hit during the lost drag
		const { area, handle } = this.#hit(event, lost ? this.#view.elementAt(event) : event.target);
		if (area) {
			this.#clickedId = area.id;
			this.#select(area.id);
			this.#view.focus(area.id);
			const { id, shape, coords } = area;
			// dragging the middle of a side adds a corner there
			const original = handle?.insert === undefined ? coords : [...coords.slice(0, handle.insert), handle.x, handle.y, ...coords.slice(handle.insert)];
			this.#gesture = { type: handle ? 'resize' : 'move', id, shape, original, handle, start, pressed, pointerType: event.pointerType, dragged: false };
			return;
		}
		if (this.#editor.tool === 'select') {
			this.#editor.select(null);
			this.#view.focus();
			return;
		}
		const shape = this.#editor.tool, original = [start.x, start.y];
		const { id } = this.#editor.addArea({ shape, coords: shapes[shape].draw(original, start.x, start.y, false) }, { commit: false });
		this.#editor.raise(id);
		this.#select(id);
		this.#view.focus();
		this.#view.setBusy(true);
		this.#gesture = { type: 'draw', id, shape, original, start, pressed, pointerType: event.pointerType, dragged: false };
		this.#editor.emit('update');
	}

	/** @param {PointerEvent} event */
	#move(event) {
		if (this.#editor.preview) {
			this.#view.overlay.style.cursor = this.#linkAt(event.target) ? 'pointer' : 'default';
			return;
		}
		const gesture = this.#gesture;
		if (!gesture) {
			const { area, handle } = this.#hit(event);
			this.#view.overlay.style.cursor = handle?.cursor ?? (area ? 'move' : '');
			return;
		}
		gesture.dragged ||= Math.hypot(event.clientX - gesture.pressed.x, event.clientY - gesture.pressed.y) > SLIP;
		// a finger is never quite still, but a mouse can move something by a single pixel
		if (gesture.type !== 'draw' && !gesture.dragged && event.pointerType !== 'mouse') { return; }
		this.#view.setBusy(true);
		this.#setCoords(gesture, this.#coordsAt(gesture, event));
	}

	/** @param {PointerEvent} event */
	#release(event) {
		const gesture = this.#gesture;
		if (!gesture || event.button !== 0 || !event.isPrimary) { return; }
		// polygons are drawn by clicking; others by dragging, or by clicking twice
		if (gesture.type !== 'draw' || (gesture.dragged && gesture.shape !== 'poly')) { this.#finish(gesture, event.pointerType); }
		// a lifted finger points nowhere, so nothing but the corners is left to show
		else if (gesture.shape === 'poly' && event.pointerType === 'touch') { this.#setCoords(gesture, gesture.original); }
	}

	/** A click while drawing. @param {Gesture} gesture @param {PointerEvent} event */
	#drawNext(gesture, event) {
		const coords = this.#coordsAt(gesture, event);
		if (gesture.shape !== 'poly') {
			this.#setCoords(gesture, coords);
			this.#finish(gesture, event.pointerType);
			return;
		}
		const { original: points } = gesture, { unit } = this.#view.locate(event);
		const [x, y] = coords.slice(-2), reach = (event.pointerType === 'touch' ? TOUCH_REACH : REACH) * unit;
		/** @param {number} index */
		const isAt = (index) => Math.hypot(points[index] - x, points[index + 1] - y) <= reach;
		// clicking the first corner closes the polygon, and so does a double click
		const closes = isAt(0) || isAt(points.length - 2);
		if (!closes) { gesture.original = coords; }
		gesture.pressed = { x: event.clientX, y: event.clientY };
		gesture.pointerType = event.pointerType;
		// a mouse has shown the corner by moving there, a finger has not
		this.#setCoords(gesture, gesture.original);
		if ((closes || event.shiftKey) && gesture.original.length >= 6) { this.#finish(gesture, event.pointerType); }
		else { this.#editor.emit('update'); }
	}

	/** The coordinates of the area with the pointer where it is now. @param {Gesture} gesture @param {PointerEvent} event */
	#coordsAt({ type, shape, original, handle, start }, event) {
		const point = this.#view.locate(event), { width, height } = this.#view;
		if (type === 'move') {
			const [dx, dy] = limitMove(shapes[shape].bounds(original), point.x - start.x, point.y - start.y, width, height);
			return shapes[shape].move(original, dx, dy);
		}
		// a handle keeps its distance from the cursor
		const x = clamp(point.x + (handle ? handle.x - start.x : 0), 0, width);
		const y = clamp(point.y + (handle ? handle.y - start.y : 0), 0, height);
		return handle ? shapes[shape].resize(original, handle.name, x, y, event.shiftKey) :
			shapes[shape].draw(original, x, y, event.shiftKey);
	}

	/** Shows a step of the gesture. @param {Gesture} gesture @param {readonly number[]} coords */
	#setCoords({ id }, coords) {
		if (String(this.#editor.getArea(id)?.coords) !== String(coords)) { this.#editor.updateArea(id, { coords }, { commit: false }); }
	}

	/** @param {Gesture} gesture @param {string} [pointerType] */
	#finish(gesture, pointerType = gesture.pointerType) {
		const { type, shape, id, original } = gesture, isDrawing = type === 'draw', { coords } = this.#select(id);
		// the point at the cursor does not belong to the polygon
		const result = isDrawing && shape === 'poly' ? original : coords;
		const [left, top, right, bottom] = shapes[shape].bounds(result);
		if (isDrawing ? left === right || top === bottom : String(result) === String(original)) { this.cancel(); }
		else {
			this.reset();
			if (isDrawing) {
				const others = this.#editor.areas.filter((area) => area.id !== id);
				this.#editor.moveArea(id, placeFor({ shape, coords: result }, others), { commit: false });
			}
			const changed = this.#editor.updateArea(id, { coords: result });
			// a new one gets the focus, and is read out because of that
			if (!isDrawing) { this.#view.announce(changed); }
		}
		const area = this.#editor.getArea(id);
		this.#view.focus(area && id);
		if (isDrawing && area) { this.#editor.emit('drawn', { area, pointerType }); }
	}

	/** Gives up what is being drawn or dragged. */
	cancel() { if (this.#gesture) { this.#editor.revert(); } }

	/** Completes the drawing, if there is enough of it. */
	finish() {
		const gesture = this.#gesture;
		if (gesture?.type === 'draw' && (gesture.shape !== 'poly' || gesture.original.length >= 6)) { this.#finish(gesture); }
	}

	/** Takes back the last corner of the polygon being drawn. */
	stepBack() {
		const gesture = this.#gesture;
		if (gesture?.type !== 'draw') { return; }
		if (gesture.original.length <= 2) { this.cancel(); return; }
		gesture.original = gesture.original.slice(0, -2);
		this.#setCoords(gesture, gesture.original);
		this.#editor.emit('update');
	}

	/** @param {KeyboardEvent} event */
	#key(event) {
		const gesture = this.#gesture;
		if (event.ctrlKey || event.altKey || event.metaKey) { return; }
		if (gesture) {
			if (event.key === 'Escape') { this.cancel(); }
			else if (event.key === 'Enter' && gesture.type === 'draw') { this.finish(); }
			else if (event.key === 'Backspace' && gesture.type === 'draw') { this.stepBack(); }
			else { return; }
		}
		else if (!(event.key === 'Tab' ? this.#tab(event) : this.#editor.preview ? this.#keyInPreview(event) : this.#keyOnArea(event))) { return; }
		event.preventDefault();
		// a dialog around the editor must not close as well
		event.stopPropagation();
	}

	/** @param {KeyboardEvent} event @returns {boolean} whether the key does something */
	#keyInPreview({ key, target }) { return key === 'Enter' && this.#follow(this.#linkAt(target)); }

	/** Goes to the next area in the order of the markup, in the preview only to links. @param {KeyboardEvent} event @returns {boolean} false to leave the editor */
	#tab({ target, shiftKey }) {
		const { areas, preview } = this.#editor;
		const ids = areas.filter(({ shape, coords, attributes }) => shape !== 'default' && coords.length && (!preview || attributes.href)).map(({ id }) => id);
		const current = this.#view.areaAt(target), index = current === undefined ? -1 : ids.indexOf(current);
		const next = index + (shiftKey ? -1 : 1);
		if (next < -1 || next >= ids.length) { return false; }
		this.#view.focus(ids[next], true);// before the first one comes the image
		return true;
	}

	#endNudge() {
		if (!this.#nudged) { return; }
		this.#nudged = false;
		this.#editor.commit();
		const { selected } = this.#editor;
		if (selected?.coords.length) { this.#view.announce(selected); }
	}

	/** @param {KeyboardEvent} event @returns {boolean} whether the key does something */
	#keyOnArea({ key, shiftKey, repeat }) {
		const area = /** @type {ShownArea | null} */ (this.#editor.selected);
		if (!area?.coords.length) { return false; }
		const { id, coords } = area, shape = shapes[area.shape];
		if (key === 'Backspace' && this.#handleShown && this.#handleIndex >= 0 && this.#removeCorner(area, this.#keyboardHandle(area))) { return true; }
		if (key === 'Delete' || key === 'Backspace') {
			this.#editor.removeArea(id);
			this.#view.focus();
			return true;
		}
		if (this.#handleShown && (key === 'Escape' || (key === 'Enter' && this.#handleMoved))) {
			this.#hideKeyboardHandle();
			return true;
		}
		if (key === 'Enter') {
			this.#handleIndex = (this.#handleIndex + 1) % shape.handles(coords).length;
			this.#showKeyboardHandle();
			return true;
		}
		if (!(key in ARROWS)) { return false; }
		const [dx, dy] = ARROWS[key].map((d) => d * (repeat ? 5 : 1)), { width, height } = this.#view;
		if (shiftKey) {
			const { name, x, y } = this.#keyboardHandle(area);
			this.#editor.updateArea(id, { coords: shape.resize(coords, name, clamp(x + dx, 0, width), clamp(y + dy, 0, height), false) }, { commit: false });
			this.#showKeyboardHandle();
			this.#handleMoved = true;
		} else {
			this.#editor.updateArea(id, { coords: shape.move(coords, ...limitMove(shape.bounds(coords), dx, dy, width, height)) }, { commit: false });
			this.#hideKeyboardHandle();
		}
		this.#nudged = true;
		return true;
	}
}
