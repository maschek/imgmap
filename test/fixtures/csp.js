import { ImageMapEditor } from '/src/core/index.js';

const editor = new ImageMapEditor(document.getElementById('box'));
await editor.loadImage('/examples/example_files/sample1.jpg');
editor.setMapHTML('<map><area shape="rect" coords="10,10,60,60"></map>');
