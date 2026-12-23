/** Opening an image from the computer: chosen, dropped or pasted, and what happens to the areas then. Also a page with a map. */
import { h } from './dom.js';

/** @param {DataTransfer | null} data  Its first image, or else the first file, to say that it is none. */
const fileOf = (data) => {
	const files = [...data?.files ?? []];
	return files.find(({ type }) => type.startsWith('image/')) ?? files[0];
};

/**
 *	@param {HTMLElement} element  The whole editor, where files can be dropped.
 *	@param {typeof import('./lang/en.js').default} t
 *	@param {object} page
 *	@param {() => boolean} page.isAllowed  Whether the user may open images.
 *	@param {() => boolean} page.hasAreas
 *	@param {(event: ClipboardEvent) => boolean} page.isText  Whether something is pasted into a text.
 *	@param {(file: File, keep: boolean) => void} page.open
 *	@param {(file: File) => void} page.openMap  For HTML.
 */
export function createOpener(element, t, { isAllowed, hasAreas, isText, open, openMap }) {
	const input = h('input', { type: 'file', accept: 'image/*', hidden: true });
	input.addEventListener('change', () => {
		const file = input.files?.[0];
		if (file) { ask(file); }
		input.value = '';// so that the same file can be chosen again
	});

	/** What the question is about. @type {((keep: boolean) => void) | undefined} */
	let waiting;
	/** @param {string} value @param {string} label @param {string} look */
	const answer = (value, label, look) => {
		const button = h('button', { type: 'button', class: look }, label);
		button.addEventListener('click', () => dialog.close(value));
		return button;
	};
	const title = h('h2', { id: 'keep-title' }), text = h('p', { id: 'keep-text' });
	const keepButton = answer('keep', t.keep, 'primary'), removeButton = answer('remove', '', 'secondary');
	const dialog = h('dialog', { class: 'dialog', 'aria-labelledby': 'keep-title', 'aria-describedby': 'keep-text' },
		title, text, h('div', { class: 'answers' }, keepButton, removeButton, answer('', t.cancel, 'secondary')));
	dialog.addEventListener('close', () => {
		const run = waiting;
		waiting = undefined;
		if (run && dialog.returnValue) { run(dialog.returnValue === 'keep'); }
	});

	/**
	 *	Asks before the areas are replaced.
	 *	@param {(keep: boolean) => void} run  With the answer, but not if it is to cancel.
	 *	@param {boolean} [canKeep]  False if what comes has areas of its own.
	 */
	function askToReplace(run, canKeep = true) {
		waiting = run;// another one while the question is open takes the place of the first
		title.textContent = canKeep ? t.keepTitle : t.replaceTitle;
		text.textContent = canKeep ? t.keepText : t.replaceText;
		keepButton.hidden = !canKeep;
		removeButton.textContent = canKeep ? t.removeAreas : t.replace;
		removeButton.className = canKeep ? 'secondary' : 'primary';
		if (dialog.open) { return; }
		dialog.returnValue = '';// stays that with Escape
		dialog.showModal();
	}

	/** Opens a file, but asks before if there are areas. @param {File} file */
	function ask(file) {
		if (file.type === 'text/html' || /\.html?$/i.test(file.name)) { openMap(file); return; }
		if (hasAreas()) { askToReplace((keep) => open(file, keep)); }
		else { open(file, false); }
	}

	/** @param {DragEvent} event */
	const hasFile = (event) => isAllowed() && Boolean(event.dataTransfer?.types.includes('Files'));
	for (const type of /** @type {const} */ (['dragenter', 'dragover'])) {
		element.addEventListener(type, (event) => {
			if (!hasFile(event)) { return; }
			event.preventDefault();
			if (event.dataTransfer) { event.dataTransfer.dropEffect = 'copy'; }
			element.classList.add('is-dropping');
		});
	}
	element.addEventListener('dragleave', ({ relatedTarget }) => {
		if (!element.contains(/** @type {Node | null} */ (relatedTarget))) { element.classList.remove('is-dropping'); }
	});
	element.addEventListener('drop', (event) => {
		element.classList.remove('is-dropping');
		if (!hasFile(event)) { return; }
		event.preventDefault();// the browser would leave the page and show the file
		const file = fileOf(event.dataTransfer);
		if (file) { ask(file); }
	});

	/** @param {ClipboardEvent} event */
	function paste(event) {
		const { clipboardData: data } = event, file = fileOf(data);
		// eg. office programs add a picture of the text
		if (event.defaultPrevented || !isAllowed() || !file?.type.startsWith('image/') || (isText(event) && data?.types.includes('text/plain'))) { return; }
		event.preventDefault();
		ask(file);
	}
	// Safari sends it to the body if the focus is not in a text, so the document has to be asked,
	// but only while the focus is in the editor: there may be others
	const release = () => document.removeEventListener('paste', paste);
	element.addEventListener('focusin', () => document.addEventListener('paste', paste));
	element.addEventListener('focusout', release);

	return { elements: [input, dialog], ask, askToReplace, choose: () => input.click(), /** When the editor is taken out of the page, which is no `focusout`. */ release };
}
