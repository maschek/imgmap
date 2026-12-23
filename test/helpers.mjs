/**
 *	Shared fixtures. Pages are served straight from the working tree by request
 *	interception, so the tests need neither a web server nor network access.
 */
import { test as base, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { join, normalize } from 'node:path';

const root = join(import.meta.dirname, '..');

export { expect };

export const ORIGIN = 'http://imgmap.test';
export const IMAGE = '/demo/sample1.jpg';// 700x396

export const test = base.extend({
	/** A page with file serving set up. Fails the test on uncaught page errors. */
	page: async ({ page }, use) => {
		const errors = [];
		page.on('pageerror', (err) => errors.push(err.message));
		await page.route('**/*', (route) => {
			const url = new URL(route.request().url());
			// local files; only WebKit intercepts these
			if (url.protocol === 'blob:') { return route.continue(); }
			if (url.origin !== ORIGIN) { return route.abort(); }
			const path = join(root, normalize(url.pathname));
			return existsSync(path) ? route.fulfill({ path }) : route.fulfill({ status: 404 });
		});
		await use(page);
		expect(errors, 'uncaught errors in the page').toEqual([]);
	}
});
