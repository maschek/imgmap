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
	if (target.name === 'file') { await open(URL.createObjectURL(target.files[0])); }
});
html.addEventListener('change', () => {
	if (!editor.setMapHTML(html.value)) { html.setCustomValidity('There is no map in it'); html.reportValidity(); }
});
html.addEventListener('input', () => html.setCustomValidity(''));

async function open(src) {
	await editor.loadImage(src);
}

await open('../examples/example_files/sample1.jpg');
editor.setMapHTML(SAMPLE);
editor.clearHistory();
