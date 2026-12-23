/**
 *	The user interface around the core: tools, image, and a side with the areas and the code.
 *
 *	It only calls the public methods of the core, and shows what it reads from there in render(),
 *	whatever has changed. All that it remembers itself is which tab is open.
 */
import { boundsOf, ImageMapEditor } from '../core/index.js';
import { createAreas, duplicate, findIssue } from './areas.js';
import { createCode } from './code.js';
import { button, fill, h, icon } from './dom.js';
import { play } from './motion.js';
import { createOpener } from './open.js';
import { createScene } from './scene.js';
import { Viewport } from './viewport.js';

/** @typedef {typeof import('./lang/en.js').default} Strings */
/** @typedef {ImageMapEditor['tool']} Tool */

/** With their keys. @type {[Tool, string][]} */
const TOOLS = [['select', 'V'], ['rect', 'R'], ['circle', 'C'], ['poly', 'P']];

/** Fields for text, where keys belong to the text. */
const TEXT = 'textarea, select, input:not([type=radio], [type=checkbox])';

/** One of several, that look like buttons. @param {string} name @param {string} value @param {string} label @param {(Node | string)[]} content @param {string} title */
function choice(name, value, label, content, title) {
	const input = h('input', { type: 'radio', name, value, 'aria-label': label });
	return { input, element: h('label', { class: 'choice', title }, input, h('span', { class: 'button' }, ...content)) };
}

/**
 *	@param {ShadowRoot} root  It is put in there.
 *	@param {Strings} t
 *	@param {(file: File, keep: boolean) => void} openFile  Shows it, and keeps the areas or not.
 */
export function createPanel(root, t, openFile) {
	const frame = h('div', { class: 'frame' }), stage = h('div', { class: 'stage' }, frame);
	// it can have the focus, so that the keys still work after a click on something that cannot
	const layout = h('div', { class: 'layout' }), element = h('div', { class: 'ui', tabindex: -1, role: 'group', 'aria-label': t.editor }, layout);
	// before the core starts, because it adds its styles to where its container is then
	layout.append(stage);
	root.append(element);
	const editor = new ImageMapEditor(frame, {
		label: ({ id }) => String(editor.areas.findIndex((area) => area.id === id) + 1),
		strings: { editor: t.canvas, area: t.area, rect: t.rect, circle: t.circle, poly: t.poly, place: t.place }
	});
	const viewport = new Viewport(editor, stage, frame);

	// --- opening images ---
	/** What the page says: whether the user may open images, and whether one is on its way. */
	const state = { openable: false, loading: false };
	/** Whether the ways to start are shown again, to open another image. */
	let isChoosing = false;
	const opener = createOpener(element, t, {
		isAllowed: () => state.openable, hasAreas: () => editor.areas.length > 0,
		isText: (event) => /** @type {Element} */ (event.composedPath()[0]).matches?.(TEXT) ?? false, open: openFile,
		openMap: async (file) => {
			isChoosing = false;
			openTab('code');
			code.importText(await file.text());
		}
	});
	const openButton = button('open', t.openImage, chooseAnother), start = h('button', { type: 'button', class: 'primary' }, icon('open'), t.openImage);
	const scene = createScene();
	for (const each of [start, scene]) { each.addEventListener('click', opener.choose); }
	const haveMap = h('button', { type: 'button', class: 'link' }, t.haveMap);
	haveMap.addEventListener('click', () => { openTab('code'); code.focus(); });
	const more = h('slot', { name: 'start' }), emptyTitle = h('h2'), stay = button('close', t.cancel, stopChoosing, 'Esc');
	stay.classList.add('stay');
	const empty = h('div', { class: 'empty' }, h('div', { class: 'welcome' }, scene, h('div', { class: 'ways' },
		emptyTitle, h('p', {}, t.emptyText), h('div', { class: 'starts' }, start, more), haveMap)), stay);

	/** Without other ways than a file there is nothing to choose from. */
	function chooseAnother() {
		message.textContent = '';
		if (!more.assignedElements().length) { opener.choose(); return; }
		if (isChoosing) { stopChoosing(); return; }
		isChoosing = true;
		render();
		start.focus();
	}
	function stopChoosing() {
		returnToImage();
		openButton.focus();
	}
	/** Whatever is done with the map has to be seen, and what was said about a file is over. */
	function returnToImage() {
		message.textContent = '';
		if (!isChoosing) { return; }
		isChoosing = false;
		render();
	}

	// --- toolbar ---
	const tools = TOOLS.map(([tool, key]) => {
		const { input, element } = choice('tool', tool, t[tool], [icon(tool), h('span', { class: 'text' }, t[tool])], `${t[tool]} (${key})`);
		input.addEventListener('change', () => { editor.tool = tool; });
		return { tool, input, element };
	});
	const undo = button('undo', t.undo, () => editor.undo(), 'Ctrl+Z'), redo = button('redo', t.redo, () => editor.redo(), 'Ctrl+Shift+Z');
	// in the toolbar and not on the image, where a click that is meant for a corner could hit them
	const finish = button('check', t.finish, () => editor.finish(), 'Enter');
	const drawing = h('div', { class: 'group drawing' }, finish, button('close', t.cancel, () => { editor.cancel(); editor.focus(); }, 'Esc'));
	const modes = [false, true].map((preview) => {
		const label = preview ? t.test : t.edit, { input, element } = choice('mode', String(preview), label, [icon(preview ? 'test' : 'edit'), h('span', { class: 'text' }, label)], preview ? `${label} (T)` : label);
		input.addEventListener('change', () => { editor.preview = preview; });
		return { preview, input, element };
	});
	const history = h('div', { class: 'group' }, undo, redo);
	const toolGroup = h('div', { class: 'group tools', role: 'radiogroup', 'aria-label': t.tools }, ...tools.map(({ element }) => element));
	const modeGroup = h('div', { class: 'group modes', role: 'radiogroup', 'aria-label': t.mode }, ...modes.map(({ element }) => element));
	const bar = h('div', { class: 'bar' }, h('slot', { name: 'title' }), openButton, history, toolGroup, drawing, h('span', { class: 'space' }),
		modeGroup, h('slot', { name: 'actions' }));

	// --- image ---
	const hint = h('p', { class: 'hint' }), message = h('p', { class: 'message', role: 'alert' });
	const percent = h('button', { type: 'button', class: 'button percent' });
	percent.addEventListener('click', () => viewport.toggleFit());
	const size = h('span', { class: 'size' }), position = h('span', { class: 'position' });
	/** Where the mouse is in the image, in the pixels of the coordinates. @param {PointerEvent} [event] */
	function showPosition(event) {
		const { imageSize } = editor, point = event && event.pointerType !== 'touch' && imageSize ? viewport.toImage(event.clientX, event.clientY) : null;
		const isInside = point && imageSize && point.x >= 0 && point.y >= 0 && point.x <= imageSize.width && point.y <= imageSize.height;
		position.replaceChildren(...['x', 'y'].map((axis) => h('span', {}, `${axis.toUpperCase()} ${isInside ? Math.round(point[/** @type {'x' | 'y'} */ (axis)]) : '–'}`)));
	}
	showPosition();
	// not through render(), which would be too much for every move; before the core, which stops some
	stage.addEventListener('pointermove', showPosition, { capture: true });
	stage.addEventListener('pointerleave', () => showPosition());
	const zoomOut = button('minus', t.zoomOut, () => viewport.step(-1), '-'), zoomIn = button('plus', t.zoomIn, () => viewport.step(1), '+');
	const zoom = h('div', { class: 'group zoom', role: 'group', 'aria-label': t.zoom }, h('span', { class: 'measures' }, size, position),
		zoomOut, percent, zoomIn);
	// after a click with the mouse the keys are for the image, eg. Space and Enter; with the keyboard the focus stays
	let isPressed = false;
	for (const group of [history, toolGroup, modeGroup, zoom]) {
		group.addEventListener('pointerdown', () => { isPressed = true; });
		group.addEventListener('keydown', () => { isPressed = false; });
		group.addEventListener('click', () => {
			if (group !== zoom) { returnToImage(); }
			if (isPressed && editor.imageSize) { editor.focus(); }
			isPressed = false;
		});
	}
	const view = h('div', { class: 'view' }, stage, empty, hint, zoom, message, h('div', { class: 'drop' }, icon('open'), t.drop));
	/** Where the area goes that was clicked in the preview. */
	let followed = '';
	/** The area under the mouse in the preview. @type {number | null} */
	let hovered = null;
	stage.addEventListener('pointerover', ({ target, pointerType }) => {
		const id = pointerType === 'touch' ? undefined : /** @type {SVGElement | null} */ (/** @type {Element} */ (target).closest('.imgmap-area'))?.dataset.id;
		const now = id === undefined ? null : Number(id);
		if (now === hovered) { return; }
		hovered = now;
		if (editor.preview) { render(); }
	});
	stage.addEventListener('pointerleave', () => { hovered = null; if (editor.preview) { render(); } });
	/** @param {Record<string, string>} attributes */
	const destination = ({ href, target }) => href ? fill(target === '_blank' ? t.goesToNew : t.goesTo, { href }) : t.noLink;

	// --- side ---
	const areas = createAreas(editor, t, choose, () => frame.querySelector('img')), code = createCode(editor, t, () => state.openable, () => goToIssue()), count = h('span', { class: 'count' });
	const issue = h('button', { type: 'button', class: 'link issue' });
	issue.addEventListener('click', goToIssue);
	function goToIssue() {
		const found = findIssue(editor, t);
		if (!found) { return; }
		openTab('areas');
		if (found.id === null) { editor.select(null); }
		else { choose(found.id); }
		root.getElementById(found.field)?.focus();
	}
	const foot = h('div', { class: 'foot' }, issue);
	const tabs = [
		{ name: 'areas', content: [t.areas, ' ', count], panel: h('div', { class: 'panel' }, ...areas.elements, foot) },
		{ name: 'code', content: [t.code], panel: h('div', { class: 'panel' }, code.element) }
	].map(({ name, content, panel }) => {
		const tab = h('button', { type: 'button', role: 'tab', id: `tab-${name}`, 'aria-controls': `panel-${name}` }, ...content);
		for (const [key, value] of Object.entries({ role: 'tabpanel', id: `panel-${name}`, 'aria-labelledby': tab.id })) { panel.setAttribute(key, value); }
		tab.addEventListener('click', () => openTab(name));
		return { name, tab, panel };
	});
	let open = 'areas';
	/** Whether the side was needed before there is an image, which has nothing to show there. */
	let isSideOpen = false;
	const tablist = h('div', { class: 'tabs', role: 'tablist' }, ...tabs.map(({ tab }) => tab));
	tablist.addEventListener('keydown', (event) => {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') { return; }
		openTab(open === 'areas' ? 'code' : 'areas');
		tabs.find(({ name }) => name === open)?.tab.focus();
		event.stopPropagation();
	});

	layout.append(bar, view, h('div', { class: 'side' }, tablist, ...tabs.map(({ panel }) => panel)), ...opener.elements);

	/** @param {string} name */
	function openTab(name) {
		open = name;
		isSideOpen = true;
		render();
	}

	/** @param {number} id */
	function choose(id) {
		returnToImage();
		if (!editor.preview) { editor.tool = 'select'; }
		editor.select(id);
		const bounds = editor.selected && boundsOf(editor.selected);
		if (bounds) { viewport.show(bounds); }
	}

	/** Of the area under the mouse, or else the one that was clicked. */
	function goesTo() {
		const area = editor.areas.find(({ id }) => id === hovered);
		return area ? destination(area.attributes) : followed;
	}

	function hintText() {
		const { drawing: drawn, tool, preview } = editor;
		if (preview) { return goesTo() || t.hintTest; }
		if (drawn) { return drawn.shape !== 'poly' ? t.hintSecond : drawn.points < 3 ? t.hintPoly : t.hintPolyMore; }
		return { select: editor.areas.length ? t.hintSelect : t.hintNone, rect: t.hintDrag, circle: t.hintDrag, poly: t.hintPoly }[tool];
	}

	/** Where the list was before the form took its place, which it does on phones. */
	let listTop = 0;
	let order = '';
	/** The tool and mode whose icon has moved. */
	const moved = { tool: '', mode: '' };
	function render() {
		const focused = root.activeElement;// old versions of Chrome take the focus from a button as soon as it is disabled
		const { areas: all, selected, preview, drawing: drawn } = editor, has = editor.imageSize !== null, isPolygon = drawn?.shape === 'poly';
		const [{ panel: areasPanel }] = tabs, hadSelection = element.classList.contains('has-selection'), isOther = hadSelection !== (selected !== null);
		if (isOther && !hadSelection) { listTop = areasPanel.scrollTop; }
		element.classList.toggle('has-image', has);
		element.classList.toggle('has-selection', selected !== null);
		element.classList.toggle('is-drawing-polygon', isPolygon);
		element.classList.toggle('is-testing', preview);
		element.classList.toggle('is-starting', state.openable && !has && !isSideOpen);
		for (const { tool, input } of tools) { input.checked = tool === editor.tool; input.disabled = !has || preview; }
		for (const each of modes) { each.input.checked = each.preview === preview; each.input.disabled = !has; }
		const now = { tool: has && !preview ? editor.tool : '', mode: has ? String(preview) : '' };
		for (const { input, element } of [...tools, ...modes]) {
			const name = /** @type {'tool' | 'mode'} */ (input.name), svg = element.querySelector('svg');
			// also with the keys, but not at first
			if (svg && moved[name] && moved[name] !== now[name] && input.value === now[name]) { play(svg); }
		}
		Object.assign(moved, now);
		stage.dataset.tool = preview ? 'preview' : editor.tool;
		undo.disabled = !editor.canUndo;
		// that is what it does then
		undo.title = isPolygon ? t.stepBack : `${t.undo} (Ctrl+Z)`;
		undo.setAttribute('aria-label', isPolygon ? t.stepBack : t.undo);
		redo.disabled = !editor.canRedo;
		drawing.hidden = !isPolygon;
		finish.disabled = (drawn?.points ?? 0) < 3;
		if (!preview) { followed = ''; }
		const isAddress = preview && goesTo() !== '', [first, ...more] = isAddress ? [goesTo()] : (has ? hintText() : t.noImage).split(/(?<=\.) /);
		// if there is little room, only the first sentence is shown
		hint.replaceChildren(first, ...more.length ? [h('span', { class: 'more' }, ` ${more.join(' ')}`)] : []);
		hint.classList.toggle('is-strong', isAddress);
		// the button in the middle is enough at first
		openButton.hidden = !state.openable || !has;
		empty.hidden = !state.openable || (has && !isChoosing) || state.loading;
		emptyTitle.textContent = has ? t.openImage : t.emptyTitle;
		haveMap.hidden = has;
		stay.hidden = !has;
		hint.hidden = !empty.hidden;
		size.textContent = editor.imageSize ? `${editor.imageSize.width} × ${editor.imageSize.height} px` : '';
		zoom.hidden = !has || !empty.hidden;
		const shown = `${Math.round(editor.zoom * 100)} %`, next = viewport.fits ? '100 %' : t.fit;
		zoomIn.disabled = !viewport.next(1);
		zoomOut.disabled = !viewport.next(-1);
		percent.textContent = shown;
		percent.title = next;
		percent.setAttribute('aria-label', `${shown}, ${next}`);

		for (const { name, tab, panel } of tabs) {
			tab.setAttribute('aria-selected', String(name === open));
			tab.tabIndex = name === open ? 0 : -1;
			panel.hidden = name !== open;
		}
		count.textContent = all.length ? String(all.length) : '';
		areas.render();
		code.render();
		const found = findIssue(editor, t);
		foot.hidden = !found;
		issue.textContent = found?.text ?? '';
		code.showIssue(found?.text ?? '');
		// the labels are the numbers in the list
		const ids = all.map(({ id }) => id).join();
		if (ids !== order) { order = ids; editor.updateLabels(); }
		if (isOther) { areasPanel.scrollTop = hadSelection ? listTop : 0; }
		// eg. Undo after the last step, or the form of an area that is gone: they get no keys
		if (focused?.matches(':disabled') || focused?.closest('[hidden]')) { element.focus({ preventScroll: true }); }
	}

	editor.addEventListener('update', render);
	editor.addEventListener('change', () => { followed = ''; returnToImage(); });
	editor.addEventListener('load', () => { followed = message.textContent = ''; state.loading = isChoosing = false; viewport.fit(); areas.redraw(); });
	editor.addEventListener('follow', (event) => {
		followed = destination(/** @type {CustomEvent} */ (event).detail.area.attributes);
		render();
	});
	editor.addEventListener('drawn', (event) => {
		openTab('areas');
		// the keyboard on the screen would cover the image
		if (/** @type {CustomEvent} */ (event).detail.pointerType !== 'touch') { root.getElementById('href')?.focus({ preventScroll: true }); }
	});

	// --- keyboard, only while the focus is in the editor ---
	/** @type {Record<string, () => void>} */
	const keys = {
		...Object.fromEntries(TOOLS.map(([tool, key]) => [key.toLowerCase(), () => { editor.preview = false; editor.tool = tool; }])),
		t: () => { editor.preview = !editor.preview; }, '+': () => zoomIn.click(), '=': () => zoomIn.click(), '-': () => zoomOut.click(),
		0: () => viewport.fit(), 1: () => viewport.zoomTo(1)
	};
	/** The text of a field when it was entered, or last changed by undo. */
	let before = '';
	element.addEventListener('focusin', ({ target }) => { before = /** @type {HTMLInputElement} */ (target).value; });

	/** @param {KeyboardEvent} event @param {Element} target @returns {boolean} whether it did something */
	function handleKey({ key, ctrlKey, metaKey, altKey, shiftKey }, target) {
		const field = /** @type {HTMLInputElement} */ (target), isText = field.matches(TEXT), name = key.toLowerCase();
		if (!editor.imageSize || altKey) { return false; }
		if (isChoosing && name === 'escape') { stopChoosing(); return true; }
		if (isChoosing && isText && target.closest('[slot]')) { return false; }
		if (ctrlKey || metaKey) {
			if (name === 'd' && !isText && editor.selected && !editor.drawing) { duplicate(editor); return true; }
			// in a text the browser takes back the typing first
			if ((name !== 'z' && name !== 'y') || (isText && field.value !== before)) { return false; }
			(name === 'y' || shiftKey ? redo : undo).click();// nothing if it is disabled
			before = field.value;
			return true;
		}
		// out of the field, so that the keys are for the tools again; a dialog closes with the next one
		if (isText && name === 'escape') { editor.focus(); return true; }
		if (isText) { return false; }
		// also if the focus is not on the image
		if (editor.drawing && (name === 'escape' || name === 'backspace' || (name === 'enter' && !target.closest('button')))) {
			if (name === 'escape') { editor.cancel(); }
			else if (name === 'enter') { editor.finish(); }
			else { editor.stepBack(); }
			if (name !== 'enter' || editor.drawing) { editor.focus(); }
			return true;
		}
		if (name === 'escape' && editor.preview) { editor.preview = false; return true; }
		if (name === 'escape' && editor.selected) { editor.select(null); return true; }
		if (!Object.hasOwn(keys, name)) { return false; }
		returnToImage();
		keys[name]();
		return true;
	}
	element.addEventListener('keydown', (event) => {
		// Firefox 115 sometimes says that the target is the whole editor
		const target = /** @type {Element} */ (event.composedPath()[0]);
		// the question has only the keys of the browser
		if (target.closest('dialog')) { return; }
		if (handleKey(event, target)) {
			event.preventDefault();
			event.stopPropagation();
		}
		// typing is not for the shortcuts of the page, which cannot see that it is in a field
		else if (target.matches(TEXT) && !event.ctrlKey && !event.metaKey && !event.altKey && !/^(Escape|Tab)$/.test(event.key)) { event.stopPropagation(); }
	});

	render();
	return {
		element, editor, /** Opens a file, but asks before if there are areas. */ ask: opener.ask, askToReplace: opener.askToReplace, release: opener.release,
		readWaiting: code.readWaiting, isWaiting: code.isWaiting,
		/** @param {Partial<typeof state>} changes */
		update(changes) {
			Object.assign(state, changes);
			if (changes.loading) { message.textContent = ''; }
			render();
		},
		/** The image cannot be loaded. @param {boolean} isFile */
		showError(isFile) {
			message.textContent = isFile ? t.badFile : t.badImage;
			render();
		}
	};
}
