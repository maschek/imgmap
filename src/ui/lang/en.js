/** The texts of `<imgmap-editor>`. Words in braces are filled in. A translation has the same keys; what is missing stays English. */
export default {
	editor: 'Image map editor', canvas: 'Image with areas', area: 'Area {id}', place: 'left {left}, top {top}, width {width}, height {height}',
	noImage: 'There is no image yet.', badImage: 'The image cannot be loaded.',
	openImage: 'Open image', emptyTitle: 'Open an image to start', emptyText: 'Drop it here, paste it, or choose a file.', drop: 'Drop to open',
	haveMap: 'Already have a map? Import it', pasteFirst: 'Paste the HTML of your map here or import its file, then open its image.', mapReady: 'The map is ready. Now open its image.',
	badFile: 'This file cannot be shown as an image. PNG, JPEG, GIF, WebP, AVIF and SVG work.',
	keepTitle: 'Keep the areas?', keepText: 'Keep them if this is a new version of the same picture. Opening an image cannot be undone.', keep: 'Keep areas', removeAreas: 'Remove areas',
	replaceTitle: 'Replace your map?', replaceText: 'The image and all areas are replaced. This cannot be undone.', replace: 'Replace',
	tools: 'Tools', select: 'Select', rect: 'Rectangle', circle: 'Circle', poly: 'Polygon',
	undo: 'Undo', redo: 'Redo', finish: 'Finish', stepBack: 'Remove last corner', cancel: 'Cancel',
	mode: 'Mode', edit: 'Edit', test: 'Test links', zoom: 'Zoom', zoomIn: 'Zoom in', zoomOut: 'Zoom out', fit: 'Fit',

	areas: 'Areas', noAreas: 'No areas yet. Pick a shape and draw on the image.', allAreas: 'All areas', rest: 'Rest of the image',
	noLink: 'No link', noText: 'No link text', missingLink: 'Area {n} has no link', missingText: 'Area {n} has no link text', missingAlt: 'The image has no description',
	link: 'Link', linkExample: '/page or https://…', linkText: 'Link text', linkTextHelp: 'For example: Opening hours',
	target: 'Open in', targetNone: 'Default', targetBlank: 'New tab (_blank)', targetSelf: 'Same tab or frame (_self)', targetParent: 'Parent frame (_parent)', targetTop: 'Whole window (_top)',
	targetOther: 'Other…', targetName: 'Name of the window or frame',
	x: 'X', y: 'Y', width: 'Width', height: 'Height', centerX: 'Center X', centerY: 'Center Y', radius: 'Radius',
	corners: 'Corners', cornersHelp: 'x,y  x,y  x,y – at least three', tooltip: 'Tooltip',
	remove: 'Delete', duplicate: 'Duplicate', moveUp: 'Move up', moveDown: 'Move down',
	image: 'Image', imageAlt: 'Description', imageAltHelp: 'What the image shows, for people who cannot see it.',
	imageSrc: 'Address in the HTML', imageSrcHelp: 'Where the image will be on your site.', mapName: 'Map name',

	code: 'HTML', format: 'Format', html: 'Image map, fixed size', responsive: 'Image map, resizes with the page', svg: 'SVG links, no script', wiki: 'MediaWiki',
	aboutHtml: 'Standard HTML. The areas fit as long as the image is shown at {width} px. Edit it here, or paste a map to change it.',
	aboutResponsive: 'The areas follow the image when the page scales it. Contains a small script.',
	aboutSvg: 'Links on top of the image. They scale with it, without a script.',
	aboutWiki: 'For wikis with the ImageMap extension, such as Wikipedia. Areas without a link are left out.',
	noMap: 'There is no <map> in this text. Nothing was imported.',
	importFile: 'Import', download: 'Download', copy: 'Copy', copied: 'Copied', copyFailed: 'The browser did not allow copying. The text is selected: press Ctrl+C or ⌘C.',

	hintSelect: 'Click an area to change it. Drag the background to move the view.', hintDrag: 'Drag to draw. The shape you drew last can still be moved.',
	hintNone: 'Pick a shape to draw an area.', hintSecond: 'Release or click at the opposite corner. Esc cancels.', hintPoly: 'Click the corners one after the other.', hintPolyMore: 'To finish, click the first corner or “Finish”.',
	hintTest: 'Click an area to see its link. Nothing is opened here.', goesTo: 'Opens {href}', goesToNew: 'Opens {href} in a new tab'
};
