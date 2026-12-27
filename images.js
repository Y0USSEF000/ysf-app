// Images of AI Chat. They are too big for the storage of the chats, so they have their own database on this phone;
// a chat keeps only the id and the size of an image.
{
const DB = 'ysf.images', open = new Map();   // id -> { blob, url } of the images that were shown
const done = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
// Opened again for each use: iPhones can cut a connection while the app is in the background
async function store(mode, work) {
  const ask = indexedDB.open(DB, 1);
  ask.onupgradeneeded = () => ask.result.createObjectStore('images');
  const db = await done(ask);
  try {
    const step = db.transaction('images', mode), r = work(step.objectStore('images'));
    await new Promise((ok, no) => { step.oncomplete = ok; step.onabort = step.onerror = () => no(step.error || r.error); });
    return r?.result;
  } finally { db.close(); }
}
function decode(blob) {
  const url = URL.createObjectURL(blob), img = new Image();
  return new Promise((ok, no) => { img.onload = () => ok(img); img.onerror = () => no(new Error('not an image')); img.src = url; }).finally(() => setTimeout(() => URL.revokeObjectURL(url), 10000));
}
const add = (id, blob) => { const o = { blob, url: URL.createObjectURL(blob) }; open.set(id, o); return o; };
window.pictures = {
  // Draws the photo again as a smaller JPEG. The new file has no location, date or camera data.
  async shrink(file, { side, pixels, bytes }) {
    const img = await decode(file), w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) throw new Error('empty');
    const scale = Math.min(1, side / Math.max(w, h), Math.sqrt(pixels / (w * h)));
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
    let blob;
    for (const quality of [.88, .75, .6, .45]) {
      blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', quality));
      if (!blob) throw new Error('no memory');
      if (blob.size <= bytes) break;
    }
    const size = { w: c.width, h: c.height };
    c.width = c.height = 0;   // gives the memory back at once
    return { blob, ...size };
  },
  async size(blob) { const img = await decode(blob); return { w: img.naturalWidth, h: img.naturalHeight }; },
  // The image can be shown even if saving it fails
  async keep(id, blob) {
    add(id, blob); navigator.storage?.persist?.().catch(() => {});
    const data = await blob.arrayBuffer();
    await store('readwrite', s => s.put({ type: blob.type, data }, id));
  },
  async get(id) {
    if (open.has(id)) return open.get(id);
    const saved = await store('readonly', s => s.get(id));
    if (!saved) throw new Error('gone');
    return open.get(id) || add(id, new Blob([saved.data], { type: saved.type }));
  },
  async drop(ids) {
    if (!ids.length) return;
    for (const id of ids) if (open.has(id)) { URL.revokeObjectURL(open.get(id).url); open.delete(id); }
    await store('readwrite', s => { for (const id of ids) s.delete(id); return {}; }).catch(() => {});
  },
  // Forgets the images on the screen, not the saved ones
  close() { for (const { url } of open.values()) URL.revokeObjectURL(url); open.clear(); },
  wipe: () => done(indexedDB.deleteDatabase(DB)),
  text: blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(blob); }),
};
}
