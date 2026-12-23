/**
 *	Image map markup in and out. Everything but parseMap works without a browser.
 */
import { shapes } from './shapes.js';

/** @typedef {import('./shapes.js').ShapeName} ShapeName */

/**
 *	An area as plain, read-only data. `coords` is empty if the area has no usable coordinates, like
 *	`shape="default"`; it is kept in the markup, but not shown. `attributes` are all other attributes
 *	of the element, unchanged.
 *	@typedef {object} Area
 *	@property {number} id  Unique in its editor; not the `id` attribute.
 *	@property {ShapeName | 'default'} shape
 *	@property {readonly number[]} coords
 *	@property {Readonly<Record<string, string>>} attributes
 */

/** @typedef {{ name: string, attributes: Record<string, string>, areas: Omit<Area, 'id'>[] }} ImageMap */

/**
 *	Reads the value of a `shape` attribute; like browsers, takes anything unknown for a rectangle.
 *	@param {string} [text]
 *	@returns {Area['shape']}
 */
export function parseShape(text = '') {
	const [, name] = /^\s*(circ|poly|default)/i.exec(text) ?? [];
	return /** @type {const} */ ({ circ: 'circle', poly: 'poly', default: 'default' })[name?.toLowerCase()] ?? 'rect';
}

/**
 *	Reads the value of a `coords` attribute, however it is written.
 *	@param {string} text
 *	@param {ShapeName} shape
 *	@returns {number[] | null} null if there is no such shape in it
 */
export function parseCoords(text, shape) {
	// a dash between two numbers separates them
	const numbers = text.replace(/([\d.])-/g, '$1 ').match(/-?(\d+\.?\d*|\.\d+)/g) ?? [];
	return shapes[shape].read(numbers.map(Number));
}

/**
 *	@param {Record<string, string>} elementAttributes
 *	@returns {Omit<Area, 'id'>}
 */
export function parseArea({ shape: shapeText, ...attributes }) {
	const shape = parseShape(shapeText);
	const coords = shape === 'default' ? null : parseCoords(attributes.coords ?? '', shape);
	// unusable coordinates stay with the attributes, so that they are not lost
	if (coords) { delete attributes.coords; }
	return { shape, coords: coords ?? [], attributes };
}

/** Rich text editors keep copies of attributes in their own while editing, which would undo the changes made here. */
const WORKING_COPY = /^(_fck|_moz|mce_|data-mce-|data-cke-)/i;
/** The parser accepts almost anything as a name, but it could not be written back. */
const UNUSABLE_NAME = /[\s"'<>/=]/;

/** @param {Element} element @returns {Record<string, string>} */
const attributesOf = (element) => Object.fromEntries(Array.from(element.attributes, ({ name, value }) => [name, value])
	.filter(([name]) => !WORKING_COPY.test(name) && !UNUSABLE_NAME.test(name)));

/**
 *	Finds the first map in some markup. Nothing in it is run or loaded.
 *	@param {string | Element} source
 *	@returns {ImageMap | null}
 */
export function parseMap(source) {
	const map = typeof source === 'string' ? new DOMParser().parseFromString(source, 'text/html').querySelector('map') : source;
	if (map?.localName !== 'map') { return null; }
	const { name, ...attributes } = attributesOf(map);
	return {
		name: name || attributes.id || '',
		attributes,
		areas: Array.from(map.querySelectorAll('area'), (area) => parseArea(attributesOf(area)))
	};
}

/** @type {Record<string, string>} */
const ENTITIES = { '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' };

/** @param {string} tag @param {Record<string, string>} attributes */
export const openTag = (tag, attributes) => `<${tag}${Object.entries(attributes)
	.map(([name, value]) => ` ${name}="${value.replace(/[&"<>]/g, (c) => ENTITIES[c])}"`).join('')}>`;

/** @param {Omit<Area, 'id'>} area */
export function formatArea({ shape, coords, attributes: { coords: unusable, ...attributes } }) {
	const text = coords.length ? coords.join(',') : unusable;
	return openTag('area', { shape, ...(text === undefined ? {} : { coords: text }), ...attributes });
}

/** @param {ImageMap} map */
export const formatMap = ({ name, attributes, areas }) =>
	`${openTag('map', { name, ...attributes })}${areas.map(formatArea).join('')}</map>`;
