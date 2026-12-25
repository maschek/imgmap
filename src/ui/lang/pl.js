/** @type {typeof import('./en.js').default} */
export default {
	editor: 'Edytor map obrazu', canvas: 'Obraz z obszarami', area: 'Obszar {id}', place: 'od lewej {left}, od góry {top}, szerokość {width}, wysokość {height}',
	noImage: 'Nie ma jeszcze obrazu.', badImage: 'Nie można wczytać obrazu.',
	openImage: 'Otwórz obraz', emptyTitle: 'Otwórz obraz, aby zacząć', emptyText: 'Upuść go tutaj, wklej lub wybierz plik.', drop: 'Upuść, aby otworzyć',
	haveMap: 'Masz już mapę? Zaimportuj ją', pasteFirst: 'Wklej tutaj HTML mapy lub zaimportuj jej plik, a potem otwórz jej obraz.', mapReady: 'Mapa jest gotowa. Teraz otwórz jej obraz.',
	badFile: 'Tego pliku nie można wyświetlić jako obrazu. Obsługiwane są PNG, JPEG, GIF, WebP, AVIF i SVG.',
	keepTitle: 'Zachować obszary?', keepText: 'Zachowaj je, jeśli to nowa wersja tego samego obrazu. Otwarcia obrazu nie można cofnąć.', keep: 'Zachowaj obszary', removeAreas: 'Usuń obszary',
	replaceTitle: 'Zastąpić mapę?', replaceText: 'Obraz i wszystkie obszary zostaną zastąpione. Tego nie można cofnąć.', replace: 'Zastąp',
	tools: 'Narzędzia', select: 'Zaznacz', rect: 'Prostokąt', circle: 'Koło', poly: 'Wielokąt',
	undo: 'Cofnij', redo: 'Ponów', finish: 'Zakończ', stepBack: 'Usuń ostatni wierzchołek', cancel: 'Anuluj',
	mode: 'Tryb', edit: 'Edycja', test: 'Testuj linki', zoom: 'Powiększenie', zoomIn: 'Powiększ', zoomOut: 'Pomniejsz', fit: 'Dopasuj',

	areas: 'Obszary', noAreas: 'Nie ma jeszcze obszarów. Wybierz kształt i rysuj na obrazie.', allAreas: 'Wszystkie obszary', rest: 'Reszta obrazu',
	noLink: 'Brak linku', noText: 'Brak tekstu linku', missingLink: 'Obszar {n} nie ma linku', missingText: 'Obszar {n} nie ma tekstu linku', missingAlt: 'Obraz nie ma opisu',
	link: 'Link', linkExample: '/strona lub https://…', linkText: 'Tekst linku', linkTextHelp: 'Na przykład: Godziny otwarcia',
	target: 'Otwórz w', targetNone: 'Domyślnie', targetBlank: 'Nowa karta (_blank)', targetSelf: 'Ta sama karta lub ramka (_self)', targetParent: 'Ramka nadrzędna (_parent)', targetTop: 'Całe okno (_top)',
	targetOther: 'Inne…', targetName: 'Nazwa okna lub ramki',
	x: 'X', y: 'Y', width: 'Szerokość', height: 'Wysokość', centerX: 'Środek X', centerY: 'Środek Y', radius: 'Promień',
	corners: 'Wierzchołki', cornersHelp: 'x,y  x,y  x,y – co najmniej trzy', tooltip: 'Dymek',
	remove: 'Usuń', duplicate: 'Duplikuj', moveUp: 'Przenieś w górę', moveDown: 'Przenieś w dół',
	image: 'Obraz', imageAlt: 'Opis', imageAltHelp: 'Co przedstawia obraz, dla osób, które nie mogą go zobaczyć.',
	imageSrc: 'Adres w HTML', imageSrcHelp: 'Gdzie obraz będzie się znajdować w Twojej witrynie.', mapName: 'Nazwa mapy',

	code: 'HTML', format: 'Format', html: 'Mapa obrazu, stały rozmiar', responsive: 'Mapa obrazu, dopasowuje się do strony', svg: 'Linki SVG, bez skryptu', wiki: 'MediaWiki',
	aboutHtml: 'Standardowy HTML. Obszary pasują, dopóki obraz jest wyświetlany z szerokością {width} px. Edytuj go tutaj lub wklej inną mapę.',
	aboutResponsive: 'Obszary podążają za obrazem, gdy strona zmienia jego rozmiar. Zawiera krótki skrypt.',
	aboutSvg: 'Linki nad obrazem. Skalują się razem z nim, bez skryptu.',
	aboutWiki: 'Dla wiki z rozszerzeniem ImageMap, na przykład Wikipedii. Obszary bez linku są pomijane.',
	noMap: 'W tym tekście nie ma <map>. Niczego nie zaimportowano.',
	importFile: 'Importuj', download: 'Pobierz', copy: 'Kopiuj', copied: 'Skopiowano', copyFailed: 'Przeglądarka nie zezwoliła na kopiowanie. Tekst jest zaznaczony: naciśnij Ctrl+C lub ⌘C.',

	hintSelect: 'Kliknij obszar, aby go zmienić. Przeciągnij tło, aby przesunąć widok.', hintDrag: 'Przeciągnij, aby rysować. Ostatnio narysowany kształt można jeszcze przesunąć.',
	hintNone: 'Wybierz kształt, aby narysować obszar.', hintSecond: 'Puść lub kliknij w przeciwległym rogu. Esc anuluje.', hintPoly: 'Klikaj kolejne wierzchołki.', hintPolyMore: 'Aby zakończyć, kliknij pierwszy wierzchołek lub „Zakończ”.',
	hintTest: 'Kliknij obszar, aby zobaczyć jego link. Tutaj nic się nie otwiera.', goesTo: 'Otwiera {href}', goesToNew: 'Otwiera {href} w nowej karcie'
};
