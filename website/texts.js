/** The texts around the editor in other languages, by the ids of their elements. The help is English only. */
const badAddress = 'The image cannot be loaded from this address. Save it on your computer and open it from there.';
/** @typedef {Record<'restored' | 'example' | 'url-label' | 'open' | 'show-help' | 'theme' | 'light' | 'dark' | 'auto' | 'close' | 'badAddress', string>} Texts */
/** @type {Record<string, Texts>} */
const TEXTS = {
	de: {
		restored: 'Ihre letzte Imagemap ist wieder da.', example: 'Beispiel ausprobieren', 'url-label': 'oder aus dem Web', open: 'Öffnen',
		'show-help': 'Hilfe', theme: 'Hell oder dunkel', light: 'Hell', dark: 'Dunkel', auto: 'Wie das Gerät', close: 'Schließen',
		badAddress: 'Das Bild kann von dieser Adresse nicht geladen werden. Speichern Sie es auf Ihrem Computer und öffnen Sie es von dort.'
	},
	es: {
		restored: 'Tu último mapa está de vuelta.', example: 'Probar un ejemplo', 'url-label': 'o desde la web', open: 'Abrir',
		'show-help': 'Ayuda', theme: 'Claro u oscuro', light: 'Claro', dark: 'Oscuro', auto: 'Como el dispositivo', close: 'Cerrar',
		badAddress: 'No se puede cargar la imagen desde esta dirección. Guárdala en tu ordenador y ábrela desde allí.'
	},
	fr: {
		restored: 'Votre dernière image map est de retour.', example: 'Essayer un exemple', 'url-label': 'ou depuis le web', open: 'Ouvrir',
		'show-help': 'Aide', theme: 'Clair ou sombre', light: 'Clair', dark: 'Sombre', auto: 'Comme l’appareil', close: 'Fermer',
		badAddress: 'L’image ne peut pas être chargée depuis cette adresse. Enregistrez-la sur votre ordinateur et ouvrez-la de là.'
	},
	hu: {
		restored: 'Visszatöltöttük a legutóbbi képtérképét.', example: 'Példa kipróbálása', 'url-label': 'vagy a webről', open: 'Megnyitás',
		'show-help': 'Súgó', theme: 'Világos vagy sötét', light: 'Világos', dark: 'Sötét', auto: 'Mint az eszközön', close: 'Bezárás',
		badAddress: 'A kép nem tölthető be erről a címről. Mentse a számítógépére, és nyissa meg onnan.'
	},
	ko: {
		restored: '마지막으로 작업한 이미지 맵을 불러왔습니다.', example: '예제 사용해 보기', 'url-label': '또는 웹 주소로', open: '열기',
		'show-help': '도움말', theme: '밝게 또는 어둡게', light: '밝게', dark: '어둡게', auto: '기기 설정에 따름', close: '닫기',
		badAddress: '이 주소에서 이미지를 불러올 수 없습니다. 컴퓨터에 저장한 다음 저장한 파일을 여세요.'
	},
	lv: {
		restored: 'Jūsu pēdējā attēlkarte ir atjaunota.', example: 'Izmēģināt piemēru', 'url-label': 'vai no tīmekļa', open: 'Atvērt',
		'show-help': 'Palīdzība', theme: 'Gaišs vai tumšs', light: 'Gaišs', dark: 'Tumšs', auto: 'Kā ierīcē', close: 'Aizvērt',
		badAddress: 'Attēlu nevar ielādēt no šīs adreses. Saglabājiet to savā datorā un atveriet no turienes.'
	},
	pl: {
		restored: 'Przywrócono Twoją ostatnią mapę.', example: 'Wypróbuj przykład', 'url-label': 'lub z internetu', open: 'Otwórz',
		'show-help': 'Pomoc', theme: 'Jasny lub ciemny', light: 'Jasny', dark: 'Ciemny', auto: 'Jak w urządzeniu', close: 'Zamknij',
		badAddress: 'Nie można wczytać obrazu z tego adresu. Zapisz go na komputerze i otwórz stamtąd.'
	},
	pt: {
		restored: 'Seu último mapa está de volta.', example: 'Experimentar um exemplo', 'url-label': 'ou da web', open: 'Abrir',
		'show-help': 'Ajuda', theme: 'Claro ou escuro', light: 'Claro', dark: 'Escuro', auto: 'Como o dispositivo', close: 'Fechar',
		badAddress: 'Não foi possível carregar a imagem deste endereço. Salve-a no computador e abra-a de lá.'
	},
	tr: {
		restored: 'Son haritanız geri yüklendi.', example: 'Bir örnek deneyin', 'url-label': 'veya web’den', open: 'Aç',
		'show-help': 'Yardım', theme: 'Açık veya koyu', light: 'Açık', dark: 'Koyu', auto: 'Cihazdaki gibi', close: 'Kapat',
		badAddress: 'Resim bu adresten yüklenemiyor. Bilgisayarınıza kaydedip oradan açın.'
	}
};

/** Translates the page. Icons have their text in the tooltip. @param {string} language */
export function translate(language) {
	const texts = TEXTS[language];
	if (!texts) { return { badAddress }; }
	const { badAddress: problem, ...byId } = texts;
	for (const [id, text] of Object.entries({ ...byId, 'help-title': texts['show-help'], problem: '' })) {
		const element = /** @type {HTMLElement} */ (document.getElementById(id));
		element.lang = language;
		if (!element.title) { element.textContent = text; continue; }
		element.title = text;
		(element.querySelector('input') ?? element).setAttribute('aria-label', text);
	}
	document.querySelector('.themes')?.setAttribute('aria-label', texts.theme);
	return { badAddress: problem };
}
