/**
 *	Entry point of the script tag build: publishes the same globals as 2.x and
 *	keeps loading lang_*.js from next to the script.
 */
import { imgmap, imgmap_spawnObjects } from './imgmap.js';

imgmap.autoLoadStrings = true;
Object.assign(globalThis, { imgmap, imgmap_spawnObjects });
