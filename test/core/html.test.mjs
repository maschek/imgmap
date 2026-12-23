/** Reading and writing markup, as far as it needs no browser. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatArea, formatMap, parseArea, parseCoords, parseShape } from '../../src/core/html.js';

const roundTrip = (attributes) => formatArea(parseArea(attributes));

test('audit B1: a circle centred on y = 0 stays there', () => {
	assert.deepEqual(parseCoords('100,0,50', 'circle'), [100, 0, 50]);
});

test('audit B2: minus signs are kept', () => {
	assert.deepEqual(parseCoords('-10,5,30,40', 'rect'), [-10, 5, 30, 40]);
	assert.deepEqual(parseCoords('5,-20,30,40', 'rect'), [5, -20, 30, 40]);
});

test('audit B3: shape="default" and areas without coordinates are kept as they are', () => {
	assert.equal(roundTrip({ shape: 'default', href: '/d' }), '<area shape="default" href="/d">');
	assert.equal(roundTrip({ shape: 'default', coords: '1,2,3,4' }), '<area shape="default" coords="1,2,3,4">');
	assert.equal(roundTrip({ shape: 'rect', coords: '10,20', alt: 'x' }), '<area shape="rect" coords="10,20" alt="x">');
	assert.equal(roundTrip({ shape: 'circle', coords: '10,20,0' }), '<area shape="circle" coords="10,20,0">');
});

test('audit B5: unknown attributes survive, and target keeps its case', () => {
	const attributes = { href: '/a', alt: 'A', target: 'MyFrame', rel: 'noopener', class: 'c', id: 'i', 'data-x': '1', download: '', 'aria-label': 'L' };
	assert.equal(roundTrip({ shape: 'rect', coords: '1,2,3,4', ...attributes }),
		'<area shape="rect" coords="1,2,3,4" href="/a" alt="A" target="MyFrame" rel="noopener" class="c" id="i" data-x="1" download="" aria-label="L">');
});

test('audit B6: an odd coordinate of a polygon is dropped, like browsers do', () => {
	assert.deepEqual(parseCoords('10,10,90,10,50,80,7', 'poly'), [10, 10, 90, 10, 50, 80]);
	assert.equal(parseCoords('10,10,90,10,50', 'poly'), null);
});

test('decimals, and other separators', () => {
	assert.deepEqual(parseCoords('1.5;2 .5\n4', 'rect'), [0.5, 2, 1.5, 4]);
});

test('shape names', () => {
	assert.deepEqual(['CIRC', 'polygon', 'Default', undefined, 'x'].map(parseShape), ['circle', 'poly', 'default', 'rect', 'rect']);
});

test('escapes names and values', () => {
	assert.equal(formatMap({ name: 'a"b', attributes: { class: '<x>' }, areas: [{ shape: 'rect', coords: [1, 2, 3, 4], attributes: { onclick: 'f("a" && b)' } }] }),
		'<map name="a&quot;b" class="&lt;x&gt;"><area shape="rect" coords="1,2,3,4" onclick="f(&quot;a&quot; &amp;&amp; b)"></map>');
});

test('a dash between numbers separates them', () => {
	assert.deepEqual(parseCoords('10-20 - 30-40', 'rect'), [10, 20, 30, 40]);
});

test('new coordinates replace unusable ones that were kept', () => {
	assert.equal(formatArea({ ...parseArea({ shape: 'rect', coords: '10,20' }), coords: [1, 2, 3, 4] }), '<area shape="rect" coords="1,2,3,4">');
});
