/** Building blocks of the interface. */
import { play } from './motion.js';

/** Paths on a grid of 20 by 20. If there is a second part after `|`, that is the one that moves. */
const ICONS = {
	open: 'M3 15.5v-11h5l1.5 2H17v9z|M10 13.5V9M8 11l2-2 2 2',
	select: 'M5 3.5l10.5 6.2-4.7 1.2-2.3 4.4z',
	rect: 'M4 5h12v10H4z',
	circle: 'M10 3.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z',
	poly: 'M4 8.5L11.5 3.5 16.5 9 13 16 5.5 15z',
	undo: 'M7.5 4L4 7.5 7.5 11M4.5 7.5H12a4 4 0 0 1 0 8H8',
	redo: 'M12.5 4L16 7.5 12.5 11M15.5 7.5H8a4 4 0 0 0 0 8h4',
	edit: 'M4 16l.8-3.4L13.6 3.8l2.6 2.6-8.8 8.8zM12 5.4L14.6 8',
	test: 'M8 12l4-4M11.5 14l-1.8 1.8a3.9 3.9 0 0 1-5.5-5.5L6 8.5|M8.5 6l1.8-1.8a3.9 3.9 0 0 1 5.5 5.5L14 11.5',
	remove: 'M5.5 6l.7 10h7.6l.7-10|M4 6h12M8 6V4h4v2',
	duplicate: 'M4 13V4h9|M7 7h9v9H7z',
	up: 'M10 16V4.5M5.5 9L10 4.5 14.5 9',
	down: 'M10 4v11.5M5.5 11L10 15.5 14.5 11',
	close: 'M5 5l10 10M15 5L5 15',
	plus: 'M10 4.5v11M4.5 10h11',
	minus: 'M4.5 10h11',
	back: 'M12 4.5L6.5 10l5.5 5.5',
	import: 'M4 12v4.5h12V12|M10 12.5v-9M6.5 7L10 3.5 13.5 7',
	download: 'M4 12v4.5h12V12|M10 3.5v9M6.5 9l3.5 3.5L13.5 9',
	check: 'M4 10.5l4 4 8-9'
};

/** @typedef {keyof typeof ICONS} IconName */

/**
 *	@template {keyof HTMLElementTagNameMap} T
 *	@param {T} tag
 *	@param {Record<string, string | number | boolean>} [attributes]  Those that are false are left out.
 *	@param {(Node | string)[]} children
 */
export function h(tag, attributes = {}, ...children) {
	const element = document.createElement(tag);
	for (const [name, value] of Object.entries(attributes)) {
		if (value !== false) { element.setAttribute(name, value === true ? '' : String(value)); }
	}
	element.append(...children);
	return element;
}

/** @param {string} tag @param {Record<string, string | number>} attributes @param {Element[]} children */
export function svg(tag, attributes, ...children) {
	const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
	for (const [name, value] of Object.entries(attributes)) { element.setAttribute(name, String(value)); }
	element.append(...children);
	return element;
}

/** @param {IconName} name */
export const icon = (name) => svg('svg', { viewBox: '0 0 20 20', class: 'icon', 'aria-hidden': 'true', 'data-icon': name },
	...ICONS[name].split('|').map((d) => svg('path', { d, pathLength: 1 })));

/** A button with an icon; the text is shown if there is room. @param {IconName} name @param {string} label @param {() => void} run @param {string} [key] */
export function button(name, label, run, key) {
	const element = h('button', { type: 'button', class: 'button', title: key ? `${label} (${key})` : label, 'aria-label': label }, icon(name), h('span', { class: 'text' }, label));
	element.addEventListener('click', () => { play(/** @type {SVGElement} */ (element.firstElementChild)); run(); });
	return element;
}

/** A field with its label. @param {string} label @param {HTMLElement} input  with a `name` @param {string} [help] */
export function field(label, input, help) {
	input.id = /** @type {string} */ (input.getAttribute('name'));// unique in the shadow root
	const element = h('div', { class: 'field' }, h('label', { for: input.id }, label), input);
	if (help) {
		input.setAttribute('aria-describedby', `${input.id}-help`);
		element.append(h('p', { class: 'help', id: `${input.id}-help` }, help));
	}
	return element;
}

/** Writing the same text would move the cursor. @param {{ value: string }} input @param {string} value */
export function setValue(input, value) { if (input.value !== value) { input.value = value; } }

/** @param {string} text @param {Record<string, string | number>} values */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, name) => String(values[name] ?? all));
