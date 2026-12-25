/** @type {typeof import('./en.js').default} */
export default {
	editor: 'Editor de mapas de imagen', canvas: 'Imagen con áreas', area: 'Área {id}', place: 'izquierda {left}, arriba {top}, ancho {width}, alto {height}',
	noImage: 'Todavía no hay ninguna imagen.', badImage: 'No se puede cargar la imagen.',
	openImage: 'Abrir imagen', emptyTitle: 'Abre una imagen para empezar', emptyText: 'Arrástrala aquí, pégala o elige un archivo.', drop: 'Suelta para abrir',
	haveMap: '¿Ya tienes un mapa? Impórtalo', pasteFirst: 'Pega aquí el HTML de tu mapa o importa su archivo y después abre su imagen.', mapReady: 'El mapa está listo. Ahora abre su imagen.',
	badFile: 'Este archivo no se puede mostrar como imagen. Funcionan PNG, JPEG, GIF, WebP, AVIF y SVG.',
	keepTitle: '¿Conservar las áreas?', keepText: 'Consérvalas si es una nueva versión de la misma imagen. Abrir una imagen no se puede deshacer.', keep: 'Conservar áreas', removeAreas: 'Quitar áreas',
	replaceTitle: '¿Reemplazar tu mapa?', replaceText: 'Se reemplazan la imagen y todas las áreas. Esto no se puede deshacer.', replace: 'Reemplazar',
	tools: 'Herramientas', select: 'Seleccionar', rect: 'Rectángulo', circle: 'Círculo', poly: 'Polígono',
	undo: 'Deshacer', redo: 'Rehacer', finish: 'Terminar', stepBack: 'Quitar el último vértice', cancel: 'Cancelar',
	mode: 'Modo', edit: 'Editar', test: 'Probar enlaces', zoom: 'Zoom', zoomIn: 'Acercar', zoomOut: 'Alejar', fit: 'Ajustar',

	areas: 'Áreas', noAreas: 'Todavía no hay áreas. Elige una forma y dibuja sobre la imagen.', allAreas: 'Todas las áreas', rest: 'Resto de la imagen',
	noLink: 'Sin enlace', noText: 'Sin texto del enlace', missingLink: 'El área {n} no tiene enlace', missingText: 'El área {n} no tiene texto del enlace', missingAlt: 'La imagen no tiene descripción',
	link: 'Enlace', linkExample: '/pagina o https://…', linkText: 'Texto del enlace', linkTextHelp: 'Por ejemplo: Horario de apertura',
	target: 'Abrir en', targetNone: 'Predeterminado', targetBlank: 'Pestaña nueva (_blank)', targetSelf: 'Misma pestaña o marco (_self)', targetParent: 'Marco superior (_parent)', targetTop: 'Ventana completa (_top)',
	targetOther: 'Otro…', targetName: 'Nombre de la ventana o del marco',
	x: 'X', y: 'Y', width: 'Ancho', height: 'Alto', centerX: 'Centro X', centerY: 'Centro Y', radius: 'Radio',
	corners: 'Vértices', cornersHelp: 'x,y  x,y  x,y – al menos tres', tooltip: 'Descripción emergente',
	remove: 'Eliminar', duplicate: 'Duplicar', moveUp: 'Subir', moveDown: 'Bajar',
	image: 'Imagen', imageAlt: 'Descripción', imageAltHelp: 'Lo que muestra la imagen, para quienes no pueden verla.',
	imageSrc: 'Dirección en el HTML', imageSrcHelp: 'Dónde estará la imagen en tu sitio.', mapName: 'Nombre del mapa',

	code: 'HTML', format: 'Formato', html: 'Mapa de imagen, tamaño fijo', responsive: 'Mapa de imagen, se adapta a la página', svg: 'Enlaces SVG, sin script', wiki: 'MediaWiki',
	aboutHtml: 'HTML estándar. Las áreas coinciden mientras la imagen se muestre con un ancho de {width} px. Edítalo aquí o pega un mapa para cambiarlo.',
	aboutResponsive: 'Las áreas siguen a la imagen cuando la página cambia su tamaño. Contiene un pequeño script.',
	aboutSvg: 'Enlaces sobre la imagen. Cambian de tamaño con ella, sin script.',
	aboutWiki: 'Para wikis con la extensión ImageMap, como Wikipedia. Las áreas sin enlace se omiten.',
	noMap: 'No hay ningún <map> en este texto. No se ha importado nada.',
	importFile: 'Importar', download: 'Descargar', copy: 'Copiar', copied: 'Copiado', copyFailed: 'El navegador no ha permitido copiar. El texto está seleccionado: pulsa Ctrl+C o ⌘C.',

	hintSelect: 'Haz clic en un área para cambiarla. Arrastra el fondo para mover la vista.', hintDrag: 'Arrastra para dibujar. La última forma dibujada todavía se puede mover.',
	hintNone: 'Elige una forma para dibujar un área.', hintSecond: 'Suelta o haz clic en la esquina opuesta. Esc cancela.', hintPoly: 'Haz clic en los vértices uno tras otro.', hintPolyMore: 'Para terminar, haz clic en el primer vértice o en «Terminar».',
	hintTest: 'Haz clic en un área para ver su enlace. Aquí no se abre nada.', goesTo: 'Abre {href}', goesToNew: 'Abre {href} en una pestaña nueva'
};
