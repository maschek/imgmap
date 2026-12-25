import { ClassicEditor, Essentials, Image, ImageCaption, ImageResize, ImageStyle, ImageToolbar, Link, Paragraph } from 'ckeditor5';
import { ImageMap } from '../src/ckeditor5/index.js';

const editor = await ClassicEditor.create(document.getElementById('content'), {
	licenseKey: 'GPL',
	plugins: [Essentials, Paragraph, Link, Image, ImageCaption, ImageResize, ImageStyle, ImageToolbar, ImageMap],
	toolbar: ['undo', 'redo', '|', 'link', 'imageMap'],
	image: { toolbar: ['imageStyle:inline', 'imageStyle:block', '|', 'toggleImageCaption', 'imageMap'] }
});
const show = () => { document.getElementById('data').textContent = editor.getData(); };
editor.model.document.on('change:data', show);
show();
