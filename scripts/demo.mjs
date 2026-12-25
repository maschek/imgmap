/**
 *	Serves the demo of the new core from the sources, without a build.
 *	Usage: npm run demo [-- port]
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const root = join(import.meta.dirname, '..'), port = Number(process.argv[2] ?? 8080);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg' };

createServer(({ url }, response) => {
	let pathname;
	// a malformed address must not end the server
	try { pathname = decodeURIComponent(new URL(url, 'http://localhost').pathname); } catch { response.writeHead(400).end(); return; }
	if (pathname === '/') { response.writeHead(302, { location: '/demo/' }).end(); return; }
	const path = join(root, normalize(pathname), pathname.endsWith('/') ? 'index.html' : '');
	// only what the demo needs, not the whole working directory
	const allowed = ['demo', 'src', 'node_modules/tinymce', 'node_modules/ckeditor5/dist/browser'].some((folder) => path.startsWith(join(root, folder) + '/'));
	if (!allowed || !existsSync(path) || !statSync(path).isFile()) { response.writeHead(404).end(); return; }
	response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
	createReadStream(path).pipe(response);
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/demo/`));
