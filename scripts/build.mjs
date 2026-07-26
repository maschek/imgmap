/**
 *	Minifies imgmap.js into imgmap_packed.js using esbuild.
 *	Replaces the old Ant "compress" target (custom_rhino.jar -c + jsmin).
 *
 *	Usage: npm run build
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { readBuildInfo, root } from './buildinfo.mjs';

const src = join(root, 'imgmap.js');
const out = join(root, 'imgmap_packed.js');

const info = readBuildInfo();
const source = readFileSync(src, 'utf8');

// imgmap.js is a plain browser script that defines the global `imgmap`
// constructor, so it is minified in place - no bundling, no format wrapper
// (an IIFE would hide the global). Top-level names are never renamed by
// esbuild outside of bundle mode, so `imgmap` stays reachable.
// No year in the banner: it is not needed for the notice to hold, and keeping
// it out means repeated builds of the same source stay byte-identical.
const banner =
	`/*! imgmap ${info.version} (build ${info.buildNumber}) | ` +
	`(C) Adam Maschek | GPL-2.0-or-later | http://www.maschek.hu/imagemap/ */`;

const result = await build({
	entryPoints: [src],
	outfile: out,
	bundle: false,
	minify: true,
	target: 'es5',
	charset: 'utf8',
	legalComments: 'none',
	banner: { js: banner },
	logLevel: 'info',
	metafile: true
});

const bytes = Object.values(result.metafile.outputs)[0].bytes;
console.log(
	`imgmap_packed.js written: ${(bytes / 1024).toFixed(1)} kB ` +
	`(from ${(Buffer.byteLength(source) / 1024).toFixed(1)} kB source)`
);

// esbuild does not emit a trailing newline; keep the file POSIX-friendly.
const packed = readFileSync(out, 'utf8');
if (!packed.endsWith('\n')) {
	writeFileSync(out, packed + '\n');
}
