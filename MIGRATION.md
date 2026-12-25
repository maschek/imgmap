# From 2.x to 3.0

Version 3 is a new editor with a new API, and there is no compatibility layer. **Your maps stay as they are**: 3.0 reads the HTML that 2.x has written.
What changes is the code around the editor. If you cannot change it now, stay on 2.x: the [`2.x` branch](https://github.com/maschek/imgmap/tree/2.x) still gets fixes for serious bugs.

## Which part do you need?

| You have | Use |
|---|---|
| A page or form with the interface of example 1, or one like it | The tag `<imgmap-editor>`, a complete editor |
| Your own toolbar and area list around `imgmap` | The core, `ImageMapEditor` |
| The plugin for TinyMCE 2 or 3 | The [plugin for TinyMCE 6 to 8 and HugeRTE](README.md#in-tinymce), since 3.1. For the old versions of TinyMCE, 2.x |
| The plugin for FCKeditor | Its successor is CKEditor; there is a [plugin for CKEditor 5](README.md#in-ckeditor-5), since 3.1. For FCKeditor itself, 2.x |
| The plugin for Xinha | 2.x |
| `highlighter` or `highlighter_spawn` mode | 2.x. Version 3 has no such mode |

Browsers: Chrome and Edge 111, Firefox 114, Safari 16.4 or later.

## With the tag
All of this is one field of a form, like `<textarea>`:

```html
<script src="https://cdn.jsdelivr.net/npm/@maschek/imgmap@3/dist/script/imgmap-editor.js" defer></script>
<form method="post">
  <imgmap-editor name="map" src="photo.jpg" alt="Our office" value="&lt;map name=...>"></imgmap-editor>
</form>
```

The form sends the markup of the map as `map`, or an empty text if there are no areas. With a script, read and set `element.value`, and listen to `change`.
Undo, zoom, the list of areas, the code in four formats and the preview are built in. See the [README](README.md#the-editor-as-a-tag) for the rest.

## With the core
Before:

```js
const editor = new imgmap({
  pic_container: 'pic',
  mode: 'editor',
  custom_callbacks: { onHtmlChanged: (html) => save(html) }
});
editor.loadImage('photo.jpg');
editor.setMapHTML(saved);
```

After:

```js
import { ImageMapEditor } from '@maschek/imgmap';

const editor = new ImageMapEditor(document.getElementById('pic'));
await editor.loadImage('photo.jpg');
editor.setMapHTML(saved);
editor.clearHistory(); // the saved map is where undo ends
editor.addEventListener('change', () => save(editor.getMapHTML()));
```

With a script tag the class is `imgmap.ImageMapEditor`, from `dist/script/imgmap.js`. `new imgmap()` no longer works.

### What to look out for
- **Wait for the image.** `loadImage()` returns a promise, which is rejected if the image cannot be loaded. Before that, `setMapHTML()` and `addArea()` throw an error.
- **Areas are read-only data**, not elements of the page. Changing `editor.areas[0]` has no effect (in a module it is an error); call `updateArea()`.
- **`areas` has no gaps.** In 2.x the index was the id, and removed areas left a hole. Now use `area.id` with `getArea()`, `updateArea()`, `removeArea()` and `select()`.
- **There are no pending areas.** The user chooses a tool and draws; `addNewArea()` and `nextShape` are not needed. An area exists as soon as drawing begins.
- **The first area is on top**, as in browsers, where areas overlap. 2.x showed the last one on top, although visitors got the first. The order in the markup is not changed when a map is loaded.
- **Rects and circles are drawn by dragging or with two clicks**, which was the option `drag_draw`.

### Methods and properties

| 2.x | 3.0 |
|---|---|
| `loadImage(url, width, height)` | `await loadImage(url, { width, height })` |
| `useImage(img)` | `await loadImage(img)`. The image of the page is not changed; the editor shows a copy in its container |
| `setMapHTML(html)`, `getMapHTML()` | The same |
| `getMapInnerHTML()` | None; use `getMapHTML()` or `areas` |
| `mapname`, `getMapName()` | `name` |
| `mapid`, `getMapId()` | None; an `id` in the markup is kept |
| `addNewArea()`, `initArea()` | `addArea({ shape, coords, attributes })` for an area from your code |
| `nextShape = 'circle'` | `tool = 'circle'`; also `rect`, `poly` and `select` |
| `removeArea(id)` | The same |
| `removeAllAreas()` | `clear()` |
| `currentid`, `selectedId` | `selected`, the area or `null` |
| `highlightArea(id)`, `blurArea(id)` | `select(id)`, `select(null)` |
| `scaleAllAreas(2)`, `globalscale` | `zoom = 2`. This also resizes the image, so do not do that yourself |
| `togglePreview()`, `viewmode` | `preview = true` or `false` |
| `area.ahref`, `aalt`, `atitle`, `atarget`, `aattrs`, `ahandlers` | `area.attributes`, with the names as in HTML |
| `area.lastInput`, a text | `area.coords`, an array of numbers |
| `area.aid` | `area.id` |
| `_recalculate(id, coords)` | `updateArea(id, { coords })` |
| `loadStrings()` | The option `strings` |

To change one attribute, pass the others along:

```js
const area = editor.getArea(id);
editor.updateArea(id, { attributes: { ...area.attributes, href: '/contact' } });
```

New: `undo()`, `redo()`, `moveArea()`, and `getCode()` for the code with the image, also for images that shrink with the page.

### Callbacks
They are events now: `editor.addEventListener(name, ({ detail }) => ...)`.

| 2.x | 3.0 |
|---|---|
| `onHtmlChanged` | `change`, once a change is complete, also by your own code. Get the markup with `getMapHTML()` |
| `onAreaChanged`, `onDrawArea`, `onMoveArea`, `onResizeArea`, `onModeChanged` | `update`, at every step; read what you need from the editor |
| `onAddArea` | `drawn` with `detail.area`, when the user has finished drawing |
| `onRemoveArea` | `change` |
| `onSelectArea` | `select` with `detail.area`, which is `null` if none is selected |
| `onDblClickArea` | `areadblclick` with `detail.area` |
| `onLoadImage` | `load`, or `await loadImage()` |
| `onFocusArea`, `onBlurArea`, `onRelaxArea`, `onStatusMessage`, `onSetMap`, `onGetMap` | None |

In the preview, a click on a link is the event `follow`. The link is not opened.

### Options

| 2.x | 3.0 |
|---|---|
| `pic_container` | The first argument, an element and not an id |
| `mode: 'editor2'` | `editor.tool = 'select'` changes any area |
| `label: '%n: %h'` | A function: `` label: (area) => `${area.id}: ${area.attributes.href ?? ''}` ``. Its result is shown as text, not HTML |
| `hint` | None; the preview shows the `title` of areas |
| `CL_*`, `*_opacity`, `line_width`, `*_border_style`, `label_class`, `label_style`, `cursor_default` | CSS, see below |
| `cache_busting` | None; the address is used as it is |
| `self_closing` | None; tags are written as `<area>` |
| `lang`, `defaultLang`, `baseroot` | None; no files are loaded for languages |

Any rule of your page wins over the styles of the core:

```css
.imgmap-area { fill: #ff0; stroke: #000; stroke-width: 2px; }
.imgmap-selected { fill: #0ff; }
.imgmap-label { fill: #333; }
.imgmap-overlay { cursor: default; }
```

The tag is isolated from the styles of the page; the README lists the properties that reach inside.

## Changes in the HTML
- `getMapHTML()` writes attributes as they were read. It no longer adds an `id` to the map, or empty `alt`, `title`, `href` and `target` to areas, and `title` is no longer filled in from `alt`.
- The comment that names the editor is only in `getCode()`.
- Unlike 2.x, `getMapHTML()` writes no `/` at the end of `<area>`. This only matters if you read it as XML.
- **Bezier areas are gone.** They were never valid HTML: browsers take `shape="bezier1"` for a rectangle, and so does version 3. Draw them again as polygons.
- Shapes cannot be converted into each other any more. Draw the area again.
- Output as CSS and as ASP.NET ImageMap is gone. For images that scale with the page there are `getCode('responsive')` and `getCode('svg')`; MediaWiki is `getCode('wiki')`.

## Languages
The tag has all languages of 2.x since 3.1, and Korean; the README says [how to choose one](README.md#languages). The `lang_*.js` files of 2.x have other texts and cannot be used.
A translation is an object with the keys of [`src/ui/lang/en.js`](src/ui/lang/en.js); what is missing stays English:

```js
document.querySelector('imgmap-editor').strings = { undo: 'Visszavonás' };
```

New translations are welcome as pull requests.
