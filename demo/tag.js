import '../src/ui/index.js';
import { translations } from '../src/ui/translations.js';

const form = document.getElementById('form'), options = new URLSearchParams(location.search), strings = translations[options.get('lang')];
if (options.has('empty')) {
	const editor = document.createElement('imgmap-editor');
	editor.name = 'map';
	editor.openable = true;
	form.querySelector('imgmap-editor').replaceWith(editor);
}
if (strings) { form.querySelector('imgmap-editor').strings = strings; }
form.addEventListener('submit', (event) => {
	event.preventDefault();
	document.getElementById('sent').textContent = new FormData(form).get('map');
});
