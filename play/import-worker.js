// Unpacks the player's own game ZIP into this browser's storage (page/own-zip.js;
// decisions/2026-12-16-import-own-game-zip-in-browser.md). Nothing leaves the device.
//
// An import is a folder ja2-own/<time>/ in the origin private file system (OPFS):
//   maps.slf, speech.slf, …   the big archives, which data-worker.js reads on demand
//   small.bin                 all other files one after the other, read into memory at every start
//   manifest.json             what is where; written last, so a folder without it is a broken import
// The import before this one is removed only when the new one is complete.
//
// {file, free} starts, with the bytes free for this page; {cancel} stops. Answers: {progress: [done, total]}, {done: manifest, dir}, or
// {fail: code, …} with the details the page's message needs.

const ROOT = 'ja2-own';
const LOCK = 'ja2-own-import';
const MB = 1048576, CHUNK = 1 * MB, RESERVE = 50 * MB;      // RESERVE: room left for savegames
// In memory with the original audio only 40 MB are left; music, sounds and battlesnds are not in the
// package's list (page/data-package.js), where they are MP3 and small.
const ON_DEMAND = /^(speech|npc_speech|maps|tilesets|anims|loadscreens|music|sounds|battlesnds)\.slf$/;
// The archives every edition in data-manifests.json has. intro.slf (the videos) is not needed.
const NEEDED = ['ambient', 'anims', 'battlesnds', 'bigitems', 'binarydata', 'cursors', 'data', 'faces', 'fonts', 'interface', 'laptop',
                'loadscreens', 'maps', 'mercedt', 'music', 'npc_speech', 'npcdata', 'radarmaps', 'sounds', 'speech', 'tilesets'].map((n) => n + '.slf');
const LEFT_OUT = /^intro\.slf$|^(savedgames|temp|campaigns)\/|(^|\/)(\.[^/]*|thumbs\.db)$|\.(exe|dll|lnk|url|zip)$/;
// maps.slf is 78.9 MB in all five editions. Wildfire, Unfinished Business and big mods have others.
const MAPS = [70e6, 90e6];

let stopped = false;

class Fail extends Error {
  constructor(code, info) { super(code); this.info = Object.assign({ fail: code }, info); }
}

// ---- Reading the ZIP ---------------------------------------------------------------------------------
async function read(file, at, n) {
  try { return new Uint8Array(await file.slice(at, at + n).arrayBuffer()); }
  catch (e) { throw new Fail('unreadable', { detail: e.name }); }
}
const view = (u) => new DataView(u.buffer, u.byteOffset, u.byteLength);

// What is in the ZIP, from its central directory, with ZIP64.
async function entriesOf(file) {
  const tail = await read(file, Math.max(0, file.size - 65557), 65557), v = view(tail);
  let p = tail.length - 22;
  while (p >= 0 && v.getUint32(p, true) !== 0x06054b50) p--;
  if (p < 0) {
    const head = await read(file, 0, 6), is = (...b) => b.every((x, i) => head[i] === x);
    if (is(0x50, 0x4b, 3, 4)) throw new Fail('damaged');                    // the end is missing: copied in part
    throw new Fail('not-zip', { kind: is(0x4d, 0x5a) ? 'exe' : is(0x52, 0x61, 0x72, 0x21) ? 'RAR' : is(0x37, 0x7a, 0xbc, 0xaf) ? '7z' : null });
  }
  let n = v.getUint16(p + 10, true), size = v.getUint32(p + 12, true), at = v.getUint32(p + 16, true);
  if ((n === 0xffff || size === 0xffffffff || at === 0xffffffff) && p >= 20 && v.getUint32(p - 20, true) === 0x07064b50) {
    const e = view(await read(file, Number(v.getBigUint64(p - 12, true)), 56));
    if (e.byteLength < 56 || e.getUint32(0, true) !== 0x06064b50) throw new Fail('damaged');
    n = Number(e.getBigUint64(32, true)); size = Number(e.getBigUint64(40, true)); at = Number(e.getBigUint64(48, true));
  }
  if (at + size > file.size) throw new Fail('damaged');
  const cd = await read(file, at, size), c = view(cd), text = new TextDecoder(), out = [];
  for (let q = 0, i = 0; i < n; i++) {
    if (q + 46 > cd.length || c.getUint32(q, true) !== 0x02014b50) throw new Fail('damaged');
    const names = c.getUint16(q + 28, true), extra = c.getUint16(q + 30, true);
    const e = { flags: c.getUint16(q + 8, true), method: c.getUint16(q + 10, true), crc: c.getUint32(q + 16, true),
                packed: c.getUint32(q + 20, true), size: c.getUint32(q + 24, true), at: c.getUint32(q + 42, true),
                path: text.decode(cd.subarray(q + 46, q + 46 + names)).replace(/\\/g, '/').replace(/^(\.?\/)+/, '') };
    for (let x = q + 46 + names, end = x + extra; x + 4 <= end; x += 4 + c.getUint16(x + 2, true)) {
      if (c.getUint16(x, true) !== 1) continue;                             // ZIP64: the sizes that did not fit, in this order
      let y = x + 4;
      for (const k of ['size', 'packed', 'at']) if (e[k] === 0xffffffff) { e[k] = Number(c.getBigUint64(y, true)); y += 8; }
    }
    if (!e.path.endsWith('/') && !/(^|\/)__MACOSX\//.test(e.path)) out.push(e);
    q += 46 + names + extra + c.getUint16(q + 32, true);
  }
  return out;
}

// ---- Which game is it -------------------------------------------------------------------------------
// The folder with the archives can be anywhere in the ZIP: the whole game folder, only Data, or only
// what is in Data. With several, the most complete one that is the original game.
function findGame(entries) {
  const dirs = new Map();
  for (const e of entries) {
    const low = e.path.toLowerCase(), i = low.lastIndexOf('/'), dir = low.slice(0, i + 1);
    if (/(^|\/)\._/.test(low)) continue;                                    // macOS leftovers
    if (!dirs.has(dir)) dirs.set(dir, new Map());
    dirs.get(dir).set(low.slice(i + 1), e);
  }
  const games = [...dirs].filter(([, files]) => [...files.keys()].some((n) => n.endsWith('.slf'))).map(([dir, files]) => {
    const root = dir.replace(/[^/]*\/$/, ''), missing = NEEDED.filter((n) => !files.has(n));
    // Signs of another game: names in the game folder or in Data, and the folder's own name.
    const names = [root.split('/').slice(-2)[0], dir.split('/').slice(-2)[0], ...(dirs.get(root) || new Map()).keys(), ...files.keys()].filter(Boolean);
    const maps = files.get('maps.slf');
    const other = names.some((n) => n.includes('wildfire') || n === 'ja2_wf.exe' || n === 'wf6.exe') ? 'Wildfire'
      : names.some((n) => n.includes('unfinished business') || n === 'ja2ub.exe')
        || !maps && [...dirs.keys()].some((d) => d.startsWith(dir + 'campaigns/unfinished business/')) ? 'Unfinished Business'
      : maps && (maps.size < MAPS[0] || maps.size > MAPS[1]) ? 'maps' : null;
    return { dir, missing, other };
  }).sort((a, b) => !!a.other - !!b.other || a.missing.length - b.missing.length || a.dir.length - b.dir.length);
  if (!games.length) {
    if (entries.length && entries.every((e) => /\.sav$|(^|\/)mercprofile\./i.test(e.path))) throw new Fail('savegames');
    throw new Fail('no-game');
  }
  const game = games[0];
  if (game.other) throw new Fail('other-game', { game: game.other });
  if (game.missing.length) throw new Fail('incomplete', { missing: game.missing });
  const files = new Map();
  for (const e of entries) {
    const low = e.path.toLowerCase();
    if (low.startsWith(game.dir) && !LEFT_OUT.test(low.slice(game.dir.length))) files.set(low.slice(game.dir.length), e);
  }
  return files;
}

// The language, which the engine must know: a localized edition brings its own <language>.slf, but the
// French one does not. Then the known edition with the most archives of the same size decides.
async function languageOf(files) {
  for (const n of files.keys()) {
    const m = /^(dutch|french|german|italian|polish|russian)\.slf$/.exec(n);
    if (m) return m[1].toUpperCase();
  }
  let best = 0, version = 'ENGLISH';
  try {
    for (const ed of (await (await fetch('data-manifests.json')).json()).editions) {
      const same = NEEDED.filter((n) => files.get(n).size === ed.files[n]).length;
      if (same > best) { best = same; version = ed.version; }
    }
  } catch (e) { console.warn('[import] no data-manifests.json:', e); }
  return version;
}

// ---- Unpacking --------------------------------------------------------------------------------------
const T = Array.from({ length: 8 }, () => new Uint32Array(256));
for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; T[0][i] = c >>> 0; }
for (let i = 0; i < 256; i++) for (let t = 1; t < 8; t++) T[t][i] = (T[t - 1][i] >>> 8) ^ T[0][T[t - 1][i] & 255];
// Eight bytes at a time; start with -1, the checksum is ~c.
function crc32(c, u) {
  let i = 0;
  for (const n = u.length - 7; i < n; i += 8) {
    c ^= u[i] | u[i + 1] << 8 | u[i + 2] << 16 | u[i + 3] << 24;
    c = T[7][c & 255] ^ T[6][c >>> 8 & 255] ^ T[5][c >>> 16 & 255] ^ T[4][c >>> 24] ^ T[3][u[i + 4]] ^ T[2][u[i + 5]] ^ T[1][u[i + 6]] ^ T[0][u[i + 7]];
  }
  for (; i < u.length; i++) c = T[0][(c ^ u[i]) & 255] ^ (c >>> 8);
  return c;
}

// Hands the unpacked bytes of one entry to put(bytes) in order. The ZIP is read in pieces, each only
// when the one before is unpacked, so a 230 MB archive never is in memory as a whole.
async function unpack(file, e, put) {
  const head = view(await read(file, e.at, 30));
  if (head.byteLength < 30 || head.getUint32(0, true) !== 0x04034b50) throw new Fail('damaged', { path: e.path });
  let p = e.at + 30 + head.getUint16(26, true) + head.getUint16(28, true), crc = -1, got = 0;
  const end = p + e.packed;
  if (end > file.size) throw new Fail('damaged', { path: e.path });
  const take = (u) => {
    if (stopped) throw new Fail('cancelled');
    if (got + u.length > e.size) throw new Fail('damaged', { path: e.path });
    crc = crc32(crc, u);
    put(u);
    got += u.length;
  };
  if (e.method === 0) for (; p < end; p += CHUNK) take(await read(file, p, Math.min(CHUNK, end - p)));
  else {
    const stream = new DecompressionStream('deflate-raw'), writer = stream.writable.getWriter(), reader = stream.readable.getReader();
    let broken = null;
    const feed = (async () => {
      for (; p < end; p += CHUNK) await writer.write(await read(file, p, Math.min(CHUNK, end - p)));
      await writer.close();
    })().catch((err) => { broken = err; writer.abort(err).catch(() => {}); });
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        take(value);
      }
    } catch (err) {
      reader.cancel().catch(() => {});
      await feed;
      if (err instanceof TypeError) throw broken instanceof Fail ? broken : new Fail('damaged', { path: e.path });
      throw err;
    }
  }
  if (got !== e.size || (~crc >>> 0) !== e.crc) throw new Fail('damaged', { path: e.path });
}

async function open(dir, name) {
  const h = await (await dir.getFileHandle(name, { create: true })).createSyncAccessHandle();
  let at = 0;
  return {
    put(u) { if (h.write(u, { at }) !== u.length) throw new DOMException('short write', 'QuotaExceededError'); at += u.length; },
    close() { h.flush(); h.close(); },
  };
}

// ---- The import -------------------------------------------------------------------------------------
async function run(file, free) {
  if (typeof DecompressionStream === 'undefined' || typeof FileSystemFileHandle === 'undefined'
      || !('createSyncAccessHandle' in FileSystemFileHandle.prototype)) throw new Fail('browser');
  try { new DecompressionStream('deflate-raw'); } catch (e) { throw new Fail('browser'); }

  // Everything the ZIP's directory can tell, before the first byte is written.
  const files = findGame(await entriesOf(file));
  for (const e of files.values()) {
    if (e.flags & 1) throw new Fail('password');
    if (e.method !== 0 && e.method !== 8) throw new Fail('method', { method: e.method });
  }
  const manifest = { format: 1, zip: file.name, imported: Date.now(), resversion: await languageOf(files), size: 0, small: 0, files: [] };
  for (const [path, e] of files) {
    const onDemand = ON_DEMAND.test(path), start = onDemand ? 0 : manifest.small;
    manifest.files.push({ path, start, end: start + e.size, onDemand });
    if (!onDemand) manifest.small += e.size;
    manifest.size += e.size;
  }

  let root;
  try { root = await (await navigator.storage.getDirectory()).getDirectoryHandle(ROOT, { create: true }); }
  catch (e) { throw new Fail('no-storage', { detail: e.name }); }
  // A broken import from before is of no use; a complete one stays until this one is.
  const all = [], before = [];
  for await (const name of root.keys()) all.push(name);
  for (const name of all) {
    try { await (await root.getDirectoryHandle(name)).getFileHandle('manifest.json'); before.push(name); }
    catch (e) { if (e.name === 'NotFoundError') await root.removeEntry(name, { recursive: true }).catch(() => {}); }
  }
  // Chrome names a round number instead of what is really free, so it may still run out below.
  const need = manifest.size + RESERVE;
  if (free < need) {
    let old = 0;
    for (const name of before) for await (const h of (await root.getDirectoryHandle(name)).values()) old += (await h.getFile()).size;
    throw new Fail(old && free + old >= need ? 'space-old' : 'space', { need, free: Math.max(0, free) });
  }

  const id = String(manifest.imported), dir = await root.getDirectoryHandle(id, { create: true }), opened = [];
  try {
    const small = await open(dir, 'small.bin');
    opened.push(small);
    let done = 0, told = 0;
    for (const f of manifest.files) {
      const out = f.onDemand ? await open(dir, f.path) : small;
      if (f.onDemand) opened.push(out);
      await unpack(file, files.get(f.path), (u) => {
        out.put(u);
        done += u.length;
        if (Date.now() - told > 100) { told = Date.now(); self.postMessage({ progress: [done, manifest.size] }); }
      });
      if (f.onDemand) opened.pop().close();
    }
    opened.pop().close();
    const m = await open(dir, 'manifest.json');
    m.put(new TextEncoder().encode(JSON.stringify(manifest)));
    m.close();
  } catch (e) {
    for (const h of opened) try { h.close(); } catch (x) {}
    await root.removeEntry(id, { recursive: true }).catch((x) => console.warn('[import] cleaning up:', x));
    if (e.name === 'QuotaExceededError') throw new Fail('space', { need, free: null });
    throw e;
  }
  // Still open in another window: then the next start removes it (page/own-zip.js).
  for (const name of before) await root.removeEntry(name, { recursive: true }).catch(() => {});
  return { done: manifest, dir: ROOT + '/' + id };
}

self.onmessage = async ({ data }) => {
  if (data.cancel) { stopped = true; return; }
  try {
    const go = () => run(data.file, data.free);
    self.postMessage(await (navigator.locks
      ? navigator.locks.request(LOCK, { ifAvailable: true }, (lock) => { if (!lock) throw new Fail('busy'); return go(); }) : go()));
  } catch (e) {
    console.warn('[import]', e);
    self.postMessage(e instanceof Fail ? e.info : { fail: 'unknown', detail: String(e && e.name ? e.name + ': ' + e.message : e) });
  }
};
