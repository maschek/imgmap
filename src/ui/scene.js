/**
 *	What the editor does, in one picture: a photo gets its areas, and one is clicked. It moves once
 *	when it appears, see style.js, and then stays as it is here.
 */
import { h, svg } from './dom.js';

/** The areas are drawn one after the other. @type {[shape: string, corners: string][]} */
const AREAS = [
	['M212 86a30 30 0 1 1 60 0 30 30 0 1 1-60 0z', 'M212 86h0M272 86h0M242 56h0M242 116h0'],
	['M58 158L128 66 196 158z', 'M58 158h0M128 66h0M196 158h0'],
	['M204 134h56v44h-56z', 'M204 134h0M260 134h0M260 178h0M204 178h0']
];

export function createScene() {
	const stops = [['0', '#5a47b8'], ['.55', '#f2917f'], ['1', '#ffc583']].map(([offset, color]) => svg('stop', { offset, 'stop-color': color }));
	/** @param {string} d @param {string} fill */
	const shape = (d, fill) => svg('path', { d, fill });
	const card = (/** @type {string} */ name, /** @type {Element[]} */ ...children) =>
		svg('g', { class: `card ${name}` }, svg('rect', { class: 'paper', x: 34, y: 26, width: 272, height: 188, rx: 8 }), ...children);
	const photo = [
		shape('M44 36h252v168H44z', 'url(#sky)'),
		svg('circle', { cx: 242, cy: 86, r: 21, fill: '#fff3cf' }),
		shape('M150 168l58-62 88 62zM44 130l34-26 70 64H44z', '#8a4fa3'),
		shape('M54 168L128 72l72 96z', '#4b2f80'),
		shape('M128 72l20 27-11-3-9 9-9-8-10 4z', '#fff'),
		shape('M44 166h252v38H44z', '#2f2561'),
		shape('M44 166h252v7H44z', '#1f7a6d'),
		shape('M226 183h32v2.5h-32zM232 189h20v2.5h-20zM238 195h8v2.5h-8z', '#ffd9a8'),
		shape('M212 150h40v23h-40z', '#ffe9d2'),
		shape('M206 152l26-16 26 16z', '#d8432f'),
		shape('M218 156h8v8h-8zM238 156h8v17h-8z', '#7a3b2e')
	];
	const areas = AREAS.map(([d, corners], i) => svg('g', { class: `made made-${i + 1}` },
		svg('path', { class: 'made-edge', d, pathLength: 1 }), svg('path', { class: 'made-line', d, pathLength: 1 }),
		svg('path', { class: 'made-corners', d: corners })));
	const address = svg('text', { x: 291, y: 45 });
	address.textContent = '/sunset';
	const picture = svg('svg', { viewBox: '0 0 340 244', 'aria-hidden': 'true' },
		svg('defs', {}, svg('linearGradient', { id: 'sky', x2: 0, y2: 1 }, ...stops)),
		card('card-1', shape('M44 36h252v168H44z', '#1f7a6d'), shape('M44 36h252v96H44z', '#8fd3c4')),
		card('card-2', shape('M44 36h252v168H44z', '#f2a03d'), shape('M44 36h252v96H44z', '#ffd98c')),
		card('card-3', ...photo, ...areas),
		svg('circle', { class: 'ripple', cx: 246, cy: 92, r: 20 }),
		svg('g', { class: 'chip' }, svg('rect', { x: 256, y: 28, width: 70, height: 26, rx: 13 }), address),
		svg('path', { class: 'pointer', d: 'M246 92l5.5 27 6-8.5 10-1.5z' }));
	return h('div', { class: 'scene' }, picture);
}
