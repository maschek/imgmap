/** `<imgmap-editor>` for a script tag, with all languages. */
import { define, ImgmapEditorElement } from './element.js';
import { translations } from './translations.js';

ImgmapEditorElement.translations = translations;
define();
