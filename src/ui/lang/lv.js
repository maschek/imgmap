/** @type {typeof import('./en.js').default} */
export default {
	editor: 'Attēlkartes redaktors', canvas: 'Attēls ar apgabaliem', area: 'Apgabals {id}', place: 'no kreisās {left}, no augšas {top}, platums {width}, augstums {height}',
	noImage: 'Attēla vēl nav.', badImage: 'Attēlu nevar ielādēt.',
	openImage: 'Atvērt attēlu', emptyTitle: 'Lai sāktu, atveriet attēlu', emptyText: 'Ievelciet to šeit, ielīmējiet vai izvēlieties failu.', drop: 'Atlaidiet, lai atvērtu',
	haveMap: 'Jums jau ir attēlkarte? Importējiet to', pasteFirst: 'Ielīmējiet šeit attēlkartes HTML vai importējiet tās failu, pēc tam atveriet tās attēlu.', mapReady: 'Attēlkarte ir gatava. Tagad atveriet tās attēlu.',
	badFile: 'Šo failu nevar parādīt kā attēlu. Der PNG, JPEG, GIF, WebP, AVIF un SVG.',
	keepTitle: 'Vai paturēt apgabalus?', keepText: 'Paturiet tos, ja šī ir tā paša attēla jauna versija. Attēla atvēršanu nevar atsaukt.', keep: 'Paturēt apgabalus', removeAreas: 'Noņemt apgabalus',
	replaceTitle: 'Vai aizstāt jūsu attēlkarti?', replaceText: 'Attēls un visi apgabali tiks aizstāti. To nevar atsaukt.', replace: 'Aizstāt',
	tools: 'Rīki', select: 'Atlasīt', rect: 'Taisnstūris', circle: 'Aplis', poly: 'Daudzstūris',
	undo: 'Atsaukt', redo: 'Atcelt atsaukšanu', finish: 'Pabeigt', stepBack: 'Noņemt pēdējo virsotni', cancel: 'Atcelt',
	mode: 'Režīms', edit: 'Rediģēt', test: 'Pārbaudīt saites', zoom: 'Tālummaiņa', zoomIn: 'Tuvināt', zoomOut: 'Tālināt', fit: 'Ietilpināt',

	areas: 'Apgabali', noAreas: 'Apgabalu vēl nav. Izvēlieties formu un zīmējiet uz attēla.', allAreas: 'Visi apgabali', rest: 'Pārējā attēla daļa',
	noLink: 'Nav saites', noText: 'Nav saites teksta', missingLink: 'Apgabalam {n} nav saites', missingText: 'Apgabalam {n} nav saites teksta', missingAlt: 'Attēlam nav apraksta',
	link: 'Saite', linkExample: '/lapa vai https://…', linkText: 'Saites teksts', linkTextHelp: 'Piemēram: Darba laiks',
	target: 'Atvērt', targetNone: 'Pēc noklusējuma', targetBlank: 'Jaunā cilnē (_blank)', targetSelf: 'Tajā pašā cilnē vai ietvarā (_self)', targetParent: 'Vecākietvarā (_parent)', targetTop: 'Visā logā (_top)',
	targetOther: 'Citur…', targetName: 'Loga vai ietvara nosaukums',
	x: 'X', y: 'Y', width: 'Platums', height: 'Augstums', centerX: 'Centrs X', centerY: 'Centrs Y', radius: 'Rādiuss',
	corners: 'Virsotnes', cornersHelp: 'x,y  x,y  x,y – vismaz trīs', tooltip: 'Paskaidre',
	remove: 'Dzēst', duplicate: 'Dublēt', moveUp: 'Pārvietot augšup', moveDown: 'Pārvietot lejup',
	image: 'Attēls', imageAlt: 'Apraksts', imageAltHelp: 'Kas redzams attēlā – cilvēkiem, kuri to nevar redzēt.',
	imageSrc: 'Adrese HTML kodā', imageSrcHelp: 'Kur attēls atradīsies jūsu vietnē.', mapName: 'Kartes nosaukums',

	code: 'HTML', format: 'Formāts', html: 'Attēlkarte, nemainīgs izmērs', responsive: 'Attēlkarte, pielāgojas lapai', svg: 'SVG saites, bez skripta', wiki: 'MediaWiki',
	aboutHtml: 'Standarta HTML. Apgabali atbilst, kamēr attēls tiek rādīts {width} px platumā. Rediģējiet to šeit vai ielīmējiet citu karti.',
	aboutResponsive: 'Apgabali seko attēlam, kad lapa maina tā izmēru. Satur nelielu skriptu.',
	aboutSvg: 'Saites virs attēla. To izmērs mainās kopā ar attēlu, bez skripta.',
	aboutWiki: 'Vikivietnēm ar paplašinājumu ImageMap, piemēram, Vikipēdijai. Apgabali bez saites tiek izlaisti.',
	noMap: 'Šajā tekstā nav <map>. Nekas netika importēts.',
	importFile: 'Importēt', download: 'Lejupielādēt', copy: 'Kopēt', copied: 'Nokopēts', copyFailed: 'Pārlūks neatļāva kopēt. Teksts ir atlasīts: nospiediet Ctrl+C vai ⌘C.',

	hintSelect: 'Noklikšķiniet uz apgabala, lai to mainītu. Velciet fonu, lai pārvietotu skatu.', hintDrag: 'Velciet, lai zīmētu. Pēdējo uzzīmēto formu vēl var pārvietot.',
	hintNone: 'Izvēlieties formu, lai uzzīmētu apgabalu.', hintSecond: 'Atlaidiet vai noklikšķiniet pretējā stūrī. Esc atceļ.', hintPoly: 'Noklikšķiniet virsotnes citu pēc citas.', hintPolyMore: 'Lai pabeigtu, noklikšķiniet uz pirmās virsotnes vai “Pabeigt”.',
	hintTest: 'Noklikšķiniet uz apgabala, lai redzētu tā saiti. Šeit nekas netiek atvērts.', goesTo: 'Atver {href}', goesToNew: 'Atver {href} jaunā cilnē'
};
