/** The code for a page, in all formats. HTML can be edited, and a map pasted there. */
import { formatMap, parseMap } from '../core/index.js';
import { field, fill, h, setValue } from './dom.js';

/** @typedef {import('../core/index.js').ImageMapEditor} ImageMapEditor */
/** @typedef {Parameters<ImageMapEditor['getCode']>[0]} Format */

/** Areas for the image in another size. @param {NonNullable<ReturnType<typeof parseMap>>['areas']} areas @param {number} factor */
const scale = (areas, factor) => factor === 1 ? areas : areas.map((area) => ({ ...area, coords: area.coords.map((v) => Math.round(v * factor)) }));

/** The same for all of the map. @param {ImageMapEditor} editor @param {number} factor */
export function scaleMap(editor, factor) {
	const map = parseMap(editor.getMapHTML());
	if (map && factor !== 1) { editor.setMapHTML(formatMap({ ...map, areas: scale(map.areas, factor) })); }
}

/**
 *	Reads a map, and what is said about its image if that is there as well. One step of undo.
 *	@param {ImageMapEditor} editor @param {string} html
 *	@returns {boolean} false if there is no map in it
 */
function readCode(editor, html) {
	const map = parseMap(html), { imageSize } = editor;
	if (!map || !imageSize) { return false; }
	const { images } = new DOMParser().parseFromString(html, 'text/html');
	const image = [...images].find(({ useMap }) => useMap === `#${map.name}`) ?? images[0];
	if (image) {
		const [src, alt] = ['src', 'alt'].map((name) => image.getAttribute(name) ?? undefined);
		editor.updatePicture({ ...(src === undefined ? {} : { src }), ...(alt === undefined ? {} : { alt }) }, { commit: false });
		// the areas refer to the size that is written there
		map.areas = scale(map.areas, imageSize.width / (Number(image.getAttribute('width')) || imageSize.width));
	}
	return editor.setMapHTML(formatMap(map));
}

/**
 *	@param {ImageMapEditor} editor @param {typeof import('./lang/en.js').default} t
 *	@param {() => boolean} canOpen  Whether the user can open an image, so that a map can wait for it.
 */
export function createCode(editor, t, canOpen) {
	/** @type {Record<Format, [name: string, about: string]>} */
	const formats = { html: [t.html, t.aboutHtml], responsive: [t.responsive, t.aboutResponsive], svg: [t.svg, t.aboutSvg], wiki: [t.wiki, t.aboutWiki] };
	const format = h('select', { name: 'format' }, ...Object.entries(formats).map(([value, [name]]) => h('option', { value }, name)));
	const about = h('p', { class: 'help' }), problem = h('p', { class: 'problem', role: 'status' });
	const code = h('textarea', { name: 'code', class: 'code', spellcheck: 'false', wrap: 'off', autocapitalize: 'off', 'aria-label': t.code });
	const copy = h('button', { type: 'button', class: 'primary' }, t.copy);
	/** Whether the text is being edited, or is no map; then it is not replaced by the code of the map. */
	let isOwn = false;
	/** What was written before there was an image. */
	let waiting = '';

	function read() {
		if (code.readOnly || !isOwn) { return; }
		if (!editor.imageSize) {
			const isMap = parseMap(waiting) !== null;
			problem.textContent = isMap ? t.mapReady : waiting.trim() && t.noMap;
			problem.classList.toggle('is-ready', isMap);
			code.setAttribute('aria-invalid', String(!isMap && problem.textContent !== ''));
			return;
		}
		isOwn = Boolean(code.value.trim()) && !readCode(editor, code.value);
		problem.textContent = isOwn ? t.noMap : '';
		code.setAttribute('aria-invalid', String(isOwn));
		render();
	}
	code.addEventListener('input', (event) => {
		isOwn = true;
		if (!editor.imageSize) { waiting = code.value; }
		if (/** @type {InputEvent} */ (event).inputType === 'insertFromPaste') { read(); }
	});
	code.addEventListener('change', read);
	/** Shows the code of the map again. */
	const reset = () => {
		isOwn = false;
		problem.textContent = '';
		problem.classList.remove('is-ready');
		code.removeAttribute('aria-invalid');
		render();
	};
	format.addEventListener('change', reset);
	editor.addEventListener('change', reset);
	copy.addEventListener('click', async () => {
		try {
			await navigator.clipboard.writeText(code.value);
			copy.textContent = t.copied;
			setTimeout(() => { copy.textContent = t.copy; }, 1800);
		} catch {// not allowed, or the page has no HTTPS
			code.focus();
			code.select();
			problem.textContent = t.copyFailed;
		}
	});

	const element = h('div', { class: 'code-panel' }, field(t.format, format), about, code, problem, copy);

	function render() {
		const has = editor.imageSize !== null, chosen = /** @type {Format} */ (format.value);
		about.textContent = has ? fill(formats[chosen][1], { width: editor.imageSize?.width ?? '' }) : canOpen() ? t.pasteFirst : '';
		format.disabled = copy.disabled = !has;
		code.disabled = !has && !canOpen();
		code.readOnly = chosen !== 'html';
		// writing it takes time, and nobody sees it in the other tab
		if (has && !isOwn && !element.closest('[hidden]')) { setValue(code, editor.getCode(chosen)); }
	}

	return {
		element, render, focus: () => code.focus(),
		/** Now there is an image for the map that was written before. @returns {boolean} false if there is none */
		readWaiting() {
			const html = waiting;
			waiting = '';
			const isRead = html !== '' && readCode(editor, html);
			reset();
			return isRead;
		}
	};
}
