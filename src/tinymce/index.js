/**
 *	Image maps in TinyMCE 6 to 8 and HugeRTE: a button and a menu item, both named `imgmap`, that open
 *	`<imgmap-editor>` in a dialog for the selected image.
 *
 *	  tinymce.PluginManager.add('imgmap', imgmap);
 *	  tinymce.init({ plugins: 'imgmap', toolbar: 'imgmap', ... });
 */
import { ImgmapEditorElement } from '../ui/index.js';
import de from '../ui/lang/de.js';

/** "Save" and "Cancel" are translated by TinyMCE. @type {Record<string, { title: string, edit: string }>} */
const TEXTS = {
	en: { title: 'Image map', edit: 'Edit image map' },
	de: { title: 'Imagemap', edit: 'Imagemap bearbeiten' }
};
const ICON = '<svg width="24" height="24"><path fill-rule="evenodd" d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6c0-1.1.9-2 2-2Zm0 1.5a.5.5 0 0 0-.5.5v12c0 .3.2.5.5.5h14a.5.5 0 0 0 .5-.5V6a.5.5 0 0 0-.5-.5H5ZM7 8h5v5H7V8Zm1.5 1.5v2h2v-2h-2ZM15.5 10l3 6.5h-6l3-6.5Z"/></svg>';

/**
 *	While editing, `usemap` has this name. Otherwise a click on an area would not reach the image, so
 *	that it could not be selected there.
 */
const USEMAP = 'data-mce-usemap';

/** What the plugin writes, and a restricted schema may not allow. */
const NEEDED = [['img', 'usemap'], ['map', 'name'], ['area', 'shape'], ['area', 'coords'], ['area', 'href']];

/** @param {string | null} text  In pixels; anything else has no fixed size, which a map would need. */
const pixels = (text) => Number(/^\s*(\d+(?:\.\d+)?)(?:px)?\s*$/.exec(text ?? '')?.[1] ?? 0);

/**
 *	The plugin, for `PluginManager.add()`. It can also be called in `setup`.
 *	@param {any} instance  The editor of TinyMCE.
 *	@returns {{ getMetadata: () => { name: string, url: string } }}
 */
export function imgmap(instance) {
	const editor = /** @type {import('tinymce').Editor} */ (instance), { registry } = editor.ui;
	const language = String(editor.options.get('language') ?? '').split(/[-_]/)[0].toLowerCase();
	const texts = TEXTS[language] ?? TEXTS.en;

	editor.on('PreInit', () => {
		editor.parser.addAttributeFilter('usemap', (nodes) => rename(nodes, 'usemap', USEMAP));
		editor.serializer.addAttributeFilter(USEMAP, (nodes) => rename(nodes, USEMAP, 'usemap'));
		if (!isAllowed()) { console.warn('imgmap: valid_elements or invalid_elements of TinyMCE do not allow image maps, so they cannot be edited.'); }
	});

	/** @param {import('tinymce').AstNode[]} nodes @param {string} from @param {string} to */
	function rename(nodes, from, to) {
		for (const node of nodes) {
			if (node.name !== 'img') { continue; }
			node.attr(to, node.attr(from) ?? null);
			node.attr(from, null);
		}
	}

	const isAllowed = () => NEEDED.every(([element, attribute]) => editor.schema.isValid(element, attribute));

	/** The selected image, if it can have a map. */
	function getImage() {
		const node = editor.selection.getNode(), figure = editor.dom.getParent(node, 'figure.image');
		const image = /** @type {HTMLImageElement | null} */ (figure ? figure.querySelector('img') : node.nodeName === 'IMG' ? node : null);
		// placeholders of videos and the like are images, too. The figure itself is never editable
		return image && !image.hasAttribute('data-mce-object') && !image.hasAttribute('data-mce-placeholder')
			&& !editor.mode.isReadOnly() && (figure ?? image).parentElement?.isContentEditable && isAllowed() ? image : null;
	}

	/** @param {Element} image */
	const mapNameOf = (image) => image.getAttribute(USEMAP)?.replace(/^[^#]*#/, '') ?? '';
	/** @param {Element} image */
	const addressOf = (image) => image.getAttribute('data-mce-src') ?? image.getAttribute('src') ?? '';
	/** @param {string} name */
	const findMaps = (name) => name ? /** @type {HTMLMapElement[]} */ (editor.dom.select('map')).filter((map) => map.name === name) : [];

	/** The map that nobody but this image uses. After copying there may be one for each, all with the same name. @param {HTMLImageElement} image */
	function findOwnMap(image) {
		const name = mapNameOf(image), maps = findMaps(name);
		const images = editor.dom.select(`img[${USEMAP}]`).filter((other) => mapNameOf(other) === name);
		return maps.length >= images.length ? maps[images.indexOf(image)] : undefined;
	}

	/**
	 *	@param {HTMLImageElement} image
	 *	@param {string} value  The markup of the map, or empty for none.
	 *	@param {{ src: string, alt: string }} picture
	 */
	function save(image, value, { src, alt }) {
		editor.undoManager.transact(() => {
			if (src && src !== addressOf(image)) { editor.dom.setAttrib(image, 'src', src); }
			if (alt !== (image.getAttribute('alt') ?? '')) { editor.dom.setAttrib(image, 'alt', alt); }
			const old = findOwnMap(image);
			// the parser of TinyMCE applies its rules, eg. against scripts in links
			const { html } = /** @type {import('tinymce').TinyMCE} */ (editor.editorManager);
			const clean = value && html.Serializer({}, editor.schema).serialize(editor.parser.parse(value, { context: 'body', insert: true }));
			const holder = editor.dom.create('div', {}, clean);
			const map = holder.querySelector('map');
			if (!map) {
				old?.remove();
				editor.dom.setAttrib(image, USEMAP, null);
				return;
			}
			const wanted = map.name, isTaken = (/** @type {string} */ name) => findMaps(name).some((other) => other !== old);
			let name = wanted;
			for (let n = 2; isTaken(name); n++) { name = `${wanted}-${n}`; }
			map.name = name;
			if (map.id) { map.id = name; }
			if (old) { old.replaceWith(map); }
			else { editor.dom.insertAfter(map, image.closest('a') ?? image); }
			editor.dom.setAttrib(image, USEMAP, `#${name}`);
		});
	}

	function open() {
		const image = getImage();
		if (!image) { return; }
		const [map] = findMaps(mapNameOf(image));
		const element = /** @type {ImgmapEditorElement} */ (document.createElement('imgmap-editor'));
		element.strings = ImgmapEditorElement.translations[language] ?? (language === 'de' ? de : {});
		element.setAttribute('theme', /dark/.test(String(editor.options.get('skin'))) ? 'dark' : 'light');
		// inline, because the skin has rules for all elements in the dialog. That is at most 650 pixels
		// high, with its title and buttons
		element.style.cssText = 'display: block; width: 100%; height: min(524px, 100vh - 190px); min-height: 320px';
		element.width = pixels(image.getAttribute('width')) || pixels(image.style.width);
		element.height = pixels(image.getAttribute('height')) || pixels(image.style.height);
		element.src = image.src;
		element.alt = image.getAttribute('alt') ?? '';
		// as in the source, without what TinyMCE adds while editing
		element.value = map ? editor.serializer.serialize(map, { no_events: true }) : '';
		let isChanged = false;
		element.addEventListener('change', () => { isChanged = true; });
		element.addEventListener('load', () => {
			// as in the source; the whole address was only for loading it
			element.editor?.updatePicture({ src: addressOf(image) });
			element.editor?.clearHistory();
			isChanged = false;
		});
		editor.windowManager.open({
			title: texts.title,
			size: 'large',
			body: { type: 'panel', items: [{
				type: 'customeditor',
				name: 'map',
				tag: 'div',
				init: async (container) => {
					container.style.cssText = 'flex: 1; min-width: 0';
					container.append(...withKeys(element));
					return { setValue() {}, getValue: () => element.value, destroy: () => element.editor?.destroy() };
				}
			}] },
			buttons: [
				{ type: 'cancel', name: 'cancel', text: 'Cancel' },
				{ type: 'submit', name: 'save', text: 'Save', primary: true }
			],
			onSubmit(dialog) {
				// else TinyMCE could write the same map in another way, which would be a step to undo
				if (isChanged && element.editor) { save(image, element.value, element.editor.picture); }
				dialog.close();
			},
			onClose() {
				editor.focus();
				if (editor.getBody().contains(image)) { editor.selection.select(image.closest('figure.image') ?? image); }
				editor.nodeChanged();
			}
		});
	}

	/**
	 *	The dialog moves the focus itself with Tab, and only knows its own fields. It gets the tag as one
	 *	of them; inside the browser does it, until it comes to one of the empty elements around the tag.
	 *	@param {ImgmapEditorElement} element
	 */
	function withKeys(element) {
		element.setAttribute('data-alloy-tabstop', 'true');
		element.addEventListener('keydown', (event) => { if (event.key === 'Tab') { event.stopPropagation(); } });
		// it is pressed often while drawing, and one time too many would lose everything
		element.addEventListener('keyup', (event) => { if (event.key === 'Escape') { event.stopPropagation(); } });
		return ['.tox-dialog__header button', element, '.tox-dialog__footer button'].map((next) => {
			if (typeof next !== 'string') { return next; }
			const end = document.createElement('span');
			end.tabIndex = 0;
			end.addEventListener('focus', () => {
				/** @type {HTMLElement | null | undefined} */ (end.closest('.tox-dialog')?.querySelector(next))?.focus();
			});
			return end;
		});
	}

	/** Keeps a button or menu item in step with the selection. @param {{ setEnabled: (state: boolean) => void, setActive: (state: boolean) => void }} item */
	function onSetup(item) {
		const update = () => {
			const image = getImage();
			item.setEnabled(image !== null);
			item.setActive(image !== null && findMaps(mapNameOf(image)).length > 0);
		};
		// the selection is not there yet when the toolbar is made
		if (editor.initialized) { update(); }
		else { item.setEnabled(false); }
		editor.on('init NodeChange SwitchMode', update);
		return () => { editor.off('init NodeChange SwitchMode', update); };
	}

	registry.addIcon('imgmap', ICON);
	registry.addToggleButton('imgmap', { icon: 'imgmap', tooltip: texts.edit, onAction: open, onSetup });
	registry.addToggleMenuItem('imgmap', { icon: 'imgmap', text: `${texts.title}...`, onAction: open, onSetup });
	registry.addContextMenu('imgmap', { update: () => getImage() ? 'imgmap' : '' });
	editor.addCommand('imgmap', open);
	return { getMetadata: () => ({ name: 'Image map', url: 'https://github.com/maschek/imgmap' }) };
}
