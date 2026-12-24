// Pictures the admin uploads for the poster. Kept in IndexedDB in this browser
// because localStorage is too small for them. Settings store only the id.
const DB_NAME = "ostore_poster";
const STORE = "pictures";
// The tallest poster is 1920px. This leaves enough to fill it with a wide photo.
const MAX_EDGE = 2560;
export const PICTURE_TYPES = ["image/png", "image/jpeg", "image/webp"];

// code: "unsupported" (not a readable PNG, JPG or WebP), "full" (no storage
// left) or "failed" (storage blocked, or anything else).
const pictureError = (code, cause) => Object.assign(new Error(code, { cause }), { code });

const openDb = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const run = async (mode, action) => {
  try {
    const db = await openDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = action(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req.result);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch (e) {
    throw pictureError(e?.name === "QuotaExceededError" ? "full" : "failed", e);
  }
};

// Returns the file itself when it is small enough, else a scaled-down copy.
const shrink = async (file) => {
  if (!PICTURE_TYPES.includes(file.type)) throw pictureError("unsupported");
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch (e) {
    throw pictureError("unsupported", e);
  }
  try {
    const scale = MAX_EDGE / Math.max(bitmap.width, bitmap.height);
    if (scale >= 1) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    // PNG and WebP can be see-through, and not every browser can write WebP.
    const type = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.9));
    if (!blob) throw pictureError("failed");
    return blob;
  } finally {
    bitmap.close();
  }
};

export const usePosterPictures = () => {
  // Store an uploaded file. Resolves to its id, rejects with a `code`.
  const savePicture = async (file) => {
    const blob = await shrink(file);
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    await run("readwrite", (store) => store.put(blob, id));
    return id;
  };

  // Resolves to the picture as a Blob, or undefined when it is gone.
  const loadPicture = (id) => run("readonly", (store) => store.get(id));

  const removePicture = (id) => run("readwrite", (store) => store.delete(id));

  return { savePicture, loadPicture, removePicture };
};
