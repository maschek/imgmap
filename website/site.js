/** The website: an <imgmap-editor> with the last map, an example and help around it. */
import { define, ImgmapEditorElement } from '../src/ui/element.js';
import { fitAreas } from '../src/ui/code.js';
import { translations } from '../src/ui/translations.js';
import { load, save } from './storage.js';
import { translate } from './texts.js';

/** @param {string} id */
const $ = (id) => document.getElementById(id);
const page = document.documentElement, element = /** @type {ImgmapEditorElement} */ ($('editor'));
const EXAMPLE = {
	alt: 'Floor plan of a flat', src: 'floor-plan.svg',
	value: `<map name="floor-plan"><area shape="circle" coords="725,170,64" href="/dining-table" alt="Dining table"><area shape="rect" coords="50,40,380,280" href="/kitchen" alt="Kitchen"><area shape="poly" coords="600,300,830,300,830,450,760,520,600,520" href="/terrace" alt="Terrace"></map>`
};

// the help is English only
const languages = [new URLSearchParams(location.search).get('lang') ?? navigator.languages].flat().map((code) => code.split('-')[0].toLowerCase());
ImgmapEditorElement.translations = translations;
// the first one that there is, in the order of the browser
element.lang = languages.find((code) => code === 'en' || Object.hasOwn(translations, code)) ?? 'en';
const texts = translate(element.lang);
define();

/** One after the other. If the browser does not allow to save, the editor works without. */
let saving = Promise.resolve();
/** @param {() => Promise<unknown>} action */
const queue = (action) => saving = saving.then(action).then(() => {}, () => {});

/** The map as it is now. */
const current = () => ({ value: element.value, alt: element.alt, src: element.editor?.picture.src ?? '' });

/**
 *	What to show with the image that is loading; with `keep` the areas that are there, which are for an image of that size.
 *	@type {{ isFile: boolean, value: string, alt: string, src: string, focus?: boolean, keep?: { width: number, height: number } | null } | null}
 */
let next = null;
let hasImage = false;
element.addEventListener('load', () => {
	const { editor } = element;
	page.classList.add('working');
	// not if a file was opened while another image was loading
	if (editor && next && next.isFile === (element.file !== null)) {
		// a map that was imported before is for this image, and the editor has just read it
		const isImported = !hasImage && !next.value && element.value !== '';
		if (next.keep) { fitAreas(editor, next.keep); }
		else if (!isImported) {
			element.value = next.value;
			element.alt = next.alt;
		}
		if (!element.value) { editor.name = `imgmap${Date.now()}`; }// the old name was for the old image
		// the address in the code may be another one than that of the image
		if (!isImported) { editor.updatePicture({ src: next.src }); }
		editor.clearHistory();
		editor.preview = false;
		editor.tool = editor.areas.length ? 'select' : 'rect';
	}
	// the button that was pressed is gone, and the keys are for drawing now
	if (next?.focus) { editor?.focus(); }
	next = null;
	hasImage = true;
	const { file, src } = element, map = current();
	queue(async () => save(map, file ? { bytes: await file.arrayBuffer(), name: file.name, type: file.type } : { url: src }));
});
element.addEventListener('change', () => {
	$('restored').hidden = true;
	if (!element.editor?.imageSize) { return; }
	const map = current();
	queue(() => save(map));
});
element.addEventListener('error', (event) => {
	if (!next || next.isFile) { next = null; return; }// the editor says it
	event.preventDefault();
	next = null;
	$('problem').textContent = texts.badAddress;
	$('problem').hidden = false;
	$('url').setAttribute('aria-invalid', 'true');
	$('url').focus();
});

/** Opens an image by its address. The map that is there stays until it is loaded. @param {string} url @param {typeof EXAMPLE} map */
function openAddress(url, map) {
	const open = (keep = false) => {
		next = { isFile: false, focus: true, ...map, keep: keep ? element.editor?.imageSize : null };
		element.src = url;
	};
	// the example has areas of its own
	if (element.value || (map.value && element.isWaiting)) { element.askToReplace(open, !map.value); }
	else { open(); }
}
$('address').addEventListener('submit', (event) => {
	event.preventDefault();
	const { value } = /** @type {HTMLInputElement} */ ($('url'));
	openAddress(value, { value: '', alt: '', src: value });
});
$('url').addEventListener('input', () => {
	$('problem').hidden = true;
	$('url').removeAttribute('aria-invalid');
});
$('example').addEventListener('click', () => openAddress('/imagemap/floor-plan.svg', EXAMPLE));

// --- help: all topics in one text, and a menu that follows it ---
const help = /** @type {HTMLDialogElement} */ ($('help-dialog')), pages = $('pages');
const topics = [...$('topics').querySelectorAll('a')].map((link) => ({ link, section: $(link.hash.slice(1)) }));
function markTopic() {
	const current = topics.findLast(({ section }) => section.offsetTop <= pages.scrollTop + 40) ?? topics[0];
	for (const { link } of topics) {
		if (link !== current.link) { link.removeAttribute('aria-current'); continue; }
		if (link.hasAttribute('aria-current')) { continue; }
		link.setAttribute('aria-current', 'true');
		// on phones the menu is a row that scrolls; scrollIntoView() would stop the scrolling of the text
		const menu = $('topics');
		menu.scrollLeft = link.offsetLeft - menu.offsetLeft - (menu.clientWidth - link.offsetWidth) / 2;
	}
}
pages.addEventListener('scroll', markTopic);
$('topics').addEventListener('click', (event) => {
	const topic = topics.find(({ link }) => link === event.target);
	if (!topic) { return; }
	event.preventDefault();// the address of the page stays
	pages.scrollTop = topic.section.offsetTop;
});
$('show-help').addEventListener('click', () => {
	help.showModal();
	markTopic();
});
// beside it
help.addEventListener('click', ({ target }) => { if (target === help) { help.close(); } });

// light or dark; theme.js has set what was chosen before
const settings = /** @type {HTMLDetailsElement} */ ($('settings'));
const themes = /** @type {NodeListOf<HTMLInputElement>} */ (settings.querySelectorAll('input'));
/** @param {string} theme */
function setTheme(theme) {
	for (const input of themes) { input.checked = input.value === theme; }
	if (theme === 'auto') {
		delete page.dataset.theme;
		element.removeAttribute('theme');
	}
	else {
		page.dataset.theme = theme;
		element.setAttribute('theme', theme);
	}
}
setTheme(page.dataset.theme ?? 'auto');
settings.addEventListener('change', ({ target }) => {
	const { value } = /** @type {HTMLInputElement} */ (target);
	setTheme(value);
	try {
		if (value === 'auto') { localStorage.removeItem('appearance'); }
		else { localStorage.setItem('appearance', value); }
	} catch { /* only for this visit */ }
});
document.addEventListener('pointerdown', (event) => {
	if (!event.composedPath().includes(settings)) { settings.open = false; }
});
// left with the keyboard
settings.addEventListener('focusout', ({ relatedTarget }) => {
	if (relatedTarget && !settings.contains(/** @type {Node} */ (relatedTarget))) { settings.open = false; }
});
// these buttons are in the toolbar of the editor, but their keys are not for its tools
$('icons').addEventListener('keydown', (event) => {
	if (!event.ctrlKey && !event.metaKey && !event.altKey) { event.stopPropagation(); }
});
settings.addEventListener('keydown', ({ key }) => {
	if (key !== 'Escape' || !settings.open) { return; }
	settings.open = false;
	settings.querySelector('summary')?.focus();
});

// images that are pasted or dropped next to the editor, which takes care of its own
document.addEventListener('paste', (event) => {
	const file = [...event.clipboardData?.files ?? []].find(({ type }) => type.startsWith('image/'));
	if (file && document.activeElement === document.body) {
		event.preventDefault();
		element.openImage(file);
	}
});
for (const type of /** @type {const} */ (['dragover', 'drop'])) {
	addEventListener(type, (event) => {
		if (event.defaultPrevented || !event.dataTransfer?.types.includes('Files')) { return; }
		event.preventDefault();// the browser would leave the page
		const [file] = event.dataTransfer.files;
		if (type === 'drop' && file) { element.openImage(file); }
	});
}

const { map, image } = await load().catch(() => /** @type {Awaited<ReturnType<typeof load>>} */ ({}));
// not if something was opened meanwhile
if (map && image && !element.editor?.imageSize && !element.src) {
	next = { isFile: !('url' in image), ...map };
	element.value = map.value;
	element.alt = map.alt;
	element.addEventListener('load', () => {
		$('restored').hidden = false;
		setTimeout(() => { $('restored').hidden = true; }, 6000);
	}, { once: true });
	if ('url' in image) { element.src = image.url; }
	else { element.openImage(new File([image.bytes], image.name, { type: image.type })); }
}
page.classList.add('ready');
