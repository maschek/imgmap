/**
 *	The code for a page, with the image, in the formats that the editor offers. Works without a browser.
 */
import { formatMap, openTag } from './html.js';
import { shapes } from './shapes.js';

/** @typedef {import('./html.js').ImageMap} ImageMap */
/** @typedef {ImageMap['areas'][number]} AreaData */
/** @typedef {import('./shapes.js').ShapeName} ShapeName */
/**
 *	@typedef {object} Picture
 *	@property {string} src
 *	@property {string} alt
 *	@property {number} width  The size on the page, that the coordinates refer to.
 *	@property {number} height
 *	@property {number} naturalWidth  The size of the file.
 *	@property {number} naturalHeight
 */
/** @typedef {'html' | 'responsive' | 'svg' | 'wiki'} Format */

/** Where the code comes from, as a comment that nobody sees on the page. */
const CREDIT = 'Created with Image Map Editor (https://www.maschek.hu/imagemap/)', COMMENT = `<!-- ${CREDIT} -->\n`;

/** @param {AreaData} area @returns {area is AreaData & { shape: ShapeName }} */
const isDrawn = (area) => area.shape !== 'default' && area.coords.length > 0;

/** @param {Picture} picture @param {Record<string, string>} attributes */
const img = ({ src, alt, width, height }, attributes) =>
	openTag('img', { src, alt, width: String(width), height: String(height), ...attributes });

/** One area on each line. A `<` can only be the start of a tag, because it is escaped in values. @param {ImageMap} map */
const formatLines = (map) => formatMap(map).replaceAll('><area', '>\n  <area').replace('></map>', '>\n</map>');

/** @param {ImageMap} map @param {Picture} picture */
const html = (map, picture) => `${COMMENT}${img(picture, { usemap: `#${map.name}` })}\n${formatLines(map)}\n`;

/** A map whose image may shrink with the page, with a script that fits the areas to it. @param {ImageMap} map @param {Picture} picture */
const responsive = (map, picture) => `${COMMENT}${img(picture, { usemap: `#${map.name}`, style: 'max-width: 100%; height: auto' })}
${formatLines(map)}
<script>
// Fits the areas to the size of the image on the page
{
  const name = ${JSON.stringify(map.name).replaceAll('<', '\\u003c')};
  const image = [...document.images].find((image) => image.useMap === '#' + name);
  const areas = [...document.getElementsByName(name)].find((map) => map.areas).areas;
  const originals = [...areas].filter((area) => area.coords).map((area) => [area, area.coords.split(',')]);
  new ResizeObserver(() => {
    const scale = image.clientWidth / ${picture.width};
    for (const [area, coords] of originals) area.coords = coords.map((v) => Math.round(v * scale)).join();
  }).observe(image);
}
</script>
`;

/** @param {AreaData} area @param {Picture} picture */
function svgLink({ shape, coords, attributes }, { width, height }) {
	const { href, target, alt, title, ...others } = /** @type {Record<string, string>} */ (attributes);
	delete others.nohref;
	delete others.coords;
	const [element, position] = shape === 'default' ? ['rect', { width, height }] : [shapes[shape].element, shapes[shape].svg(coords)];
	/** @type {Record<string, string>} */
	const written = { ...(href ? { href } : {}), ...(href && target ? { target } : {}), ...(alt ? { 'aria-label': alt } : {}), ...others };
	const tag = href ? 'a' : 'g';// without a link it still covers those below, and may have a title
	const outline = openTag(element, Object.fromEntries(Object.entries(position).map(([name, value]) => [name, String(value)])));
	return `    ${openTag(tag, written)}${title ? `${openTag('title', {})}${escapeText(title)}</title>` : ''}${outline.slice(0, -1)} /></${tag}>`;
}

/** @param {string} text */
const escapeText = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

/** @param {(AreaData & { shape: ShapeName })[]} areas */
function hasOverlaps(areas) {
	const boxes = areas.map(({ shape, coords }) => shapes[shape].bounds(coords));
	return boxes.some(([l, t, r, b], i) => boxes.slice(i + 1).some(([l2, t2, r2, b2]) => l < r2 && l2 < r && t < b2 && t2 < b));
}

/** Links in an SVG over the image, which scales with the page without a script. @param {ImageMap} map @param {Picture} picture */
function svg({ areas }, picture) {
	const { width, height } = picture, drawn = areas.filter(isDrawn), rest = areas.find(({ shape }) => shape === 'default');
	// in an SVG the last one is on top; if that makes no difference, keep the order for the Tab key
	const links = [...(rest ? [rest] : []), ...(hasOverlaps(drawn) ? drawn.reverse() : drawn)];
	return `${COMMENT}<div style="position: relative; max-width: ${width}px">
  ${img(picture, { style: 'display: block; width: 100%; height: auto' })}
  <svg viewBox="0 0 ${width} ${height}" fill="transparent" style="position: absolute; inset: 0; width: 100%; height: 100%">
${links.map((area) => `${svgLink(area, picture)}\n`).join('')}  </svg>
</div>
`;
}

/** Others are names of pages, also with a colon, like `Help:Contents`. */
const EXTERNAL = /^(\/\/|(https?|ftps?|mailto|tel|sms|geo|ircs?|news):)/i;

/** Without what has a meaning in wiki text and cannot be escaped there. @param {string} text */
const wikiText = (text) => text.replace(/[\s[\]{}|<>]+/g, ' ').trim();

/** @param {string} [href] @param {string} [alt] @returns {string} empty if it is not a link */
function wikiLink(href = '', alt = '') {
	const text = wikiText(alt);
	if (EXTERNAL.test(href.trim())) {
		const url = href.trim().replace(/[\s[\]<>|]/g, (c) => encodeURIComponent(c));
		return `[${url}${text && ` ${text}`}]`;
	}
	const page = wikiText(href);
	return page && `[[${page}${text && `|${text}`}]]`;
}

/** @param {AreaData & { shape: ShapeName }} area @param {Picture} picture */
function wikiShape({ shape, coords }, { width, height, naturalWidth, naturalHeight }) {
	// they refer to the file, whatever the size on the page
	const [x, y] = [naturalWidth / width, naturalHeight / height];
	const scaled = coords.map((v, i) => Math.round(v * (i % 2 ? y : x)));
	// only polygons may have negative numbers
	if (shape === 'rect') { return ['rect', ...scaled.map((v) => Math.max(0, v))].join(' '); }
	if (shape === 'circle' && Math.min(...scaled) < 0) {
		const [cx, cy, r] = scaled, corners = Array.from({ length: 32 }, (_, i) => i * Math.PI / 16);
		return ['poly', ...corners.flatMap((a) => [Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))])].join(' ');
	}
	return [shape, ...scaled].join(' ');
}

/** @param {string} src */
function fileName(src) {
	const name = src.replace(/[?#].*/s, '').split('/').pop() ?? '';
	try { return decodeURIComponent(name); }
	catch { return name; }
}

/**
 *	For the ImageMap extension of MediaWiki. It shows an error instead of the whole map if anything
 *	is not valid, so areas without a link are left out.
 *	@link	https://www.mediawiki.org/wiki/Extension:ImageMap
 *	@param {ImageMap} map @param {Picture} picture
 */
function wiki({ areas }, picture) {
	const alt = wikiText(picture.alt), rest = areas.find(({ shape, attributes }) => shape === 'default' && wikiLink(attributes.href));
	const lines = areas.filter(isDrawn).map((area) => [wikiShape(area, picture), wikiLink(area.attributes.href, area.attributes.alt)]);
	if (rest) { lines.push(['default', wikiLink(rest.attributes.href, rest.attributes.alt)]); }
	return `<imagemap>
File:${wikiText(fileName(picture.src))}${alt && `|alt=${alt}`}
${lines.filter(([, link]) => link).map((line) => `${line.join(' ')}\n`).join('')}# ${CREDIT}
</imagemap>
`;
}

/** @type {Record<Format, (map: ImageMap, picture: Picture) => string>} */
export const formats = { html, responsive, svg, wiki };
