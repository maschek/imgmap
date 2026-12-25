/** @type {typeof import('./en.js').default} */
export default {
	editor: 'Képtérkép-szerkesztő', canvas: 'Kép területekkel', area: '{id}. terület', place: 'balról {left}, felülről {top}, szélesség {width}, magasság {height}',
	noImage: 'Még nincs kép.', badImage: 'A képet nem sikerült betölteni.',
	openImage: 'Kép megnyitása', emptyTitle: 'Kezdésként nyisson meg egy képet', emptyText: 'Húzza ide, illessze be, vagy válasszon egy fájlt.', drop: 'Engedje el a megnyitáshoz',
	haveMap: 'Már van képtérképe? Importálja', pasteFirst: 'Illessze be ide a képtérkép HTML-kódját, vagy importálja a fájlját, majd nyissa meg a hozzá tartozó képet.', mapReady: 'A képtérkép kész. Most nyissa meg a hozzá tartozó képet.',
	badFile: 'Ez a fájl nem jeleníthető meg képként. Használható formátumok: PNG, JPEG, GIF, WebP, AVIF és SVG.',
	keepTitle: 'Megtartja a területeket?', keepText: 'Tartsa meg őket, ha ez ugyanannak a képnek egy új változata. A kép megnyitása nem vonható vissza.', keep: 'Területek megtartása', removeAreas: 'Területek eltávolítása',
	replaceTitle: 'Lecseréli a képtérképet?', replaceText: 'A kép és az összes terület lecserélődik. Ez nem vonható vissza.', replace: 'Csere',
	tools: 'Eszközök', select: 'Kijelölés', rect: 'Téglalap', circle: 'Kör', poly: 'Sokszög',
	undo: 'Visszavonás', redo: 'Mégis', finish: 'Kész', stepBack: 'Utolsó csúcs eltávolítása', cancel: 'Mégse',
	mode: 'Mód', edit: 'Szerkesztés', test: 'Linkek kipróbálása', zoom: 'Nagyítás', zoomIn: 'Nagyítás', zoomOut: 'Kicsinyítés', fit: 'Teljes kép',

	areas: 'Területek', noAreas: 'Még nincsenek területek. Válasszon egy alakzatot, és rajzoljon a képre.', allAreas: 'Összes terület', rest: 'A kép többi része',
	noLink: 'Nincs link', noText: 'Nincs linkszöveg', missingLink: '{n}. terület: nincs link', missingText: '{n}. terület: nincs linkszöveg', missingAlt: 'A képnek nincs leírása',
	link: 'Link', linkExample: '/oldal vagy https://…', linkText: 'Linkszöveg', linkTextHelp: 'Például: Nyitvatartás',
	target: 'Megnyitás helye', targetNone: 'Alapértelmezett', targetBlank: 'Új lap (_blank)', targetSelf: 'Ugyanaz a lap vagy keret (_self)', targetParent: 'Szülőkeret (_parent)', targetTop: 'Teljes ablak (_top)',
	targetOther: 'Egyéb…', targetName: 'Az ablak vagy keret neve',
	x: 'X', y: 'Y', width: 'Szélesség', height: 'Magasság', centerX: 'Középpont X', centerY: 'Középpont Y', radius: 'Sugár',
	corners: 'Csúcsok', cornersHelp: 'x,y  x,y  x,y – legalább három', tooltip: 'Buborékszöveg',
	remove: 'Törlés', duplicate: 'Kettőzés', moveUp: 'Mozgatás felfelé', moveDown: 'Mozgatás lefelé',
	image: 'Kép', imageAlt: 'Leírás', imageAltHelp: 'Mit ábrázol a kép, azoknak, akik nem látják.',
	imageSrc: 'Cím a HTML-ben', imageSrcHelp: 'Ahol a kép a webhelyén lesz.', mapName: 'A képtérkép neve',

	code: 'HTML', format: 'Formátum', html: 'Képtérkép, rögzített méret', responsive: 'Képtérkép, az oldalhoz igazodik', svg: 'SVG-linkek, szkript nélkül', wiki: 'MediaWiki',
	aboutHtml: 'Szabványos HTML. A területek addig illeszkednek, amíg a kép {width} px szélességben jelenik meg. Szerkessze itt, vagy illesszen be egy másik képtérképet.',
	aboutResponsive: 'A területek követik a képet, amikor az oldal átméretezi. Egy rövid szkriptet tartalmaz.',
	aboutSvg: 'Linkek a kép fölött. Szkript nélkül, a képpel együtt méreteződnek.',
	aboutWiki: 'Az ImageMap kiterjesztést használó wikikhez, például a Wikipédiához. A link nélküli területek kimaradnak.',
	noMap: 'Ebben a szövegben nincs <map>. Semmi sem lett importálva.',
	importFile: 'Importálás', download: 'Letöltés', copy: 'Másolás', copied: 'Másolva', copyFailed: 'A böngésző nem engedélyezte a másolást. A szöveg ki van jelölve: nyomja meg a Ctrl+C vagy ⌘C billentyűket.',

	hintSelect: 'Kattintson egy területre a módosításához. A nézet mozgatásához húzza a hátteret.', hintDrag: 'Húzással rajzolhat. Az utoljára rajzolt alakzat még mozgatható.',
	hintNone: 'Terület rajzolásához válasszon egy alakzatot.', hintSecond: 'Engedje el vagy kattintson az átellenes sarokban. Az Esc megszakítja.', hintPoly: 'Kattintson egymás után a csúcsok helyére.', hintPolyMore: 'A befejezéshez kattintson az első csúcsra vagy a „Kész” gombra.',
	hintTest: 'Kattintson egy területre a linkje megtekintéséhez. Itt semmi sem nyílik meg.', goesTo: 'Megnyitja: {href}', goesToNew: 'Új lapon nyitja meg: {href}'
};
