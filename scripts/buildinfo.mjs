/**
 *	Shared build metadata for the npm build scripts.
 *
 *	The version comes from package.json. The build number comes from
 *	build/build.properties when it exists (written by scripts/release.mjs), and
 *	otherwise falls back to whatever is currently stamped in imgmap.js - so a
 *	fresh clone or a CI checkout can build and package without a release step.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const propsFile = join(root, 'build', 'build.properties');

export function readProps(file = propsFile) {
	if (!existsSync(file)) { return {}; }
	const props = {};
	for (const line of readFileSync(file, 'utf8').split('\n')) {
		if (line.trimStart().startsWith('#')) { continue; }
		const m = line.match(/^\s*([\w.]+)\s*=\s*(.*?)\s*$/);
		if (m) { props[m[1]] = m[2]; }
	}
	return props;
}

export function readBuildInfo() {
	const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
	const source = readFileSync(join(root, 'imgmap.js'), 'utf8');
	const props = readProps();

	const stamped = (re) => (source.match(re) || [])[1];

	return {
		version: pkg.version,
		buildNumber: props.buildNumber || stamped(/this\.buildNumber\s*=\s*"(\d*)"/) || '0',
		buildDate: props.buildDate || stamped(/this\.buildDate\s*=\s*"(.*?)"/) || '',
		// Kept out of the current year so repeated builds of the same source are
		// byte-identical (CI checks the packed file for drift).
		copyrightYears: (source.match(/Copyright \(C\) ([\d\s-]+?) Adam Maschek/) || [])[1] || '2006'
	};
}
