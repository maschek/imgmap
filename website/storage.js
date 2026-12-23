/** The last map and its image, in this browser. In IndexedDB, because images do not fit in localStorage. */

/** @typedef {{ value: string, alt: string, src: string }} SavedMap */
/** The bytes of a file, because Safari does not store files in private windows; or an address. @typedef {{ bytes: ArrayBuffer, name: string, type: string } | { url: string }} SavedImage */

/** @type {Promise<IDBDatabase> | undefined} */
let database;
const open = () => database ??= new Promise((resolve, reject) => {
	const request = indexedDB.open('image-map-editor', 1);
	request.onupgradeneeded = () => request.result.createObjectStore('last');
	request.onsuccess = () => resolve(request.result);
	request.onerror = () => reject(request.error);
});

/** @param {IDBTransactionMode} mode @param {(store: IDBObjectStore) => void} action */
async function change(mode, action) {
	const transaction = (await open()).transaction('last', mode);
	action(transaction.objectStore('last'));
	return new Promise((resolve, reject) => {
		transaction.oncomplete = () => resolve(undefined);
		transaction.onabort = () => reject(transaction.error);
	});
}

/** @returns {Promise<{ map?: SavedMap, image?: SavedImage }>} */
export async function load() {
	/** @type {Record<string, IDBRequest>} */
	const requests = {};
	await change('readonly', (store) => { for (const key of ['map', 'image']) { requests[key] = store.get(key); } });
	return { map: requests.map.result, image: requests.image.result };
}

/** Both at once, so that they always fit. Without an image only the map changes. @param {SavedMap} map @param {SavedImage} [image] */
export const save = (map, image) => change('readwrite', (store) => {
	store.put(map, 'map');
	if (image) { store.put(image, 'image'); }
});
