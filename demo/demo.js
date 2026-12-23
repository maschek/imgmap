import { ImageMapEditor } from '../src/core/index.js';

const SAMPLE = `<map name="sample">
	<area shape="rect" coords="40,40,210,130" href="/start" alt="Start">
	<area shape="circle" coords="350,190,70" href="/middle" alt="Middle">
	<area shape="poly" coords="480,60,660,90,630,240,520,200" href="/other" alt="Other">
	<area shape="default" href="/elsewhere" alt="Elsewhere">
</map>`;

const $ = (id) => document.getElementById(id);
const tools = $('tools'), form = $('area'), html = $('html');
const editor = new ImageMapEditor($('editor'), { label: ({ id, attributes }) => attributes.alt || `Area ${id}` });

/** Shows the state of the editor, which is the only place where it is kept. */
function render() {
	const { selected } = editor, code = editor.getMapHTML().replaceAll('><', '>\n<');
	if (document.activeElement !== html) { html.value = code; }
	$('code').value = editor.imageSize ? editor.getCode($('format').value) : '';
	form.firstElementChild.disabled = !selected;
	for (const input of form.querySelectorAll('input')) {
		const value = selected?.attributes[input.name] ?? '';
		if (input.value !== value) { input.value = value; }
	}
	tools.elements.tool.value = editor.tool;
	tools.elements.zoom.value = editor.zoom;
	$('undo').disabled = !editor.canUndo;
	$('redo').disabled = !editor.canRedo;
	$('finish').disabled = $('cancel').disabled = !editor.drawing;
}
editor.addEventListener('update', render);
$('format').addEventListener('change', render);
editor.addEventListener('follow', ({ detail: { area: { attributes: { href, target } } } }) => {
	$('followed').textContent = `Goes to ${href}${target ? ` in ${target}` : ''}`;
});
for (const action of ['undo', 'redo', 'finish', 'cancel']) { $(action).addEventListener('click', () => editor[action]()); }

form.addEventListener('input', ({ target }) => {
	const { id, attributes } = editor.selected;
	editor.updateArea(id, { attributes: { ...attributes, [target.name]: target.value } }, { commit: false });
});
form.addEventListener('change', () => editor.commit());
form.addEventListener('submit', (event) => event.preventDefault());

tools.addEventListener('change', async ({ target }) => {
	if (target.name === 'tool') { editor.tool = target.value; }
	if (target.name === 'zoom') { editor.zoom = target.value; }
	if (target.name === 'preview') { editor.preview = target.checked; $('followed').textContent = target.checked ? 'Click an area' : ''; }
	if (target.name === 'file') { await open(URL.createObjectURL(target.files[0])); }
});
html.addEventListener('change', () => {
	if (!editor.setMapHTML(html.value)) { html.setCustomValidity('There is no map in it'); html.reportValidity(); }
});
html.addEventListener('input', () => html.setCustomValidity(''));

/** One finger draws, so two scroll the image. Browsers would only move the whole page with them. */
function scrollWithTwoFingers(box) {
	const fingers = new Map(), middle = () => {
		const [a, b] = fingers.values();
		return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
	};
	let scrolling = false, last, points;
	const on = (type, listener) => box.addEventListener(type, (event) => { if (event.pointerType === 'touch' && !editor.preview) { listener(event); } }, { capture: true });
	on('pointerdown', (event) => {
		if (event.isPrimary) {
			// Safari does not always tell when fingers are lifted
			fingers.clear();
			scrolling = false;
			points = editor.drawing?.points;
		}
		fingers.set(event.pointerId, event);
		if (fingers.size === 2) {
			// take back what the first finger has begun, but not the corners before that
			if (editor.drawing ? editor.drawing.points !== points : editor.busy) { editor.undo(); }
			scrolling = true;
			last = middle();
		}
		if (scrolling) { event.stopPropagation(); }
	});
	on('pointermove', (event) => {
		if (!fingers.has(event.pointerId)) { return; }
		fingers.set(event.pointerId, event);
		if (!scrolling) { return; }
		event.stopPropagation();
		if (fingers.size !== 2) { return; }
		const now = middle();
		box.scrollBy(last.x - now.x, last.y - now.y);
		last = now;
	});
	for (const type of ['pointerup', 'pointercancel']) {
		on(type, (event) => {
			fingers.delete(event.pointerId);
			// a finger that is left over must not draw
			if (scrolling) { event.stopPropagation(); }
			if (!fingers.size) { scrolling = false; }
		});
	}
}
scrollWithTwoFingers($('editor'));

async function open(src) {
	await editor.loadImage(src);
}

/** For checking the speed: a photo-sized image with polygons of many corners, and many areas. */
async function openLarge() {
	const canvas = Object.assign(document.createElement('canvas'), { width: 4000, height: 3000 }), context = canvas.getContext('2d');
	const gradient = context.createLinearGradient(0, 0, 4000, 3000);
	gradient.addColorStop(0, '#9cb');
	gradient.addColorStop(1, '#fc9');
	context.fillStyle = gradient;
	context.fillRect(0, 0, 4000, 3000);
	await open(URL.createObjectURL(await new Promise((resolve) => canvas.toBlob(resolve))));
	const star = (cx, cy, radius, corners) => Array.from({ length: corners }, (_, i) => {
		const angle = i / corners * 2 * Math.PI, r = i % 2 ? radius : radius * .8;
		return `${Math.round(cx + r * Math.cos(angle))},${Math.round(cy + r * Math.sin(angle))}`;
	}).join(',');
	const area = (shape, coords, alt) => `<area shape="${shape}" coords="${coords}" href="#" alt="${alt}">`;
	editor.setMapHTML(`<map name="large">${area('poly', star(1000, 1000, 900, 500), '500 corners')}${
		area('poly', star(3000, 1000, 900, 100), '100 corners')}${
		Array.from({ length: 200 }, (_, i) => area('rect', [i % 40 * 100 + 10, Math.floor(i / 40) * 200 + 2010, i % 40 * 100 + 90, Math.floor(i / 40) * 200 + 2150], `R${i + 1}`)).join('')}</map>`);
	editor.zoom = .25;
	editor.tool = 'select';
	editor.select(0);
}

if (new URLSearchParams(location.search).has('large')) { await openLarge(); }
else {
	await open('../examples/example_files/sample1.jpg');
	editor.setMapHTML(SAMPLE);
}
editor.clearHistory();
