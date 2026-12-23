/**
 *	Shows the image, and the areas in one SVG on top of it. The SVG uses the coordinates of the
 *	unscaled image, so that zooming only changes the size of the box around both.
 */
import { centerOf, shapes } from './shapes.js';
import { fill } from './strings.js';

/** @typedef {import('./html.js').Area} Area */
/** @typedef {{ group: SVGElement, outline: SVGElement, line: SVGElement, badge: SVGElement, label: SVGElement }} AreaNodes */

// :where() has no specificity, so any rule of the page for these classes wins.
// No `opacity`: it makes WebKit repaint for up to 700 ms with many areas.
const CSS = `
:where(.imgmap-overlay) { cursor: crosshair; outline: none; user-select: none; -webkit-user-select: none;
	-webkit-tap-highlight-color: transparent; }
:where(.imgmap-overlay:focus-visible) { outline: 3px solid #05c; }
:where(.imgmap-area) { fill: #fff; fill-opacity: .5; stroke: #d00; stroke-width: 1.5px; outline: none; }
:where(.imgmap-area > *) { vector-effect: non-scaling-stroke; }
:where(.imgmap-line) { display: none; fill: none; }
:where(.imgmap-badge) { display: none; stroke-linecap: round; }
:where(.imgmap-area:focus-visible) { stroke-width: 3px; }
:where(.imgmap-selected) { fill: #cde4ff; stroke: #05c; }
:where(.imgmap-busy .imgmap-selected) { fill-opacity: .35; }
:where(.imgmap-label) { font: bold calc(12px / var(--imgmap-zoom)) sans-serif; text-anchor: middle; dominant-baseline: central;
	fill: #000; fill-opacity: 1; stroke: #fff; stroke-width: 3px; paint-order: stroke; }
:where(.imgmap-handles) { stroke: #05c; stroke-width: 8px; stroke-linecap: square; vector-effect: non-scaling-stroke; }
:where(.imgmap-between) { stroke: #05c; stroke-width: 6px; stroke-linecap: round; vector-effect: non-scaling-stroke; }
:where(.imgmap-handle) { stroke: #f80; stroke-width: 10px; stroke-linecap: square; vector-effect: non-scaling-stroke; }
:where(.imgmap-preview .imgmap-area) { fill: #fff; fill-opacity: .15; stroke: #d00; }
@media (hover: hover) { :where(.imgmap-area:hover) { fill-opacity: .7; } :where(.imgmap-preview .imgmap-area:hover) { fill-opacity: .35; } }
.imgmap-preview :is(.imgmap-badge, .imgmap-label, .imgmap-between, .imgmap-handles, .imgmap-handle) { display: none; }
.imgmap-line, .imgmap-badge, .imgmap-label, .imgmap-between, .imgmap-handles, .imgmap-handle, .imgmap-busy .imgmap-area { pointer-events: none; }`;

/** @param {string} name @param {Record<string, string | number>} attributes @param {Element[]} children */
function svg(name, attributes = {}, ...children) {
	const element = document.createElementNS('http://www.w3.org/2000/svg', name);
	setAttributes(element, attributes);
	element.append(...children);
	return element;
}

/** @param {Element} element @param {Record<string, string | number>} attributes */
function setAttributes(element, attributes) {
	for (const [name, value] of Object.entries(attributes)) { element.setAttribute(name, String(value)); }
}

/** A path of dots, one for each point. @param {{ x: number, y: number }[]} points */
const dots = (points) => points.map(({ x, y }) => `M${x} ${y}h0`).join('');

export class View {
	width = 0;
	height = 0;
	#box = document.createElement('div');
	#between = svg('path', { class: 'imgmap-between' });
	#handles = svg('path', { class: 'imgmap-handles' });
	#handle = svg('path', { class: 'imgmap-handle' });
	overlay = /** @type {SVGSVGElement} */ (svg('svg', {
		class: 'imgmap-overlay', role: 'application', tabindex: 0, preserveAspectRatio: 'none'
	}, this.#between, this.#handles, this.#handle));
	/** What screen readers read out when its text changes. */
	#status = document.createElement('div');
	/** @type {Map<number, AreaNodes>} */
	#nodes = new Map();
	#styles;
	/** @type {Document | ShadowRoot} */
	#root;
	#getLabel;
	#strings;
	#preview = false;

	/** @param {HTMLElement} container @param {(area: Area) => string} getLabel @param {import('./strings.js').Strings} strings */
	constructor(container, getLabel, strings) {
		this.#getLabel = getLabel;
		this.#strings = strings;
		this.overlay.setAttribute('aria-label', strings.editor);
		this.#box.className = 'imgmap';
		this.#box.style.position = 'relative';
		this.overlay.style.cssText = 'position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible';
		this.setPreview(false);
		this.#status.setAttribute('role', 'status');
		this.#status.style.cssText = 'position: absolute; top: 0; left: 0; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; pointer-events: none';
		this.#box.append(this.overlay, this.#status);
		container.append(this.#box);
		// not a <style> element, which strict content security policies forbid; made by the window
		// that the container is in, because others may not be used there
		this.#styles = new (container.ownerDocument.defaultView ?? window).CSSStyleSheet();
		this.#styles.replaceSync(CSS);
		// a container that is not in the page yet has neither
		const root = container.getRootNode();
		this.#root = 'adoptedStyleSheets' in root ? /** @type {Document | ShadowRoot} */ (root) : container.ownerDocument;
		this.#root.adoptedStyleSheets.push(this.#styles);
	}

	destroy() {
		this.#box.remove();
		this.#root.adoptedStyleSheets = this.#root.adoptedStyleSheets.filter((sheet) => sheet !== this.#styles);
	}

	/** @param {HTMLImageElement} image @param {number} width @param {number} height */
	showImage(image, width, height) {
		this.width = width;
		this.height = height;
		image.alt = '';
		// the rules of the page for images must not move it away from under the areas
		image.style.cssText = 'display: block; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; border: 0; padding: 0';
		this.overlay.setAttribute('viewBox', `0 0 ${width} ${height}`);
		this.#box.replaceChildren(image, this.overlay, this.#status);
	}

	/** @param {number} zoom */
	setZoom(zoom) {
		this.#box.style.width = `${this.width * zoom}px`;
		this.#box.style.height = `${this.height * zoom}px`;
		this.overlay.style.setProperty('--imgmap-zoom', String(zoom));
	}

	/** Shows an area, or its changes. A new one is below all others. @param {Area} area @returns {boolean} whether it is new */
	draw(area) {
		if (area.shape === 'default' || !area.coords.length) { this.remove(area.id); return false; }
		const { element, svg: outlineOf } = shapes[area.shape];
		const known = this.#nodes.get(area.id), nodes = known ?? this.#create(area.id, element);
		if (nodes.outline.localName !== element) {
			const outline = svg(element), line = svg(element, { class: 'imgmap-line' });
			nodes.outline.replaceWith(outline);
			nodes.line.replaceWith(line);
			Object.assign(nodes, { outline, line });
		}
		const [x, y] = centerOf(area.shape, area.coords);
		for (const node of [nodes.outline, nodes.line]) { setAttributes(node, outlineOf(area.coords)); }
		setAttributes(nodes.badge, { d: dots([{ x, y }]) });
		setAttributes(nodes.label, { x, y });
		this.#describe(area, nodes);
		return !known;
	}

	/** Its label, and its name for screen readers, which has to contain the label. @param {Area} area @param {AreaNodes} nodes */
	#describe(area, { group, label }) {
		const text = this.#getLabel(area), { alt, href } = area.attributes, name = alt || href || fill(this.#strings.area, { id: area.id });
		label.textContent = text;
		this.#setTitle(area, group);
		group.setAttribute('aria-label', `${!text || ` ${name} `.includes(` ${text} `) ? name : `${text} ${name}`
		}, ${this.#strings[/** @type {import('./shapes.js').ShapeName} */ (area.shape)]}, ${this.#place(area)}`);
	}

	/** The tooltip, only in the preview. @param {Area} area @param {SVGElement} group */
	#setTitle({ attributes: { title } }, group) {
		group.querySelector('title')?.remove();
		if (!this.#preview || !title) { return; }
		const element = svg('title');
		element.textContent = title;
		group.append(element);
	}

	/** To be followed by updateLabels(). @param {boolean} preview */
	setPreview(preview) {
		this.#preview = preview;
		this.overlay.classList.toggle('imgmap-preview', preview);
		// two fingers still zoom the page, one finger draws
		this.overlay.style.touchAction = preview ? '' : 'pinch-zoom';
		this.overlay.style.cursor = preview ? 'default' : '';
	}

	/** In words. @param {Area} area */
	#place({ shape, coords }) {
		const [left, top, right, bottom] = shapes[/** @type {import('./shapes.js').ShapeName} */ (shape)].bounds(coords);
		return fill(this.#strings.place, { left, top, width: right - left, height: bottom - top });
	}

	/** Has screen readers read out where an area is now; they do not notice that its name has changed. @param {Area} area */
	announce(area) {
		const text = this.#place(area);
		// only a change is read out, so the same text needs a difference that cannot be heard
		this.#status.textContent = this.#status.textContent === text ? `${text}\u00a0` : text;
	}

	/** Writes all labels again. @param {Area[]} areas */
	updateLabels(areas) {
		for (const area of areas) {
			const nodes = this.#nodes.get(area.id);
			if (nodes) { this.#describe(area, nodes); }
		}
	}

	/** @param {number} id @param {string} element */
	#create(id, element) {
		// the line is not shown, but styles can use it for an outline in two colours, that is seen on any image; the badge is a dot behind the label
		const outline = svg(element), line = svg(element, { class: 'imgmap-line' }), badge = svg('path', { class: 'imgmap-badge' }), label = svg('text', { class: 'imgmap-label' });
		// not in the tab order, which would be from the last to the first; Interaction handles the Tab key
		const group = svg('g', { class: 'imgmap-area', 'data-id': id, tabindex: -1, role: 'button' }, outline, line, badge, label);
		const nodes = { group, outline, line, badge, label };
		this.#nodes.set(id, nodes);
		this.overlay.prepend(group);
		return nodes;
	}

	/** @param {number} id */
	remove(id) {
		const group = this.#nodes.get(id)?.group;
		if (!group) { return; }
		// else the keyboard would have to start at the top of the page again
		if (group === this.#focused) { this.focus(); }
		group.remove();
		this.#nodes.delete(id);
	}

	get #focused() { return /** @type {Document | ShadowRoot} */ (this.overlay.getRootNode()).activeElement ?? null; }

	/** Stacks the areas like browsers do with a map: the first one is on top. @param {number[]} ids */
	order(ids) {
		const groups = ids.flatMap((id) => this.#nodes.get(id)?.group ?? []).reverse();
		if (groups.every((group, i) => this.overlay.children[i] === group)) { return; }
		// an element that is moved loses the focus, so the others are moved around it
		const focused = groups.findIndex((group) => group === this.#focused);
		if (focused < 0) { this.overlay.prepend(...groups); return; }
		groups[focused].before(...groups.slice(0, focused));
		groups[focused].after(...groups.slice(focused + 1));
	}

	/** Puts an area on top of all others, until the next order(). @param {number} id */
	raise(id) {
		const group = this.#nodes.get(id)?.group;
		if (group) { this.#between.before(group); }
	}

	/** Whether a point of the image is in an area, even if another one covers it. @param {number} id @param {number} x @param {number} y */
	contains(id, x, y) {
		const outline = /** @type {SVGGeometryElement | undefined} */ (this.#nodes.get(id)?.outline), point = this.overlay.createSVGPoint();
		point.x = x;
		point.y = y;
		return outline?.isPointInFill(point) ?? false;
	}

	/** Marks the selected area and shows its handles. @param {Area | null} area @param {import('./shapes.js').Handle} [handle] the one the keyboard moves */
	select(area, handle) {
		for (const selected of this.overlay.querySelectorAll('.imgmap-selected')) { selected.classList.remove('imgmap-selected'); }
		if (area) { this.#nodes.get(area.id)?.group.classList.add('imgmap-selected'); }
		const shape = area?.coords.length && area.shape !== 'default' ? shapes[area.shape] : null, coords = area?.coords ?? [];
		this.#handles.setAttribute('d', dots(shape?.handles(coords) ?? []));
		this.#between.setAttribute('d', dots(shape?.between?.(coords) ?? []));
		this.#handle.setAttribute('d', dots(handle ? [handle] : []));
	}

	/** Moves the keyboard focus to an area, or to the image as a whole. @param {number} [id] @param {boolean} [focusVisible] */
	focus(id, focusVisible = false) {
		(id !== undefined && this.#nodes.get(id)?.group || this.overlay).focus({ preventScroll: !focusVisible, focusVisible });
	}

	/** While something is drawn or dragged, the other areas are not in the way. @param {boolean} busy */
	setBusy(busy) { this.overlay.classList.toggle('imgmap-busy', busy); }

	/** What is on top at the place of an event now, which may have changed since. @param {MouseEvent} event */
	elementAt({ clientX, clientY }) {
		return /** @type {Document | ShadowRoot} */ (this.overlay.getRootNode()).elementFromPoint(clientX, clientY);
	}

	/** The id of the area that an element belongs to. @param {EventTarget | null} target @returns {number | undefined} */
	areaAt(target) {
		const group = /** @type {Element | null} */ (target)?.closest('.imgmap-area');
		return group ? Number(group.getAttribute('data-id')) : undefined;
	}

	/**
	 *	The place of an event in image coordinates, and how many of them one screen pixel is.
	 *	Measured, because the page may have scaled the editor in its own ways.
	 *	@param {MouseEvent} event
	 */
	locate(event) {
		const box = this.overlay.getBoundingClientRect(), unit = this.width / box.width;
		return {
			x: Math.round((event.clientX - box.left) * unit),
			y: Math.round((event.clientY - box.top) * this.height / box.height),
			unit
		};
	}
}
