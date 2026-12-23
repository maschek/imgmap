/** The code for a page, as far as it needs no browser; formats.spec.mjs uses it in one. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formats } from '../../src/core/formats.js';

const picture = { src: 'a/my%20photo.jpg?x=1', alt: 'A "b"', width: 100, height: 50, naturalWidth: 100, naturalHeight: 50 };
const area = (shape, coords, attributes = {}) => ({ shape, coords, attributes });
const map = (...areas) => ({ name: 'm', attributes: {}, areas });
const wiki = (areas, changes) => formats.wiki(map(...areas), { ...picture, ...changes }).split('\n').slice(2, -3);
const svg = (...areas) => formats.svg(map(...areas), picture).split('\n').slice(4, -3).map((line) => line.trim());

test('html', () => {
	assert.equal(formats.html(map(area('rect', [1, 2, 3, 4], { href: '/a', alt: '><area' })), picture),
		`<!-- Created with Image Map Editor (https://www.maschek.hu/imagemap/) -->
<img src="a/my%20photo.jpg?x=1" alt="A &quot;b&quot;" width="100" height="50" usemap="#m">
<map name="m">
  <area shape="rect" coords="1,2,3,4" href="/a" alt="&gt;&lt;area">
</map>
`);
});

test('all formats say once where the code comes from', () => {
	for (const format of Object.values(formats)) { assert.equal(format(map(area('rect', [1, 2, 3, 4], { href: 'A' })), picture).split('https://www.maschek.hu/imagemap/').length, 2); }
});

test('responsive: the name cannot end the script', () => {
	const code = formats.responsive({ ...map(), name: '</script>"\'' }, picture);
	assert.equal(code.match(/<\/script>/g).length, 1);
	assert.match(code, /const name = "\\u003c\/script>\\"'";/);
});

test('svg: links, other attributes, and areas without a link', () => {
	assert.deepEqual(svg(
		area('rect', [1, 2, 11, 22], { href: '/a?b&c', alt: 'A', title: '<T>', target: '_blank', rel: 'noopener', class: 'c' }),
		area('circle', [50, 20, 5], { title: 'Only a title', nohref: '' }),
		area('poly', [], { coords: '1,2', href: '/unusable' })
	), [
		'<a href="/a?b&amp;c" target="_blank" aria-label="A" rel="noopener" class="c"><title>&lt;T></title><rect x="1" y="2" width="10" height="20" /></a>',
		'<g><title>Only a title</title><circle cx="50" cy="20" r="5" /></g>'
	]);
});

test('svg: the order is turned around only if areas overlap, and default is below all', () => {
	const hrefs = (...areas) => svg(...areas).map((line) => /href="(.*?)"/.exec(line)[1]);
	const a = area('rect', [0, 0, 10, 10], { href: 'a' }), b = area('rect', [20, 0, 30, 10], { href: 'b' });
	const c = area('rect', [5, 5, 25, 9], { href: 'c' }), rest = area('default', [], { href: 'rest' });
	assert.deepEqual(hrefs(a, rest, b), ['rest', 'a', 'b']);
	assert.deepEqual(hrefs(a, b, c), ['c', 'b', 'a']);
});

test('wiki: pages, addresses, and the image', () => {
	assert.equal(formats.wiki(map(
		area('default', [], { href: 'Rest' }),
		area('rect', [1, 2, 3, 4], { href: 'Main Page', alt: 'Home' }),
		area('circle', [9, 8, 7], { href: 'Help:Contents' }),
		area('poly', [1, 2, 3, 4, 5, 6], { href: 'https://example.com/a b[1]', alt: 'x]y|z\n' })
	), picture), `<imagemap>
File:my photo.jpg|alt=A "b"
rect 1 2 3 4 [[Main Page|Home]]
circle 9 8 7 [[Help:Contents]]
poly 1 2 3 4 5 6 [https://example.com/a%20b%5B1%5D x y z]
default [[Rest]]
# Created with Image Map Editor (https://www.maschek.hu/imagemap/)
</imagemap>
`);
});

test('wiki: coordinates refer to the file', () => {
	assert.deepEqual(wiki([area('circle', [10, 20, 5], { href: 'A' }), area('rect', [1, 2, 3, 4], { href: 'A' })], { naturalWidth: 200, naturalHeight: 100 }),
		['circle 20 40 10 [[A]]', 'rect 2 4 6 8 [[A]]']);
});

test('wiki: nothing that would make it refuse the whole map', () => {
	assert.deepEqual(wiki([area('rect', [1, 2, 3, 4]), area('rect', [1, 2, 3, 4], { href: ' ' }), area('default', [], {})]), []);
	assert.deepEqual(wiki([area('rect', [-5, -6, 3, 4], { href: 'A' }), area('poly', [-1, 2, 3, 4, 5, 6], { href: 'A' })]), ['rect 0 0 3 4 [[A]]', 'poly -1 2 3 4 5 6 [[A]]']);
	const [circle] = wiki([area('circle', [-2, 10, 10], { href: 'A' })]);
	assert.match(circle, /^poly 8 10 /);
	assert.equal(circle.match(/-?\d+/g).length, 64);
});
