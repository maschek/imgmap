/** The texts around the editor in other languages. The help is English only. */
const de = {
	restored: 'Ihre letzte Imagemap ist wieder da.', example: 'Beispiel ausprobieren', 'url-label': 'oder aus dem Web', open: 'Öffnen',
	'show-help': 'Hilfe', theme: 'Hell oder dunkel', light: 'Hell', dark: 'Dunkel', auto: 'Wie das Gerät', 'help-title': 'Hilfe', close: 'Schließen'
};
const messages = {
	en: { confirm: 'This replaces your map. Continue?', badAddress: 'The image cannot be loaded from this address. Save it on your computer and open it from there.' },
	de: { confirm: 'Das ersetzt Ihre Imagemap. Fortfahren?', badAddress: 'Das Bild kann von dieser Adresse nicht geladen werden. Speichern Sie es auf Ihrem Computer und öffnen Sie es von dort.' }
};

/** Translates the page. Icons have their text in the tooltip. @param {string} language */
export function translate(language) {
	if (language !== 'de') { return messages.en; }
	for (const [id, text] of Object.entries(de)) {
		const element = /** @type {HTMLElement} */ (document.getElementById(id));
		element.lang = 'de';
		if (!element.title) { element.textContent = text; continue; }
		element.title = text;
		(element.querySelector('input') ?? element).setAttribute('aria-label', text);
	}
	return messages.de;
}
