/** Replaced with the version from package.json by scripts/build.mjs. */
declare const __IMGMAP_VERSION__: string;
/** Set by the lang_*.js files of the script build. */
declare const imgmapStrings: Record<string, string>;
// Old Internet Explorer and Opera; goes away together with that code.
declare const G_vmlCanvasManager: any;
declare const opera: any;
interface Window { opera?: any; defaultStatus?: string }
interface Navigator { userLanguage?: string }
