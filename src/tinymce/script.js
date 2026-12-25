/** The plugin for `external_plugins` or a script tag after that of the editor, with `<imgmap-editor>` in it. */
import { imgmap } from './index.js';

const { tinymce, hugerte } = /** @type {any} */ (globalThis);
for (const manager of new Set([tinymce, hugerte])) { manager?.PluginManager.add('imgmap', imgmap); }
