/**
 *	The user interface as a custom element that behaves like a form control:
 *
 *	  <imgmap-editor name="map" src="photo.jpg" value="&lt;map name=...>"></imgmap-editor>
 */
import en from './lang/en.js';
import { createPanel } from './panel.js';
import { css } from './style.js';

/** @typedef {typeof en} Strings */

/** One for all elements, made when the first one appears. @type {CSSStyleSheet | undefined} */
let sheet;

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
 *
 *	Without `strings` the texts are in the language of the page, if it is in `translations`.
 *
 *	Slot `actions`: more buttons for the toolbar.
 *	Events: `change`: a change of the map or the description is complete, but not one by setting a
 *	property or attribute; `load` and `error`: of the image.
 */
export class ImgmapEditorElement extends Base {
	static formAssociated = true;
	static observedAttributes = ['src', 'width', 'height', 'value', 'alt'];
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
	/** While something is set from outside, which is no `change`. */
	#quiet = false;

	/** The editor of `@maschek/imgmap/core`, for everything else. Null until the element is in the page. */
	get editor() { return this.#panel?.editor ?? null; }

	/** @internal */
	connectedCallback() {
		if (this.#panel) { return; }// was only moved
		// properties set before the element was defined hide the accessors
		for (const name of ['strings', 'src', 'width', 'height', 'alt', 'value', 'name']) {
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

	/** @param {ShadowRoot} root */
	#build(root) {
		const language = /** @type {HTMLElement | null} */ (this.closest('[lang]'))?.lang.split('-')[0].toLowerCase() ?? '';
		const strings = { ...en, ...this.#strings ?? ImgmapEditorElement.translations[language] };
		this.#panel = createPanel(root, strings);
		const { editor } = this.#panel;
		editor.addEventListener('change', () => {
			if (this.#quiet) { return; }
			this.#changed = { value: true, alt: true };
			this.#internals?.setFormValue(this.value);
			this.dispatchEvent(new Event('change', { bubbles: true }));
		});
		let isFirst = true;
		editor.addEventListener('load', () => {
			if (isFirst) {
				isFirst = false;
				this.#show(this.#pending);
				editor.tool = editor.areas.length ? 'select' : 'rect';
			}
			this.dispatchEvent(new Event('load'));
		});
		this.#load();
	}

	async #load() {
		const { editor, src, width, height } = this, panel = this.#panel;
		if (!editor || !src) { return; }
		try { await editor.loadImage(src, { width, height, keep: true }); }
		catch (error) {
			if (panel !== this.#panel || /** @type {Error} */ (error).name === 'AbortError') { return; }
			panel?.showError();
			this.dispatchEvent(new Event('error'));
		}
	}

	/** From outside: no event, and nothing to undo. @param {{ value?: string, alt?: string }} what */
	#show({ value, alt }) {
		const { editor } = this;
		if (!editor) { return; }
		this.#quiet = true;
		try {
			if (value !== undefined && !editor.setMapHTML(value)) { editor.clear(); }
			if (alt !== undefined) { editor.updatePicture({ alt }); }
			editor.clearHistory();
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
		if (name !== 'value' && name !== 'alt') { this.#load(); }
		else if (!this.#changed[name]) { this.#set(name, text ?? ''); }
	}

	/** @internal */
	formResetCallback() {
		this.#changed = { value: false, alt: false };
		this.#set('value', this.getAttribute('value') ?? '');
		this.#set('alt', this.getAttribute('alt') ?? '');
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
		this.#panel.editor.destroy();
		this.#panel.element.remove();
		this.#build(this.shadowRoot);
	}

	get src() { return this.getAttribute('src') ?? ''; }
	set src(src) { this.setAttribute('src', src); }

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
