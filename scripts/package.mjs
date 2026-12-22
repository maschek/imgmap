/**
 *	Builds the distributable ZIPs: one per WYSIWYG editor plugin, plus the full
 *	release archive. Replaces the Ant "build_tiny", "build_tiny3", "build_fck",
 *	"build_xinha", "build_plugins" and "zipall" targets.
 *
 *	Only files tracked by git are packaged, so local files lying around in the
 *	working tree (.envrc, notes, ...) never end up in an archive.
 *
 *	Files are streamed straight into the archives, so no temp/ directory is
 *	created or deleted along the way.
 *
 *	Usage: npm run package            (all plugins + release zip)
 *	       npm run package -- xinha   (only the named plugin(s))
 */
import { execFileSync } from 'node:child_process';
import { createWriteStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, posix, relative, sep } from 'node:path';
import { ZipArchive } from 'archiver';

const root = join(import.meta.dirname, '..');
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

/** Files every plugin package ships, as [source, destination] pairs. */
function commonPayload(dest) {
	const files = [
		['changelog', `${dest}/changelog`],
		['license_GPL.txt', `${dest}/license_GPL.txt`]
	];
	for (const file of readdirSync(join(root, 'dist/script')).filter((f) => f.endsWith('.js'))) {
		files.push([`dist/script/${file}`, `${dest}/jscripts/${file}`]);
	}
	return files;
}

const PLUGINS = [
	{
		name: 'tinymce',
		zip: `plugin_tinymce_${version}.zip`,
		src: 'examples/example_tiny_files/tinymce/jscripts/tiny_mce/plugins/imgmap',
		dest: 'imgmap',
		rewrites: {
			'popup.html': [[/\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/dist\/script\/imgmap\.js/i, 'jscripts/imgmap.js']]
		}
	},
	{
		name: 'tinymce3',
		zip: `plugin_tinymce3_${version}.zip`,
		src: 'examples/example_tiny3_files/tinymce/jscripts/tiny_mce/plugins/imgmap',
		dest: 'imgmap',
		rewrites: {
			'popup.html': [[/\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/\.\.\/dist\/script\/imgmap\.js/i, 'jscripts/imgmap.js']]
		}
	},
	{
		name: 'fck',
		zip: `plugin_fck_${version}.zip`,
		src: 'examples/example_fck_files/imgmap',
		dest: 'imgmap',
		rewrites: {
			'popup.html': [[/\.\.\/\.\.\/\.\.\/dist\/script\/imgmap\.js/i, 'jscripts/imgmap.js']]
		}
	},
	{
		name: 'xinha',
		zip: `plugin_xinha_${version}.zip`,
		src: 'examples/example_xinha_files/ImageMap',
		dest: 'ImageMap',
		rewrites: {
			'popup.html': [
				[/\.\.\/\.\.\/\.\.\/dist\/script\/imgmap\.js/i, 'jscripts/imgmap.js'],
				[/\.\.\/xinha\/popups\/popup\.js/i, '../../popups/popup.js']
			],
			'ImageMap.js': [[/.\.\.\/\.\.\/\.\.\/.\s+\+\s+plugin_base/i, 'plugin_base']]
		}
	}
];

/** Patterns excluded from the full release archive. */
const RELEASE_EXCLUDES = [
	/^\.git(\/|$)/, /^\.github(\/|$)/, /^node_modules(\/|$)/, /^build(\/|$)/,
	/^temp(\/|$)/, /^docs(\/|$)/, /\.zip$/, /^package-lock\.json$/
];

function walk(dir, base = dir) {
	const out = [];
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) {
			out.push(...walk(full, base));
		}
		else {
			out.push(relative(base, full).split(sep).join(posix.sep));
		}
	}
	return out;
}

/**
 *	The files to package from, relative to the root. An unpacked release has no
 *	git repository; there, and only there, it is whatever is in the directory.
 */
function listSourceFiles() {
	if (!existsSync(join(root, '.git'))) { return walk(root); }
	return execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
		.split('\0').filter(Boolean);
}

const sourceFiles = listSourceFiles();

function createArchive(zipName) {
	const archive = new ZipArchive({ zlib: { level: 9 } });
	const outPath = join(root, zipName);
	const stream = createWriteStream(outPath);
	const done = new Promise((resolve, reject) => {
		stream.on('close', () => resolve(archive.pointer()));
		archive.on('warning', reject);
		archive.on('error', reject);
	});
	archive.pipe(stream);
	return { archive, done, outPath };
}

function report(zipName, bytes) {
	const md5 = createHash('md5').update(readFileSync(join(root, zipName))).digest('hex');
	console.log(`  ${zipName.padEnd(34)} ${(bytes / 1024).toFixed(0).padStart(6)} kB  md5 ${md5}`);
}

async function buildPlugin(plugin) {
	const srcDir = join(root, plugin.src);
	if (!existsSync(srcDir)) {
		throw new Error(`Plugin source missing: ${plugin.src}`);
	}
	const { archive, done } = createArchive(plugin.zip);

	const prefix = `${plugin.src}/`;
	for (const file of sourceFiles.filter((f) => f.startsWith(prefix))) {
		const rel = file.slice(prefix.length);
		const rules = plugin.rewrites[rel];
		if (rules) {
			let content = readFileSync(join(srcDir, rel), 'utf8');
			for (const [pattern, replacement] of rules) {
				if (!pattern.test(content)) {
					throw new Error(`${plugin.name}: pattern ${pattern} not found in ${rel}`);
				}
				content = content.replace(pattern, replacement);
			}
			archive.append(content, { name: `${plugin.dest}/${rel}` });
		}
		else {
			archive.file(join(srcDir, rel), { name: `${plugin.dest}/${rel}` });
		}
	}

	for (const [from, to] of commonPayload(plugin.dest)) {
		archive.file(join(root, from), { name: to });
	}

	await archive.finalize();
	report(plugin.zip, await done);
}

async function buildRelease() {
	const zipName = `imgmap_${version}.zip`;
	const { archive, done } = createArchive(zipName);

	for (const rel of sourceFiles) {
		if (RELEASE_EXCLUDES.some((re) => re.test(rel))) { continue; }
		archive.file(join(root, rel), { name: rel });
	}

	archive.directory(join(root, 'dist'), 'dist');

	await archive.finalize();
	report(zipName, await done);
}

const only = process.argv.slice(2);
const selected = only.length
	? PLUGINS.filter((p) => only.includes(p.name))
	: PLUGINS;

if (only.length && selected.length !== only.length) {
	const known = PLUGINS.map((p) => p.name).join(', ');
	throw new Error(`Unknown plugin(s): ${only.filter((n) => !PLUGINS.some((p) => p.name === n))}. Known: ${known}`);
}

if (!existsSync(join(root, 'dist/script/imgmap.js'))) {
	throw new Error('dist/ is missing - run `npm run build` first');
}

console.log(`Packaging imgmap ${version}`);
for (const plugin of selected) {
	await buildPlugin(plugin);
}
if (!only.length) {
	await buildRelease();
}
