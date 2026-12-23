# imgmap

Javascript based imagemap editor

See the online editor at: http://www.maschek.hu/imagemap/

With the imagemap editor you can easily draw ALL the standard image map shapes (rectangle, circle, polygon),
and you can have full control over the generated HTML code as well.

The editor uses the canvas HTML element to draw the shapes on a given image.
It is tested automatically in current versions of Chromium, Firefox and WebKit (the engine of Safari).
Browsers older than Chrome and Edge 111, Firefox 114 or Safari 16.4 are not supported; use version 2.x for those.

![imgmap](https://github.com/maschek/imgmap/assets/819167/84d3d433-1b3c-42a7-8093-40fd5cc1b383)

# Questions?
Go to: http://groups.google.com/group/imgmap-discuss

# Features
Main features of the image map editor

**Supports all shapes (rect, circle, poly)**
While you might have came across other in-browser editors that support rectangles or polygons in some way, imgmap supports ALL of the standard map shapes such as rectangles, circles and polygons.
Note: The default shape can not be drawn, but it is kept when a map that has it is loaded and saved.

**Canvas based graphical engine**
The drawing engine is based on the canvas element, which is native part of all modern web browsers.

**Independent of javascript libraries**
Imgmap doesn't depend on any of the popular javascript libraries like jQuery, Prototype, etc. You can simply drop it into your project without any collision with other libraries.

**Unlimited number of areas to define**
Imgmap exposes no limitations regarding the number of areas you can define.
Note: Your browser might have such limitations however.

**Get or set map html code easily**
Easy to use API to set the imagemap from an existing HTML source, or to get the code of the one you are currently working with.

**Linted and tested**
The source is checked with ESLint, and an automated test suite runs in real browsers on every change.

**Multilanguage user interface**
Imgmap supports by default a number of languages, but you can easy extend it with new ones.

**Wide browser compatibility**
Imgmap works in current versions of Chrome, Edge, Firefox and Safari, as well as other browsers based on the same engines.

**Plugins for older WYSIWYG editors**
Imgmap is shipped with plugins for TinyMCE 2.x and 3.x, FCKeditor and Xinha. Current versions of TinyMCE and CKEditor are not supported.

# Files/Download
You can download the latest release on the project's github page:
https://github.com/maschek/imgmap/releases/latest

# Usage
**Version 3 is in development; try the alpha with `npm install @maschek/imgmap@next`.** For production use the latest 2.x release from the link above;
it is maintained on the `2.x` branch.

```
npm install @maschek/imgmap
```

```js
import { imgmap } from '@maschek/imgmap';
import de from '@maschek/imgmap/lang/de'; // optional, English is built in

const editor = new imgmap({ pic_container: 'pic', strings: de });
editor.loadImage('photo.jpg');
editor.addNewArea();
// draw with the mouse, then
editor.getMapHTML();
```

Types are included. The package is an ES module; `require()` works from Node 20.19 and 22.12 on.
Without a bundler, load the script build, which defines the global `imgmap`:

```html
<script src="https://cdn.jsdelivr.net/npm/@maschek/imgmap@3"></script>
```

## The new core (experimental)
Version 3 gets a new core, which can already be tried. Its API may still change.

### The editor as a tag
The new user interface is one tag. It is not in 3.0.0-alpha.1 yet; until the next alpha, build it from the sources. It is a field of a form like `<textarea>`: the form sends the markup of the map.

```html
<script src="https://cdn.jsdelivr.net/npm/@maschek/imgmap@next/dist/script/imgmap-editor.js" defer></script>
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
Call `preventDefault()` for the event `error` if the page itself says that the image cannot be loaded. The script build has all languages (so far English and German) and takes that of the page.

### The core on its own
For your own user interface:

```js
import { ImageMapEditor } from '@maschek/imgmap/core';

const editor = new ImageMapEditor(document.querySelector('#pic'));
await editor.loadImage('photo.jpg');
editor.setMapHTML('<map name="nav"><area shape="rect" coords="10,10,90,60" href="/" alt="Home"></map>');
editor.clearHistory(); // the loaded map is where undo ends
editor.tool = 'poly'; // rect, circle, poly or select
editor.addEventListener('update', () => { undoButton.disabled = !editor.canUndo; }); // render your interface
editor.addEventListener('change', () => save(editor.getMapHTML())); // a change is complete
undoButton.onclick = () => editor.undo();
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
`npm run demo` serves the tag, and a small interface built on the core.

# Building

```
npm install
npm run build           # src/ -> dist/ (ES modules, types, script build)
npm run lint
npm test                # browser tests; run `npx playwright install` once
npm run test:unit       # tests of the new core that need no browser
npm run test:core       # types, unit and browser tests of the new core only
npm run test:ui         # the same for <imgmap-editor>
npm run demo            # serves a demo of the new core from src/, needs no build
npm run website         # serves the website, see website/README.md
npm run check:package   # publint and arethetypeswrong
npm run test:consumers  # installs the packed package and uses it in several ways
```

The examples and the tests use the files in `dist/`, so build first, also after changing something in `src/`.
Known bugs are marked with `test.fail()`: such a test starts failing once the bug is fixed, and the mark can go.

To release: `npm version <version> && git push --follow-tags`, then approve the staged
version on npm and publish the drafted GitHub release.

# License
The imagemap editor is available under dual licensing scheme.
You are free to use imgmap under the open source license. If you are using it for commercial purposes, we ask that you help support the project by purchasing a commercial license. 

## Open Source License
Imgmap is licensed under the terms of the Open Source GPL license. You might use this license if:
* You want to use it in an open source project that precludes using non-open source software
* You wish to use it in a personal, educational or non-profit manner
* You are using imgmap in a commercial application, the GPL works for you and you do not wish to support the project

[View license terms](https://raw.githubusercontent.com/maschek/imgmap/master/license_GPL.txt)

Should you have any questions on licensing options, please contact licenses@maschek.hu for further information.

## Commercial License
You might want a traditional commercial license if:
* You do not want any of the potential restrictions of an open source license
* You need to own a commercial license in order to satisfy your own internal software licensing requirements
* You want to support the project financially to ensure its continued success


[View detailed license terms](https://raw.githubusercontent.com/maschek/imgmap/master/license_commercial.txt)

### Purchase a commercial license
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

# Changelog
See [CHANGELOG.md](CHANGELOG.md)

# Credits 
**Big thanks go to the following teams/people:**

Excanvas team

**Plugins:**
Alfonso Martínez de Lizarrondo, John Ericksen, Colin Bell

**Language files**
Alfonso Martínez de Lizarrondo, Iwan Fux, Paul Cazes, João Felipe Ferreira



# Donate
You can always [donate](https://www.paypal.com/donate/?hosted_button_id=9AWAGUKKADEMN) to this project to help the development process running. 
