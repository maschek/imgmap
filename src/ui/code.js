/** The code for a page, in all formats. HTML can be edited, and a map pasted there. */
import { formatMap, parseMap } from '../core/index.js';
import { button, field, fill, h, icon, setValue } from './dom.js';
import { play } from './motion.js';

/** @typedef {import('../core/index.js').ImageMapEditor} ImageMapEditor */
/** @typedef {Parameters<ImageMapEditor['getCode']>[0]} Format */

/** Areas for the image in another size. @param {NonNullable<ReturnType<typeof parseMap>>['areas']} areas @param {number} factor */
const scale = (areas, factor) => factor === 1 ? areas : areas.map((area) => ({ ...area, coords: area.coords.map((v) => Math.round(v * factor)) }));

/** The same for all of the map. @param {ImageMapEditor} editor @param {number} factor */
function scaleMap(editor, factor) {
	const map = parseMap(editor.getMapHTML());
	if (map && factor !== 1) { editor.setMapHTML(formatMap({ ...map, areas: scale(map.areas, factor) })); }
}

/**
 *	After another image was loaded: if it is the same picture in another size, the areas are fitted
 *	to it. If it was cut or extended, nobody knows where.
 *	@param {ImageMapEditor} editor @param {{ width: number, height: number } | null} before  The size of the last image.
 */
export function fitAreas(editor, before) {
	const { imageSize: now } = editor;
	if (!now || !before) { return; }
	const factor = now.width / before.width;
	if (Math.abs(before.height * factor - now.height) <= Math.max(1, factor)) { scaleMap(editor, factor); }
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
 *	@param {() => void} goToIssue  To what is still missing in the map.
 */
export function createCode(editor, t, canOpen, goToIssue) {
	/** @type {Record<Format, [name: string, about: string]>} */
	const formats = { html: [t.html, t.aboutHtml], responsive: [t.responsive, t.aboutResponsive], svg: [t.svg, t.aboutSvg], wiki: [t.wiki, t.aboutWiki] };
	const format = h('select', { name: 'format' }, ...Object.entries(formats).map(([value, [name]]) => h('option', { value }, name)));
	const about = h('p', { class: 'help' }), problem = h('p', { class: 'problem', role: 'status' });
	const code = h('textarea', { name: 'code', class: 'code', spellcheck: 'false', wrap: 'off', autocapitalize: 'off', 'aria-label': t.code });
	const copy = h('button', { type: 'button', class: 'primary' }, t.copy);
	// here as well, because now it matters
	const issue = h('button', { type: 'button', class: 'link issue', hidden: true });
	issue.addEventListener('click', goToIssue);
	const file = h('input', { type: 'file', accept: '.html,.htm,.txt,text/html,text/plain', hidden: true });
	const load = button('import', t.importFile, () => file.click()), save = button('download', t.download, download);
	file.addEventListener('change', async () => {
		const [chosen] = file.files ?? [];
		if (chosen) { importText(await chosen.text()); }
		file.value = '';// so that the same file can be chosen again
	});
	/** The code as a page that works next to its image, and can be imported again. In wikis there are no pages. */
	function download() {
		const chosen = /** @type {Format} */ (format.value), text = editor.getCode(chosen), isPage = chosen !== 'wiki';
		const title = editor.picture.alt || editor.name, head = h('title', {}, title).outerHTML;
		const content = isPage ? `<!DOCTYPE html>\n<html>\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width">\n${head}\n</head>\n<body>\n${text}\n</body>\n</html>\n` : text;
		const url = URL.createObjectURL(new Blob([content], { type: isPage ? 'text/html' : 'text/plain' }));
		h('a', { href: url, download: `${editor.name || 'map'}.${isPage ? 'html' : 'txt'}` }).click();
		setTimeout(() => URL.revokeObjectURL(url), 10000);// Safari reads it later
	}
	/** Reads the map of a page, as if it was pasted. @param {string} text */
	function importText(text) {
		format.value = 'html';
		reset();
		if (code.disabled) { return; }
		isOwn = true;
		code.value = text;
		if (!editor.imageSize) { waiting = text; }
		read();
	}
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
	/** When the button says again what it does. */
	let timer = 0;
	copy.addEventListener('click', async () => {
		try {
			await navigator.clipboard.writeText(code.value);
			const done = icon('check');
			copy.replaceChildren(done, t.copied);
			play(done);
			clearTimeout(timer);
			timer = window.setTimeout(() => { copy.textContent = t.copy; }, 1800);
		} catch {// not allowed, or the page has no HTTPS
			code.focus();
			code.select();
			problem.textContent = t.copyFailed;
		}
	});

	const formatField = field(t.format, format);
	const element = h('div', { class: 'code-panel' }, formatField, about, code, problem,
		h('div', { class: 'code-foot' }, issue, h('div', { class: 'code-actions' }, load, save, copy)), file);

	function render() {
		const has = editor.imageSize !== null, chosen = /** @type {Format} */ (format.value);
		about.textContent = has ? fill(formats[chosen][1], { width: editor.imageSize?.width ?? '' }) : canOpen() ? t.pasteFirst : '';
		// without an image a map can only be brought here
		formatField.hidden = copy.hidden = save.hidden = !has;
		element.classList.toggle('is-waiting', !has);
		code.disabled = load.disabled = !has && !canOpen();
		code.readOnly = chosen !== 'html';
		// writing it takes time, and nobody sees it in the other tab
		if (has && !isOwn && !element.closest('[hidden]')) { setValue(code, editor.getCode(chosen)); }
	}

	return {
		element, render, importText, focus: () => code.focus(),
		/** Whether there is a map that waits for its image. */
		isWaiting: () => parseMap(waiting) !== null,
		/** @param {string} text  What is missing, or nothing. */
		showIssue(text) {
			issue.textContent = text;
			issue.hidden = !text;
		},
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
