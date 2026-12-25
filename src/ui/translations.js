/** All languages but English, for the builds that choose one themselves. The names are those of the files in `lang/`. */
import de from './lang/de.js';
import es from './lang/es.js';
import fr from './lang/fr.js';
import hu from './lang/hu.js';
import ko from './lang/ko.js';
import lv from './lang/lv.js';
import pl from './lang/pl.js';
import pt from './lang/pt.js';
import tr from './lang/tr.js';

/** @type {Record<string, typeof de>} */
export const translations = { de, es, fr, hu, ko, lv, pl, pt, tr };
