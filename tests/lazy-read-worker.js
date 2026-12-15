// Worker for tests/lazy-read.html. The page posts a read request and then spins on a SharedArrayBuffer
// until this worker has written the bytes there:
//  • from 'cache': bytes [start, end) of the cached data package, read from Cache Storage (async).
//    Same cache layout as sw.js (DATA, PART, partKey).
//  • from 'opfs': bytes from a copy in the origin private file system, read with a synchronous access
//    handle. Set up first with {setupOpfs}.

const DATA = 'ja2-data-v2';
const PART = 32 * 1024 * 1024;
const DATA_BIN = new URL('../ja2-gamedata.data', self.location).href;
const DATA_VER = new URL('../ja2-gamedata.version', self.location).href;
const OPFS_NAME = 'lazy-read-test.bin';

let ctl, buf, cache, ver, opfs;

async function readRange(start, end) {
  cache = cache || await caches.open(DATA);
  if (!ver) {
    const r = await cache.match(DATA_VER);
    if (!r) throw new Error('package not cached completely');
    ver = await r.text();
  }
  const out = new Uint8Array(end - start);
  for (let pos = start; pos < end;) {
    const i = Math.floor(pos / PART), off = pos - i * PART, n = Math.min(end - pos, PART - off);
    const hit = await cache.match(DATA_BIN + '?v=' + encodeURIComponent(ver) + '&part=' + i);
    if (!hit) throw new Error('part ' + i + ' not cached');
    out.set(new Uint8Array(await (await hit.blob()).slice(off, off + n).arrayBuffer()), pos - start);
    pos += n;
  }
  return out;
}

// Copy bytes [start, end) of the package into an OPFS file and keep a synchronous handle on it.
async function setupOpfs(start, end) {
  const root = await navigator.storage.getDirectory();
  const file = await root.getFileHandle(OPFS_NAME, { create: true });
  const h = await file.createSyncAccessHandle();
  h.truncate(0);
  for (let pos = start; pos < end; pos += 1 << 20) {
    const bytes = await readRange(pos, Math.min(end, pos + (1 << 20)));
    h.write(bytes, { at: pos - start });
  }
  h.flush();
  opfs = { h, start, end };
}

// ctl[0]: 1 = request pending, 2 = done, 3 = failed (the data area then holds the message as UTF-8).
// ctl[1]: byte count. The data area starts at byte 16.
function answer(state, bytes) {
  buf.set(bytes);
  ctl[1] = bytes.length;
  Atomics.store(ctl, 0, state);
  Atomics.notify(ctl, 0);
}
function fail(err) {
  answer(3, new TextEncoder().encode(String(err && err.message || err)).slice(0, buf.length));
}

self.onmessage = async (e) => {
  const m = e.data;
  if (m.sab) {
    ctl = new Int32Array(m.sab, 0, 4);
    buf = new Uint8Array(m.sab, 16);
    self.postMessage({ ready: true });
  } else if (m.setupOpfs) {
    try { await setupOpfs(m.setupOpfs.start, m.setupOpfs.end); self.postMessage({ opfsReady: true }); }
    catch (err) { self.postMessage({ opfsError: String(err && err.message || err) }); }
  } else if (m.cleanup) {
    try {
      if (opfs) opfs.h.close();
      await (await navigator.storage.getDirectory()).removeEntry(OPFS_NAME);
    } catch (err) {}
    self.postMessage({ cleaned: true });
  } else if (m.from === 'opfs') {
    // Synchronous from here to the answer: nothing in this path waits for another thread.
    try {
      if (!opfs) throw new Error('OPFS copy not set up');
      if (m.start < opfs.start || m.end > opfs.end) throw new Error('outside the OPFS copy');
      const tmp = new Uint8Array(m.end - m.start);
      const n = opfs.h.read(tmp, { at: m.start - opfs.start });
      answer(2, tmp.subarray(0, n));
    } catch (err) { fail(err); }
  } else if (m.from === 'cache') {
    try { answer(2, await readRange(m.start, m.end)); }
    catch (err) { fail(err); }
  }
};
