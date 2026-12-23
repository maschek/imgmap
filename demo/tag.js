import '../src/ui/index.js';
import de from '../src/ui/lang/de.js';

const form = document.getElementById('form'), options = new URLSearchParams(location.search);
if (options.has('empty')) {
	const editor = document.createElement('imgmap-editor');
	editor.name = 'map';
	editor.openable = true;
	form.querySelector('imgmap-editor').replaceWith(editor);
}
if (options.get('lang') === 'de') { form.querySelector('imgmap-editor').strings = de; }
form.addEventListener('submit', (event) => {
	event.preventDefault();
	document.getElementById('sent').textContent = new FormData(form).get('map');
});
