/**
 *	Builds the website, a static page around <imgmap-editor>, or serves it from the sources.
 *	Everything is under /imagemap/, the address on www.maschek.hu; see website/README.md.
 *
 *	Usage: npm run build:website            writes build/website/
 *	       npm run website [-- port]        with the headers of the real one
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = join(import.meta.dirname, '..'), source = join(root, 'website');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

/** The headers of all files, in the format of Netlify. */
export const headers = Object.fromEntries(readFileSync(join(source, '_headers'), 'utf8').split('\n')
	.filter((line) => line.startsWith('  ')).map((line) => line.trim().split(/: (.*)/s, 2)));

/** @returns {Promise<Map<string, Uint8Array>>} the contents by path */
export async function buildWebsite() {
	const { outputFiles } = await build({
		entryPoints: [join(source, 'site.js')],
		bundle: true,
		format: 'esm',
		minify: true,
		write: false,
		charset: 'utf8',
		target: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'],
		logLevel: 'warning'
	});
	return new Map([
		['_headers', readFileSync(join(source, '_headers'))],
		['imagemap/site.js', outputFiles[0].contents],
		...['index.html', 'site.css', 'theme.js', 'icon.svg', 'floor-plan.svg'].map((name) => /** @type {[string, Uint8Array]} */ ([`imagemap/${name}`, readFileSync(join(source, name))]))
	]);
}

/** What the server answers. @param {Map<string, Uint8Array>} files @param {string} pathname */
export function answer(files, pathname) {
	const name = pathname.slice(1).replace(/^imagemap\/?$/, 'imagemap/index.html');
	const body = name === '_headers' ? undefined : files.get(name);
	return body ? { status: 200, headers: { ...headers, 'content-type': TYPES[extname(name)] }, body } : { status: 404, headers, body: '' };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	if (process.argv[2] === '--serve') {
		const port = Number(process.argv[3] ?? 8090);
		createServer(async ({ url }, response) => {
			try {
				const { pathname } = new URL(url, 'http://localhost');
				if (pathname === '/') { response.writeHead(302, { location: '/imagemap/' }).end(); return; }
				const { status, headers, body } = answer(await buildWebsite(), pathname);
				response.writeHead(status, { ...headers, 'cache-control': 'no-cache' }).end(body);
			} catch (error) { response.writeHead(500).end(String(error)); }
		}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/imagemap/`));
	}
	else {
		const folder = join(root, 'build/website');
		rmSync(folder, { recursive: true, force: true });
		for (const [name, contents] of await buildWebsite()) {
			mkdirSync(dirname(join(folder, name)), { recursive: true });
			writeFileSync(join(folder, name), contents);
			console.log(`build/website/${name.padEnd(28)} ${contents.length} B`);
		}
	}
}
