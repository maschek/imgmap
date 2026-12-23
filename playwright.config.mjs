/**
 *	Test configuration - run with `npm test`.
 *
 *	The script build is tested in all three browser engines, the ES modules in
 *	Chromium. Run `npm run build` first.
 */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: './test',
	testMatch: '**/*.spec.mjs',
	outputDir: './build/test-results',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	timeout: 15000,
	reporter: process.env.CI ? [['github'], ['list']] : 'list',
	use: { locale: 'en-US' },
	projects: [
		{ name: 'chromium', use: { ...devices['Desktop Chrome'] } },
		{ name: 'firefox', use: { ...devices['Desktop Firefox'] } },
		{ name: 'webkit', use: { ...devices['Desktop Safari'] } },
		{
			name: 'esm',
			use: { ...devices['Desktop Chrome'], build: 'esm' },
			testIgnore: ['**/test/core/**', '**/test/ui/**', '**/test/website/**'],// always ES modules
			// these two are about finding files next to the script tag
			grepInvert: /has sensible defaults|falls back to English when the language file is missing/
		}
	]
});
