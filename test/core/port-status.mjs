/**
 *	Compares the titles of the 2.x tests with those ported to the new core.
 *	Usage: node test/core/port-status.mjs
 */
import { execFileSync } from 'node:child_process';

const root = new URL('../..', import.meta.url);
const list = (...args) => {
	const { suites } = JSON.parse(execFileSync('npx', ['playwright', 'test', '--list', '--reporter=json', '--project=chromium', ...args], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }));
	const tests = new Map();
	const walk = (suite, path) => {
		for (const spec of suite.specs ?? []) { tests.set([...path, spec.title].join(' › '), spec.tags); }
		for (const child of suite.suites ?? []) { walk(child, [...path, child.title]); }
	};
	for (const suite of suites) { walk(suite, [suite.title.split('/').pop()]); }
	return tests;
};

/** Why tests were not ported; the first match counts. */
const REASONS = [
	['GUI of example 1', /^(gui|file)\.spec|example1|wiki output|in the GUI|another image replaces|zooming before the image has arrived|css output is escaped|CSS output in percentages|ASP\.NET output|editing the code/],
	['highlighter mode', /^highlighter\.spec|the highlighter follows/],
	['bezier', /bezier/],
	['preview mode', /preview/i],
	['pending areas, which do not exist any more', /pending area|initArea|initialized by the integrator/],
	['conversion between shapes', /converts /],
	['editor2 mode; there is only one mode now', /editor2/],
	['language files and status messages', /language/],
	['removed options and flags', /cache-busting|self_closing|noscale|bounding_box|preserve returns/],
	['an existing image instead of a url (useImage)', /useImage/],
	['internal function', /_updatecoords/],
	['the order of the 17 callbacks; replaced by the events in editor.spec', /^callbacks\.spec/],
	['placed by the browser now, nothing is measured', /when the page moves the image/],
	['drawing an area that came without coordinates; updateArea() gives it some', /a missing rect can be drawn/],
	['covered by the audit tests in editor.spec (H1, H2)', /leaves the built-in functions|removeEvent detaches/],
	['no strings yet', /gets its strings/]
];

const old = list('--grep-invert', '@core', 'test/[a-z-]+.spec.mjs'), ported = list('test/core/ported');
const left = [...old.keys()].filter((title) => !ported.has(title)), extra = [...ported.keys()].filter((title) => !old.has(title));
const changed = [...ported].filter(([, tags]) => tags.includes('changed'));
const reasons = Map.groupBy(left, (title) => REASONS.find(([, pattern]) => pattern.test(title))?.[0] ?? 'UNEXPLAINED');

console.log(`2.x tests: ${old.size}`);
console.log(`ported, same expectations: ${ported.size - changed.length}`);
console.log(`ported, @changed expectations: ${changed.length}`);
for (const [title] of changed) { console.log(`  ${title}`); }
console.log(`not ported: ${left.length}`);
for (const [reason, titles] of reasons) { console.log(`  ${titles.length} ${reason}`); }
if (reasons.has('UNEXPLAINED')) { console.log(reasons.get('UNEXPLAINED').join('\n')); }
if (extra.length) { console.log('not in 2.x:', extra); process.exitCode = 1; }
