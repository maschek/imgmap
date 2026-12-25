/**
 *	Image maps in CKEditor 5: a button named `imageMap`, for the toolbar, the toolbar of images and the
 *	menu bar, that opens `<imgmap-editor>` in a dialog for the selected image.
 *
 *	The map is one attribute of the image in the model, so undo, copying and deleting need nothing
 *	more. The elements are only in the data, not in the view for editing, where a click on an area
 *	would not reach the image.
 */
import { ButtonView, Command, Dialog, ImageUtils, MenuBarMenuListItemButtonView, Plugin, View } from 'ckeditor5';
import { formatMap, parseMap } from '../core/index.js';
import { createTag, ICON, pixels, textsFor, withKeys } from '../ui/host.js';

/** @typedef {import('ckeditor5').ModelElement} ModelElement */
/** @typedef {import('ckeditor5').ViewElement} ViewElement */
/** @typedef {import('ckeditor5').ViewNode} ViewNode */

const IMAGES = ['imageBlock', 'imageInline'];

/** Browsers ignore these characters in the scheme, too. */
// eslint-disable-next-line no-control-regex
const isScript = (/** @type {string} */ url) => /^(javascript|vbscript|data):/i.test(url.replace(/[\u0000-\u0020]/g, ''));

/** @param {[string, string][]} attributes @returns {Record<string, string>} without what runs scripts, like CKEditor does in links */
const safe = (attributes) => Object.fromEntries(attributes.filter(([name, value]) => !/^on/i.test(name) && !(name.toLowerCase() === 'href' && isScript(value))));

/** @param {string} markup */
function parseSafely(markup) {
	const map = parseMap(markup);
	return map && {
		...map,
		attributes: safe(Object.entries(map.attributes)),
		areas: map.areas.map((area) => ({ ...area, attributes: safe(Object.entries(area.attributes)) }))
	};
}

/** The name of the map in some markup. @param {unknown} markup */
const nameOf = (markup) => typeof markup === 'string' ? parseMap(markup)?.name ?? '' : '';

/** @param {ViewNode} node @returns {node is ViewElement} */
const isElement = (node) => node.is('element');

/** @param {Iterable<ViewNode>} nodes @param {string} name @returns {ViewElement | null} the first one, like browsers */
function findMap(nodes, name) {
	for (const node of nodes) {
		if (!isElement(node)) { continue; }
		if (node.name === 'map' && (node.getAttribute('name') || node.getAttribute('id')) === name) { return node; }
		const found = findMap(node.getChildren(), name);
		if (found) { return found; }
	}
	return null;
}

/** The areas in a map, however deep. @param {ViewElement} element @returns {ViewElement[]} */
const areasIn = (element) => [...element.getChildren()].filter(isElement).flatMap((child) => child.name === 'area' ? [child] : areasIn(child));

/** @param {ViewElement} element */
const attributesOf = (element) => /** @type {[string, string][]} */ ([...element.getAttributes()]);

/** The markup of the map that an image refers to. Without areas if there is no such map: it may be elsewhere in the page. @param {ViewElement} image */
function readMap(image) {
	const name = image.getAttribute('usemap')?.replace(/^[^#]*#/, '');
	if (!name) { return null; }
	const root = image.root, map = findMap(/** @type {ViewElement} */ (root).getChildren?.() ?? [], name);
	const holder = document.implementation.createHTMLDocument('').createElement('map');
	holder.setAttribute('name', name);
	if (map) {
		for (const [key, value] of attributesOf(map)) { holder.setAttribute(key, value); }
		for (const area of areasIn(map)) {
			const copy = holder.ownerDocument.createElement('area');
			for (const [key, value] of attributesOf(area)) { copy.setAttribute(key, value); }
			holder.append(copy);
		}
	}
	const parsed = parseSafely(holder.outerHTML);
	return parsed && formatMap(parsed);
}

/** `value` is the markup of the map of the selected image, or null. */
export class ImageMapCommand extends Command {
	/** The selected image. @type {ModelElement | null} */
	image = null;

	/** @override */
	refresh() {
		const { editor } = this, { selection } = editor.model.document;
		this.image = editor.plugins.get(ImageUtils).getClosestSelectedImageElement(selection);
		// without an address it is still being uploaded
		this.isEnabled = Boolean(this.image?.getAttribute('src')) && editor.model.schema.checkAttribute(/** @type {ModelElement} */ (this.image), 'imageMap');
		this.value = /** @type {string | undefined} */ (this.image?.getAttribute('imageMap')) ?? null;
	}

	/**
	 *	Gives the selected image a map, or takes it away. If another image has one with this name, eg.
	 *	because it was copied, the new one gets another name.
	 *	@override
	 *	@param {{ value?: string | null }} [options]  The markup of the map.
	 */
	execute({ value } = {}) {
		const { model } = this.editor, { image } = this, map = value ? parseSafely(value) : null;
		if (!image) { return; }
		model.change((writer) => {
			if (!map?.areas.length) { writer.removeAttribute('imageMap', image); return; }
			const taken = new Set();
			for (const root of model.document.getRoots()) {
				for (const { item } of model.createRangeIn(root)) {
					if (item !== image && item.is('element') && item.hasAttribute('imageMap')) { taken.add(nameOf(item.getAttribute('imageMap'))); }
				}
			}
			const wanted = map.name || 'map';
			let name = wanted;
			for (let n = 2; taken.has(name); n++) { name = `${wanted}-${n}`; }
			if (map.attributes.id) { map.attributes.id = name; }
			writer.setAttribute('imageMap', formatMap({ ...map, name }), image);
		});
	}
}

export class ImageMap extends Plugin {
	static get pluginName() { return /** @type {const} */ ('ImageMap'); }
	static get requires() { return /** @type {const} */ ([ImageUtils, Dialog]); }

	init() {
		const { editor } = this, { locale } = editor, { componentFactory } = editor.ui;
		const command = new ImageMapCommand(editor), texts = textsFor(locale.uiLanguage);
		editor.commands.add('imageMap', command);
		/** @template {ButtonView} B @param {B} button @param {string} label */
		const prepare = (button, label) => {
			button.set({ label, icon: ICON, isToggleable: true });
			button.bind('isEnabled').to(command, 'isEnabled');
			button.bind('isOn').to(command, 'value', (value) => /<area/.test(String(value)));
			button.on('execute', () => this.open());
			return button;
		};
		componentFactory.add('imageMap', () => {
			const button = prepare(new ButtonView(locale), texts.edit);
			button.tooltip = true;
			return button;
		});
		componentFactory.add('menuBar:imageMap', () => {
			const button = prepare(new MenuBarMenuListItemButtonView(locale), texts.title);
			button.role = 'menuitemcheckbox';
			return button;
		});
		// if there is one, unless the page removes it from there
		editor.ui.extendMenuBar({ group: { groupId: 'imageMap', items: ['menuBar:imageMap'] }, position: 'end:insert' });
	}

	/** When the plugins for images have registered them. */
	afterInit() {
		const { editor } = this, { conversion, model } = editor, utils = editor.plugins.get(ImageUtils);
		for (const image of IMAGES) {
			if (model.schema.isRegistered(image)) { model.schema.extend(image, { allowAttributes: 'imageMap' }); }
		}

		conversion.for('upcast').attributeToAttribute({
			view: { name: 'img', key: 'usemap' },
			model: { key: 'imageMap', value: readMap }
		});
		// the areas are in the attribute already. A map can have other content, too, even the image
		conversion.for('upcast').add((dispatcher) => dispatcher.on('element:map', (_, data, { consumable, convertChildren }) => {
			const map = /** @type {ViewElement} */ (data.viewItem);
			if (!consumable.consume(map, { name: true })) { return; }
			const hasMore = [...map.getChildren()].some((child) => isElement(child) ? child.name !== 'area' : child.is('$text') && /\S/.test(child.data));
			for (const area of areasIn(map)) { consumable.consume(area, { name: true }); }
			if (hasMore) { Object.assign(data, convertChildren(map, data.modelCursor)); }
			else { data.modelRange = model.createRange(data.modelCursor); }
		}, { priority: 'highest' }));

		conversion.for('dataDowncast').add((dispatcher) => {
			for (const type of IMAGES) {
				dispatcher.on(`attribute:imageMap:${type}`, (event, data, { consumable, mapper, writer }) => {
					const map = parseMap(String(data.attributeNewValue ?? '')), view = mapper.toViewElement(data.item);
					const image = view && utils.findViewImgElement(view);
					if (!map || !image || !consumable.consume(data.item, event.name)) { return; }
					writer.setAttribute('usemap', `#${map.name}`, image);
					if (!map.areas.length) { return; }
					// not inside of the link around the image
					let place = /** @type {ViewElement} */ (image);
					while (place.parent?.is('element') && ['a', 'picture'].includes(place.parent.name)) { place = place.parent; }
					writer.insert(writer.createPositionAfter(place), writer.createContainerElement('map', { name: map.name, ...map.attributes },
						map.areas.map(({ shape, coords, attributes }) => writer.createEmptyElement('area', { shape, ...(coords.length ? { coords: coords.join() } : {}), ...attributes }))));
				}, { priority: 'lowest' });
			}
		});
	}

	/** Opens the dialog for the selected image. */
	open() {
		const { editor } = this, { editing, locale: { t, uiLanguage } } = editor;
		const dialog = editor.plugins.get(Dialog), command = /** @type {ImageMapCommand} */ (editor.commands.get('imageMap')), { image } = command;
		const view = image && editing.mapper.toViewElement(image), viewImage = view && editor.plugins.get(ImageUtils).findViewImgElement(view);
		const shown = viewImage && /** @type {HTMLImageElement | undefined} */ (editing.view.domConverter.mapViewToDom(viewImage));
		if (!image || !shown || !command.isEnabled) { return; }

		/** @param {string} name */
		const read = (name) => String(image.getAttribute(name) ?? '');
		const [width, height] = this.#sizeOf(image);
		const { element, getResult } = createTag({ src: shown.src, address: read('src'), alt: read('alt'), value: read('imageMap'), width, height }, uiLanguage);
		// the dialog is as wide as its content, and at most 90% of the window high
		element.style.cssText = 'width: min(1160px, 100vw - 40px); height: min(620px, 90vh - 120px)';
		/** @param {string} part */
		const buttonIn = (part) => /** @type {HTMLElement | null | undefined} */ (element.closest('.ck-dialog')?.querySelector(`${part} button`));

		const content = new View(editor.locale);
		// not for the styles that CKEditor has for its own fields
		content.setTemplate({ tag: 'div', attributes: { class: ['ck-reset_all-excluded'] } });
		// one of the fields that the dialog focuses
		Object.assign(content, { focus: () => element.focus() });

		const save = () => {
			const result = getResult();
			dialog.hide();
			// somebody else may have deleted it meanwhile
			if (!result || image.root.rootName === '$graveyard' || !image.root.is('rootElement')) { return; }
			editor.model.change((writer) => {
				writer.setSelection(image, 'on');
				command.refresh();
				if (result.alt !== read('alt')) { writer.setAttribute('alt', result.alt, image); }
				if (result.src && result.src !== read('src')) {
					writer.setAttribute('src', result.src, image);
					// other versions of the old image
					for (const name of ['srcset', 'sources']) { writer.removeAttribute(name, image); }
				}
				command.execute({ value: result.value });
			});
		};
		dialog.show({
			id: 'imageMap',
			title: textsFor(uiLanguage).title,
			isModal: true,
			content,
			actionButtons: [
				{ label: t('Cancel'), withText: true, onExecute: () => dialog.hide() },
				{ label: t('Save'), withText: true, class: 'ck-button-action', onExecute: save }
			],
			onShow: () => {
				content.element?.append(...withKeys(element, () => buttonIn('.ck-form__header'), () => buttonIn('.ck-dialog__actions')));
				element.focus();
			},
			onHide: () => {
				element.editor?.destroy();
				editing.view.focus();
			}
		});
	}

	/** Its size in the page, 0 for that of the file. @param {ModelElement} image */
	#sizeOf(image) {
		const [width, height, resizedWidth, resizedHeight] = ['width', 'height', 'resizedWidth', 'resizedHeight']
			.map((name) => pixels(String(image.getAttribute(name) ?? '')));
		if (!resizedWidth && !resizedHeight) { return [width, height]; }
		const ratio = width && height ? width / height : 0;
		return [resizedWidth || Math.round(resizedHeight * ratio), resizedHeight || (ratio ? Math.round(resizedWidth / ratio) : 0)];
	}
}
