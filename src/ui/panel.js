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
import { createOpener } from './open.js';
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
	const opener = createOpener(element, t, {
		isAllowed: () => state.openable, hasAreas: () => editor.areas.length > 0,
		isText: (event) => /** @type {Element} */ (event.composedPath()[0]).matches?.(TEXT) ?? false, open: openFile
	});
	const openButton = button('open', t.openImage, opener.choose), start = h('button', { type: 'button', class: 'primary' }, t.openImage);
	start.addEventListener('click', opener.choose);
	const haveMap = h('button', { type: 'button', class: 'link' }, t.haveMap);
	haveMap.addEventListener('click', () => { openTab('code'); code.focus(); });
	const empty = h('div', { class: 'empty' }, h('h2', {}, t.emptyTitle), h('p', {}, t.emptyText), start, haveMap);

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
	const bar = h('div', { class: 'bar' }, openButton,
		h('div', { class: 'group tools', role: 'radiogroup', 'aria-label': t.tools }, ...tools.map(({ element }) => element)), drawing,
		h('div', { class: 'group' }, undo, redo), h('span', { class: 'space' }),
		h('div', { class: 'group modes', role: 'radiogroup', 'aria-label': t.mode }, ...modes.map(({ element }) => element)), h('slot', { name: 'actions' }));

	// --- image ---
	const hint = h('p', { class: 'hint' }), message = h('p', { class: 'message', role: 'alert' });
	const percent = h('button', { type: 'button', class: 'button percent' });
	percent.addEventListener('click', () => viewport.toggleFit());
	const zoom = h('div', { class: 'group zoom', role: 'group', 'aria-label': t.zoom },
		button('minus', t.zoomOut, () => viewport.step(-1), '-'), percent, button('plus', t.zoomIn, () => viewport.step(1), '+'));
	const view = h('div', { class: 'view' }, stage, empty, hint, zoom, message, h('div', { class: 'drop' }, t.drop));
	/** Where the area goes that was clicked in the preview. */
	let followed = '';

	// --- side ---
	const areas = createAreas(editor, t, choose), code = createCode(editor, t, () => state.openable), count = h('span', { class: 'count' });
	const issue = h('button', { type: 'button', class: 'link issue' });
	issue.addEventListener('click', () => {
		const found = findIssue(editor, t);
		if (!found) { return; }
		if (found.id === null) { editor.select(null); }
		else { choose(found.id); }
		root.getElementById(found.field)?.focus();
	});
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
		render();
	}

	/** @param {number} id */
	function choose(id) {
		if (!editor.preview) { editor.tool = 'select'; }
		editor.select(id);
		const bounds = editor.selected && boundsOf(editor.selected);
		if (bounds) { viewport.show(bounds); }
	}

	function hintText() {
		const { drawing: drawn, tool, preview } = editor;
		if (preview) { return followed || t.hintTest; }
		if (drawn) { return drawn.shape !== 'poly' ? t.hintSecond : drawn.points < 3 ? t.hintPoly : t.hintPolyMore; }
		return { select: t.hintSelect, rect: t.hintDrag, circle: t.hintDrag, poly: t.hintPoly }[tool];
	}

	let order = '';
	function render() {
		const focused = root.activeElement;// old versions of Chrome take the focus from a button as soon as it is disabled
		const { areas: all, selected, preview, drawing: drawn } = editor, has = editor.imageSize !== null, isPolygon = drawn?.shape === 'poly';
		element.classList.toggle('has-image', has);
		element.classList.toggle('has-selection', selected !== null);
		element.classList.toggle('is-drawing-polygon', isPolygon);
		for (const { tool, input } of tools) { input.checked = tool === editor.tool; input.disabled = !has || preview; }
		for (const each of modes) { each.input.checked = each.preview === preview; each.input.disabled = !has; }
		stage.dataset.tool = preview ? 'preview' : editor.tool;
		undo.disabled = !editor.canUndo;
		// that is what it does then
		undo.title = isPolygon ? t.stepBack : `${t.undo} (Ctrl+Z)`;
		undo.setAttribute('aria-label', isPolygon ? t.stepBack : t.undo);
		redo.disabled = !editor.canRedo;
		drawing.hidden = !isPolygon;
		finish.disabled = (drawn?.points ?? 0) < 3;
		if (!preview) { followed = ''; }
		hint.textContent = has ? hintText() : t.noImage;
		hint.classList.toggle('is-strong', followed !== '');
		// the button in the middle is enough at first
		openButton.hidden = !state.openable || !has;
		empty.hidden = !state.openable || has || state.loading;
		hint.hidden = !empty.hidden;
		zoom.hidden = !has;
		const shown = `${Math.round(editor.zoom * 100)} %`, next = viewport.fits ? '100 %' : t.fit;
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
		// the labels are the numbers in the list
		const ids = all.map(({ id }) => id).join();
		if (ids !== order) { order = ids; editor.updateLabels(); }
		// eg. Undo after the last step: a button that is disabled gets no keys
		if (focused?.matches(':disabled')) { element.focus({ preventScroll: true }); }
	}

	editor.addEventListener('update', render);
	editor.addEventListener('load', () => { message.textContent = ''; state.loading = false; viewport.fit(); });
	editor.addEventListener('follow', (event) => {
		const { href, target } = /** @type {CustomEvent} */ (event).detail.area.attributes;
		followed = fill(target === '_blank' ? t.goesToNew : t.goesTo, { href });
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
		t: () => { editor.preview = !editor.preview; }, '+': () => viewport.step(1), '=': () => viewport.step(1), '-': () => viewport.step(-1),
		0: () => viewport.fit(), 1: () => viewport.zoomTo(1)
	};
	/** The text of a field when it was entered, or last changed by undo. */
	let before = '';
	element.addEventListener('focusin', ({ target }) => { before = /** @type {HTMLInputElement} */ (target).value; });

	/** @param {KeyboardEvent} event @param {Element} target @returns {boolean} whether it did something */
	function handleKey({ key, ctrlKey, metaKey, altKey, shiftKey }, target) {
		const field = /** @type {HTMLInputElement} */ (target), isText = field.matches(TEXT), name = key.toLowerCase();
		if (!editor.imageSize || altKey) { return false; }
		if (ctrlKey || metaKey) {
			if (name === 'd' && !isText && editor.selected) { duplicate(editor); return true; }
			// in a text the browser takes back the typing first
			if ((name !== 'z' && name !== 'y') || (isText && field.value !== before)) { return false; }
			if (name === 'y' || shiftKey) { editor.redo(); }
			else { editor.undo(); }
			before = field.value;
			return true;
		}
		// out of the field, so that the keys are for the tools again; a dialog closes with the next one
		if (isText && name === 'escape') { editor.focus(); return true; }
		if (isText) { return false; }
		if (name === 'escape' && editor.preview) { editor.preview = false; return true; }
		if (name === 'escape' && editor.selected) { editor.select(null); return true; }
		if (!Object.hasOwn(keys, name)) { return false; }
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
		element, editor, /** Opens a file, but asks before if there are areas. */ ask: opener.ask, release: opener.release, readWaiting: code.readWaiting,
		/** @param {Partial<typeof state>} changes */
		update(changes) {
			Object.assign(state, changes);
			if (changes.loading) { message.textContent = ''; }
			render();
		},
		/** The image cannot be loaded. @param {boolean} isFile */
		showError(isFile) {
			state.loading = false;
			message.textContent = isFile ? t.badFile : t.badImage;
			render();
		}
	};
}
