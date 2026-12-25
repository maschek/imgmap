/**
 *	The user interface as a custom element that behaves like a form control:
 *
 *	  <imgmap-editor name="map" src="photo.jpg" value="&lt;map name=...>"></imgmap-editor>
 */
import { fitAreas } from './code.js';
import en from './lang/en.js';
import { createPanel } from './panel.js';
import { css } from './style.js';

/** @typedef {typeof en} Strings */

/** An image from the computer, and whether the areas were kept for it. @typedef {{ file: File, keep: boolean }} Opened */

/** One for all elements, made when the first one appears. @type {CSSStyleSheet | undefined} */
let sheet;

/** A name for the map of a file, or nothing if it has no letters or digits. @param {string} file */
const mapName = (file) => file.replace(/\.\w+$/, '').replace(/[^\p{L}\d]+/gu, '-').replace(/^-|-$/g, '').toLowerCase();

/** In Node, where pages can be prepared but not shown, the class only has to exist. */
const Base = globalThis.HTMLElement ?? /** @type {typeof HTMLElement} */ (class {});

/**
 *	Attributes, all of them also properties:
 *	- `src`: the image. Another one keeps the areas
 *	- `value`: the markup of the map. Like for native fields, the attribute is the value at first
 *	  and after a reset of the form, and the property is the current one; empty without areas
 *	- `name`: of the field in a form
 *	- `alt`: the description of the image, at first like `value`
 *	- `width`, `height`: if the page shows the image in another size than its own
 *	- `openable`: the user can open other images from the computer. The form does not send them; the
 *	  page finds the current one in `file`, also when `load` comes
 *
 *	Without `strings` the texts are in the language of the page, if it is in `translations`.
 *
 *	Slot `title`: at the beginning of the toolbar. Slot `actions`: more buttons at its end. Slot `start`:
 *	more ways to open an image, next to the button for a file.
 *	Events: `change`: a change of the map or the description is complete, also by opening an image,
 *	but not one by setting a property or attribute; `load` and `error`: of the image.
 *	After `preventDefault()` for `error` the editor says nothing about it.
 */
export class ImgmapEditorElement extends Base {
	static formAssociated = true;
	static observedAttributes = ['src', 'width', 'height', 'value', 'alt', 'openable'];
	/** By language, eg. `de`. @type {Record<string, Partial<Strings>>} */
	static translations = {};

	#internals = this.attachInternals?.();
	/** @type {ReturnType<typeof createPanel> | undefined} */
	#panel;
	/** @type {Partial<Strings> | undefined} */
	#strings;
	/** What to show as soon as there is an image; afterwards the editor has it. */
	#pending = { value: '', alt: '' };
	/** Whether there was another value than that of the attribute. */
	#changed = { value: false, alt: false };
	/** The image to show instead of `src`, which may still be loading. @type {Opened | null} */
	#wanted = null;
	/** The one that is shown. @type {Opened | null} */
	#shown = null;
	/** Where the image that is loading comes from. */
	#address = '';
	/** Of the image, for areas that are kept for the next one. @type {{ width: number, height: number } | null} */
	#size = null;
	/** The name that the map got from a file. */
	#mapName = '';
	/** While something is set from outside, which is no `change`. */
	#quiet = false;

	/** The editor of `@maschek/imgmap`, for everything else. Null until the element is in the page. */
	get editor() { return this.#panel?.editor ?? null; }

	/** @internal */
	connectedCallback() {
		if (this.#panel) { return; }// was only moved
		// properties set before the element was defined hide the accessors
		for (const name of ['strings', 'src', 'width', 'height', 'alt', 'value', 'name', 'openable']) {
			if (!Object.hasOwn(this, name)) { continue; }
			const value = Reflect.get(this, name);
			Reflect.deleteProperty(this, name);
			Reflect.set(this, name, value);
		}
		if (!sheet) {
			sheet = new CSSStyleSheet();
			sheet.replaceSync(css);
		}
		const root = this.attachShadow({ mode: 'open' });
		root.adoptedStyleSheets = [sheet];
		// from fields inside; the page is told by `change`
		root.addEventListener('input', (event) => event.stopPropagation());
		this.#build(root);
	}

	/** @internal */
	disconnectedCallback() { this.#panel?.release(); }

	/** @param {ShadowRoot} root */
	#build(root) {
		const language = /** @type {HTMLElement | null} */ (this.closest('[lang]'))?.lang.split('-')[0].toLowerCase() ?? '';
		const strings = { ...en, ...this.#strings ?? ImgmapEditorElement.translations[language] };
		this.#panel = createPanel(root, strings, (file, keep) => {
			// before the first image there is only what the page has set, which is for this one
			this.#wanted = { file, keep: keep || !this.#size };
			this.#load();
		});
		this.#panel.update({ openable: this.openable });
		const { editor } = this.#panel;
		editor.addEventListener('change', () => {
			if (!this.#quiet) { this.#notify(); }
		});
		let isFirst = true;
		editor.addEventListener('load', () => {
			const wasFirst = isFirst;
			isFirst = false;
			if (wasFirst) {
				this.#show(this.#pending);
				editor.tool = editor.areas.length ? 'select' : 'rect';
			}
			const { value, alt } = this;
			this.#adopt();
			// last, because it may say what the address of the image is
			if (wasFirst) { this.#silently(() => { if (this.#panel?.readWaiting()) { editor.tool = 'select'; } }); }
			this.dispatchEvent(new Event('load'));
			if (value !== this.value || alt !== this.alt) { this.#notify(); }
		});
		this.#load();
	}

	/** The user has changed something. */
	#notify() {
		this.#changed = { value: true, alt: true };
		this.#internals?.setFormValue(this.value);
		this.dispatchEvent(new Event('change', { bubbles: true }));
	}

	async #load() {
		const { editor, width, height } = this, panel = this.#panel, wanted = this.#wanted;
		if (!editor || !panel || !(wanted || this.src)) { return; }
		const src = this.#address = wanted ? URL.createObjectURL(wanted.file) : this.src;
		panel.update({ loading: true });
		try { await editor.loadImage(src, { width, height, keep: true }); }
		catch (error) {
			if (panel !== this.#panel || /** @type {Error} */ (error).name === 'AbortError') { return; }
			this.#wanted = this.#shown;
			panel.update({ loading: false });
			// not if the page says it, or has another image by now
			if (this.dispatchEvent(new Event('error', { cancelable: true })) && src === this.#address) { panel.showError(wanted !== null); }
		}
		finally { if (wanted) { URL.revokeObjectURL(src); } }
	}

	/** Another image is shown: if the user has opened it, the map becomes one for it. */
	#adopt() {
		const { editor } = this, panel = this.#panel, before = this.#size;
		if (!editor?.imageSize || !panel) { return; }
		this.#size = editor.imageSize;
		// not if the page has loaded one with the core
		const opened = editor.picture.src === this.#address ? this.#wanted : null, isNew = opened !== this.#shown;
		this.#wanted = this.#shown = opened;
		if (!opened) { return; }
		this.#silently(() => {
			if (isNew && !opened.keep) {
				editor.clear();
				editor.updatePicture({ alt: '' });
			}
			else if (isNew) { fitAreas(editor, before); }
			// the address in the page is not known, but the name is likely
			editor.updatePicture({ src: opened.file.name.replace(/[%?#]/g, encodeURIComponent) });
			// a name that somebody has chosen stays, because the image in the page may refer to it
			if (!editor.areas.length && (/^imgmap\d+$/.test(editor.name) || editor.name === this.#mapName)) {
				editor.name = this.#mapName = mapName(opened.file.name) || editor.name;
			}
			if (isNew) {
				editor.preview = false;
				editor.tool = editor.areas.length ? 'select' : 'rect';
			}
		});
		// the button that was pressed may be gone, and the keys are for drawing now
		if (isNew) { panel.element.focus({ preventScroll: true }); }
	}

	/** Focuses the editor as a whole, where its keys work. @param {FocusOptions} [options] */
	focus(options) { this.#panel?.element.focus(options); }

	/**
	 *	Opens an image as if the user had chosen it, with the question whether to keep the areas if
	 *	there are any. For buttons of the page, or files that are pasted or dropped elsewhere in it.
	 *	The element has to be in the page; `openable` is not needed.
	 *	@param {File} file
	 */
	openImage(file) { this.#panel?.ask(file); }

	/** The same question for an image that the page opens in another way. @internal @param {(keep: boolean) => void} run @param {boolean} [canKeep] */
	askToReplace(run, canKeep) { this.#panel?.askToReplace(run, canKeep); }

	/** Whether the user has written a map that waits for its image. @internal */
	get isWaiting() { return this.#panel?.isWaiting() ?? false; }

	/** The image that the user has opened, eg. to upload it; null as long as it is that of `src`. */
	get file() { return this.#shown?.file ?? null; }

	/** From outside: no event, and nothing to undo. @param {{ value?: string, alt?: string }} what */
	#show({ value, alt }) {
		const { editor } = this;
		if (!editor) { return; }
		this.#silently(() => {
			if (value !== undefined && !editor.setMapHTML(value)) { editor.clear(); }
			if (alt !== undefined) { editor.updatePicture({ alt }); }
		});
	}

	/** Changes the map without an event, and with nothing to undo. @param {() => void} change */
	#silently(change) {
		this.#quiet = true;
		try {
			change();
			this.editor?.clearHistory();
		}
		finally { this.#quiet = false; }
		this.#internals?.setFormValue(this.value);
	}

	/** @param {'value' | 'alt'} name @param {string} text */
	#set(name, text) {
		// from a framework that passes back what it got
		if (text === this[name]) { return; }
		if (this.editor?.imageSize) { this.#show({ [name]: text }); return; }
		this.#pending[name] = text;
		if (name === 'value') { this.#internals?.setFormValue(text); }
	}

	/** @internal @param {string} name @param {string | null} _ @param {string | null} text */
	attributeChangedCallback(name, _, text) {
		if (name === 'openable') { this.#panel?.update({ openable: this.openable }); }
		else if (name !== 'value' && name !== 'alt') {
			if (name === 'src') { this.#wanted = null; }
			this.#load();
		}
		else if (!this.#changed[name]) { this.#set(name, text ?? ''); }
	}

	/** @internal */
	formResetCallback() {
		this.#changed = { value: false, alt: false };
		this.#set('value', this.getAttribute('value') ?? '');
		this.#set('alt', this.getAttribute('alt') ?? '');
		// the map is again the one for this image
		if (this.#wanted && this.src) {
			this.#wanted = null;
			this.#load();
		}
	}

	get value() {
		const { editor } = this;
		if (!editor?.imageSize) { return this.#pending.value; }
		return editor.areas.length ? editor.getMapHTML() : '';
	}

	set value(value) {
		this.#changed.value = true;
		this.#set('value', String(value ?? ''));
	}

	get alt() { return this.editor?.imageSize ? this.editor.picture.alt : this.#pending.alt; }

	set alt(alt) {
		this.#changed.alt = true;
		this.#set('alt', String(alt ?? ''));
	}

	/** Translations; what is left out stays English. Setting them later builds the interface anew, with a new `editor`. */
	get strings() { return this.#strings ?? {}; }

	set strings(strings) {
		this.#strings = strings;
		if (!this.#panel || !this.shadowRoot) { return; }
		this.#pending = { value: this.value, alt: this.alt };
		this.#panel.release();
		this.#panel.editor.destroy();
		this.#panel.element.remove();
		this.#build(this.shadowRoot);
	}

	get src() { return this.getAttribute('src') ?? ''; }
	set src(src) { this.setAttribute('src', src); }

	get openable() { return this.hasAttribute('openable'); }
	set openable(openable) { this.toggleAttribute('openable', Boolean(openable)); }

	get name() { return this.getAttribute('name') ?? ''; }
	set name(name) { this.setAttribute('name', name); }

	get width() { return Number(this.getAttribute('width')) || 0; }
	set width(width) { this.setAttribute('width', String(width)); }

	get height() { return Number(this.getAttribute('height')) || 0; }
	set height(height) { this.setAttribute('height', String(height)); }

	get form() { return this.#internals?.form ?? null; }
}

/** Defines the tag. If two versions are loaded, the first one wins. */
export function define() {
	const { customElements } = globalThis;
	if (customElements && !customElements.get('imgmap-editor')) { customElements.define('imgmap-editor', ImgmapEditorElement); }
}
