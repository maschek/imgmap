/**
 *	ESLint configuration: browser modules in src/, demo/ and website/, Node modules
 *	for the build scripts, and tests that use both.
 */
import js from '@eslint/js';
import globals from 'globals';

export default [
	{
		ignores: ['dist/', 'docs/', 'build/', 'test/fixtures/']
	},

	js.configs.recommended,

	{
		files: ['src/**/*.js', 'demo/**/*.js', 'website/**/*.js'],
		languageOptions: {
			ecmaVersion: 'latest',
			sourceType: 'module',
			globals: { ...globals.browser, __IMGMAP_VERSION__: 'readonly' }
		},
		rules: {
			'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }]
		}
	},

	{
		files: ['scripts/**/*.mjs', 'eslint.config.mjs', 'playwright.config.mjs'],
		languageOptions: {
			ecmaVersion: 'latest',
			sourceType: 'module',
			globals: globals.node
		}
	},

	{
		// Tests run in Node, but pass functions to the browser to evaluate.
		files: ['test/**/*.mjs'],
		languageOptions: {
			ecmaVersion: 'latest',
			sourceType: 'module',
			globals: { ...globals.node, ...globals.browser }
		}
	}
];
