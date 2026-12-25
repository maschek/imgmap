/** What the plugins for text editors share: the tag in a dialog of theirs. */
import { ImgmapEditorElement } from './index.js';
import { translations } from './translations.js';

/** Other words, like "Save", are translated by the text editors. @type {Record<string, { title: string, edit: string }>} */
const TEXTS = {
	en: { title: 'Image map', edit: 'Edit image map' },
	de: { title: 'Imagemap', edit: 'Imagemap bearbeiten' },
	es: { title: 'Mapa de imagen', edit: 'Editar mapa de imagen' },
	fr: { title: 'Image map', edit: 'Modifier l’image map' },
	hu: { title: 'Képtérkép', edit: 'Képtérkép szerkesztése' },
	ko: { title: '이미지 맵', edit: '이미지 맵 편집' },
	lv: { title: 'Attēlkarte', edit: 'Rediģēt attēlkarti' },
	pl: { title: 'Mapa obrazu', edit: 'Edytuj mapę obrazu' },
	pt: { title: 'Mapa de imagem', edit: 'Editar mapa de imagem' },
	tr: { title: 'Resim haritası', edit: 'Resim haritasını düzenle' }
};
export const ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6c0-1.1.9-2 2-2Zm0 1.5a.5.5 0 0 0-.5.5v12c0 .3.2.5.5.5h14a.5.5 0 0 0 .5-.5V6a.5.5 0 0 0-.5-.5H5ZM7 8h5v5H7V8Zm1.5 1.5v2h2v-2h-2ZM15.5 10l3 6.5h-6l3-6.5Z"/></svg>';

/** @param {unknown} code  Like `de` or `pt_BR`. */
const languageOf = (code) => String(code ?? '').split(/[-_]/)[0].toLowerCase();
/** @param {unknown} code */
export const textsFor = (code) => TEXTS[languageOf(code)] ?? TEXTS.en;

/** @param {string | null | undefined} text  In pixels; anything else has no fixed size, which a map would need. */
export const pixels = (text) => Number(/^\s*(\d+(?:\.\d+)?)(?:px)?\s*$/.exec(text ?? '')?.[1] ?? 0);

/**
 *	The tag for an image in a text editor.
 *	@param {object} image
 *	@param {string} image.src  Where it can be loaded from.
 *	@param {string} image.address  The same as it is written in the source.
 *	@param {string} image.alt
 *	@param {string} image.value  The markup of its map.
 *	@param {number} image.width  0 for that of the image, like `height`.
 *	@param {number} image.height
 *	@param {unknown} language
 */
export function createTag({ src, address, alt, value, width, height }, language) {
	const element = /** @type {ImgmapEditorElement} */ (document.createElement('imgmap-editor')), code = languageOf(language);
	const strings = ImgmapEditorElement.translations[code] ?? translations[code];
	element.strings = strings ?? {};
	element.lang = strings ? code : 'en';
	element.setAttribute('theme', 'light');
	Object.assign(element, { width, height, alt, value, src });
	let isChanged = false;
	element.addEventListener('change', () => { isChanged = true; });
	element.addEventListener('load', () => {
		// the whole address was only for loading it
		element.editor?.updatePicture({ src: address });
		element.editor?.clearHistory();
		isChanged = false;
	});
	return {
		element,
		/** What the user has made of it, or null if nothing was changed. */
		getResult: () => isChanged && element.editor ? { value: element.value, ...element.editor.picture } : null
	};
}

/**
 *	The dialogs move the focus themselves with Tab, and only know their own fields. Inside the tag the
 *	browser does it, until it comes to one of the empty elements around the tag.
 *	@param {ImgmapEditorElement} element
 *	@param {() => HTMLElement | null | undefined} before  What has the focus next at the beginning.
 *	@param {() => HTMLElement | null | undefined} after  The same at the end.
 */
export function withKeys(element, before, after) {
	for (const type of /** @type {const} */ (['keydown', 'keyup'])) {
		element.addEventListener(type, (event) => {
			// Escape is pressed often while drawing, and one time too many would lose everything
			if (event.key === 'Escape' || (event.key === 'Tab' && type === 'keydown')) { event.stopPropagation(); }
		});
	}
	const [start, end] = [before, after].map((next) => {
		const edge = document.createElement('span');
		edge.tabIndex = 0;
		edge.addEventListener('focus', () => next()?.focus());
		return edge;
	});
	return [start, element, end];
}
