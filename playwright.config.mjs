/**
 *	Test configuration - run with `npm test`.
 *
 *	The tests of the core and the tag use the sources, so they need no build.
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
		{ name: 'webkit', use: { ...devices['Desktop Safari'] } }
	]
});
