/**
 *	Installs the packed tarball into a throwaway project and uses it the way
 *	people do: Node import and require, TypeScript (strict), esbuild, Vite,
 *	an import map and a script tag. The browser ones draw a rect with the mouse.
 *
 *	Usage: npm run test:consumers
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';

const root = join(import.meta.dirname, '..');
const app = mkdtempSync(join(tmpdir(), 'imgmap-consumer-'));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
// settings that `npm run` hands down would make the nested npm refuse to install
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^npm_config_/i.test(key)));
const run = (cmd, args, cwd = app) => execFileSync(cmd, args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const file = (name, text) => writeFileSync(join(app, name), text);
const ok = (what) => console.log(`ok  ${what}`);

const START = `window.editor = new ImageMapEditor(document.querySelector('#pic'), { strings: { editor: 'Bildkarten-Editor' } });
window.editor.loadImage('/sample.jpg').then(() => { window.editor.tool = 'rect'; window.ready = true; });`;
const MAIN = `import { ImageMapEditor } from '${pkg.name}';\n${START}`;
const PAGE = (scripts) => `<!doctype html><div id="pic"></div>${scripts}`;

try {
	run('npm', ['run', 'build', '--silent'], root);
	// the output of a prepack script would end up in the JSON
	const packed = Object.values(JSON.parse(run('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', app], root)))[0];
	console.log(`${packed.filename}: ${packed.size} B packed, ${packed.unpackedSize} B unpacked, ${packed.files.length} files`);
	file('package.json', '{ "name": "consumer", "private": true, "type": "module" }');
	run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error', join(app, packed.filename), 'vite@8', 'tinymce@8', 'ckeditor5@49']);

	// --- Node, without a DOM (as in server side rendering) ---
	file('core.mjs', `import { ImageMapEditor, formatMap, parseCoords } from '${pkg.name}'; console.log(typeof ImageMapEditor, parseCoords('1 2 3 4', 'rect').join(), formatMap({ name: 'm', attributes: {}, areas: [] }))`);
	assert.equal(run('node', ['core.mjs']).trim(), 'function 1,2,3,4 <map name="m"></map>');
	ok('Node import');
	file('ui.mjs', `import { ImgmapEditorElement } from '${pkg.name}/ui'; import de from '${pkg.name}/ui/lang/de'; console.log(typeof ImgmapEditorElement, de.undo)`);
	assert.equal(run('node', ['ui.mjs']).trim(), 'function Rückgängig');
	ok('Node import of the tag');
	file('tinymce.mjs', `import { imgmap } from '${pkg.name}/tinymce'; console.log(typeof imgmap)`);
	assert.equal(run('node', ['tinymce.mjs']).trim(), 'function');
	ok('Node import of the plugin for TinyMCE');
	file('cjs.cjs', `const { ImageMapEditor } = require('${pkg.name}'); const de = require('${pkg.name}/ui/lang/de').default; console.log(typeof ImageMapEditor, de.undo)`);
	assert.equal(run('node', ['--throw-deprecation', 'cjs.cjs']).trim(), 'function Rückgängig');
	ok(`Node require (${process.version})`);

	// --- TypeScript ---
	const TS = `
import { ImageMapEditor } from '${pkg.name}';
const core = new ImageMapEditor(document.body, { label: (area) => area.attributes.alt ?? '' });
core.tool = 'select';
const points: number | undefined = core.drawing?.points;
core.addArea({ shape: 'rect', coords: [1, 2, 3, 4] }, { commit: false });
// @ts-expect-error - not a tool
core.tool = 'bezier';
// @ts-expect-error - no such method
core.nope();
import { ImgmapEditorElement } from '${pkg.name}/ui';
import uiDe from '${pkg.name}/ui/lang/de';
const field = new ImgmapEditorElement();
field.strings = uiDe;
field.strings = { undo: 'Kumoa' };
const map: string = field.value;
field.editor?.undo();
import type { TinyMCE } from 'tinymce';
declare const tinymce: TinyMCE;
import { imgmap } from '${pkg.name}/tinymce';
tinymce.PluginManager.add('imgmap', imgmap);
tinymce.init({ setup: (editor) => { imgmap(editor); } });
// @ts-expect-error - not a text
field.strings = { nope: '' };
export { map };
export { points };`;
	file('use.mts', TS);
	file('use.cts', TS);
	const tsc = join(root, 'node_modules/typescript/bin/tsc');
	const flags = [tsc, '--noEmit', '--strict', '--skipLibCheck', 'false', '--target', 'es2022', '--lib', 'es2022,dom'];
	run('node', [...flags, '--module', 'nodenext', 'use.mts', 'use.cts']);
	ok('TypeScript strict, nodenext, from ESM and CommonJS');
	run('node', [...flags, '--module', 'esnext', '--moduleResolution', 'bundler', 'use.mts']);
	ok('TypeScript strict, bundler');
	// the types of CKEditor itself have errors with TypeScript 7
	file('ckeditor.mts', `import { ClassicEditor, Essentials, Image, Paragraph } from 'ckeditor5';
import { ImageMap } from '${pkg.name}/ckeditor5';
ClassicEditor.create(document.body, { licenseKey: 'GPL', plugins: [Essentials, Paragraph, Image, ImageMap] })
	.then((editor) => { editor.plugins.get(ImageMap).open(); editor.execute('imageMap', { value: '' }); });`);
	run('node', [...flags.map((flag) => flag === 'false' ? 'true' : flag), '--module', 'nodenext', 'ckeditor.mts']);
	ok('TypeScript strict, plugin for CKEditor 5');

	// --- browsers ---
	file('main.js', MAIN);
	await build({ entryPoints: [join(app, 'main.js')], bundle: true, minify: true, outfile: join(app, 'esbuild.js'), logLevel: 'warning' });
	// imported only for its effect, which bundlers must not drop
	file('tag.js', `import '${pkg.name}/ui';`);
	await build({ entryPoints: [join(app, 'tag.js')], bundle: true, minify: true, outfile: join(app, 'tag-esbuild.js'), logLevel: 'warning' });
	const TAG = '<!doctype html><imgmap-editor src="/sample.jpg" value="&lt;map name=m>&lt;area coords=1,2,30,40>&lt;/map>"></imgmap-editor>';
	file('tag-esbuild.html', `${TAG}<script src="/tag-esbuild.js"></script>`);
	file('tag-script.html', `${TAG}<script src="/node_modules/${pkg.name}/dist/script/imgmap-editor.js"></script>`);
	file('esbuild.html', PAGE('<script src="/esbuild.js"></script>'));
	file('index.html', PAGE('<script type="module" src="./main.js"></script>'));
	run('node', ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'warn']);
	file('importmap.html', PAGE(`<script type="importmap">{ "imports": { "${pkg.name}": "/node_modules/${pkg.name}/dist/core/index.js" } }</script>
		<script type="module" src="/main.js"></script>`));
	file('script.html', PAGE(`<script src="/node_modules/${pkg.name}/${pkg.unpkg}"></script><script>const { ImageMapEditor } = imgmap; ${START}</script>`));

	const types = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg' };
	const browser = await chromium.launch();
	for (const url of ['/esbuild.html', '/dist/index.html', '/importmap.html', '/script.html']) {
		const page = await browser.newPage();
		const problems = [];
		page.on('pageerror', (e) => problems.push(e.message));
		await page.route('**/*', (route) => {
			const { pathname } = new URL(route.request().url());
			const path = pathname === '/sample.jpg' ? join(root, 'demo/sample1.jpg')
				: join(app, pathname.startsWith('/assets/') ? `dist${pathname}` : pathname);
			try { return route.fulfill({ body: readFileSync(path), contentType: types[extname(path)] }); }
			catch { problems.push(`404 ${pathname}`); return route.fulfill({ status: 404 }); }
		});
		await page.goto(`http://consumer.test${url}`);
		await page.waitForFunction(() => window.ready);
		const box = await page.locator('#pic img').boundingBox();
		await page.mouse.move(box.x + 20, box.y + 20);
		await page.mouse.down();
		await page.mouse.move(box.x + 60, box.y + 50, { steps: 3 });
		await page.mouse.move(box.x + 120, box.y + 90, { steps: 3 });
		await page.mouse.up();
		const html = await page.evaluate(() => window.editor.getMapHTML());
		assert.match(html, /shape="rect" coords="20,20,120,90"/);
		assert.deepEqual(problems, []);
		ok(`Chromium ${url} -> ${html.match(/coords="[^"]*"/)[0]}`);
		await page.close();
	}
	for (const url of ['/tag-esbuild.html', '/tag-script.html']) {
		const page = await browser.newPage();
		await page.route('**/*', (route) => {
			const { pathname } = new URL(route.request().url());
			return route.fulfill({ path: pathname === '/sample.jpg' ? join(root, 'demo/sample1.jpg') : join(app, pathname) });
		});
		await page.goto(`http://consumer.test${url}`);
		await page.locator('imgmap-editor .imgmap-area').waitFor();
		assert.equal(await page.locator('imgmap-editor').evaluate((element) => element.value), '<map name="m"><area shape="rect" coords="1,2,30,40"></map>');
		ok(`Chromium ${url}`);
		await page.close();
	}
	{
		const page = await browser.newPage();
		await page.route('**/*', (route) => {
			const { pathname } = new URL(route.request().url());
			return pathname === '/tinymce.html' ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><textarea></textarea><script src="/node_modules/tinymce/tinymce.min.js"></script>' })
				: route.fulfill({ path: pathname === '/sample.jpg' ? join(root, 'demo/sample1.jpg') : join(app, pathname) });
		});
		await page.goto('http://consumer.test/tinymce.html');
		await page.evaluate(async (url) => {
			const [editor] = await window.tinymce.init({ selector: 'textarea', license_key: 'gpl', external_plugins: { imgmap: url }, toolbar: 'imgmap' });
			editor.setContent('<p><img src="/sample.jpg" usemap="#m"><map name="m"><area coords="1,2,30,40"></map></p>');
			editor.selection.select(editor.dom.select('img')[0]);
			editor.execCommand('imgmap');
		}, `/node_modules/${pkg.name}/dist/script/imgmap-tinymce.js`);
		await page.locator('.tox-dialog imgmap-editor .imgmap-area').waitFor();
		ok('Chromium, script build in TinyMCE');
		await page.close();
	}
	file('ck.js', `import { ClassicEditor, Essentials, Image, Paragraph } from 'ckeditor5'; import { ImageMap } from '${pkg.name}/ckeditor5';
Object.assign(window, { ClassicEditor, plugins: [Essentials, Paragraph, Image, ImageMap] });`);
	await build({ entryPoints: [join(app, 'ck.js')], bundle: true, minify: true, format: 'iife', outfile: join(app, 'ck-esbuild.js'), logLevel: 'warning' });
	for (const [name, scripts] of Object.entries({
		bundled: '<script src="/ck-esbuild.js"></script>',
		'script build': `<script src="/node_modules/ckeditor5/dist/browser/ckeditor5.umd.js"></script><script src="/node_modules/${pkg.name}/dist/script/imgmap-ckeditor5.js"></script>
			<script>const { ClassicEditor, Essentials, Image: Pictures, Paragraph } = CKEDITOR, plugins = [Essentials, Paragraph, Pictures, imgmapCKEditor5.ImageMap]; Object.assign(window, { ClassicEditor, plugins });</script>`
	})) {
		const page = await browser.newPage();
		await page.route('**/*', (route) => {
			const { pathname } = new URL(route.request().url());
			return pathname === '/ck.html' ? route.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset="utf-8"><div id="content"></div>${scripts}` })
				: route.fulfill({ path: pathname === '/sample.jpg' ? join(root, 'demo/sample1.jpg') : join(app, pathname) });
		});
		await page.goto('http://consumer.test/ck.html');
		await page.evaluate(async () => {
			const editor = await window.ClassicEditor.create(document.querySelector('#content'), { licenseKey: 'GPL', plugins: window.plugins, toolbar: ['imageMap'] });
			editor.setData('<figure class="image"><img src="/sample.jpg" usemap="#m"></figure><map name="m"><area coords="1,2,30,40"></map>');
			editor.model.change((writer) => writer.setSelection(editor.model.document.getRoot().getChild(0), 'on'));
			editor.plugins.get('ImageMap').open();
		});
		await page.locator('.ck-dialog imgmap-editor .imgmap-area').waitFor();
		ok(`Chromium, ${name} in CKEditor 5`);
		await page.close();
	}
	await browser.close();
}
finally {
	if (process.env.KEEP) { console.log(`kept ${app}`); }
	else { rmSync(app, { recursive: true, force: true }); }
}
