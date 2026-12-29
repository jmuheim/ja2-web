// Archives read on demand (page/data-package.js, lazyArchives; decisions/2026-12-15-read-archives-on-demand.md).
//
// The archives live in the origin private file system (OPFS) under ja2-lazy/, one file per archive,
// plus "version": the version of the data package they were copied from (sw.js: Content-Length|
// Last-Modified). The engine reads them synchronously on the main thread: the page posts {read} and
// spins on a SharedArrayBuffer until this worker has answered. That path must not wait for anything
// (in WebKit even a worker's cache access goes through the main thread), so the synchronous access
// handles are opened beforehand and a read only calls handle.read().
//
// Requests with an id are answered with a message: {open} → {supported, ready}, {fillStart},
// {fillChunk} and {fillEnd} copy the archives in after a new package.
//
// {open: {dir}} opens the archives of the player's own ZIP instead (import-worker.js): that folder is
// only read here, and it is complete or the page would not name it, so no version is asked for.

const DIR = 'ja2-lazy';
let ctl, area, tmp, dir, handles = [];

async function getDir() {
  return dir || (dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(DIR, { create: true }));
}
async function ownDir(path) {
  let d = await navigator.storage.getDirectory();
  for (const name of path.split('/')) d = await d.getDirectoryHandle(name);
  return d;
}
// A page that reloads (Quit, or a reload) starts before the old page's worker has let go of the
// files, so a handle that is still taken is asked for again for up to 4 s.
async function syncHandle(d, name, create) {
  const file = await d.getFileHandle(name, { create: !!create });
  for (let t0 = Date.now(); ; ) {
    try { return await file.createSyncAccessHandle(); }
    catch (e) {
      if (e.name !== 'NoModificationAllowedError' || Date.now() - t0 > 4000) throw e;
      await new Promise((r) => setTimeout(r, 200));
    }
  }
}
function closeAll() {
  for (const h of handles) try { h.close(); } catch (e) {}
  handles = [];
}

// Open the copies of `files` ([{name, size}]) if they belong to `version`; otherwise say whether
// this browser could hold them at all.
async function open(m) {
  if (typeof FileSystemFileHandle === 'undefined' || !('createSyncAccessHandle' in FileSystemFileHandle.prototype))
    return { supported: false, error: 'no synchronous OPFS access' };
  ctl = new Int32Array(m.sab, 0, 4);
  area = new Uint8Array(m.sab, 16);
  tmp = new Uint8Array(area.length);
  let d, have = null;
  if (!m.dir) {
    d = await getDir();
    try { have = await (await (await d.getFileHandle('version')).getFile()).text(); } catch (e) {}
    if (have !== m.version) return { supported: true, ready: false };
  }
  try {
    if (m.dir) d = await ownDir(m.dir);
    for (const f of m.files) {
      const h = await syncHandle(d, f.name);
      handles.push(h);
      if (h.getSize() !== f.size) { closeAll(); return { supported: true, ready: false }; }
    }
  } catch (e) {
    closeAll();
    if (e.name === 'NotFoundError') return { supported: true, ready: false };
    // NoModificationAllowedError after the retries: another tab of the game holds the files.
    return { supported: false, error: e.name + ': ' + e.message };
  }
  return { supported: true, ready: true };
}

// Copy in: drop the version first, so an interrupted copy is never taken for a complete one.
async function fillStart(m) {
  const d = await getDir();
  try { await d.removeEntry('version'); } catch (e) {}
  closeAll();
  for (const f of m.files) {
    const h = await syncHandle(d, f.name, true);
    h.truncate(0);
    handles.push(h);
  }
  return {};
}
function fillChunk(m) {
  const [i, at, buffer] = m.chunk;
  handles[i].write(new Uint8Array(buffer), { at });
  return {};
}
async function fillEnd(m) {
  for (const h of handles) h.flush();
  closeAll();
  const h = await (await (await getDir()).getFileHandle('version', { create: true })).createSyncAccessHandle();
  h.truncate(0);
  h.write(new TextEncoder().encode(m.version), { at: 0 });
  h.flush();
  h.close();
  return {};
}

// ctl[0]: 1 = request pending, 2 = done, 3 = failed (the area then holds the message as UTF-8).
// ctl[1]: byte count.
function read(m) {
  const [i, at, len] = m.read;
  try {
    const n = handles[i].read(tmp.subarray(0, len), { at });
    area.set(tmp.subarray(0, n));
    ctl[1] = n;
    Atomics.store(ctl, 0, 2);
  } catch (e) {
    const msg = new TextEncoder().encode(String(e && e.message || e)).slice(0, area.length);
    area.set(msg);
    ctl[1] = msg.length;
    Atomics.store(ctl, 0, 3);
  }
  Atomics.notify(ctl, 0);
}

self.onmessage = async (e) => {
  const m = e.data;
  if (m.read) return read(m);
  try {
    const r = m.open ? await open(m.open) : m.fillStart ? await fillStart(m.fillStart)
            : m.fillChunk ? fillChunk({ chunk: m.fillChunk }) : await fillEnd(m.fillEnd);
    self.postMessage(Object.assign({ id: m.id }, r));
  } catch (err) {
    self.postMessage({ id: m.id, error: String(err && err.name ? err.name + ': ' + err.message : err) });
  }
};
