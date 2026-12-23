/**
 *	Small movements of the icons, once for each click. They only transform or trace a few lines of
 *	an icon, and nothing runs in between. Without them for people who have asked for less motion.
 */
/** @typedef {import('./dom.js').IconName} IconName */

/** Draws the lines as with a pen. */
export const TRACE = [{ strokeDasharray: '0 1' }, { strokeDasharray: '1 0' }];

/** What the last part of an icon does. Those that turn end where they look the same as before. @type {Partial<Record<IconName, string[] | typeof TRACE>>} */
const MOTIONS = {
	rect: TRACE, circle: TRACE, poly: TRACE, check: TRACE,
	select: ['none', 'translate(-2px, -2px) scale(.8)', 'none'],
	undo: ['none', 'rotate(-50deg)', 'none'], redo: ['none', 'rotate(50deg)', 'none'],
	edit: ['none', 'translate(-2px, 1px) rotate(-12deg)', 'translate(1px, 1px) rotate(8deg)', 'none'],
	test: ['none', 'translate(3px, -3px)', 'none'],
	remove: ['none', 'translateY(-3px) rotate(-18deg)', 'none'], duplicate: ['translate(-3px, -3px)', 'none'],
	up: ['none', 'translateY(-4px)', 'none'], down: ['none', 'translateY(4px)', 'none'], back: ['none', 'translateX(-4px)', 'none'],
	open: ['none', 'translateY(-4px)', 'none'], import: ['none', 'translateY(-4px)', 'none'], download: ['none', 'translateY(4px)', 'none'],
	close: ['none', 'rotate(180deg)'], plus: ['none', 'rotate(180deg)'], minus: ['none', 'rotate(180deg)']
};

/** @param {Element} element @param {Keyframe[]} frames @param {number} [duration] */
export function animate(element, frames, duration = 380) {
	if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { element.animate(frames, { duration, easing: 'cubic-bezier(.3, .7, .3, 1)' }); }
}

/** @param {SVGElement} icon  made by icon() */
export function play(icon) {
	const frames = MOTIONS[/** @type {IconName} */ (icon.dataset.icon)], part = icon.lastElementChild;
	if (frames && part) { animate(part, frames.map((frame) => typeof frame === 'string' ? { transform: frame } : frame)); }
}
