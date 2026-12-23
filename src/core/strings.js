/**
 *	The texts of the editor, which are only heard with a screen reader. Errors are for developers,
 *	so they are not here. Words in braces are filled in.
 */
export const strings = {
	editor: 'Image map editor',
	/** An area without a link and alternative text. */
	area: 'Area {id}',
	rect: 'rect',
	circle: 'circle',
	poly: 'poly',
	place: 'left {left}, top {top}, width {width}, height {height}'
};

/** @typedef {typeof strings} Strings */

/** @param {string} text @param {Record<string, string | number>} values */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, name) => String(values[name] ?? all));
