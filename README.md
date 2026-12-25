# imgmap
An image map editor for the browser. Draw rectangles, circles and polygons on an image, give them links, and get the HTML.

**Try it: https://www.maschek.hu/imagemap/**

![The editor with a floor plan: tools at the top, the list of areas on the left, and three areas on the image](demo/screenshot.png)

- **One tag for your page.** `<imgmap-editor>` is a complete editor and a field of a form, like `<textarea>`. Styles of the page do not break it.
- **Or only the core**, for your own user interface.
- **Mouse, touch and keyboard**, with zoom, undo and redo.
- **Leaves maps as they are.** Attributes and valid coordinates are written as they were read, also those that the editor does not know. Nothing in a map is run.
- **Code for the page** as an image map, an image map that shrinks with the page, links in an SVG, or for MediaWiki.
- **In TinyMCE, HugeRTE and CKEditor 5**, with plugins.
- **In ten languages**: English, French, German, Hungarian, Korean, Latvian, Polish, Portuguese, Spanish and Turkish. Others with an object of texts.
- **No dependencies**, with types, and tested in Chromium, Firefox and WebKit, the engine of Safari.

It needs Chrome or Edge 111, Firefox 114, or Safari 16.4, or later versions of them.

## Which version
Version 3 is a new editor with a new API, and is described here.

[Version 2.3.1](https://github.com/maschek/imgmap/releases/tag/v2.3.1) is the latest 2.x release. It is described on the [`2.x` branch](https://github.com/maschek/imgmap/tree/2.x#readme),
which gets fixes for serious bugs, and has the plugins for TinyMCE 2 and 3, FCKeditor and Xinha. Version 3 has plugins for [TinyMCE 6 to 8 and HugeRTE](#in-tinymce), and for [CKEditor 5](#in-ckeditor-5).

Do you use 2.x already? See [From 2.x to 3.0](MIGRATION.md) and the [changelog](CHANGELOG.md).

## Installation
```
npm install @maschek/imgmap
```

The package is an ES module; `require()` works from Node 20.19 and 22.12 on. Without a bundler, use the script builds, as shown below.

## The editor as a tag
It is a field of a form like `<textarea>`: the form sends the markup of the map.

```html
<script src="https://cdn.jsdelivr.net/npm/@maschek/imgmap@3/dist/script/imgmap-editor.js" defer></script>
<form method="post">
  <imgmap-editor name="map" src="photo.jpg" alt="Our office" value="&lt;map name=...>"></imgmap-editor>
</form>
```

```js
import '@maschek/imgmap/ui'; // defines the tag
import de from '@maschek/imgmap/ui/lang/de'; // optional, English is built in

const element = document.querySelector('imgmap-editor');
element.strings = de;
element.addEventListener('change', () => save(element.value)); // a change is complete
element.editor.getCode('svg'); // the core, for everything else; there once the tag is in the page
```

| Attribute and property | |
|---|---|
| `src` | The image. Another one keeps the areas |
| `value` | The markup of the map. The attribute is the value at first and after a reset, the property the current one; empty without areas |
| `alt` | The description of the image, at first like `value`. The form does not send it |
| `name` | Of the field in a form |
| `width`, `height` | If the page shows the image in another size than its own |
| `openable` | The user can open other images from the computer: choose, drop or paste them |
| `theme` (attribute only) | `light` or `dark`; by default what the device is set to |

With `openable` the tag can also start without `src`, and a map can be pasted before its image is opened. If there are areas, the user is asked whether to keep them; kept areas
grow with a larger version of the same picture. The form does not send the image, so the page has to take care of it:

```js
element.addEventListener('load', () => { if (element.file) { upload(element.file); } }); // null for the image of `src`
element.openImage(file); // from a button of your own, or pasted while the focus is not in the editor
```

It is 520 pixels high unless the page says otherwise, and its layout follows its own width, so it also works in a dialog.
Styles of the page do not reach inside. These properties do: `--imgmap-panel`, `--imgmap-stage`, `--imgmap-ink`, `--imgmap-line`, `--imgmap-mark`, `--imgmap-font`.
Buttons with `slot="actions"` in the tag appear at the end of its toolbar, and what has `slot="title"` at the beginning. Those with `slot="start"` are more ways to open an image.
Call `preventDefault()` for the event `error` if the page itself says that the image cannot be loaded.

### Languages
The script build has all languages, and takes that of the page (`lang` of the tag, or of an element around it). From npm only English is built in, so that you load no more than you need. Import the others, and give a tag its texts with `strings`:

```js
import '@maschek/imgmap/ui';
import ko from '@maschek/imgmap/ui/lang/ko';

document.querySelector('imgmap-editor').strings = ko;
```

Tags that a script adds later can also choose by the language of the page. This does not change tags that are in the page already:

```js
import { ImgmapEditorElement } from '@maschek/imgmap/ui';
import fr from '@maschek/imgmap/ui/lang/fr';
import ko from '@maschek/imgmap/ui/lang/ko';

ImgmapEditorElement.translations = { fr, ko };
document.body.append(document.createElement('imgmap-editor')); // Korean if the page has lang="ko"
```

There are `de`, `es`, `fr`, `hu`, `ko`, `lv`, `pl`, `pt` (Brazilian where the words differ) and `tr`. Regions are ignored: `ko-KR` is `ko`. For another language, translate [`src/ui/lang/en.js`](src/ui/lang/en.js); what is missing stays English.

## In TinyMCE
A plugin for TinyMCE 6, 7 and 8, and for HugeRTE. It adds a button that opens the editor in a dialog for the selected image. Since 3.1.

```js
import { imgmap } from '@maschek/imgmap/tinymce';

tinymce.PluginManager.add('imgmap', imgmap); // or hugerte.PluginManager
tinymce.init({
  selector: 'textarea',
  plugins: 'image imgmap',
  toolbar: 'undo redo | image imgmap',
  contextmenu: 'link image imgmap table' // optional
});
```

Without a bundler, TinyMCE loads the script build itself, which has everything it needs:

```js
tinymce.init({
  selector: 'textarea',
  external_plugins: { imgmap: 'https://cdn.jsdelivr.net/npm/@maschek/imgmap@3/dist/script/imgmap-tinymce.js' },
  toolbar: 'image imgmap'
});
```

- The map is written after the image, as one step to undo. Without areas it is removed. A copied image gets its own map when it is edited.
- Coordinates are for the size that the image has in pixels in the content. If there is none, or it is in percent, they are for the size of the file.
- The dialog has the `language` of TinyMCE, eg. `ko_KR`, if it is one of the [languages](#languages) of the editor, else English. There is nothing to set. To add one from npm, set `ImgmapEditorElement.translations`, eg. `{ fi: {...} }`, before the dialog is opened.
- If you restrict the elements with `valid_elements`, allow those of maps, or the button stays disabled:
  `extended_valid_elements: 'img[src|alt|width|height|usemap],map[name|id],area[shape|coords|href|alt|title|target|rel]'`
- Links in maps follow the settings of TinyMCE for addresses, such as `convert_urls`, and scripts in them are removed.

## In CKEditor 5
CKEditor removes image maps from the content by default. With this plugin it keeps them, and a button opens the editor in a dialog for the selected image. Since 3.1.

```js
import { ClassicEditor, Essentials, Image, ImageToolbar, Paragraph } from 'ckeditor5';
import { ImageMap } from '@maschek/imgmap/ckeditor5';

ClassicEditor.create(document.querySelector('#content'), {
  licenseKey: 'GPL', // or your own
  plugins: [Essentials, Paragraph, Image, ImageToolbar, ImageMap],
  toolbar: ['undo', 'redo', 'imageMap'],
  image: { toolbar: ['imageMap'] } // optional, at the image itself
});
```

It works with CKEditor 44 and later, from the package `ckeditor5`. Without a bundler, load `dist/script/imgmap-ckeditor5.js` after `ckeditor5.umd.js`; the plugin is `imgmapCKEditor5.ImageMap`.

- The map belongs to its image: it is copied and deleted with it, and saving is one step to undo. A copied image gets its own map when it is edited. Without areas the map is removed.
- Coordinates are for the size of the image in pixels. **An image that is resized in percent does not fit its map**, because HTML maps do not shrink; `image: { resizeUnit: 'px' }` helps.
- A map that no image in the content refers to is removed.
- Links that run scripts and attributes like `onclick` are removed from maps, all other attributes stay.
- If the menu bar is shown, it is in the menu "Insert", as `menuBar:imageMap`.
- The command `imageMap` works without the dialog: `editor.execute('imageMap', { value: '<map name=...>' })`. Its `value` is the map of the selected image.
- The dialog has the `language` of the editor, for its user interface, if it is one of the [languages](#languages), else English. Others can be added like for TinyMCE.

## The core on its own
For your own user interface:

```js
import { ImageMapEditor } from '@maschek/imgmap';

const editor = new ImageMapEditor(document.querySelector('#pic'));
await editor.loadImage('photo.jpg');
editor.setMapHTML('<map name="nav"><area shape="rect" coords="10,10,90,60" href="/" alt="Home"></map>');
editor.clearHistory(); // the loaded map is where undo ends
editor.tool = 'poly'; // rect, circle, poly or select
editor.addEventListener('update', () => { undoButton.disabled = !editor.canUndo; }); // render your interface
editor.addEventListener('change', () => save(editor.getMapHTML())); // a change is complete
undoButton.onclick = () => editor.undo();
```

Without a bundler, load the script build, which defines the global `imgmap`:

```html
<script src="https://cdn.jsdelivr.net/npm/@maschek/imgmap@3"></script>
<script>const editor = new imgmap.ImageMapEditor(document.querySelector('#pic'));</script>
```

An image that is already on the page can be used as well, with its map. Neither is changed:

```js
const image = document.querySelector('img[usemap]');
await editor.loadImage(image); // coordinates refer to the size in which it is shown; pass { width, height } for another one
editor.setMapHTML(document.querySelector(`map[name="${CSS.escape(image.useMap.split('#')[1])}"]`));
```

`getMapHTML()` returns only the map. `getCode()` returns the code for a page, with the image:

```js
editor.updatePicture({ src: 'photo.jpg', alt: 'Our office' }); // can be undone, like changes of the areas
editor.getCode('html');
```

| Format | |
|---|---|
| `html` | A map as it is |
| `responsive` | The same with a short script, for an image that shrinks with the page |
| `svg` | Links in an SVG over the image: shrinks with the page without a script |
| `wiki` | For the ImageMap extension of MediaWiki |

A comment in the code says that it was created with this editor. It is not visible on the page.

With `editor.preview = true` people can try the areas in the same place. Links are not opened; the page is told instead:

```js
editor.addEventListener('follow', ({ detail: { area } }) => { hint.textContent = `Goes to ${area.attributes.href}`; });
```

The few texts of the core, for screen readers, are English. Others can be given with the option `strings`,
see `src/core/strings.js`: `new ImageMapEditor(element, { strings: { editor: 'Bildkarten-Editor' } })`.

Where areas overlap, the first one in the map is on top and gets the click, as in browsers.
`npm run demo` serves the tag, the plugins for TinyMCE and CKEditor 5, and a small interface built on the core.

## Building

```
npm install
npm run build           # src/ -> dist/ (ES modules, types, script build)
npm run lint
npm test                # browser tests; run `npx playwright install` once
npm run test:unit       # tests of the core that need no browser
npm run test:core       # types, unit and browser tests of the core only
npm run test:ui         # the same for <imgmap-editor>
npm run test:editors    # the same for the plugins for text editors
npm run demo            # serves a demo from src/, needs no build
npm run website         # serves the website, see website/README.md
npm run check:package   # publint and arethetypeswrong
npm run test:consumers  # installs the packed package and uses it in several ways
```

The demo and the browser tests use the files in `src/`, so they need no build.
Known bugs are marked with `test.fail()`: such a test starts failing once the bug is fixed, and the mark can go.

To release: `npm version <version> && git push --follow-tags`, then approve the staged
version on npm and publish the drafted GitHub release.

## Questions and bugs
Ask in the [discussion group](https://groups.google.com/group/imgmap-discuss), or [open an issue](https://github.com/maschek/imgmap/issues) for a bug.

## License
The imagemap editor is available under dual licensing scheme.
You are free to use imgmap under the open source license. If you are using it for commercial purposes, we ask that you help support the project by purchasing a commercial license. 

### Open Source License
Imgmap is licensed under the terms of the Open Source GPL license. You might use this license if:
* You want to use it in an open source project that precludes using non-open source software
* You wish to use it in a personal, educational or non-profit manner
* You are using imgmap in a commercial application, the GPL works for you and you do not wish to support the project

[View license terms](https://raw.githubusercontent.com/maschek/imgmap/master/license_GPL.txt)

Should you have any questions on licensing options, please contact licenses@maschek.hu for further information.

### Commercial License
You might want a traditional commercial license if:
* You do not want any of the potential restrictions of an open source license
* You need to own a commercial license in order to satisfy your own internal software licensing requirements
* You want to support the project financially to ensure its continued success


[View detailed license terms](https://raw.githubusercontent.com/maschek/imgmap/master/license_commercial.txt)

#### Purchase a commercial license
In order to get a commercial licensed copy please contact us via email at: sales@maschek.hu

*Note: all licenses include 1 year of free upgrades and email support.*

**Developer License**
Allows for a *single* developer to install and use imgmap on unlimited workstations for development and to deploy imgmap on unlimited domains and sub-domains on unlimited servers.
Price: 30 EUR

**Team License**
Allows for up to *5 developers* in your company to install and use imgmap on unlimited workstations for development and to deploy imgmap on unlimited domains and sub-domains on unlimited servers.
Price: 60 EUR

**Workgroup License**
Allows for up to *25 developers* in your company to install and use imgmap on unlimited workstations for development and to deploy imgmap on unlimited domains and sub-domains on unlimited servers.
Price: 100 EUR

**Enterprise License**
Allows for *unlimited developers* in your company to install and use imgmap on unlimited workstations for development and to deploy imgmap on unlimited domains and sub-domains on unlimited servers.
Price: 200 EUR

Should you have any questions on licensing options, please contact licenses@maschek.hu for further information.

## Credits
Made by Adam Maschek. Big thanks to those who worked on earlier versions:

- Plugins: Alfonso Martínez de Lizarrondo, John Ericksen, Colin Bell
- Languages: Alfonso Martínez de Lizarrondo, Iwan Fux, Paul Cazes, João Felipe Ferreira
- The Excanvas team

## Donate
You can always [donate](https://www.paypal.com/donate/?hosted_button_id=9AWAGUKKADEMN) to this project to help the development process running.
