/** @type {typeof import('./en.js').default} */
export default {
	editor: 'Imagemap-Editor', canvas: 'Bild mit Bereichen', area: 'Bereich {id}', place: 'links {left}, oben {top}, Breite {width}, Höhe {height}',
	noImage: 'Es gibt noch kein Bild.', badImage: 'Das Bild kann nicht geladen werden.',
	openImage: 'Bild öffnen', emptyTitle: 'Öffnen Sie zuerst ein Bild', emptyText: 'Ziehen Sie es hierher, fügen Sie es ein oder wählen Sie eine Datei.', drop: 'Zum Öffnen loslassen',
	haveMap: 'Schon eine Imagemap? Importieren', pasteFirst: 'Fügen Sie hier das HTML Ihrer Imagemap ein oder importieren Sie die Datei. Öffnen Sie dann das Bild dazu.', mapReady: 'Die Imagemap ist bereit. Öffnen Sie jetzt das Bild dazu.',
	badFile: 'Diese Datei lässt sich nicht als Bild anzeigen. PNG, JPEG, GIF, WebP, AVIF und SVG funktionieren.',
	keepTitle: 'Bereiche behalten?', keepText: 'Behalten Sie sie, wenn es eine neue Fassung desselben Bildes ist. Das Öffnen lässt sich nicht rückgängig machen.', keep: 'Bereiche behalten', removeAreas: 'Bereiche entfernen',
	replaceTitle: 'Ihre Imagemap ersetzen?', replaceText: 'Das Bild und alle Bereiche werden ersetzt. Das lässt sich nicht rückgängig machen.', replace: 'Ersetzen',
	tools: 'Werkzeuge', select: 'Auswählen', rect: 'Rechteck', circle: 'Kreis', poly: 'Polygon',
	undo: 'Rückgängig', redo: 'Wiederherstellen', finish: 'Fertig', stepBack: 'Letzte Ecke entfernen', cancel: 'Abbrechen',
	mode: 'Modus', edit: 'Bearbeiten', test: 'Links testen', zoom: 'Zoom', zoomIn: 'Vergrößern', zoomOut: 'Verkleinern', fit: 'Einpassen',

	areas: 'Bereiche', noAreas: 'Noch keine klickbaren Bereiche. Wählen Sie eine Form und zeichnen Sie auf dem Bild.', allAreas: 'Alle Bereiche', rest: 'Übriges Bild',
	noLink: 'Kein Link', noText: 'Kein Linktext', missingLink: 'Bereich {n} hat keinen Link', missingText: 'Bereich {n} hat keinen Linktext', missingAlt: 'Das Bild hat keine Beschreibung',
	link: 'Link', linkExample: '/seite oder https://…', linkText: 'Linktext', linkTextHelp: 'Zum Beispiel: Öffnungszeiten',
	target: 'Öffnen in', targetNone: 'Standard', targetBlank: 'Neuer Tab (_blank)', targetSelf: 'Gleicher Tab oder Frame (_self)', targetParent: 'Übergeordneter Frame (_parent)', targetTop: 'Ganzes Fenster (_top)',
	targetOther: 'Anderes…', targetName: 'Name des Fensters oder Frames',
	x: 'X', y: 'Y', width: 'Breite', height: 'Höhe', centerX: 'Mitte X', centerY: 'Mitte Y', radius: 'Radius',
	corners: 'Ecken', cornersHelp: 'x,y  x,y  x,y – mindestens drei', tooltip: 'Tooltip',
	remove: 'Löschen', duplicate: 'Duplizieren', moveUp: 'Nach oben verschieben', moveDown: 'Nach unten verschieben',
	image: 'Bild', imageAlt: 'Beschreibung', imageAltHelp: 'Was das Bild zeigt, für Menschen, die es nicht sehen können.',
	imageSrc: 'Adresse im HTML', imageSrcHelp: 'Wo das Bild auf Ihrer Website liegen wird.', mapName: 'Name der Imagemap',

	code: 'HTML', format: 'Format', html: 'Imagemap, feste Größe', responsive: 'Imagemap, passt sich der Seitengröße an', svg: 'SVG-Links, ohne Skript', wiki: 'MediaWiki',
	aboutHtml: 'Standard-HTML. Die Bereiche passen, solange das Bild {width} px breit angezeigt wird. Bearbeiten Sie es hier oder fügen Sie eine vorhandene Imagemap ein.',
	aboutResponsive: 'Die Bereiche folgen dem Bild, wenn die Seite es skaliert. Enthält ein kleines Skript.',
	aboutSvg: 'Links über dem Bild. Sie skalieren mit, ohne Skript.',
	aboutWiki: 'Für Wikis mit der Erweiterung ImageMap, zum Beispiel Wikipedia. Bereiche ohne Link werden weggelassen.',
	noMap: 'In diesem Text ist keine <map>. Es wurde nichts importiert.',
	importFile: 'Importieren', download: 'Download', copy: 'Kopieren', copied: 'Kopiert', copyFailed: 'Der Browser hat das Kopieren nicht erlaubt. Der Text ist markiert: Drücken Sie Strg+C oder ⌘C.',

	hintSelect: 'Klicken Sie auf einen Bereich, um ihn zu ändern. Ziehen Sie am Hintergrund, um die Ansicht zu verschieben.', hintDrag: 'Ziehen Sie, um zu zeichnen. Die zuletzt gezeichnete Form lässt sich noch verschieben.',
	hintNone: 'Wählen Sie eine Form, um einen Bereich zu zeichnen.', hintSecond: 'Lassen Sie an der gegenüberliegenden Ecke los oder klicken Sie dort. Esc bricht ab.', hintPoly: 'Klicken Sie nacheinander auf die Ecken.', hintPolyMore: 'Klicken Sie zum Abschließen auf die erste Ecke oder „Fertig“.',
	hintTest: 'Klicken Sie auf einen Bereich, um seinen Link zu sehen. Hier wird nichts geöffnet.', goesTo: 'Öffnet {href}', goesToNew: 'Öffnet {href} in einem neuen Tab'
};
