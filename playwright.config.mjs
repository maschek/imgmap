/**
 *	Test configuration - run with `npm test`.
 *
 *	The source is tested in all three browser engines. imgmap_packed.js, which is
 *	what users actually ship, gets the same tests in Chromium.
 */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: './test',
	testMatch: '*.spec.mjs',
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
		{ name: 'packed', use: { ...devices['Desktop Chrome'], library: 'imgmap_packed.js' } }
	]
});
