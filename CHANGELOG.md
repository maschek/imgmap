# Changelog #

Version 3.1.0 (2026-12-25)
  * New: a plugin for TinyMCE 6, 7 and 8 and for HugeRTE, from `@maschek/imgmap/tinymce`, or `dist/script/imgmap-tinymce.js` for `external_plugins`. A button, a menu item and an item for the context menu open the editor for the selected image. `npm run demo` shows it.
  * New: a plugin for CKEditor 5, from `@maschek/imgmap/ckeditor5`, or `dist/script/imgmap-ckeditor5.js`. It keeps image maps in the content, which CKEditor removes by default, and has a button for the toolbars and the menu bar that opens the editor for the selected image.
  * New: the languages of 2.x are back in the tag: Spanish, French, Hungarian, Latvian, Polish, Portuguese and Turkish. Korean is new. The plugins take the language of the text editor, the script build that of the page, and the website that of the browser.
  * `focus()` of the tag `<imgmap-editor>` focuses the editor, where its keys work. Before, it did nothing.
  * The tag fits the image one frame after its size has changed, to avoid the rare error "ResizeObserver loop completed with undelivered notifications".

Version 3.0.0 (2026-12-24)
  * Published on npm as `@maschek/imgmap`: ES modules with types, and script builds in `dist/script/`.
  * `imgmap` is replaced by a rewritten core, `ImageMapEditor`, with another API and without compatibility with 2.x. [MIGRATION.md](MIGRATION.md) says what to change. It is the main import of the package; `dist/script/imgmap.js` has it as `imgmap.ImageMapEditor`. `npm run demo` shows it. Compared with 2.x:
    * Areas are plain data and are drawn in one SVG, which is faster, sharp at every zoom, and works with touch and keyboard.
    * Undo and redo are built in.
    * Where areas overlap, the first one is on top, as in browsers; 2.x shows the last one. A new area is put before those that it covers.
    * With the `select` tool any area can be changed; with a shape only the selected one, so that others can be drawn on top.
    * Corners of polygons can be added and removed.
    * Attributes and valid coordinates are written as they were read; nothing is added.
    * `loadImage()` also takes an image element of the page, which stays as it is. This replaces `useImage()`.
    * `getCode()` returns the code with the image: as HTML, as HTML with a script that fits the areas to an image that shrinks with the page, as links in an SVG, or for MediaWiki. CSS and ASP.NET output will not come. As in 2.x, a comment in the code names the editor; `getMapHTML()` and the value of the tag are without it.
    * `preview` shows how the areas behave in the page. Links are not opened, but reported by the event `follow`, so nothing in a map of somebody else can run.
    * Texts can be translated with the option `strings`.
    * `loadImage()` with `keep` leaves the areas, eg. for a new version of the image. `picture` and `updatePicture()` hold its address and description.
    * No bezier areas, no highlighter mode and no conversion between shapes.
  * New: the tag `<imgmap-editor>` from `@maschek/imgmap/ui`, the user interface that replaces example 1. It is a field of a form, isolated from the styles of the page, and works on phones and in dialogs. `npm run demo` shows it. In English and German so far.
    * With `openable` images from the computer can be opened: chosen, dropped or pasted. It asks whether to keep the areas. A map can be pasted before its image is there. The slot `start` is for more ways to start, such as an example.
    * A map can also be imported from the file of a page, chosen in the HTML tab or dropped on the editor, and the code can be downloaded as a page.
    * With a mouse, the size of the image and the position in it are shown on large screens.
    * The list shows the part of the image that each area covers, with its outline. Icons move when they are used, unless the system asks for less motion.
    * Works on phones held sideways. The keys are for the image again after a click on a tool.
  * Removed the examples, `imgmap_packed.js`, the `lang_*.js` files, and the plugins for TinyMCE 2.x and 3.x, FCKeditor and Xinha. They stay on the `2.x` branch.
  * Removed excanvas. The script build needs Chrome/Edge 111, Firefox 114 or Safari 16.4. Build number and date are gone, `version` is what identifies a build.

Version 2.3.2 (unreleased)
  * Fixed the Delete key also removing the area that was selected earlier in another editor on the same page.

Version 2.3.1 (2026-12-22)
  * Fixed `Function.prototype.bind` being replaced for the whole page with a version that ignored preset arguments, which broke other scripts such as CKEditor 5.
  * Fixed the Delete key removing the selected area while typing in a text field.
  * Fixed areas moving when a map is loaded: circles centred on the top edge of the image (`100,0,50` became `100,100,50`), and negative coordinates, which lost their minus sign. Coordinates separated by spaces are now also read correctly if they have a single digit.
  * Fixed attributes of areas being lost when a map is loaded and saved: `rel`, `class`, `id`, `data-*`, `aria-label` and all others are now kept as they are, as is the case of window names in `target`.
  * Fixed areas with `shape="default"` or without coordinates turning into rectangles with `coords="undefined"`, and the preview failing with them. They are now kept, but not shown in the editor. Example 1: they are also kept by undo, the autosave and changes of the output, and `default` is written to the wiki output.
  * Loading and zooming maps with many areas is much faster (1000 areas load in about 0.1 s instead of several seconds), as is dragging the vertices of very large polygons. Areas are also placed correctly if the page moves the image meanwhile.

Version 2.3 (2026-12-22)
  * Build tooling moved from Ant + Rhino + JSMin to npm + esbuild (`npm run build`, `npm run release`).
  * Ant removed entirely. Plugin and release packaging is now `npm run package` (scripts/package.mjs); the TinyMCE 2.x/3.x, FCKeditor and Xinha packages are unchanged in layout and contents.
  * Documentation builds with the maintained JSDoc package (`npm run docs`) instead of the abandoned JSDoc Toolkit 2; the custom outline2 template was dropped.
  * Added GitHub Actions CI (build, packaging and a check that the committed `imgmap_packed.js` is current) and a release workflow that publishes the ZIPs to GitHub Releases.
  * Removed Adobe AIR support: the packaging target, the AIR example and the AIR specific code in the library and examples.
  * Removed the Google Code upload target, long dead.
  * Replaced the JSLint-over-Rhino check with ESLint (`npm run lint`), which runs offline and in CI.
  * Fixed the issues ESLint reported: a duplicate `var found` in `setup()`, three `hasOwnProperty` calls now made via `Object.prototype`, four redundant regex escapes, a stale `/*global*/` pragma, and some dead locals in the example interface code.
  * Added an automated browser test suite (`npm test`, Playwright) that runs in CI against Chromium, Firefox and WebKit, and against `imgmap_packed.js`.
  * Added config option `cache_busting` (default `true`); set it to `false` to have `loadImage` use the image url without a timestamp. The wiki output of example 1 no longer contains the timestamp (#31).
  * Example 1: images on your computer are opened directly in the browser as soon as they are chosen. This replaces the PHP image uploader (#37).
  * Fixed `loadImage` keeping old areas in preview mode, getting stuck in an unfinished drawing, and keeping the forced size of the previous image. Example 1: fixed zooming before the image has loaded (#50).
  * Fixed circles losing one pixel of radius and shifting their centre on every edit or zoom.
  * Fixed area coordinates changing with the zoom level. `scaleArea()` now redraws an area at the current zoom level and ignores its second parameter; `scaleAllAreas()` ignores invalid scales (#45).
  * `setMapHTML()` with areas now logs a message and returns false when no image is loaded, instead of throwing (#38).
  * The "read more" link in the image map help now points to MDN; the old page showed an `<object>` example that does not work in current browsers (#78).
  * Fixed href, alt, title and target being lost when set before the area was drawn (#39, #46, #55, #85).
  * Fixed clicking the image redrawing, and so destroying, an already finished area, and setting a new map while drawing. Example 1: each pending row is drawn with the shape it shows, and changing the shape of a finished area also applies to the next one (#58).
  * Fixed areas without a target being written with `target="null"`.
  * Attribute values, map name and id are now escaped in the HTML and CSS output, and area values are shown as plain text in labels instead of being interpreted as HTML (#57).
  * Added config option `self_closing` (default `true`); set it to `false` to write area tags without the closing slash for HTML 4 (#35).
  * `setMapHTML()` finds the map anywhere in the given code, keeps the current areas if there is none, and parses the code without loading or running anything in it (#95).
  * Event handler attributes of areas (`onclick` etc.) are preserved in the HTML output. They do not run in the editor or in its preview (#54).
  * Example 1: added ASP.NET ImageMap output (#53).
  * Example 1: added CSS output in percentages, for images that scale with the page (#79).
  * Example 1: added a title field for areas; it follows alt until edited. The CSS output uses it for the title attribute (#71, #66, #54).
  * Example 1: the page no longer scrolls away from the image when a shape is finished, selected or deleted (#77).
  * Example 1: links open in a new tab (#72, #30).
  * Example 1: the map is saved automatically in the browser and restored on return. Changing the output type keeps bezier shapes and empty titles (#69, #30, #63).
  * Example 1: added an undo button (#54).
  * Example 1: the area list and image panels can be resized (#54, #11).
  * Fixed areas being offset from the cursor or the image when the container or page is scrolled, or the container has a border, padding or an offset image. A static container that scrolls, or is in a table cell, is now made `position: relative` (#51, #67, #68).
  * Fixed polygon and bezier points being recorded 5px up and left of the click (#94).
  * Fixed areas at the edge of the image, and thin polygons, not moving when dragged; areas now slide along the edge. Rects and circles no longer drift by a pixel per move (#80).
  * Fixed the browser dragging the image itself while drawing, which could lose all areas (#54).
  * Added config option `drag_draw` (default `false`, on in example 1): rects and circles can also be drawn by press - drag - release (#12).
  * Polygons can be reshaped by dragging their vertices (#75).
  * Areas react to the mouse by their true shape instead of their bounding rectangle, so new areas can be started in the empty corners of others (#22).
  * New config options `line_width`, `draw_border_style`, `norm_border_style`, `highlight_border_style`, `CL_DRAW_FILL`, `CL_NORM_FILL` and `CL_HIGHLIGHT_FILL` to customize outlines and fills (#24).

Version 2.2
  * Updated excanvas to [r3](https://code.google.com/p/imgmap/source/detail?r=3) - should solve IE8 problems
  * Added Example with ExtJs integration, thanks to Colin Bell
  * New callback event: onDblClickArea
  * Fixed [Issue 21](https://code.google.com/p/imgmap/issues/detail?id=21): Example 1 and soon online editor supports background change
  * Fixed [Issue 23](https://code.google.com/p/imgmap/issues/detail?id=23): Possible to click on area in highlighter mode and fire a callback (follow the link)
  * Added Xinha plugin both as an example and a separate plugin
  * Examples got renamed to reflect what they do, plugins got separate packages, top level folder is now included in them.

Version 2.1
  * Separated most drawing-specific and gui-specific codes. This means easier integration with ANY kind of user interface.
  * GUI specific functions went to default\_interface.js
  * JSDoc toolkit based documentation using modified outline template of JProton.
  * Updated all examples to use separate interface code and map handling code.
  * Removed example 5, since all examples use callbacks now.
  * Fixed issue when dragging areas in Safari will cause selecting all kinds of things.
  * Fixed issue when scrolled image in Opera will result drawing with offset.
  * Fixed [Issue 13](https://code.google.com/p/imgmap/issues/detail?id=13): Suggestion: image url with timestamp
  * Fixed [Issue 14](https://code.google.com/p/imgmap/issues/detail?id=14): Javascript error in MSIE
  * Fixed [Issue 17](https://code.google.com/p/imgmap/issues/detail?id=17): Doesn't work with Adobe AIR 1.1 - new package built with latest SDK
  * Internal and generated html shape names are HTML conform (circle, rect, poly)
  * Zoom (scale) functionality (new function scaleAllAreas, new property globalscale)
  * Zoom introduced to all plugins.
  * Added CSS output and Wiki output formats.
  * Added bezier (quadratic curve) support (just for fun, not standard image map shape, disabled by default)
  * Updated FCKEditor example to use latest FCK.
  * TODO: Elliminated some memleaks using drip.
  * TODO: update tiny
  * AIR queries are now synchronous.

Version 2.0beta6
  * TinyMCE3 support (plugin zip and also as example8)
  * Adobe AIR version (air file and also as example7)
  * Changed example2
  * Additional languages

Version 2.0beta5
  * Added support for converting area types

Version 2.0beta4
  * Added Opera support

Version 2.0beta3
  * Added MAP id attribute support apart from existing MAP name usage.
  * Added function getMapId().
  * Added function getMapName().
  * Added function getMapInnerHTML().
  * Added TinyMCE support plus example. (Thanks to John Ericksen)
  * Added FCKEditor support plus example. (Thanks to Alfonso MartÃ­nez de Lizarrondo)
  * Added custom callbacks on certain imgmap events.
  * Added Safari support. (Thanks to Alfonso MartÃ­nez de Lizarrondo)
  * Improved handling of bad coordinates.
  * Fixed several bugs and issues.
