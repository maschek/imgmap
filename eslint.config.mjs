/**
 *	ESLint configuration - replaces the old Ant "jslint" target, which fetched
 *	jslint.js over HTTP and ran it through Rhino.
 *
 *	Two environments: the library itself is old-school browser script code
 *	(ES5, globals, no modules), while the build scripts under scripts/ are
 *	modern Node ESM.
 */
import js from '@eslint/js';
import globals from 'globals';

export default [
	{
		// Build output, vendored third-party code (jQuery, ExtJS, TinyMCE,
		// FCKeditor, Xinha, QUnit, the AIR aliases) and the plugin glue written
		// against those editors' APIs are all out of scope. What is left is the
		// code this project actually owns - the same set the old Ant "jslint"
		// target checked, plus the language files and the build scripts.
		ignores: [
			'imgmap_packed.js',
			'excanvas.js',
			'docs/',
			'build/',
			'test/fixtures/',
			'examples/example1_files/js/',
			'examples/example_air_files/AIRAliases.js',
			'examples/example_air_files/AIRIntrospector.js',
			'examples/example_air_files/imgmap.js',
			'examples/example_extjs_files/',
			'examples/example_fck_files/',
			'examples/example_tiny_files/',
			'examples/example_tiny3_files/',
			'examples/example_xinha_files/'
		]
	},

	js.configs.recommended,

	{
		// The library, the language files and the example/plugin glue code.
		files: ['**/*.js'],
		languageOptions: {
			ecmaVersion: 5,
			sourceType: 'script',
			globals: {
				...globals.browser,
				imgmap: 'writable',
				imgmapStrings: 'writable',
				imgmap_spawnObjects: 'writable',
				G_vmlCanvasManager: 'readonly',
				air: 'readonly'
			}
		},
		rules: {
			// This is 2006-era code that predates strict equality being the
			// norm; flag the genuinely dangerous patterns, not the old style.
			'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
			// The library declares the globals it exports (imgmap, imgmapStrings);
			// that is the intended pattern here, not an accidental shadow.
			'no-redeclare': ['error', { builtinGlobals: false }]
		}
	},

	{
		// Language files exist purely to publish imgmapStrings as a global.
		files: ['lang_*.js', 'examples/**/lang_*.js'],
		rules: { 'no-unused-vars': 'off' }
	},

	{
		// Example UI glue. Its top-level functions are the page's API - they are
		// called from inline onclick= handlers in the HTML, so "unused" only
		// means anything for locals here. myimgmap and rewriteURLs are shared
		// across the two files that make up the AIR example.
		files: ['examples/**/default_interface.js', 'examples/**/air.js'],
		languageOptions: {
			globals: { myimgmap: 'writable', rewriteURLs: 'writable' }
		},
		rules: {
			'no-unused-vars': ['error', { vars: 'local', args: 'none', caughtErrors: 'none' }]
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
