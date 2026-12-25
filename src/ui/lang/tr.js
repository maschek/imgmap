/** @type {typeof import('./en.js').default} */
export default {
	editor: 'Resim haritası düzenleyicisi', canvas: 'Alanları olan resim', area: 'Alan {id}', place: 'sol {left}, üst {top}, genişlik {width}, yükseklik {height}',
	noImage: 'Henüz resim yok.', badImage: 'Resim yüklenemiyor.',
	openImage: 'Resim aç', emptyTitle: 'Başlamak için bir resim açın', emptyText: 'Buraya bırakın, yapıştırın veya bir dosya seçin.', drop: 'Açmak için bırakın',
	haveMap: 'Zaten bir haritanız var mı? İçe aktarın', pasteFirst: 'Haritanızın HTML kodunu buraya yapıştırın veya dosyasını içe aktarın, ardından resmini açın.', mapReady: 'Harita hazır. Şimdi resmini açın.',
	badFile: 'Bu dosya resim olarak gösterilemiyor. PNG, JPEG, GIF, WebP, AVIF ve SVG kullanılabilir.',
	keepTitle: 'Alanlar korunsun mu?', keepText: 'Aynı resmin yeni bir sürümüyse alanları koruyun. Resim açma işlemi geri alınamaz.', keep: 'Alanları koru', removeAreas: 'Alanları kaldır',
	replaceTitle: 'Haritanız değiştirilsin mi?', replaceText: 'Resim ve tüm alanlar değiştirilir. Bu işlem geri alınamaz.', replace: 'Değiştir',
	tools: 'Araçlar', select: 'Seç', rect: 'Dikdörtgen', circle: 'Daire', poly: 'Çokgen',
	undo: 'Geri al', redo: 'Yinele', finish: 'Bitir', stepBack: 'Son köşeyi kaldır', cancel: 'İptal',
	mode: 'Mod', edit: 'Düzenle', test: 'Bağlantıları dene', zoom: 'Yakınlaştırma', zoomIn: 'Yakınlaştır', zoomOut: 'Uzaklaştır', fit: 'Sığdır',

	areas: 'Alanlar', noAreas: 'Henüz alan yok. Bir şekil seçip resmin üzerine çizin.', allAreas: 'Tüm alanlar', rest: 'Resmin geri kalanı',
	noLink: 'Bağlantı yok', noText: 'Bağlantı metni yok', missingLink: 'Alan {n}: bağlantı yok', missingText: 'Alan {n}: bağlantı metni yok', missingAlt: 'Resmin açıklaması yok',
	link: 'Bağlantı', linkExample: '/sayfa veya https://…', linkText: 'Bağlantı metni', linkTextHelp: 'Örneğin: Çalışma saatleri',
	target: 'Açılacağı yer', targetNone: 'Varsayılan', targetBlank: 'Yeni sekme (_blank)', targetSelf: 'Aynı sekme veya çerçeve (_self)', targetParent: 'Üst çerçeve (_parent)', targetTop: 'Tüm pencere (_top)',
	targetOther: 'Diğer…', targetName: 'Pencerenin veya çerçevenin adı',
	x: 'X', y: 'Y', width: 'Genişlik', height: 'Yükseklik', centerX: 'Merkez X', centerY: 'Merkez Y', radius: 'Yarıçap',
	corners: 'Köşeler', cornersHelp: 'x,y  x,y  x,y – en az üç', tooltip: 'İpucu',
	remove: 'Sil', duplicate: 'Çoğalt', moveUp: 'Yukarı taşı', moveDown: 'Aşağı taşı',
	image: 'Resim', imageAlt: 'Açıklama', imageAltHelp: 'Resmi göremeyenler için resimde ne olduğu.',
	imageSrc: 'HTML’deki adres', imageSrcHelp: 'Resmin sitenizde bulunacağı yer.', mapName: 'Harita adı',

	code: 'HTML', format: 'Biçim', html: 'Resim haritası, sabit boyut', responsive: 'Resim haritası, sayfaya uyum sağlar', svg: 'SVG bağlantıları, betiksiz', wiki: 'MediaWiki',
	aboutHtml: 'Standart HTML. Resim {width} px genişlikte gösterildiği sürece alanlar yerine oturur. Burada düzenleyin veya değiştirmek için bir harita yapıştırın.',
	aboutResponsive: 'Sayfa resmi yeniden boyutlandırdığında alanlar da ona uyar. Küçük bir betik içerir.',
	aboutSvg: 'Resmin üzerindeki bağlantılar. Betik olmadan resimle birlikte boyutlanırlar.',
	aboutWiki: 'Vikipedi gibi ImageMap eklentisi olan vikiler için. Bağlantısı olmayan alanlar atlanır.',
	noMap: 'Bu metinde <map> yok. Hiçbir şey içe aktarılmadı.',
	importFile: 'İçe aktar', download: 'İndir', copy: 'Kopyala', copied: 'Kopyalandı', copyFailed: 'Tarayıcı kopyalamaya izin vermedi. Metin seçili: Ctrl+C veya ⌘C tuşlarına basın.',

	hintSelect: 'Değiştirmek için bir alana tıklayın. Görünümü kaydırmak için arka planı sürükleyin.', hintDrag: 'Çizmek için sürükleyin. Son çizdiğiniz şekil hâlâ taşınabilir.',
	hintNone: 'Alan çizmek için bir şekil seçin.', hintSecond: 'Karşı köşede bırakın veya tıklayın. Esc iptal eder.', hintPoly: 'Köşelere sırayla tıklayın.', hintPolyMore: 'Bitirmek için ilk köşeye veya “Bitir” düğmesine tıklayın.',
	hintTest: 'Bağlantısını görmek için bir alana tıklayın. Burada hiçbir şey açılmaz.', goesTo: 'Açılacak adres: {href}', goesToNew: 'Yeni sekmede açılacak adres: {href}'
};
