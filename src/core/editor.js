/**
 *	The image map editor: holds the areas and is what a page works with.
 */
import { formats } from './formats.js';
import { formatMap, parseMap } from './html.js';
import { Interaction } from './interaction.js';
import { shapes } from './shapes.js';
import { strings as english } from './strings.js';
import { View } from './view.js';

/** @typedef {import('./html.js').Area} Area */

/**
 *	@typedef {object} EditorOptions
 *	@property {(area: Area) => string} [label]  The text shown on an area. Default: its id.
 *	@property {Partial<import('./strings.js').Strings>} [strings]  Translations. What is missing is English.
 */

/**
 *	Options of the methods that change an area. With `commit: false` it is not a `change` and not a
 *	step of undo yet, because more follows, eg. while somebody is typing. The next change without it
 *	completes them all, and so does commit().
 *	@typedef {{ commit?: boolean }} ChangeOptions
 */

/** What the code for a page says about the image. @typedef {Readonly<{ src: string, alt: string }>} Picture */

/** The map at some time. @typedef {{ name: string, attributes: Record<string, string>, picture: Picture, areas: Map<number, Area> }} Snapshot */

/** How many steps can be undone. */
const HISTORY = 200;

/** @param {Area} area @returns {Area} */
const freeze = ({ id, shape, coords, attributes }) =>
	Object.freeze({ id, shape, coords: Object.freeze([...coords]), attributes: Object.freeze({ ...attributes }) });

/** @param {Area} a @param {Area} b */
const isSame = (a, b) => a === b || (a.id === b.id && JSON.stringify(a) === JSON.stringify(b));

/**
 *	Events (`CustomEvent`s, with `detail`):
 *	- `update`: something that a user interface may show has changed: areas, also at every step of
 *	  drawing or dragging, selection, tool, zoom, image, name, undo. The time to render
 *	- `change`: a change of the map is complete, also by undo and redo. The time to save
 *	- `load`: another image is shown
 *	- `select` `{ area }`: another area is selected, or null
 *	- `drawn` `{ area, pointerType }`: the user has drawn an area with a mouse, pen or touch
 *	- `areadblclick` `{ area }`
 *	- `follow` `{ area }`: in the preview, the user has clicked an area with a link. Nothing is opened
 */
export class ImageMapEditor extends EventTarget {
	/** @type {import('./shapes.js').ShapeName | 'select'} */
	#tool = 'rect';
	#name = `imgmap${Math.random().toString().slice(2, 12)}`;

	/** @type {Record<string, string>} */
	#attributes = {};
	/** @type {Picture} */
	#picture = Object.freeze({ src: '', alt: '' });
	/** @type {Map<number, Area>} */
	#areas = new Map();
	#nextId = 0;
	/** The map after the last complete change. */
	#committed = this.#snapshot();
	/** What undo goes back to, the last one first to go. @type {Snapshot[]} */
	#past = [];
	/** The same for redo. @type {Snapshot[]} */
	#future = [];
	/** @type {number | null} */
	#selectedId = null;
	#zoom = 1;
	#preview = false;
	/** The image as it was loaded. */
	#source = { naturalWidth: 0, naturalHeight: 0 };
	#loading = new AbortController();
	#listeners = new AbortController();
	#view;
	#interaction;

	/** @param {HTMLElement} container  The editor is appended to it. @param {EditorOptions} [options] */
	constructor(container, { label = (area) => String(area.id), strings = {} } = {}) {
		super();
		this.#view = new View(container, label, { ...english, ...strings });
		this.#interaction = new Interaction(this, this.#view, this.#listeners.signal);
	}

	/** Removes the editor from the page. It cannot be used afterwards. */
	destroy() {
		this.#loading.abort();
		this.#listeners.abort();
		this.#view.destroy();
	}

	/**
	 *	Shows an image and removes all areas, unless they are to be kept, once it has arrived. If it cannot be loaded, everything
	 *	stays as it was. Rejects with an `AbortError` if another image is loaded in the meantime.
	 *	@param {string | HTMLImageElement} source  An image of the page, also of another frame, is only
	 *	read, not moved or changed. It counts in the size in which it is shown, like for browsers.
	 *	@param {{ width?: number, height?: number, keep?: boolean }} [options]  The size, if the page
	 *	shows it in another one than its own. `keep` the areas and the description, eg. for a new
	 *	version of the same image; the areas stay at the same coordinates.
	 */
	async loadImage(source, { width = 0, height = 0, keep = false } = {}) {
		this.#loading.abort();
		this.#loading = new AbortController();
		const { signal } = this.#loading, image = new Image();
		if (typeof source !== 'string') {
			// a lazy image that is not in view may never arrive, so only its attributes are known
			const isWaiting = source.loading === 'lazy' && !source.complete;
			// others show their size once they have arrived; if one fails, so does the copy
			if (!isWaiting) { await source.decode().catch(() => {}); }
			signal.throwIfAborted();
			if (!width && !height) {
				[width, height] = isWaiting ? ['width', 'height'].map((name) => Number(source.getAttribute(name)) || 0) : [source.width, source.height];
			}
			image.referrerPolicy = source.referrerPolicy;
		}
		const src = typeof source === 'string' ? source : source.currentSrc || source.src;
		image.src = src;
		const failure = await image.decode().catch((error) => error);
		signal.throwIfAborted();
		if (failure) { throw new Error(`Cannot load the image ${src}`, { cause: failure }); }
		const ratio = image.naturalWidth / image.naturalHeight;
		width ||= height ? Math.round(height * ratio) : image.naturalWidth;
		height ||= Math.round(width / ratio);
		if (!(width > 0 && height > 0)) { throw new Error('The image has no size of its own, so width and height are needed'); }
		if (keep) { this.#endGesture(); this.commit(); }
		else { this.clear(); }
		this.#picture = Object.freeze({ src, alt: keep ? this.#picture.alt : typeof source === 'string' ? '' : source.alt });
		this.#source = { naturalWidth: image.naturalWidth || width, naturalHeight: image.naturalHeight || height };
		this.#view.showImage(image, width, height);
		this.zoom = 1;
		this.clearHistory();
		this.emit('load');
	}

	/** The address and the description of the image, as getCode() writes them. */
	get picture() { return this.#picture; }

	/**
	 *	The address is needed if the image was loaded from somewhere else than where the page will
	 *	have it, like a file on the computer. The image that is shown stays the same.
	 *	@param {{ src?: string, alt?: string }} changes @param {ChangeOptions} [options]
	 */
	updatePicture(changes, options) {
		this.#requireImage();
		this.#endGesture(options);
		this.#picture = Object.freeze({ ...this.#picture, ...changes });
		this.#changed(options);
	}

	/** The size that the coordinates refer to, or null if there is no image yet. */
	get imageSize() {
		const { width, height } = this.#view;
		return width ? { width, height } : null;
	}

	/** The name of the map, that the `usemap` attribute of the image refers to. */
	get name() { return this.#name; }

	set name(name) {
		this.#endGesture();
		this.#name = String(name);
		this.#changed();
	}

	/**
	 *	What is drawn next. With a shape, areas can be drawn on top of others, and only the selected
	 *	one can be changed. With `select` all can be changed and nothing is drawn. Choosing another
	 *	one completes a polygon being drawn if it has three corners, and gives up any other drawing.
	 */
	get tool() { return this.#tool; }

	set tool(tool) {
		if (tool !== 'select' && !Object.hasOwn(shapes, tool)) { throw new RangeError(`Invalid tool: ${tool}`); }
		if (tool !== this.#tool) { this.#endDrawing(); }
		this.#tool = tool;
		this.emit('update');
	}

	#endDrawing() {
		if (!this.drawing) { return; }
		if (this.drawing.shape === 'poly') { this.finish(); }
		this.cancel();
	}

	/**
	 *	Whether the areas behave like in the finished page instead of being edited: they show their
	 *	title, and clicking a link is a `follow` event. No link is opened, as the map may come from
	 *	somebody else. Everything can still be changed by the page. Ends drawing like `tool` does.
	 */
	get preview() { return this.#preview; }

	set preview(preview) {
		preview = Boolean(preview);
		if (preview === this.#preview) { return; }
		this.#endDrawing();
		this.#endGesture();
		this.#preview = preview;
		this.#view.setPreview(preview);
		this.updateLabels();
		this.emit('update');
	}

	get zoom() { return this.#zoom; }

	set zoom(zoom) {
		zoom = Number(zoom);// from a form it may be a string
		if (!(zoom > 0)) { throw new RangeError(`Invalid zoom: ${zoom}`); }
		this.#zoom = zoom;
		this.#view.setZoom(zoom);
		this.emit('update');
	}

	/** All areas in the order of the markup; read-only. */
	get areas() { return [...this.#areas.values()]; }

	/** @param {number} id */
	getArea(id) { return this.#areas.get(id); }

	/**
	 *	Adds an area at the end, so below all others; see moveArea().
	 *	@param {{ shape: Area['shape'], coords?: readonly number[], attributes?: Readonly<Record<string, string>> }} area
	 *	@param {ChangeOptions} [options]
	 */
	addArea({ shape, coords = [], attributes = {} }, options) {
		this.#requireImage();
		this.#endGesture(options);
		return this.#store({ id: this.#nextId++, shape, coords, attributes }, options);
	}

	/**
	 *	Replaces the given properties. For a single attribute:
	 *	`updateArea(id, { attributes: { ...area.attributes, href } })`
	 *	@param {number} id
	 *	@param {{ shape?: Area['shape'], coords?: readonly number[], attributes?: Readonly<Record<string, string>> }} changes
	 *	@param {ChangeOptions} [options]
	 */
	updateArea(id, changes, options) {
		this.#endGesture(options);
		const area = this.#areas.get(id);
		if (!area) { throw new RangeError(`There is no area ${id}`); }
		return this.#store({ ...area, ...changes }, options);
	}

	/** @param {Area} data @param {ChangeOptions} [options] */
	#store(data, options) {
		const area = freeze(data);
		this.#areas.set(area.id, area);
		if (this.#view.draw(area)) { this.#view.order([...this.#areas.keys()]); }
		if (area.id === this.#selectedId) { this.#view.select(area); }
		this.#changed(options);
		return area;
	}

	/** @param {number} id @param {ChangeOptions} [options] */
	removeArea(id, options) {
		this.#endGesture();
		if (!this.#areas.delete(id)) { return; }
		this.#view.remove(id);
		// count from the beginning again, like clear(); undo makes sure that ids stay unique
		if (!this.#areas.size) { this.#nextId = 0; }
		if (id === this.#selectedId) { this.select(null); }
		this.#changed(options);
	}

	/**
	 *	Changes the place in the markup. Where areas overlap, the first one is on top and gets the click.
	 *	@param {number} id @param {number} index @param {ChangeOptions} [options]
	 */
	moveArea(id, index, options) {
		this.#endGesture(options);
		const area = this.#areas.get(id);
		if (!area) { throw new RangeError(`There is no area ${id}`); }
		const areas = this.areas.filter((other) => other !== area);
		areas.splice(Math.max(0, index), 0, area);
		this.#areas = new Map(areas.map((each) => [each.id, each]));
		this.#view.order([...this.#areas.keys()]);
		this.#changed(options);
	}

	/** What is being drawn, and how many corners it has so far, or null. */
	get drawing() { return this.#interaction.drawing; }
	/** Whether something is being drawn or dragged. */
	get busy() { return this.#interaction.busy; }
	/** Completes the drawing. Does nothing if a polygon does not have three corners yet. */
	finish() { this.#interaction.finish(); }
	/** Takes back the last corner of the polygon being drawn. */
	stepBack() { this.#interaction.stepBack(); }
	/** Gives up what is being drawn or dragged. */
	cancel() { this.#interaction.cancel(); }
	/** Whether pressing here would change an area, instead of drawing or doing nothing. @param {PointerEvent} event */
	isGrabbable(event) { return this.#interaction.isGrabbable(event); }

	/** Moves the keyboard focus to the selected area, or to the image. */
	focus() { this.#view.focus(this.#selectedId ?? undefined); }

	/** Writes all labels again, for a `label` option that depends on more than the area. */
	updateLabels() { this.#view.updateLabels(this.areas); }

	/** Removes all areas. */
	clear() {
		this.#endGesture();
		if (this.#areas.size) { this.#replaceAreas([]); }
	}

	/** The selected area, or null. */
	get selected() { return this.#selectedId === null ? null : this.#areas.get(this.#selectedId) ?? null; }

	/** @param {number | null} id */
	select(id) {
		if (id === this.#selectedId) { return; }
		this.#selectedId = id;
		this.#interaction.resetHandle();
		this.#view.select(this.selected);
		this.emit('select', { area: this.selected });
		this.emit('update');
	}

	/**
	 *	Replaces the areas by those of the first map in some markup, or of a map element.
	 *	@param {string | Element} source
	 *	@returns {boolean} false if there is no map in it; the areas stay as they were
	 */
	setMapHTML(source) {
		this.#requireImage();
		const map = parseMap(source);
		if (!map) { return false; }
		this.#endGesture();
		if (map.name) { this.#name = map.name; }
		this.#attributes = map.attributes;
		this.#replaceAreas(map.areas);
		return true;
	}

	/** The markup of the map. */
	getMapHTML() { return formatMap(this.#map); }

	get #map() { return { name: this.name, attributes: this.#attributes, areas: this.areas }; }

	/**
	 *	The code for a page, with the image:
	 *	- `html`: a map as it is
	 *	- `responsive`: the same with a script, for an image that shrinks with the page
	 *	- `svg`: links in an SVG over the image, which also shrink, without a script
	 *	- `wiki`: for the ImageMap extension of MediaWiki; areas without a link are left out
	 *	@param {import('./formats.js').Format} format
	 *	@param {{ src?: string, alt?: string }} [image]  By default what `picture` says.
	 */
	getCode(format, { src = this.#picture.src, alt = this.#picture.alt } = {}) {
		this.#requireImage();
		if (!Object.hasOwn(formats, format)) { throw new RangeError(`Invalid format: ${format}`); }
		const { width, height } = this.#view;
		return formats[format](this.#map, { ...this.#source, src, alt, width, height });
	}

	/** @param {Omit<Area, 'id'>[]} areas */
	#replaceAreas(areas) {
		this.select(null);
		for (const id of this.#areas.keys()) { this.#view.remove(id); }
		this.#areas = new Map(areas.map((area, id) => [id, freeze({ ...area, id })]));
		this.#nextId = areas.length;
		for (const area of this.#areas.values()) { this.#view.draw(area); }
		this.#changed();
	}

	/** Positions mean nothing without one, and loadImage() would remove the areas again. */
	#requireImage() {
		if (!this.#view.width) { throw new Error('There is no image yet: await loadImage() first'); }
	}

	/** @param {ChangeOptions} [options] */
	#changed({ commit = true } = {}) {
		const isStep = commit && this.#remember();
		this.emit('update');
		if (isStep) { this.emit('change'); }
	}

	/** A complete change from outside must not make something half drawn or dragged part of the map. @param {ChangeOptions} [options] */
	#endGesture({ commit = true } = {}) { if (commit) { this.#interaction.cancel(); } }

	/** Completes changes that were made with `commit: false`, if there are any. */
	commit() { if (!this.busy && this.#isPending) { this.#changed(); } }

	/** Cheap: areas are never modified, so they are shared, not copied. @returns {Snapshot} */
	#snapshot() { return { name: this.#name, attributes: this.#attributes, picture: this.#picture, areas: new Map(this.#areas) }; }

	/** Whether the map differs from the last complete change. */
	get #isPending() {
		const { name, attributes, picture, areas } = this.#committed, before = [...areas.values()];
		return name !== this.#name || picture.src !== this.#picture.src || picture.alt !== this.#picture.alt || attributes !== this.#attributes || areas.size !== this.#areas.size ||
			this.areas.some((area, i) => !isSame(area, before[i]));
	}

	/** Makes a step of undo of what has changed. @returns {boolean} false if nothing has */
	#remember() {
		if (!this.#isPending) { return false; }
		this.#past.push(this.#committed);
		this.#past.splice(0, this.#past.length - HISTORY);
		this.#future = [];
		this.#committed = this.#snapshot();
		return true;
	}

	get canUndo() { return this.busy || this.#past.length > 0 || this.#isPending; }
	get canRedo() { return !this.busy && this.#future.length > 0 && !this.#isPending; }

	/** Goes back to before the last change. While drawing takes back a corner, while dragging gives that up. */
	undo() {
		if (this.drawing) { this.stepBack(); return; }
		if (this.busy) { this.cancel(); return; }
		this.commit();
		this.#go(this.#past, this.#future);
	}

	redo() { if (this.canRedo) { this.#go(this.#future, this.#past); } }

	/** Makes what is there now the beginning, eg. after setMapHTML() with a saved map. */
	clearHistory() {
		this.#endGesture();
		this.#past = [];
		this.#future = [];
		this.#committed = this.#snapshot();
		this.emit('update');
	}

	/** @param {Snapshot[]} from @param {Snapshot[]} to */
	#go(from, to) {
		const snapshot = from.pop();
		if (!snapshot) { return; }
		to.push(this.#committed);
		this.#committed = snapshot;
		this.revert();
		this.emit('change');
	}

	/** Goes back to the last complete change. @internal */
	revert() {
		const { name, attributes, picture, areas } = this.#committed, before = this.#areas;
		this.#interaction.reset();
		this.#name = name;
		this.#attributes = attributes;
		this.#picture = picture;
		this.#areas = new Map(areas);
		// ids of areas that come back must not be given to new ones
		for (const id of areas.keys()) { this.#nextId = Math.max(this.#nextId, id + 1); }
		for (const id of before.keys()) { if (!areas.has(id)) { this.#view.remove(id); } }
		// the same object means the same content
		for (const area of areas.values()) { if (before.get(area.id) !== area) { this.#view.draw(area); } }
		this.#view.order([...areas.keys()]);
		if (this.selected) { this.#view.select(this.selected); }
		else { this.select(null); }
		this.emit('update');
	}

	/** Shows an area on top while it is drawn. @internal @param {number} id */
	raise(id) { this.#view.raise(id); }

	/** @internal @param {string} type @param {object} [detail] */
	emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
}

