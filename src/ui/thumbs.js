/**
 *	Little pictures for the list: the part of the image that an area covers, with its outline.
 *	Only those in view are drawn, at most once for each frame.
 */
import { boundsOf } from '../core/index.js';
import { h, svg } from './dom.js';

/** @typedef {import('../core/index.js').ImageMapEditor} ImageMapEditor */
/** @typedef {NonNullable<ImageMapEditor['selected']>} Area */

const WIDTH = 52, HEIGHT = 40, MARGIN = 6;
/** The longer side of the copy that the pictures are cut from. */
const COPY = 1600;

/** The outline as a path. @param {Area} area @param {(x: number, y: number) => string} at  Where a point of the image is. @param {number} scale */
function outlineOf({ shape, coords }, at, scale) {
	const [a, b, c, d] = coords;
	if (shape === 'circle') {
		const r = Number((c * scale).toFixed(1));
		return `M${at(a - c, b)}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0z`;
	}
	const points = shape === 'rect' ? [a, b, c, b, c, d, a, d] : coords;
	return `M${points.flatMap((x, i) => i % 2 ? [] : at(x, points[i + 1])).join('L')}z`;
}

/** @param {ImageMapEditor} editor @param {() => HTMLImageElement | null} getImage */
export function createThumbs(editor, getImage) {
	/** @type {WeakMap<Element, { canvas: HTMLCanvasElement, path: SVGElement, area?: Area }>} */
	const known = new WeakMap();
	/** @type {Set<Element>} */
	const visible = new Set();
	/** Those to be drawn once they are visible. @type {Set<Element>} */
	const waiting = new Set();
	let frame = 0;
	/** A small copy of the image. @type {{ image: HTMLImageElement, canvas: HTMLCanvasElement } | null} */
	let copy = null;
	/**
	 *	Made once for each image: a large photo would else be scaled for each picture, and Safari on
	 *	the iPhone shows all of an SVG where only a part of it is asked for.
	 *	@param {HTMLImageElement} image
	 */
	function copyOf(image) {
		if (copy?.image === image) { return copy.canvas; }
		const { naturalWidth, naturalHeight } = image, factor = Math.min(1, COPY / Math.max(naturalWidth, naturalHeight));
		const canvas = h('canvas', { width: Math.max(1, Math.round(naturalWidth * factor)), height: Math.max(1, Math.round(naturalHeight * factor)) });
		canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
		copy = { image, canvas };
		return canvas;
	}
	const observer = new IntersectionObserver((entries) => {
		for (const { target, isIntersecting } of entries) {
			if (isIntersecting) { visible.add(target); }
			else { visible.delete(target); }
		}
		plan();
	});

	function plan() {
		if (frame || !visible.size || !waiting.size) { return; }
		frame = requestAnimationFrame(() => {
			frame = 0;
			for (const thumb of visible) { if (waiting.delete(thumb)) { draw(thumb); } }
		});
	}

	/** @param {Element} thumb */
	function draw(thumb) {
		const { canvas, path, area } = known.get(thumb) ?? {}, image = getImage(), size = editor.imageSize;
		if (!canvas || !path || !area || !image || !size) { return; }
		const bounds = boundsOf(area), [left, top, right, bottom] = bounds ?? [0, 0, size.width, size.height], margin = bounds ? MARGIN : 0;
		const scale = Math.min((WIDTH - 2 * margin) / Math.max(right - left, 1), (HEIGHT - 2 * margin) / Math.max(bottom - top, 1));
		// from the image to the thumb, with the area in the middle
		const dx = WIDTH / 2 - (left + right) / 2 * scale, dy = HEIGHT / 2 - (top + bottom) / 2 * scale;
		const d = bounds ? outlineOf(area, (x, y) => `${(x * scale + dx).toFixed(1)} ${(y * scale + dy).toFixed(1)}`, scale) : '';
		path.setAttribute('d', d);

		const density = Math.min(devicePixelRatio || 1, 3), context = canvas.getContext('2d');
		canvas.width = WIDTH * density;// also clears it
		canvas.height = HEIGHT * density;
		if (!context || !image.naturalWidth || !image.naturalHeight) { return; }
		// only the part that is visible, because all of a photo would be scaled each time
		const x = Math.max(-dx / scale, 0), y = Math.max(-dy / scale, 0);
		const width = Math.min((WIDTH - dx) / scale, size.width) - x, height = Math.min((HEIGHT - dy) / scale, size.height) - y;
		if (width <= 0 || height <= 0) { return; }
		const source = copyOf(image), fx = source.width / size.width, fy = source.height / size.height;
		const paint = () => context.drawImage(source, x * fx, y * fy, width * fx, height * fy, x * scale + dx, y * scale + dy, width * scale, height * scale);
		context.scale(density, density);
		context.globalAlpha = bounds ? .3 : 1;// around the area
		paint();
		if (!bounds) { return; }
		const outline = new Path2D(d);
		context.globalAlpha = 1;
		// the edge that makes the line visible on any image
		context.lineWidth = 5;
		context.lineJoin = 'round';
		context.strokeStyle = '#fff';
		context.stroke(outline);
		context.clip(outline);
		paint();
	}

	return {
		create() {
			const canvas = h('canvas', { width: WIDTH, height: HEIGHT }), path = svg('path', { pathLength: 1 });
			const thumb = h('span', { class: 'thumb', 'aria-hidden': 'true' }, canvas, svg('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}` }, path));
			known.set(thumb, { canvas, path });
			observer.observe(thumb);
			return thumb;
		},
		/** @param {Element} thumb @param {Area} area */
		update(thumb, area) {
			const parts = known.get(thumb);
			if (parts) { parts.area = area; }
			waiting.add(thumb);
			plan();
		},
		/** @param {Element} thumb */
		remove(thumb) {
			observer.unobserve(thumb);
			visible.delete(thumb);
			waiting.delete(thumb);
		}
	};
}
