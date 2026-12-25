import { imgmap } from '../src/tinymce/index.js';

const { tinymce } = window;
tinymce.PluginManager.add('imgmap', imgmap);
tinymce.init({
	selector: '#content',
	license_key: 'gpl',
	promotion: false,
	convert_urls: false,
	height: 640,
	plugins: 'image imgmap code',
	toolbar: 'undo redo | image code | imgmap',
	contextmenu: 'link image imgmap table'
});
