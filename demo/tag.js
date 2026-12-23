import '../src/ui/index.js';
import de from '../src/ui/lang/de.js';

const form = document.getElementById('form');
if (new URLSearchParams(location.search).get('lang') === 'de') { form.querySelector('imgmap-editor').strings = de; }
form.addEventListener('submit', (event) => {
	event.preventDefault();
	document.getElementById('sent').textContent = new FormData(form).get('map');
});
