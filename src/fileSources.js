// Where every picked file came from, so the scene can read the same files again after a reload.
// A page can not open a file by its path; the File System Access API (Chrome, Edge) gives handles
// that can be kept in IndexedDB and read later, after the user allows it once more if the browser asks.
// An imported scene zip is kept whole instead, so it is read again in any browser without asking,
// and so are the project of the particle editor and the images it gives to the scene.

const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"];
const STORES = ["handles", "sources", "zip"];
// stores of the paytable constructor, which moved to its own project
const OLD_STORES = ["images", "folders"];
// keys of the "zip" store: the project of the particle editor, then the saved effects as "particles:<name>"
const PARTICLES_KEY = "particles";
const EFFECT_KEY = `${PARTICLES_KEY}:`;
const LAST_EFFECT_KEY = `${EFFECT_KEY}\uffff`;
const FILE_KEY = "file:";
const sources = new WeakMap();
let database = null;

const openDatabase = () => {
	database ||= new Promise((resolve, reject) => {
		const request = indexedDB.open("pixi-spine-viewer", 5);
		request.onupgradeneeded = () => {
			const db = request.result;
			for (const store of STORES) if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
			for (const store of OLD_STORES) if (db.objectStoreNames.contains(store)) db.deleteObjectStore(store);
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
	return database;
};

const useStore = async (store, mode, action) => {
	const db = await openDatabase();
	return new Promise((resolve, reject) => {
		const transaction = db.transaction(store, mode);
		const request = action(transaction.objectStore(store));
		transaction.oncomplete = () => resolve(request?.result);
		transaction.onerror = () => reject(transaction.error);
	});
};

export const canKeepFileAccess = () => typeof window.showOpenFilePicker === "function";

// the source of a file picked in this session: { handleId, path }
export const getPickedSource = (file) => sources.get(file);

export const saveSource = (assetPath, source) => useStore("sources", "readwrite", (store) => store.put(source, assetPath));

// only the last imported zip is kept; it is newer than files picked before under the same paths
export const saveImportedZip = async (zipFile, paths) => {
	// a copy of the bytes: Chrome keeps a picked file only as a link to it on the disk
	const copy = new File([await zipFile.arrayBuffer()], zipFile.name);
	await useStore("zip", "readwrite", (store) => store.put(copy, "last"));
	await useStore("sources", "readwrite", (store) => {
		for (const path of paths) store.delete(path);
	});
};

export const getImportedZip = () => useStore("zip", "readonly", (store) => store.get("last"));

// images from the particle editor have no place on the disk to be read from again
export const saveSceneFiles = async (files) => {
	const copies = await Promise.all(files.map(async (file) => new File([await file.arrayBuffer()], file.name, { type: file.type })));
	await useStore("zip", "readwrite", (store) => {
		for (const file of copies) store.put(file, FILE_KEY + file.name);
	});
	await useStore("sources", "readwrite", (store) => {
		for (const file of copies) store.delete(file.name);
	});
};

export const saveParticleZip = (zip) => useStore("zip", "readwrite", (store) => store.put(zip, PARTICLES_KEY));

export const getParticleZip = () => useStore("zip", "readonly", (store) => store.get(PARTICLES_KEY));

export const saveEffect = (name, zip) => useStore("zip", "readwrite", (store) => store.put(zip, EFFECT_KEY + name));

export const deleteEffect = (name) => useStore("zip", "readwrite", (store) => store.delete(EFFECT_KEY + name));

// [{ name, zip }] of the saved effects
export const getEffects = async () => {
	const range = IDBKeyRange.bound(EFFECT_KEY, LAST_EFFECT_KEY);
	const keys = await useStore("zip", "readonly", (store) => store.getAllKeys(range));
	const zips = await useStore("zip", "readonly", (store) => store.getAll(range));
	return keys.map((key, i) => ({ name: key.slice(EFFECT_KEY.length), zip: zips[i] }));
};

// forgets the files of the scene; the project and the effects of the particle editor stay
export const clearSavedFiles = () => Promise.all(STORES.map((name) => useStore(name, "readwrite", (store) => {
	if (name !== "zip") {
		store.clear();
		return;
	}
	store.delete(IDBKeyRange.upperBound(PARTICLES_KEY, true));
	store.delete(IDBKeyRange.lowerBound(LAST_EFFECT_KEY, true));
})));

const toPickerTypes = (accept) => {
	const extensions = accept.split(",").map((item) => item.trim()).flatMap((item) => (item === "image/*" ? IMAGE_EXTENSIONS : item.startsWith(".") ? [item] : []));
	return extensions.length > 0 ? [{ description: "Files", accept: { "application/octet-stream": extensions } }] : undefined;
};

// picks like the hidden file input (folder files are named "folder/sub/name" like webkitRelativePath)
// and remembers the handles; must be called from a click
export async function pickFilesKeepingAccess(accept, folder) {
	const pickId = crypto.randomUUID();
	if (folder) {
		const dir = await window.showDirectoryPicker();
		await useStore("handles", "readwrite", (store) => store.put(dir, pickId));
		const files = [];
		const walk = async (handle, path) => {
			for await (const entry of handle.values()) {
				if (entry.kind === "directory") {
					await walk(entry, [...path, entry.name]);
					continue;
				}
				const file = await entry.getFile();
				const named = new File([file], [dir.name, ...path, entry.name].join("/"), { type: file.type, lastModified: file.lastModified });
				sources.set(named, { handleId: pickId, path: [...path, entry.name] });
				files.push(named);
			}
		};
		await walk(dir, []);
		return files;
	}
	const handles = await window.showOpenFilePicker({ multiple: true, types: toPickerTypes(accept) });
	return Promise.all(handles.map(async (handle, i) => {
		const handleId = `${pickId}-${i}`;
		await useStore("handles", "readwrite", (store) => store.put(handle, handleId));
		const file = await handle.getFile();
		sources.set(file, { handleId, path: [] });
		return file;
	}));
}

// reads a saved file from where it was picked: null when the browser wants the user to allow access,
// an error when the file is not there any more; askAccess may show the browser's prompt (only inside a click)
export async function readSavedFile(assetPath, askAccess) {
	const source = await useStore("sources", "readonly", (store) => store.get(assetPath));
	if (!source) {
		const file = await useStore("zip", "readonly", (store) => store.get(FILE_KEY + assetPath));
		if (file) return file;
		throw new Error(`no saved source for ${assetPath}`);
	}
	const handle = await useStore("handles", "readonly", (store) => store.get(source.handleId));
	if (!handle) throw new Error(`no saved handle for ${assetPath}`);
	let state = await handle.queryPermission({ mode: "read" });
	if (state === "prompt" && askAccess) state = await handle.requestPermission({ mode: "read" });
	if (state !== "granted") return null;
	let fileHandle = handle;
	for (const [i, name] of source.path.entries()) {
		fileHandle = i < source.path.length - 1 ? await fileHandle.getDirectoryHandle(name) : await fileHandle.getFileHandle(name);
	}
	const file = await fileHandle.getFile();
	return new File([file], assetPath, { type: file.type, lastModified: file.lastModified });
}
