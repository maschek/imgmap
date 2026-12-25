/**
 *	Builds dist/ from src/:
 *
 *	  dist/core/index.js, *.d.ts            the core as one ES module, with types
 *	  dist/script/imgmap.js                 the same for a <script> tag, as the global imgmap
 *
 *	  dist/ui/index.js, lang/*.js, *.d.ts   the tag <imgmap-editor>, which uses dist/core
 *	  dist/script/imgmap-editor.js          the same for a <script> tag, with the core and all languages
 *
 *	  dist/tinymce/index.js, *.d.ts         the plugin for TinyMCE, which uses dist/ui
 *	  dist/script/imgmap-tinymce.js         the same for a <script> tag, with everything it needs
 *
 *	  dist/ckeditor5/index.js, *.d.ts       the plugin for CKEditor 5, which uses dist/ui and ckeditor5
 *	  dist/script/imgmap-ckeditor5.js       the same for a <script> tag, as the global imgmapCKEditor5
 *
 *	Usage: npm run build
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const root = join(import.meta.dirname, '..');
const src = join(root, 'src');
const dist = join(root, 'dist');
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

// Baseline "widely available" on 2026-01-01, the same set Vite 8 targets.
const target = ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'];
const banner = `/*! imgmap ${version} | (C) Adam Maschek | GPL-2.0-or-later | https://github.com/maschek/imgmap */`;
const common = {
	target,
	charset: 'utf8',
	legalComments: 'none',
	define: { __IMGMAP_VERSION__: JSON.stringify(version) },
	logLevel: 'warning'
};

rmSync(dist, { recursive: true, force: true });

await build({
	...common,
	entryPoints: [join(src, 'core/index.js')],
	outfile: join(dist, 'core/index.js'),
	bundle: true,
	format: 'esm',
	banner: { js: banner }
});
await build({
	...common,
	entryPoints: [join(src, 'core/index.js')],
	outfile: join(dist, 'script/imgmap.js'),
	bundle: true,
	format: 'iife',
	globalName: 'imgmap',
	minify: true,
	banner: { js: banner }
});

// The user interface. The core stays a file of its own, so that a page that uses both has it once
await build({
	...common,
	entryPoints: [join(src, 'ui/index.js')],
	outfile: join(dist, 'ui/index.js'),
	bundle: true,
	external: ['../core/index.js'],
	format: 'esm',
	banner: { js: banner }
});
await build({
	...common,
	entryPoints: readdirSync(join(src, 'ui/lang')).map((file) => join(src, 'ui/lang', file)),
	outdir: join(dist, 'ui/lang'),
	format: 'esm',
	banner: { js: banner }
});
await build({
	...common,
	entryPoints: [join(src, 'ui/script.js')],
	outfile: join(dist, 'script/imgmap-editor.js'),
	bundle: true,
	format: 'iife',
	minify: true,
	banner: { js: banner }
});

// The plugins for text editors. The core and the tag stay files of their own, for the same reason
const shared = ['core/index.js', 'ui/index.js', ...readdirSync(join(src, 'ui/lang')).map((file) => `ui/lang/${file}`)].map((file) => join(src, file));
for (const name of ['tinymce', 'ckeditor5']) {
	await build({
		...common,
		entryPoints: [join(src, name, 'index.js')],
		outfile: join(dist, name, 'index.js'),
		bundle: true,
		external: ['ckeditor5'],
		plugins: [{
			name: 'shared',
			setup({ onResolve }) {
				onResolve({ filter: /^\./ }, ({ path, resolveDir }) => {
					const file = join(resolveDir, path);
					return shared.includes(file) ? { path: `../${relative(src, file)}`, external: true } : undefined;
				});
			}
		}],
		format: 'esm',
		banner: { js: banner }
	});
}
await build({
	...common,
	entryPoints: [join(src, 'ckeditor5/index.js')],
	outfile: join(dist, 'script/imgmap-ckeditor5.js'),
	bundle: true,
	// that of the script build of CKEditor
	plugins: [{
		name: 'global',
		setup({ onResolve, onLoad }) {
			onResolve({ filter: /^ckeditor5$/ }, ({ path }) => ({ path, namespace: 'global' }));
			onLoad({ filter: /.*/, namespace: 'global' }, () => ({ contents: 'module.exports = globalThis.CKEDITOR;' }));
		}
	}],
	format: 'iife',
	globalName: 'imgmapCKEditor5',
	minify: true,
	banner: { js: banner }
});
await build({
	...common,
	entryPoints: [join(src, 'tinymce/script.js')],
	outfile: join(dist, 'script/imgmap-tinymce.js'),
	bundle: true,
	format: 'iife',
	minify: true,
	banner: { js: banner }
});

const tsc = join(dirname(createRequire(import.meta.url).resolve('typescript/package.json')), 'bin/tsc');
execFileSync(process.execPath, [tsc, '-p', join(root, 'tsconfig.json')], { stdio: 'inherit' });

for (const file of ['core/index.js', 'script/imgmap.js', 'ui/index.js', 'script/imgmap-editor.js', 'tinymce/index.js', 'script/imgmap-tinymce.js', 'ckeditor5/index.js', 'script/imgmap-ckeditor5.js']) {
	const code = readFileSync(join(dist, file));
	console.log(`dist/${file.padEnd(28)} ${code.length} B, ${gzipSync(code, { level: 9 }).length} B gzip`);
}
