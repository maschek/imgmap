/**
 *	Builds the release archive: the files of the repository and dist/.
 *
 *	Only files tracked by git are packaged, so local files lying around in the
 *	working tree (.envrc, notes, ...) never end up in it.
 *
 *	Usage: npm run package
 */
import { execFileSync } from 'node:child_process';
import { createWriteStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, posix, relative, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { ZipArchive } from 'archiver';

const root = join(import.meta.dirname, '..');
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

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

if (!existsSync(join(root, 'dist/script/imgmap.js'))) {
	throw new Error('dist/ is missing - run `npm run build` first');
}

const zipName = `imgmap_${version}.zip`;
const archive = new ZipArchive({ zlib: { level: 9 } });
archive.on('warning', (warning) => { throw warning; });
const written = pipeline(archive, createWriteStream(join(root, zipName)));
for (const file of listSourceFiles()) {
	if (!RELEASE_EXCLUDES.some((pattern) => pattern.test(file))) { archive.file(join(root, file), { name: file }); }
}
archive.directory(join(root, 'dist'), 'dist');
await archive.finalize();
await written;

const md5 = createHash('md5').update(readFileSync(join(root, zipName))).digest('hex');
console.log(`${zipName}  ${(archive.pointer() / 1024).toFixed(0)} kB  md5 ${md5}`);
