/** With spaces that do not break before `?` and `:`. @type {typeof import('./en.js').default} */
export default {
	editor: 'Éditeur d’image map', canvas: 'Image avec des zones', area: 'Zone {id}', place: 'gauche {left}, haut {top}, largeur {width}, hauteur {height}',
	noImage: 'Il n’y a pas encore d’image.', badImage: 'Impossible de charger l’image.',
	openImage: 'Ouvrir une image', emptyTitle: 'Ouvrez une image pour commencer', emptyText: 'Déposez-la ici, collez-la ou choisissez un fichier.', drop: 'Déposez pour ouvrir',
	haveMap: 'Vous avez déjà une image map ? Importez-la', pasteFirst: 'Collez ici le HTML de votre image map ou importez son fichier, puis ouvrez l’image correspondante.', mapReady: 'L’image map est prête. Ouvrez maintenant l’image correspondante.',
	badFile: 'Ce fichier ne peut pas être affiché comme image. Les formats PNG, JPEG, GIF, WebP, AVIF et SVG fonctionnent.',
	keepTitle: 'Conserver les zones ?', keepText: 'Conservez-les s’il s’agit d’une nouvelle version de la même image. L’ouverture d’une image ne peut pas être annulée.', keep: 'Conserver les zones', removeAreas: 'Retirer les zones',
	replaceTitle: 'Remplacer votre image map ?', replaceText: 'L’image et toutes les zones seront remplacées. Cette action ne peut pas être annulée.', replace: 'Remplacer',
	tools: 'Outils', select: 'Sélectionner', rect: 'Rectangle', circle: 'Cercle', poly: 'Polygone',
	undo: 'Défaire', redo: 'Rétablir', finish: 'Terminer', stepBack: 'Retirer le dernier sommet', cancel: 'Annuler',
	mode: 'Mode', edit: 'Modifier', test: 'Tester les liens', zoom: 'Zoom', zoomIn: 'Zoom avant', zoomOut: 'Zoom arrière', fit: 'Ajuster',

	areas: 'Zones', noAreas: 'Pas encore de zones. Choisissez une forme et dessinez sur l’image.', allAreas: 'Toutes les zones', rest: 'Reste de l’image',
	noLink: 'Pas de lien', noText: 'Pas de texte du lien', missingLink: 'La zone {n} n’a pas de lien', missingText: 'La zone {n} n’a pas de texte du lien', missingAlt: 'L’image n’a pas de description',
	link: 'Lien', linkExample: '/page ou https://…', linkText: 'Texte du lien', linkTextHelp: 'Par exemple : Horaires d’ouverture',
	target: 'Ouvrir dans', targetNone: 'Par défaut', targetBlank: 'Nouvel onglet (_blank)', targetSelf: 'Même onglet ou cadre (_self)', targetParent: 'Cadre parent (_parent)', targetTop: 'Fenêtre entière (_top)',
	targetOther: 'Autre…', targetName: 'Nom de la fenêtre ou du cadre',
	x: 'X', y: 'Y', width: 'Largeur', height: 'Hauteur', centerX: 'Centre X', centerY: 'Centre Y', radius: 'Rayon',
	corners: 'Sommets', cornersHelp: 'x,y  x,y  x,y – au moins trois', tooltip: 'Infobulle',
	remove: 'Supprimer', duplicate: 'Dupliquer', moveUp: 'Monter', moveDown: 'Descendre',
	image: 'Image', imageAlt: 'Description', imageAltHelp: 'Ce que montre l’image, pour les personnes qui ne peuvent pas la voir.',
	imageSrc: 'Adresse dans le HTML', imageSrcHelp: 'Où l’image se trouvera sur votre site.', mapName: 'Nom de l’image map',

	code: 'HTML', format: 'Format', html: 'Image map, taille fixe', responsive: 'Image map, s’adapte à la page', svg: 'Liens SVG, sans script', wiki: 'MediaWiki',
	aboutHtml: 'HTML standard. Les zones correspondent tant que l’image est affichée sur {width} px de large. Modifiez-le ici ou collez une image map pour le remplacer.',
	aboutResponsive: 'Les zones suivent l’image quand la page la redimensionne. Contient un petit script.',
	aboutSvg: 'Des liens au-dessus de l’image. Ils se redimensionnent avec elle, sans script.',
	aboutWiki: 'Pour les wikis avec l’extension ImageMap, comme Wikipédia. Les zones sans lien sont omises.',
	noMap: 'Il n’y a pas de <map> dans ce texte. Rien n’a été importé.',
	importFile: 'Importer', download: 'Télécharger', copy: 'Copier', copied: 'Copié', copyFailed: 'Le navigateur n’a pas autorisé la copie. Le texte est sélectionné : appuyez sur Ctrl+C ou ⌘C.',

	hintSelect: 'Cliquez sur une zone pour la modifier. Faites glisser l’arrière-plan pour déplacer la vue.', hintDrag: 'Faites glisser pour dessiner. La dernière forme dessinée peut encore être déplacée.',
	hintNone: 'Choisissez une forme pour dessiner une zone.', hintSecond: 'Relâchez ou cliquez au coin opposé. Échap annule.', hintPoly: 'Cliquez sur les sommets l’un après l’autre.', hintPolyMore: 'Pour terminer, cliquez sur le premier sommet ou sur « Terminer ».',
	hintTest: 'Cliquez sur une zone pour voir son lien. Rien ne s’ouvre ici.', goesTo: 'Ouvre {href}', goesToNew: 'Ouvre {href} dans un nouvel onglet'
};
