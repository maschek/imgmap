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

const MAIN = `
import { imgmap } from '${pkg.name}';
import de from '${pkg.name}/lang/de';
window.editor = new imgmap({ pic_container: 'pic', strings: de });
window.editor.loadImage(document.querySelector('meta[name=image]').content);
window.editor.addNewArea();`;
const PAGE = (scripts) => `<!doctype html><meta name="image" content="/sample.jpg">
<div id="pic" style="position:relative"></div>${scripts}`;

try {
	run('npm', ['run', 'build', '--silent'], root);
	// the output of a prepack script would end up in the JSON
	const packed = Object.values(JSON.parse(run('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', app], root)))[0];
	console.log(`${packed.filename}: ${packed.size} B packed, ${packed.unpackedSize} B unpacked, ${packed.files.length} files`);
	file('package.json', '{ "name": "consumer", "private": true, "type": "module" }');
	run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error', join(app, packed.filename), 'vite@8']);

	// --- Node, without a DOM (as in server side rendering) ---
	file('esm.mjs', `import * as m from '${pkg.name}'; import de from '${pkg.name}/lang/de'; console.log(Object.keys(m).join(), typeof m.imgmap, de.READY)`);
	assert.equal(run('node', ['esm.mjs']).trim(), 'imgmap,imgmap_spawnObjects function Bereit');
	ok('Node import');
	file('core.mjs', `import { ImageMapEditor, formatMap, parseCoords } from '${pkg.name}/core'; console.log(typeof ImageMapEditor, parseCoords('1 2 3 4', 'rect').join(), formatMap({ name: 'm', attributes: {}, areas: [] }))`);
	assert.equal(run('node', ['core.mjs']).trim(), 'function 1,2,3,4 <map name="m"></map>');
	ok('Node import of the new core');
	file('ui.mjs', `import { ImgmapEditorElement } from '${pkg.name}/ui'; import de from '${pkg.name}/ui/lang/de'; console.log(typeof ImgmapEditorElement, de.undo)`);
	assert.equal(run('node', ['ui.mjs']).trim(), 'function Rückgängig');
	ok('Node import of the tag');
	file('cjs.cjs', `const { imgmap } = require('${pkg.name}'); const de = require('${pkg.name}/lang/de').default; console.log(typeof imgmap, de.READY)`);
	assert.equal(run('node', ['--throw-deprecation', 'cjs.cjs']).trim(), 'function Bereit');
	ok(`Node require (${process.version})`);

	// --- TypeScript ---
	const TS = `
import { imgmap } from '${pkg.name}';
import de from '${pkg.name}/lang/de';
const editor = new imgmap({ pic_container: 'pic', strings: de, custom_callbacks: { onHtmlChanged: (html) => html.trim() } });
const html: string = editor.getMapHTML();
// @ts-expect-error - not a mode
new imgmap({ mode: 'nope' });
// @ts-expect-error - no such method
editor.nope();
import { ImageMapEditor } from '${pkg.name}/core';
const core = new ImageMapEditor(document.body, { label: (area) => area.attributes.alt ?? '' });
core.tool = 'select';
const points: number | undefined = core.drawing?.points;
core.addArea({ shape: 'rect', coords: [1, 2, 3, 4] }, { commit: false });
// @ts-expect-error - not a tool
core.tool = 'bezier';
import { ImgmapEditorElement } from '${pkg.name}/ui';
import uiDe from '${pkg.name}/ui/lang/de';
const field = new ImgmapEditorElement();
field.strings = uiDe;
field.strings = { undo: 'Kumoa' };
const map: string = field.value;
field.editor?.undo();
// @ts-expect-error - not a text
field.strings = { nope: '' };
export { map };
export { points };
export { html };`;
	file('use.mts', TS);
	file('use.cts', TS);
	const tsc = join(root, 'node_modules/typescript/bin/tsc');
	const flags = [tsc, '--noEmit', '--strict', '--skipLibCheck', 'false', '--target', 'es2022', '--lib', 'es2022,dom'];
	run('node', [...flags, '--module', 'nodenext', 'use.mts', 'use.cts']);
	ok('TypeScript strict, nodenext, from ESM and CommonJS');
	run('node', [...flags, '--module', 'esnext', '--moduleResolution', 'bundler', 'use.mts']);
	ok('TypeScript strict, bundler');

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
	file('importmap.html', PAGE(`<script type="importmap">{ "imports": {
		"${pkg.name}": "/node_modules/${pkg.name}/dist/index.js", "${pkg.name}/": "/node_modules/${pkg.name}/dist/",
		"${pkg.name}/lang/de": "/node_modules/${pkg.name}/dist/lang/de.js" } }</script><script type="module" src="/main.js"></script>`));
	file('script.html', PAGE(`<script src="/node_modules/${pkg.name}/${pkg.unpkg}"></script>
		<script>window.editor = new imgmap({ pic_container: 'pic', lang: 'de' }); editor.loadImage('/sample.jpg'); editor.addNewArea();</script>`));

	const types = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg' };
	const browser = await chromium.launch();
	for (const url of ['/esbuild.html', '/dist/index.html', '/importmap.html', '/script.html']) {
		const page = await browser.newPage();
		const problems = [];
		page.on('pageerror', (e) => problems.push(e.message));
		await page.route('**/*', (route) => {
			const { pathname } = new URL(route.request().url());
			const path = pathname === '/sample.jpg' ? join(root, 'examples/example_files/sample1.jpg')
				: join(app, pathname.startsWith('/assets/') ? `dist${pathname}` : pathname);
			try { return route.fulfill({ body: readFileSync(path), contentType: types[extname(path)] }); }
			catch { problems.push(`404 ${pathname}`); return route.fulfill({ status: 404 }); }
		});
		await page.goto(`http://consumer.test${url}`);
		await page.waitForFunction(() => window.editor.strings.READY === 'Bereit' && window.editor.pic.complete);
		const box = await page.locator('#pic img').boundingBox();
		await page.mouse.click(box.x + 20, box.y + 20);
		await page.mouse.move(box.x + 60, box.y + 50, { steps: 3 });
		await page.mouse.move(box.x + 120, box.y + 90, { steps: 3 });
		await page.mouse.click(box.x + 120, box.y + 90);
		const { html, bind } = await page.evaluate(() => ({
			html: window.editor.getMapHTML(), bind: /native code/.test(Function.prototype.bind.toString())
		}));
		assert.match(html, /shape="rect".* coords="20,20,120,90"/);
		assert.equal(bind, true, 'Function.prototype.bind was replaced');
		assert.deepEqual(problems, []);
		ok(`Chromium ${url} -> ${html.match(/coords="[^"]*"/)[0]}`);
		await page.close();
	}
	for (const url of ['/tag-esbuild.html', '/tag-script.html']) {
		const page = await browser.newPage();
		await page.route('**/*', (route) => {
			const { pathname } = new URL(route.request().url());
			return route.fulfill({ path: pathname === '/sample.jpg' ? join(root, 'examples/example_files/sample1.jpg') : join(app, pathname) });
		});
		await page.goto(`http://consumer.test${url}`);
		await page.locator('imgmap-editor .imgmap-area').waitFor();
		assert.equal(await page.locator('imgmap-editor').evaluate((element) => element.value), '<map name="m"><area shape="rect" coords="1,2,30,40"></map>');
		ok(`Chromium ${url}`);
		await page.close();
	}
	await browser.close();
}
finally {
	if (process.env.KEEP) { console.log(`kept ${app}`); }
	else { rmSync(app, { recursive: true, force: true }); }
}
