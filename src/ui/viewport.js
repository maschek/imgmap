/**
 *	Zooming and moving the view, with wheel, mouse, two fingers and buttons. The image is in a box
 *	that scrolls, so that the browser does the moving.
 */
/** @typedef {import('../core/index.js').ImageMapEditor} ImageMapEditor */

const STEPS = [.1, .25, .5, .75, 1, 1.5, 2, 3, 4, 6, 8];

export class Viewport {
	#editor;
	#stage;
	#frame;
	/** The zoom at which the whole image was made to fit. As long as it is that, it follows the size of the stage. */
	#fitted = 0;
	#space = false;
	/** Fingers on the stage. @type {Map<number, { x: number, y: number }>} */
	#fingers = new Map();
	/** Corners drawn before the first finger came. */
	#points = 0;
	/** x and y in the image. @type {{ distance: number, zoom: number, x: number, y: number } | null} */
	#pinch = null;
	/** @type {{ id: number, x: number, y: number, left: number, top: number } | null} */
	#pan = null;
	/** Where the last zooming was, so that small images, which stay centred at first, reach it in the end. */
	#anchor = { clientX: NaN, clientY: NaN, x: 0, y: 0 };

	/** @param {ImageMapEditor} editor @param {HTMLElement} stage  scrolls @param {HTMLElement} frame  in it, around the image */
	constructor(editor, stage, frame) {
		this.#editor = editor;
		this.#stage = stage;
		this.#frame = frame;
		// before the core gets them, and only on the stage, so that nothing is left when it is removed
		/** @type {<K extends keyof HTMLElementEventMap>(type: K, listener: (event: HTMLElementEventMap[K]) => void) => void} */
		const on = (type, listener) => stage.addEventListener(type, listener, { capture: true, passive: false });
		on('wheel', (event) => this.#wheel(event));
		on('pointerdown', (event) => this.#down(event));
		on('pointermove', (event) => this.#move(event));
		for (const type of /** @type {const} */ (['pointerup', 'pointercancel'])) { on(type, (event) => this.#up(event)); }
		// the core moves the focus itself; the browser would take it away again from where it is afterwards
		on('mousedown', (event) => { if (event.target !== stage) { event.preventDefault(); } });
		on('keydown', (event) => { if (event.key === ' ') { event.preventDefault(); this.#setSpace(true); } });
		on('keyup', (event) => { if (event.key === ' ') { this.#setSpace(false); } });
		on('focusout', () => this.#setSpace(false));
		// in the next frame, because fitting can change the size of the stage again, which browsers report as an error of the page
		new ResizeObserver(() => { requestAnimationFrame(() => { if (this.fits) { this.fit(); } }); }).observe(stage);
	}

	get fits() { return this.#editor.zoom === this.#fitted; }

	/** Shows the whole image, but not larger than it is. */
	fit() {
		const zoom = this.#fitZoom();
		if (!zoom) { return; }
		this.#fitted = zoom;
		this.#editor.zoom = zoom;
	}

	/** @returns {number} 0 if there is nothing to fit, or nowhere */
	#fitZoom() {
		const { clientWidth, clientHeight } = this.#stage, size = this.#editor.imageSize, margin = clientWidth < 500 ? 24 : 48;
		// more than at the top if the hint and the buttons need it
		const { paddingTop, paddingBottom } = getComputedStyle(this.#stage), strip = parseFloat(paddingBottom) - parseFloat(paddingTop) || 0;
		return size && clientWidth ? Math.max(.02, Math.min((clientWidth - margin) / size.width, (clientHeight - margin - strip) / size.height, 1)) : 0;
	}

	toggleFit() { if (this.fits && this.#editor.zoom !== 1) { this.zoomTo(1); } else { this.fit(); } }

	/** @param {1 | -1} direction */
	step(direction) {
		const next = this.next(direction);
		if (next) { this.zoomTo(next); }
	}

	/** The zoom after a step, if there is one. @param {1 | -1} direction */
	next(direction) {
		const { zoom } = this.#editor;
		return direction > 0 ? STEPS.find((step) => step > zoom * 1.01) : STEPS.filter((step) => step < zoom * .99).at(-1);
	}

	/** @param {number} clientX @param {number} clientY */
	toImage(clientX, clientY) {
		const { left, top } = this.#frame.getBoundingClientRect(), { zoom } = this.#editor;
		return { x: (clientX - left) / zoom, y: (clientY - top) / zoom };
	}

	/**
	 *	Keeps the image under the given point where it is, or brings `point` of the image there.
	 *	@param {number} zoom @param {number} [clientX] @param {number} [clientY] @param {{ x: number, y: number }} [point]
	 */
	zoomTo(zoom, clientX, clientY, point) {
		if (!this.#editor.imageSize) { return; }
		const stage = this.#stage, box = stage.getBoundingClientRect();
		const x = clientX ?? box.left + box.width / 2, y = clientY ?? box.top + box.height / 2;
		if (this.fits || this.#anchor.clientX !== x || this.#anchor.clientY !== y) { this.#anchor = { clientX: x, clientY: y, ...this.toImage(x, y) }; }
		point ??= this.#anchor;
		this.#fitted = 0;
		zoom = Math.min(Math.max(zoom, Math.min(.1, this.#fitZoom())), 8);
		this.#editor.zoom = zoom;
		const after = this.#frame.getBoundingClientRect();
		stage.scrollLeft += after.left + point.x * zoom - x;
		stage.scrollTop += after.top + point.y * zoom - y;
	}

	/** Scrolls to a part of the image, if it is not visible. @param {readonly number[]} bounds */
	show([left, top, right, bottom]) {
		const stage = this.#stage, box = stage.getBoundingClientRect(), frame = this.#frame.getBoundingClientRect(), { zoom } = this.#editor;
		const l = frame.left + left * zoom, t = frame.top + top * zoom, r = frame.left + right * zoom, b = frame.top + bottom * zoom;
		if (l < box.left || r > box.right) { stage.scrollLeft += (l + r) / 2 - (box.left + box.right) / 2; }
		if (t < box.top || b > box.bottom) { stage.scrollTop += (t + b) / 2 - (box.top + box.bottom) / 2; }
	}

	/** @param {WheelEvent} event */
	#wheel(event) {
		if (!event.ctrlKey && !event.metaKey) {
			this.#anchor.clientX = NaN;// the image moves away from under the pointer
			return;
		}
		event.preventDefault();
		this.zoomTo(this.#editor.zoom * Math.exp(-Math.min(Math.max(event.deltaY, -50), 50) / 150), event.clientX, event.clientY);
	}

	/** @param {boolean} on */
	#setSpace(on) {
		this.#space = on;
		this.#stage.classList.toggle('is-panning', on);
	}

	/** @param {PointerEvent} event */
	#down(event) {
		const editor = this.#editor, isBackground = (editor.tool === 'select' || editor.preview) && !editor.isGrabbable(event);
		if (event.pointerType === 'touch') {
			// the first finger: any others were lifted without Safari telling
			if (event.isPrimary) {
				this.#fingers.clear();
				this.#pinch = null;
				this.#points = editor.drawing?.points ?? 0;
			}
			this.#fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
			if (this.#fingers.size === 2) { this.#startPinch(); }
			if (this.#fingers.size > 1) { event.stopPropagation(); return; }
		}
		if (event.button !== 1 && !(event.button === 0 && (this.#space || isBackground))) { return; }
		if (event.button === 1 || this.#space) { event.stopPropagation(); }
		this.#pan = { id: event.pointerId, x: event.clientX, y: event.clientY, left: this.#stage.scrollLeft, top: this.#stage.scrollTop };
		this.#stage.classList.add('is-dragging');
	}

	#startPinch() {
		const editor = this.#editor, { drawing } = editor;
		this.#endPan();
		// takes back what the first finger has begun, but not the corners before that
		if (drawing ? drawing.points !== this.#points : editor.busy) { editor.undo(); }
		const { x, y, distance } = this.#between();
		this.#pinch = { distance, zoom: editor.zoom, ...this.toImage(x, y) };
	}

	/** @param {PointerEvent} event */
	#move(event) {
		const pan = this.#pan;
		if (pan?.id === event.pointerId) {
			// not before it moves, because the stage would get the click on a link in the preview
			if (Math.hypot(event.clientX - pan.x, event.clientY - pan.y) > 3) { this.#stage.setPointerCapture(pan.id); }
			this.#stage.scrollLeft = pan.left - (event.clientX - pan.x);
			this.#stage.scrollTop = pan.top - (event.clientY - pan.y);
			return;
		}
		if (!this.#fingers.has(event.pointerId)) { return; }
		this.#fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		if (!this.#pinch) { return; }
		event.stopPropagation();
		if (this.#fingers.size !== 2) { return; }
		const { x, y, distance } = this.#between();
		this.zoomTo(this.#pinch.zoom * distance / this.#pinch.distance, x, y, this.#pinch);
	}

	/** @param {PointerEvent} event */
	#up(event) {
		if (this.#pan?.id === event.pointerId) { this.#endPan(); }
		if (!this.#fingers.delete(event.pointerId) || !this.#pinch) { return; }
		event.stopPropagation();
		if (!this.#fingers.size) { this.#pinch = null; }// one finger left over must not draw
	}

	#endPan() {
		this.#pan = null;
		this.#stage.classList.remove('is-dragging');
	}

	#between() {
		const [a, b] = this.#fingers.values();
		return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
	}
}
