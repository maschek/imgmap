/** Brazilian where the words differ. @type {typeof import('./en.js').default} */
export default {
	editor: 'Editor de mapas de imagem', canvas: 'Imagem com áreas', area: 'Área {id}', place: 'esquerda {left}, topo {top}, largura {width}, altura {height}',
	noImage: 'Ainda não há imagem.', badImage: 'Não foi possível carregar a imagem.',
	openImage: 'Abrir imagem', emptyTitle: 'Abra uma imagem para começar', emptyText: 'Solte-a aqui, cole-a ou escolha um arquivo.', drop: 'Solte para abrir',
	haveMap: 'Já tem um mapa? Importe-o', pasteFirst: 'Cole aqui o HTML do seu mapa ou importe o arquivo e depois abra a imagem dele.', mapReady: 'O mapa está pronto. Agora abra a imagem dele.',
	badFile: 'Este arquivo não pode ser exibido como imagem. PNG, JPEG, GIF, WebP, AVIF e SVG funcionam.',
	keepTitle: 'Manter as áreas?', keepText: 'Mantenha-as se esta for uma nova versão da mesma imagem. Não é possível desfazer a abertura de uma imagem.', keep: 'Manter áreas', removeAreas: 'Remover áreas',
	replaceTitle: 'Substituir o seu mapa?', replaceText: 'A imagem e todas as áreas serão substituídas. Não é possível desfazer isso.', replace: 'Substituir',
	tools: 'Ferramentas', select: 'Selecionar', rect: 'Retângulo', circle: 'Círculo', poly: 'Polígono',
	undo: 'Desfazer', redo: 'Refazer', finish: 'Concluir', stepBack: 'Remover o último vértice', cancel: 'Cancelar',
	mode: 'Modo', edit: 'Editar', test: 'Testar links', zoom: 'Zoom', zoomIn: 'Ampliar', zoomOut: 'Reduzir', fit: 'Ajustar',

	areas: 'Áreas', noAreas: 'Ainda não há áreas. Escolha uma forma e desenhe na imagem.', allAreas: 'Todas as áreas', rest: 'Resto da imagem',
	noLink: 'Sem link', noText: 'Sem texto do link', missingLink: 'A área {n} não tem link', missingText: 'A área {n} não tem texto do link', missingAlt: 'A imagem não tem descrição',
	link: 'Link', linkExample: '/pagina ou https://…', linkText: 'Texto do link', linkTextHelp: 'Por exemplo: Horário de funcionamento',
	target: 'Abrir em', targetNone: 'Padrão', targetBlank: 'Nova aba (_blank)', targetSelf: 'Mesma aba ou quadro (_self)', targetParent: 'Quadro pai (_parent)', targetTop: 'Janela inteira (_top)',
	targetOther: 'Outro…', targetName: 'Nome da janela ou do quadro',
	x: 'X', y: 'Y', width: 'Largura', height: 'Altura', centerX: 'Centro X', centerY: 'Centro Y', radius: 'Raio',
	corners: 'Vértices', cornersHelp: 'x,y  x,y  x,y – pelo menos três', tooltip: 'Dica',
	remove: 'Excluir', duplicate: 'Duplicar', moveUp: 'Mover para cima', moveDown: 'Mover para baixo',
	image: 'Imagem', imageAlt: 'Descrição', imageAltHelp: 'O que a imagem mostra, para quem não pode vê-la.',
	imageSrc: 'Endereço no HTML', imageSrcHelp: 'Onde a imagem ficará no seu site.', mapName: 'Nome do mapa',

	code: 'HTML', format: 'Formato', html: 'Mapa de imagem, tamanho fixo', responsive: 'Mapa de imagem, adapta-se à página', svg: 'Links SVG, sem script', wiki: 'MediaWiki',
	aboutHtml: 'HTML padrão. As áreas coincidem enquanto a imagem for exibida com {width} px de largura. Edite-o aqui ou cole um mapa para alterá-lo.',
	aboutResponsive: 'As áreas acompanham a imagem quando a página muda o tamanho dela. Contém um pequeno script.',
	aboutSvg: 'Links sobre a imagem. Mudam de tamanho com ela, sem script.',
	aboutWiki: 'Para wikis com a extensão ImageMap, como a Wikipédia. Áreas sem link são omitidas.',
	noMap: 'Não há nenhum <map> neste texto. Nada foi importado.',
	importFile: 'Importar', download: 'Baixar', copy: 'Copiar', copied: 'Copiado', copyFailed: 'O navegador não permitiu copiar. O texto está selecionado: pressione Ctrl+C ou ⌘C.',

	hintSelect: 'Clique em uma área para alterá-la. Arraste o fundo para mover a visualização.', hintDrag: 'Arraste para desenhar. A última forma desenhada ainda pode ser movida.',
	hintNone: 'Escolha uma forma para desenhar uma área.', hintSecond: 'Solte ou clique no canto oposto. Esc cancela.', hintPoly: 'Clique nos vértices um após o outro.', hintPolyMore: 'Para terminar, clique no primeiro vértice ou em “Concluir”.',
	hintTest: 'Clique em uma área para ver o link dela. Nada é aberto aqui.', goesTo: 'Abre {href}', goesToNew: 'Abre {href} em uma nova aba'
};
