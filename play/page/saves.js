// --- Savegame backup on the hosting Mac (hosted data, e.g. an iPad over Tailscale) ---------------
// server.py keeps ja2-saves-backup/. At boot, pull what is newer there or missing here; on every
// __ja2Sync, push what changed here. Deletions are never propagated (a backup must not lose files); the
// server moves an overwritten save to history/. Offline, saves stay in IDBFS and are pushed on the first
// sync that reaches the Mac.
// Several devices (decisions/2026-12-29-savegames-on-several-devices.md): the quick save and the autosaves
// belong to the device, on the Mac they are "QuickSave-from-iPad.sav" etc.; another device gets that quick
// save under this name, for its load screen. Of any other save __macSynced knows the version last seen by
// both sides; when both have changed it since, both are kept, the one here as "<name>-from-<device>.sav".
// Only where the page says so (index.html): the public site has no server.py, and is asked for nothing.
var __macBackup = !!document.querySelector('meta[name="ja2-saves-backup"]');
var __macSaves = false, __macBusy = false, __macAgain = false;
var MAC_OWN = /^(QuickSave|Auto\d+)\.sav$/i, MAC_OTHERS = /^(QuickSave|Auto\d+)-from-(?!import(\.\d+)?\.sav$).+\.sav$/i;   // "-from-import": saveTransfer
var __macSynced = {}, __macDevice = {};
try { __macSynced = JSON.parse(localStorage.getItem('ja2_synced')) || {}; } catch(e){}
try { __macDevice = JSON.parse(localStorage.getItem('ja2_device')) || {}; } catch(e){}
if (!__macDevice.id) __macDevice.id = Array.from(crypto.getRandomValues(new Uint8Array(12)), function(b){ return ('0' + b.toString(16)).slice(-2); }).join('');
function macKind(){
  var u = navigator.userAgent;
  return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || /Macintosh/.test(u) && navigator.maxTouchPoints > 1 ? 'iPad' :
    /Android/.test(u) ? 'Android' : /Macintosh/.test(u) ? 'Mac' : /Windows/.test(u) ? 'PC' : 'Browser';
}
// The Mac gives the device its name. A server.py from before this sends none: then all saves are shared, as they were.
function __macDeviceSet(r){
  var name = r.headers.get('X-Device-Name');
  if (!name) return;
  __macDevice.name = name;
  try { localStorage.setItem('ja2_device', JSON.stringify(__macDevice)); } catch(e){}
}
function macSynced(name, mtime){
  if (__macSynced[name] === mtime) return;
  __macSynced[name] = mtime;
  try { localStorage.setItem('ja2_synced', JSON.stringify(__macSynced)); } catch(e){}
}
function macTime(name){ try { return FS.stat(__JA2_SAVES + '/' + name).mtime.getTime(); } catch(e){ return null; } }
async function macPull(from, name, mtime, before){
  var fr = await macFetch('ja2-saves/' + encodeURIComponent(from), {}, 30000);
  if (!fr.ok) throw new Error('HTTP ' + fr.status);
  var data = new Uint8Array(await fr.arrayBuffer());
  if (before) before();
  FS.writeFile(__JA2_SAVES + '/' + name, data);
  FS.utime(__JA2_SAVES + '/' + name, mtime, mtime);
  macSynced(name, mtime);
}
// Changed here and on another device: the save here gets a name of its own, then the other one comes in.
async function macKeepBoth(name, mtime){
  var m = /^(.*?)(\.sav)?$/i.exec(name), stem = m[1] + '-from-' + (__macDevice.name || macKind()), copy, n = 1;
  await macPull(name, name, mtime, function(){
    do { copy = stem + (n > 1 ? '.' + n : '') + (m[2] || ''); n++; } while (macTime(copy) !== null);
    var at = macTime(name), p = __JA2_SAVES + '/' + copy;
    FS.writeFile(p, FS.readFile(__JA2_SAVES + '/' + name));
    FS.utime(p, at, at);
  });
  console.log('[mac-saves] ' + name + ' was saved on two devices, both kept: ' + copy);
  try { window.__ja2Toast('A savegame was changed on two devices: both are kept'); } catch(e){}
}
function macFetch(url, init, ms){
  var ctl = new AbortController(), t = setTimeout(function(){ ctl.abort(); }, ms || 5000);
  return fetch(url, Object.assign({ signal: ctl.signal, cache: 'no-store' }, init))
    .finally(function(){ clearTimeout(t); });
}
function macNote(t){ window.__ja2SaveNote = t; try { window.__ja2VerRender && window.__ja2VerRender(); } catch(e){} }
async function setupMacSaves(){
  try { FS.mkdirTree(__JA2_SAVES); } catch(e){}
  if (!__macBackup) return;
  __macSaves = true;
  var list;
  try {
    var r = await macFetch('ja2-saves/', { headers: { 'X-Device': __macDevice.id + ';' + macKind() } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    list = await r.json();
  } catch(e){
    console.warn('[mac-saves] Mac not reachable - saves stay on this device for now', e);
    macNote('Saves: Mac not reachable');
    return;
  }
  __macDeviceSet(r);
  var pulled = 0, own = __macDevice.name && '-from-' + __macDevice.name + '.sav';
  function has(name){ return list.some(function(x){ return x.name === name; }); }
  for (var i = 0; i < list.length; i++){
    var it = list[i], name = it.name, m = MAC_OTHERS.exec(name), known;
    if (m && own && name.slice(-own.length) === own) name = m[1] + '.sav';       // this device's own
    else if (m && !/^quick/i.test(m[1])) continue;                               // others' autosaves: backup only
    var here = macTime(name);
    // The shared quick save from before there were devices: only where there is no other.
    if (own && MAC_OWN.test(it.name) && (here !== null || has(it.name.slice(0, -4) + own))) continue;
    if (here === it.mtime){ macSynced(name, here); continue; }
    known = __macSynced[name];
    try {
      if (here !== null && known !== undefined && here > known && !MAC_OWN.test(name) && !m){
        if (it.mtime === known) continue;                                        // changed here only: pushed below
        await macKeepBoth(name, it.mtime);
      } else if (here !== null && here > it.mtime) continue;
      else await macPull(it.name, name, it.mtime);
      pulled++;
    } catch(e){ console.warn('[mac-saves] loading ' + it.name + ' failed', e); }
  }
  console.log('[mac-saves] ' + list.length + ' on the Mac, ' + pulled + ' newer ones loaded');
  macNote('Saves: ' + list.length + ' on the Mac' + (pulled ? ', ' + pulled + ' fetched' : ''));
  try { window.__ja2Sync(); } catch(e){}       // push whatever is newer here
}
async function mirrorSavesToMac(){
  if (!__macSaves) return;
  if (__macBusy){ __macAgain = true; return; }
  __macBusy = true;
  try {
    var names = []; try { names = FS.readdir(__JA2_SAVES).filter(function(n){ return n !== '.' && n !== '..'; }); } catch(e){}
    for (var i = 0; i < names.length; i++){
      var n = names[i], st; try { st = FS.stat(__JA2_SAVES + '/' + n); if (!FS.isFile(st.mode)) continue; } catch(e){ continue; }
      var mt = st.mtime.getTime(), own = MAC_OWN.test(n) && __macDevice.name;
      if (__macSynced[n] === mt || MAC_OTHERS.test(n)) continue;
      try {
        var headers = { 'X-Mtime': String(mt) };
        if (!MAC_OWN.test(n) && __macSynced[n] !== undefined) headers['X-Base'] = String(__macSynced[n]);
        var r = await macFetch('ja2-saves/' + encodeURIComponent(own ? n.replace(/\.sav$/i, '-from-' + __macDevice.name + '.sav') : n),
          { method: 'PUT', headers: headers, body: FS.readFile(__JA2_SAVES + '/' + n) }, 30000);
        // 409: another device's version is on the Mac. Other 4xx (bad name, too big) won't improve on retry.
        if (r.status === 409 && !MAC_OWN.test(n)){ await macKeepBoth(n, (await r.json()).newer); __macAgain = true; }
        else if (r.ok || (r.status >= 400 && r.status < 500)) macSynced(n, mt);
      } catch(e){ break; }                       // Mac unreachable: retry on the next sync
    }
  } catch(e){ console.warn('[mac-saves] backup failed', e); }
  __macBusy = false;
  if (__macAgain){ __macAgain = false; mirrorSavesToMac(); }
}

// --- Savegame export / import (main menu) ------------------------------------------------------------
// "Exportieren" packs every file in the saves folder - savegames and IMP profiles (mercprofile.*) -
// into one ZIP: through the share sheet on a touch device (iPad: save to Files, AirDrop), else as a
// download. "Importieren" takes such a ZIP, any other ZIP of saves, or single files. Nothing here is
// replaced without asking: where a savegame of that name is there with another content, the player
// chooses (ask) - keep both, replace, or leave those out. Only on the main menu: "Continue saved game"
// reads the save list afresh (and wakes up with the first one), and nothing is being saved meanwhile.
// Flat, like the other mirrors (Mac, folder, cloud): files at the top of the saves folder.
var saveTransfer = (function(){
  var MAINMENU = 15;                                   // ScreenIDs.h MAINMENU_SCREEN
  var bar = null, input = null, busy = false;

  function isSave(name){ return /\.sav$/i.test(name) || /^mercprofile\./i.test(name); }
  function localFiles(){
    var out = [];
    try { FS.readdir(__JA2_SAVES).forEach(function(n){
      if (n === '.' || n === '..') return;
      try { var st = FS.stat(__JA2_SAVES + '/' + n); if (FS.isFile(st.mode)) out.push({ name:n, mtime:st.mtime.getTime() }); } catch(e){}
    }); } catch(e){}
    return out;
  }

  // ZIP, stored (no compression - it stays synchronous, so the share sheet still counts as the tap's
  // doing), with UTF-8 names and an extended timestamp (0x5455) for the exact mtime.
  var CRC = (function(){
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++){ var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(b){ var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files){                                 // [{name, data, mtime}] → Blob
    var parts = [], central = [], offset = 0, enc = new TextEncoder();
    files.forEach(function(f){
      var name = enc.encode(f.name), d = new Date(f.mtime), crc = crc32(f.data);
      var time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
      var date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
      function header(sig, size, central){
        var h = new DataView(new ArrayBuffer(size + name.length + 9)), p = 0;
        h.setUint32(p, sig, true); p += 4;
        if (central){ h.setUint16(p, 0x0314, true); p += 2; }   // made by: unix, 2.0
        h.setUint16(p, 20, true); h.setUint16(p + 2, 0x0800, true); h.setUint16(p + 4, 0, true);   // version, UTF-8, stored
        h.setUint16(p + 6, time, true); h.setUint16(p + 8, date, true); h.setUint32(p + 10, crc, true);
        h.setUint32(p + 14, f.data.length, true); h.setUint32(p + 18, f.data.length, true);
        h.setUint16(p + 22, name.length, true); h.setUint16(p + 24, 9, true); p += 26;
        if (central){ p += 6; h.setUint32(p, 0o100644 << 16, true); h.setUint32(p + 4, offset, true); p += 8; }   // comment, disk, attrs
        new Uint8Array(h.buffer).set(name, p); p += name.length;
        h.setUint16(p, 0x5455, true); h.setUint16(p + 2, 5, true); h.setUint8(p + 4, 1);
        h.setUint32(p + 5, Math.floor(f.mtime / 1000), true);
        return h.buffer;
      }
      var local = header(0x04034b50, 30, false);
      central.push(header(0x02014b50, 46, true));
      parts.push(local, f.data);
      offset += local.byteLength + f.data.length;
    });
    var size = central.reduce(function(s, c){ return s + c.byteLength; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, size, true); end.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [end.buffer]), { type:'application/zip' });
  }
  // Read a ZIP (ours, the Files app's, the Finder's): stored or deflated entries, by the central
  // directory (so data descriptors don't matter). Folders inside are flattened.
  async function unzip(buf){
    var v = new DataView(buf), u8 = new Uint8Array(buf), e = -1, out = [];
    for (var i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--){
      if (v.getUint32(i, true) === 0x06054b50){ e = i; break; }
    }
    if (e < 0) throw new Error('not a valid ZIP file');
    var n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true), dec = new TextDecoder();
    for (var k = 0; k < n; k++){
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP file is damaged');
      var method = v.getUint16(p + 10, true), time = v.getUint16(p + 12, true), date = v.getUint16(p + 14, true);
      var csize = v.getUint32(p + 20, true), nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true);
      var off = v.getUint32(p + 42, true), path = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      var mtime = new Date(1980 + (date >> 9), ((date >> 5) & 15) - 1, date & 31, time >> 11, (time >> 5) & 63, (time & 31) * 2).getTime();
      for (var x = p + 46 + nlen; x + 4 <= p + 46 + nlen + xlen; x += 4 + v.getUint16(x + 2, true)){
        if (v.getUint16(x, true) === 0x5455 && (v.getUint8(x + 4) & 1)) mtime = v.getUint32(x + 5, true) * 1000;
      }
      p += 46 + nlen + xlen + v.getUint16(p + 32, true);
      var name = path.split(/[\\/]/).pop();
      if (!name || /(^|\/)__MACOSX\//.test(path)) continue;
      var start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), raw = u8.subarray(start, start + csize);
      var data;
      if (method === 0) data = raw.slice();
      else if (method === 8) data = new Uint8Array(await new Response(new Blob([raw]).stream()
                                     .pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      else throw new Error(name + ': compression method ' + method + ' is not supported');
      out.push({ name:name, data:data, mtime:mtime });
    }
    return out;
  }

  function stamp(){
    var d = new Date(), z = function(n){ return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes());
  }
  function download(blob, name){
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 60000);
  }
  function exportSaves(){
    var list = localFiles();
    if (!list.length){ window.__ja2Toast('No savegames yet'); return; }
    var files = list.map(function(f){ return { name:f.name, mtime:f.mtime, data:FS.readFile(__JA2_SAVES + '/' + f.name) }; });
    var name = 'ja2-savegames-' + stamp() + '.zip', blob = zip(files);
    var saves = list.filter(function(f){ return /\.sav$/i.test(f.name); }).length;
    var done = function(){ window.__ja2Toast(saves + (saves === 1 ? ' savegame' : ' savegames') + ' exported'); };
    var file = null;
    try { file = new File([blob], name, { type:'application/zip' }); } catch(e){}
    if (file && navigator.maxTouchPoints > 0 && navigator.canShare && navigator.canShare({ files:[file] })){
      navigator.share({ files:[file], title:name }).then(done, function(e){
        if (e && e.name === 'AbortError') return;           // closed the share sheet
        download(blob, name); done();
      });
      return;
    }
    download(blob, name); done();
  }
  async function importFiles(list){
    var got = [], ignored = 0;
    for (var i = 0; i < list.length; i++){
      var f = list[i], buf = await f.arrayBuffer(), head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
      if (head[0] === 0x50 && head[1] === 0x4B && head[2] === 3 && head[3] === 4) got = got.concat(await unzip(buf));
      else got.push({ name:f.name, data:new Uint8Array(buf), mtime:f.lastModified || Date.now() });
    }
    try { FS.mkdirTree(__JA2_SAVES); } catch(e){}
    var fresh = [], differ = [], same = 0;
    got.forEach(function(f){
      if (!isSave(f.name) || f.name.charAt(0) === '.'){ ignored++; return; }
      f.here = mtimeOf(f.name);
      if (f.here === null) fresh.push(f);
      else if (equal(f.data, FS.readFile(__JA2_SAVES + '/' + f.name))) same++;
      else differ.push(f);
    });
    var how = differ.length ? await ask(differ) : null;
    if (how === 'cancel'){ window.__ja2Toast('Nothing imported'); return; }
    var added = 0, replaced = 0, both = 0, left = 0;
    fresh.forEach(function(f){ write(f.name, f.data, f.mtime); added++; });
    differ.forEach(function(f){
      if (how === 'skip'){ left++; return; }
      // An older one counts as saved now: else the backup on the Mac would bring the replaced one back.
      if (how === 'replace'){ write(f.name, f.data, f.mtime > f.here ? f.mtime : Date.now()); replaced++; return; }
      var name = freeName(f);
      if (name === null) same++; else { write(name, f.data, f.mtime); both++; }
    });
    try { window.__ja2Sync(); } catch(e){}
    var n = added + replaced + both, msg = n + (n === 1 ? ' file' : ' files') + ' imported';
    if (both) msg += ', ' + both + ' beside the one here';
    if (replaced) msg += ', ' + replaced + ' replaced';
    if (left) msg += ', ' + left + ' left out';
    if (same) msg += ', ' + same + ' already here';
    if (ignored) msg += ', ' + ignored + ' ignored (not a savegame)';
    window.__ja2Toast(msg, n || same || left ? '' : 'err');
  }
  function mtimeOf(name){ try { return FS.stat(__JA2_SAVES + '/' + name).mtime.getTime(); } catch(e){ return null; } }
  function write(name, data, mtime){
    var p = __JA2_SAVES + '/' + name;
    FS.writeFile(p, data);
    FS.utime(p, mtime, mtime);
  }
  function equal(a, b){
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  // "Drassen.sav" → "Drassen-from-import.sav": the load screen then shows it as "Drassen (import)", like one
  // from another device (SaveLoadScreen.cc, OtherDevice). Null when an earlier import brought the same one.
  function freeName(f){
    var m = /^(.*?)(?:-from-[^/]*)?(\.sav)$/i.exec(f.name) || [0, f.name, ''], name, n = 1;
    for (;; n++){
      name = m[1] + '-from-import' + (n > 1 ? '.' + n : '') + m[2];
      if (mtimeOf(name) === null) return name;
      if (equal(f.data, FS.readFile(__JA2_SAVES + '/' + name))) return null;
    }
  }
  function when(ms){ return new Date(ms).toLocaleString('en-GB', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }); }
  // Which of the savegames with the same name to keep: 'both', 'replace', 'skip' or 'cancel'.
  function ask(files){
    return new Promise(function(done){
      var d = document.createElement('div'), one = files.length === 1;
      d.className = 'ja2-box px-big'; d.id = 'ja2-same';
      d.innerHTML = '<div class="px-frame px-metal px-dark"><div class="box" role="dialog" aria-modal="true" aria-labelledby="ja2-same-h"><h2 id="ja2-same-h" class="px-caps"></h2><ul></ul>' +
        '<button type="button" class="px-key" data-how="both">Keep both<small></small></button>' +
        '<button type="button" class="px-key" data-how="replace">Replace<small></small></button>' +
        '<button type="button" class="px-key" data-how="skip">Leave out<small></small></button>' +
        '<button type="button" class="px-key close" data-how="cancel">Cancel the import</button></div></div>';
      d.querySelector('h2').textContent = one ? 'This savegame is already here, in another version' : files.length + ' savegames are already here, in another version';
      files.forEach(function(f){
        var li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('small');
        b.textContent = f.name.replace(/\.sav$/i, '');
        s.textContent = 'Here: ' + when(f.here) + (f.here > f.mtime ? ' (newer)' : '') + '\nImport: ' + when(f.mtime) + (f.mtime > f.here ? ' (newer)' : '');
        li.append(b, s);
        d.querySelector('ul').appendChild(li);
      });
      function note(how, t){ d.querySelector('[data-how="' + how + '"] small').textContent = t; }
      note('both', one ? 'The imported one gets "(import)" in its name' : 'The imported ones get "(import)" in their names');
      note('replace', one ? 'The one here is lost' : 'The ones here are lost');
      note('skip', one ? 'Keeps the one here' : 'Keeps the ones here, imports only the others');
      ['mousedown', 'mouseup', 'touchstart', 'touchend'].forEach(function(n){ d.addEventListener(n, function(e){ e.stopPropagation(); }); });
      d.addEventListener('click', function(e){
        var b = e.target.closest('button');
        if (!b) return;
        b.blur();                                      // Space/Enter belong to the game, not this button
        d.remove();
        done(b.dataset.how);
      });
      document.body.appendChild(d);
    });
  }

  function build(){
    bar = document.createElement('div');
    bar.id = 'ja2-saves'; bar.className = 'px-big px-metal px-dark px-text'; bar.hidden = true;
    bar.innerHTML = '<span>Savegames</span><button type="button" class="px-key word" data-act="export">Export</button>' +
                    '<button type="button" class="px-key word" data-act="import">Import</button>';
    input = document.createElement('input');
    input.type = 'file'; input.multiple = true; input.hidden = true;   // no accept: iOS greys out .sav
    bar.appendChild(input);
    document.body.appendChild(bar);
    // SDL listens for mouseup on the whole document: a click here is not one for the game.
    bar.addEventListener('mouseup', function(e){ e.stopPropagation(); });
    bar.addEventListener('click', function(e){
      var b = e.target.closest && e.target.closest('button');
      if (!b || busy) return;
      b.blur();                                        // Space/Enter belong to the game, not this button
      if (b.dataset.act === 'export'){
        try { exportSaves(); } catch(err){ console.error('[saves] export', err); window.__ja2Toast('Export failed: ' + err.message, 'err'); }
      } else input.click();
    });
    input.addEventListener('change', function(){
      var files = Array.from(input.files || []);
      input.value = '';
      if (!files.length) return;
      busy = true;
      bar.querySelectorAll('button').forEach(function(b){ b.disabled = true; });
      importFiles(files).catch(function(err){
        console.error('[saves] import', err);
        window.__ja2Toast('Import failed: ' + err.message, 'err');
      }).then(function(){
        busy = false;
        bar.querySelectorAll('button').forEach(function(b){ b.disabled = false; });
      });
    });
  }
  return {
    update: function(){
      if (!bar) build();
      bar.hidden = !(window.__ja2Booted && window.__ja2Screen === MAINMENU);
    }
  };
})();

