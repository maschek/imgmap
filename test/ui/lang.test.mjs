/** The languages. That no text is missing is a matter of the types: `npm run check:types`. */
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import en from '../../src/ui/lang/en.js';
import { textsFor } from '../../src/ui/host.js';
import { translations } from '../../src/ui/translations.js';

const wordsIn = (text) => (text.match(/\{\w+\}/g) ?? []).sort();

test('all files are used, and the plugins have their words, too', () => {
	const files = readdirSync(new URL('../../src/ui/lang', import.meta.url)).map((file) => file.replace('.js', '')).filter((code) => code !== 'en');
	assert.deepEqual(Object.keys(translations).sort(), files.sort());
	for (const code of files) { assert.notEqual(textsFor(code), textsFor('en'), code); }
});

test('the codes of the text editors are understood', () => {
	for (const code of ['ko_KR', 'ko-KR', 'KO']) { assert.equal(textsFor(code), textsFor('ko')); }
	assert.equal(textsFor('pt-br'), textsFor('pt_PT'));
	for (const code of ['kab', '', undefined]) { assert.equal(textsFor(code), textsFor('en')); }
});

for (const [code, strings] of Object.entries(translations)) {
	test(`${code} has the same words to fill in`, () => {
		for (const [key, text] of Object.entries(en)) {
			assert.ok(strings[key], key);
			assert.deepEqual(wordsIn(strings[key]), wordsIn(text), key);
		}
		// the hint names the button
		assert.ok(strings.hintPolyMore.includes(strings.finish), 'finish');
	});
}
