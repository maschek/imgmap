/** The list of areas, the form for the selected one, and without one the form for the image. */
import { boundsOf, parseCoords } from '../core/index.js';
import { button, field, fill, h, icon, setValue } from './dom.js';
import { animate, TRACE } from './motion.js';
import { createThumbs } from './thumbs.js';

/** @typedef {import('../core/index.js').ImageMapEditor} ImageMapEditor */
/** @typedef {NonNullable<ImageMapEditor['selected']>} Area */
/** @typedef {typeof import('./lang/en.js').default} Strings */

/** @param {string} name @param {Record<string, string | boolean>} [attributes] */
const input = (name, attributes) => h('input', { type: 'text', name, autocomplete: 'off', spellcheck: 'false', ...attributes });

/** What is still missing in the map, or null. @param {ImageMapEditor} editor @param {Strings} t */
export function findIssue(editor, t) {
	for (const [i, { id, attributes }] of editor.areas.entries()) {
		if (!attributes.href) { return { text: fill(t.missingLink, { n: i + 1 }), id, field: 'href' }; }
		if (!attributes.alt) { return { text: fill(t.missingText, { n: i + 1 }), id, field: 'alt' }; }
	}
	return editor.areas.length && !editor.picture.alt ? { text: t.missingAlt, id: null, field: 'image-alt' } : null;
}

/** Puts a copy next to an area if there is room, because rows of buttons are the usual reason. @param {ImageMapEditor} editor */
export function duplicate(editor) {
	const { selected, imageSize } = editor, bounds = selected && boundsOf(selected);
	if (!selected || !bounds || !imageSize) { return; }
	const [left, top, right, bottom] = bounds, width = right - left, height = bottom - top;
	const dx = right + width <= imageSize.width ? width : 0, dy = dx ? 0 : bottom + height <= imageSize.height ? height : 10;
	const coords = selected.coords.map((v, i) => selected.shape === 'circle' && i === 2 ? v : v + (i % 2 ? dy : dx));
	editor.select(editor.addArea({ ...selected, coords }).id);
	editor.focus();
}

/**
 *	@param {ImageMapEditor} editor @param {Strings} t @param {(id: number) => void} choose  Selects an area and shows it.
 *	@param {() => HTMLImageElement | null} getImage
 */
export function createAreas(editor, t, choose, getImage) {
	const thumbs = createThumbs(editor, getImage);
	const list = h('ul', { class: 'list', role: 'listbox', tabindex: 0, 'aria-label': t.areas });
	const none = h('p', { class: 'none' }, t.noAreas);
	/** @type {Map<number, { row: HTMLElement, thumb: HTMLElement, number: HTMLElement, name: HTMLElement, note: HTMLElement, area?: Area }>} */
	let rows = new Map();

	list.addEventListener('click', ({ target }) => {
		const row = /** @type {Element} */ (target).closest('li');
		if (row) { choose(Number(row.dataset.id)); }
	});
	list.addEventListener('keydown', (event) => {
		const { areas, selected } = editor, index = selected ? areas.indexOf(selected) : -1;
		/** @type {Record<string, number>} */
		const steps = { ArrowDown: index + 1, ArrowUp: index < 0 ? areas.length - 1 : index - 1, Home: 0, End: areas.length - 1 };
		if (event.key in steps) {
			const next = areas[steps[event.key]];
			if (next) { choose(next.id); }
		}
		else if (event.key === 'Delete' && selected) {
			const next = areas[index + 1] ?? areas[index - 1];
			editor.removeArea(selected.id);
			if (next) { choose(next.id); }
		}
		else if (event.key === 'Enter' && selected) { fields.href.focus(); }
		else { return; }
		event.preventDefault();
		event.stopPropagation();
	});

	// --- the selected area ---
	const fields = {
		href: input('href', { inputmode: 'url', placeholder: t.linkExample }), alt: input('alt', { spellcheck: 'true', placeholder: t.linkTextHelp }),
		title: input('title', { spellcheck: 'true' }), target: input('target', { 'aria-label': t.targetName, placeholder: t.targetName })
	};
	/** An empty attribute says nothing, so it is removed. @param {string} name @param {string} value @param {boolean} commit */
	const setAttribute = (name, value, commit) => {
		const { selected } = editor;
		if (!selected || (selected.attributes[name] ?? '') === value) { return; }
		/** @type {Record<string, string>} */
		const attributes = { ...selected.attributes, [name]: value };
		if (!value) { delete attributes[name]; }
		editor.updateArea(selected.id, { attributes }, { commit });
	};
	for (const [name, element] of Object.entries(fields)) {
		element.addEventListener('input', () => setAttribute(name, element.value, false));
		element.addEventListener('change', () => { setAttribute(name, element.value.trim(), false); editor.commit(); });
	}
	/** The names that browsers know; any other one is typed in a field of its own. */
	const targets = { '': t.targetNone, _blank: t.targetBlank, _self: t.targetSelf, _parent: t.targetParent, _top: t.targetTop };
	const target = h('select', { name: 'target-choice' },
		...Object.entries({ ...targets, other: t.targetOther }).map(([value, label]) => h('option', { value }, label)));
	/** The area for which a name is about to be typed, that has none yet. @type {number | undefined} */
	let otherFor;
	target.addEventListener('change', () => {
		const isOther = target.value === 'other';
		otherFor = isOther ? editor.selected?.id : undefined;
		setAttribute('target', isOther ? '' : target.value, true);
		render();
		if (isOther) { fields.target.focus(); }
	});

	const numbers = ['a', 'b', 'c', 'd'].map((name) => {
		const element = h('input', { type: 'number', name: `number-${name}`, step: 'any' }), whole = field('', element);
		return { element, whole, label: /** @type {HTMLElement} */ (whole.firstElementChild) };
	});
	const numberFields = h('div', { class: 'numbers' }, ...numbers.map(({ whole }) => whole));
	numberFields.addEventListener('change', () => {
		const { selected } = editor;
		if (!selected) { return; }
		const old = numbersOf(selected).map(([, value]) => value);
		const [a, b, c, d] = old.map((value, i) => numbers[i].element.value === '' ? value : Number(numbers[i].element.value));
		editor.updateArea(selected.id, { coords: selected.shape === 'circle' ? [a, b, Math.max(c, 1)] : [a, b, a + Math.max(c, 1), b + Math.max(d, 1)] });
	});
	const corners = h('textarea', { name: 'corners', rows: 3, spellcheck: 'false', placeholder: t.cornersHelp }), cornersField = field(t.corners, corners);
	corners.addEventListener('change', () => {
		const { selected } = editor, coords = parseCoords(corners.value, 'poly');
		if (selected && coords) { editor.updateArea(selected.id, { coords }); }
		render();// if it was no polygon, back to what it was
	});

	/** The fields for the position, with their labels. @param {Area} area @returns {[string, number][]} */
	function numbersOf({ shape, coords: [a, b, c, d] }) {
		if (shape === 'circle' && c !== undefined) { return [[t.centerX, a], [t.centerY, b], [t.radius, c]]; }
		return shape === 'rect' && d !== undefined ? [[t.x, a], [t.y, b], [t.width, c - a], [t.height, d - b]] : [];
	}

	/** @param {number} step */
	const move = (step) => {
		const { areas, selected } = editor;
		if (!selected) { return; }
		const other = areas[areas.indexOf(selected) + step], pair = [selected, other].flatMap((area) => rows.get(area?.id)?.row ?? []);
		const before = pair.map(({ offsetTop }) => offsetTop);
		editor.moveArea(selected.id, areas.indexOf(selected) + step);
		// they change places
		pair.forEach((row, i) => animate(row, [{ transform: `translateY(${before[i] - row.offsetTop}px)` }, { transform: 'none' }], 220));
	};
	const up = button('up', t.moveUp, () => move(-1)), down = button('down', t.moveDown, () => move(1));
	const copy = button('duplicate', t.duplicate, () => duplicate(editor));
	const remove = button('remove', t.remove, () => { if (editor.selected) { editor.removeArea(editor.selected.id); editor.focus(); } });
	const back = h('button', { type: 'button', class: 'back' }, icon('back'), h('span', { class: 'back-text' }, t.allAreas));
	back.setAttribute('aria-label', t.allAreas);
	back.addEventListener('click', () => { editor.select(null); list.focus({ preventScroll: true }); });
	const title = h('h2', { id: 'area-title' });
	const targetField = field(t.target, target);
	fields.target.id = 'target';
	targetField.append(fields.target);
	const area = h('section', { class: 'form', 'aria-labelledby': 'area-title' },
		h('div', { class: 'head' }, back, title, h('div', { class: 'group' }, up, down, copy, remove)),
		field(t.link, fields.href), field(t.linkText, fields.alt),
		targetField, field(t.tooltip, fields.title), numberFields, cornersField);
	area.addEventListener('keydown', (event) => {
		if (event.key !== 'Enter' || !(/** @type {Element} */ (event.target).matches('input[type=text]'))) { return; }
		event.preventDefault();
		event.stopPropagation();
		editor.focus();
	});

	// --- the image ---
	const picture = { alt: input('image-alt', { spellcheck: 'true' }), src: input('image-src') }, mapName = input('map-name');
	for (const [name, element] of Object.entries(picture)) {
		element.addEventListener('input', () => editor.updatePicture({ [name]: element.value }, { commit: false }));
		element.addEventListener('change', () => { editor.updatePicture({ [name]: element.value.trim() }, { commit: false }); editor.commit(); });
	}
	mapName.addEventListener('change', () => { editor.name = mapName.value.trim().replace(/[\s"#]+/g, '-') || editor.name; });
	const size = h('span', { class: 'muted' });
	const image = h('section', { class: 'form', 'aria-labelledby': 'image-title' }, h('div', { class: 'head' }, h('h2', { id: 'image-title' }, t.image), size),
		field(t.imageAlt, picture.alt, t.imageAltHelp), field(t.imageSrc, picture.src, t.imageSrcHelp), field(t.mapName, mapName));

	function renderList() {
		const { areas, selected } = editor, old = rows;
		rows = new Map(areas.map(({ id }) => {
			const known = old.get(id);
			if (known) { return [id, known]; }
			const thumb = thumbs.create(), number = h('span', { class: 'number' }), name = h('span', { class: 'name' }), note = h('span', { class: 'note' });
			return [id, { thumb, number, name, note, row: h('li', { role: 'option', id: `row-${id}`, 'data-id': id }, thumb, number, name, note) }];
		}));
		for (const [id, { row, thumb }] of old) {
			if (rows.has(id)) { continue; }
			thumbs.remove(thumb);
			row.remove();
		}
		areas.forEach((each, i) => {
			const known = /** @type {NonNullable<ReturnType<typeof rows.get>>} */ (rows.get(each.id)), { row, thumb, number, name, note } = known, isNew = !row.isConnected;
			if (list.children[i] !== row) { list.insertBefore(row, list.children[i] ?? null); }
			if (number.textContent !== String(i + 1)) { number.textContent = String(i + 1); }
			// one that was drawn, not a whole map
			if (isNew && areas.length === old.size + 1) { animate(row, [{ opacity: 0, transform: 'translateX(-24px)' }, { opacity: 1, transform: 'none' }]); }
			const isSelected = each === selected;
			if (row.getAttribute('aria-selected') !== String(isSelected)) {
				row.setAttribute('aria-selected', String(isSelected));
				if (isSelected) {
					row.scrollIntoView({ block: 'nearest' });
					animate(/** @type {Element} */ (thumb.querySelector('path')), TRACE, 500);
				}
			}
			// areas are never modified, so the same object needs no update
			if (known.area === each) { return; }
			known.area = each;
			const { shape, attributes: { href, alt } } = each;
			name.textContent = alt || href || (shape === 'default' ? t.rest : t[shape]);
			note.textContent = !href ? t.noLink : !alt ? t.noText : href;
			row.classList.toggle('is-incomplete', !href || !alt);
			thumb.dataset.shape = shape;
			thumbs.update(thumb, each);
			row.title = shape === 'default' ? t.rest : t[shape];
		});
		if (selected) { list.setAttribute('aria-activedescendant', `row-${selected.id}`); }
		else { list.removeAttribute('aria-activedescendant'); }
	}

	function render() {
		const { areas, selected, imageSize } = editor;
		none.hidden = areas.length > 0 || !imageSize;
		list.hidden = !areas.length;
		renderList();
		area.hidden = !selected;
		image.hidden = Boolean(selected) || !imageSize;
		if (selected) {
			const { shape, coords, attributes } = selected, index = areas.indexOf(selected), values = numbersOf(selected);
			title.textContent = `${index + 1}  ${shape === 'default' ? t.rest : t[shape]}`;
			for (const [name, element] of Object.entries(fields)) { setValue(element, attributes[name] ?? ''); }
			const { target: goal = '' } = attributes, isOther = !Object.hasOwn(targets, goal) || (!goal && otherFor === selected.id);
			setValue(target, isOther ? 'other' : goal);
			fields.target.hidden = !isOther;
			// a change that is complete would give up what is being drawn
			const isDrawing = editor.drawing !== null;
			up.disabled = isDrawing || index === 0;
			down.disabled = isDrawing || index === areas.length - 1;
			copy.disabled = isDrawing || !coords.length;
			for (const each of [target, corners, ...numbers.map(({ element }) => element)]) { each.disabled = isDrawing; }
			numberFields.hidden = !values.length;
			numbers.forEach(({ element, whole, label }, i) => {
				whole.hidden = !values[i];
				if (values[i]) { label.textContent = values[i][0]; setValue(element, String(values[i][1])); }
			});
			cornersField.hidden = shape !== 'poly' || !coords.length;
			setValue(corners, shape === 'poly' ? coords.map((v, i) => v + (i % 2 ? '  ' : ',')).join('').trim() : '');
		}
		setValue(picture.alt, editor.picture.alt);
		setValue(picture.src, editor.picture.src);
		setValue(mapName, editor.name);
		size.textContent = imageSize ? `${imageSize.width} × ${imageSize.height} px` : '';
	}

	return {
		elements: [none, list, h('div', { class: 'details' }, area, image)], render,
		/** For another image. */
		redraw() { for (const { thumb, area } of rows.values()) { if (area) { thumbs.update(thumb, area); } } }
	};
}
