// --- Folder-backed saves (?src=local) -----------------------------------------------------------
// Mirror JA2's saved games to/from a dedicated ja2-web-saves subfolder INSIDE the player's chosen
// folder, so saves live ON DISK and survive clearing browser data (like the desktop game). The folder
// is the authoritative copy; IDBFS is just a working cache. JA2 writes saves to <home>/.ja2/SavedGames
// (SAVED_GAME_DIR under the stracciatella home) - here HOME=/userdata, so /userdata/.ja2/SavedGames.
var __folderSaves = null, __mirrored = {}, __mirroring = false, __mirrorAgain = false;
var __JA2_SAVES = '/userdata/.ja2/SavedGames';
async function setupFolderSaves(dir){
  if (!dir) return;
  var perm='prompt'; try { perm = await dir.queryPermission({mode:'readwrite'}); } catch(e){}
  if (perm !== 'granted'){ try { perm = await dir.requestPermission({mode:'readwrite'}); } catch(e){} }
  if (perm !== 'granted'){ console.warn('[saves] folder is read-only - saves stay in browser storage this session'); return; }
  var sh; try { sh = await dir.getDirectoryHandle('ja2-web-saves', {create:true}); }
  catch(e){ console.warn('[saves] could not open ja2-web-saves in your folder', e); return; }
  try { FS.mkdirTree(__JA2_SAVES); } catch(e){}
  var loaded=0;                                       // mirror IN: folder -> MEMFS (folder wins)
  try { for await (const [name,h] of sh.entries()){
    if (h.kind!=='file') continue;
    try { var file=await h.getFile(), buf=new Uint8Array(await file.arrayBuffer());
          FS.writeFile(__JA2_SAVES+'/'+name, buf);
          // Keep the save's real time: the save list sorts by it and autosave overwrites the older slot.
          FS.utime(__JA2_SAVES+'/'+name, file.lastModified, file.lastModified);
          try { __mirrored[name]=FS.stat(__JA2_SAVES+'/'+name).mtime.getTime(); } catch(_){}
          loaded++; }
    catch(e){ console.warn('[saves] loading '+name+' failed', e); }
  } } catch(e){ console.warn('[saves] could not read your saves folder', e); }
  __folderSaves = { dir: dir, saves: sh };
  console.log('[saves] '+(loaded?('loaded '+loaded+' save(s) from'):'saving to')+' ja2-web-saves in your folder (on disk, not the browser)');
  try { window.__ja2Sync(); } catch(e){}
}
// mirror OUT: MEMFS -> folder. Only files whose mtime changed since last mirror; reflects deletions.
async function mirrorSavesToFolder(){
  if (!__folderSaves || __mirroring){ if(__folderSaves) __mirrorAgain=true; return; }
  __mirroring=true;
  var sh=__folderSaves.saves, live={};
  try {
    var names=[]; try { names=FS.readdir(__JA2_SAVES).filter(function(n){ return n!=='.'&&n!=='..'; }); } catch(e){}
    for (var i=0;i<names.length;i++){
      var n=names[i], st; try { st=FS.stat(__JA2_SAVES+'/'+n); if(!FS.isFile(st.mode)) continue; } catch(e){ continue; }
      live[n]=1; var mt=st.mtime.getTime();
      if (__mirrored[n]===mt) continue;
      try { var data=FS.readFile(__JA2_SAVES+'/'+n);
            var fh=await sh.getFileHandle(n,{create:true});
            var w=await fh.createWritable(); await w.write(data); await w.close();
            __mirrored[n]=mt; }
      catch(e){ console.warn('[saves] writing '+n+' to your folder failed', e); }
    }
    for (var d in __mirrored){ if(!live[d]){ try { await sh.removeEntry(d); } catch(e){} delete __mirrored[d]; } }
  } catch(e){ console.warn('[saves] mirror to folder failed', e); }
  __mirroring=false;
  if (__mirrorAgain){ __mirrorAgain=false; mirrorSavesToFolder(); }
}
window.__mirrorSaves = mirrorSavesToFolder;

// Find the folder holding the game's .slf archives. Players pick the Data folder, the game folder,
// or a wrapper above it (GOG's Linux layout nests game/Data). We only ever step into CONVENTIONALLY
// named children - data, game, gamedata - never an arbitrary sweep: a granted directory handle can
// read everything inside it, so picking Documents by mistake must not enumerate the whole tree. It
// costs one listing and stops.
var DATA_DIR_NAMES = /^(data|data files|game|gamedata)$/i;
async function findDataDir(dir, depth){
  if (depth == null) depth = 3;
  var subs = [];
  for await (const ent of dir.entries()){
    if (ent[1].kind === 'file' && /\.slf$/i.test(ent[0])) return dir;      // .slf here: this is it
    if (ent[1].kind === 'directory' && DATA_DIR_NAMES.test(ent[0])) subs.push(ent[1]);
  }
  if (depth <= 0) return null;
  for (var i = 0; i < subs.length; i++){
    var hit = await findDataDir(subs[i], depth - 1);
    if (hit) return hit;
  }
  return null;
}

// ?src=local: copy the player's OWN Jagged Alliance 2 "Data" folder (picked in
// launcher.html and remembered as a FileSystemDirectoryHandle) into MEMFS at
// /owndata/data. The engine's VFS then reads the SLF archives from there
// (game_dir=/owndata) - no bundled data package is loaded in this mode. Returns
// the launcher's stored meta ({resversion, wildfire}); throws a user-facing
// message on failure so the caller can bounce back to the chooser.
async function mountOwnDataFolder(){
  function ljOpen(){ return new Promise(function(res,rej){
    var r = indexedDB.open('ja2-launcher',1);
    r.onupgradeneeded=function(){ if(!r.result.objectStoreNames.contains('handles')) r.result.createObjectStore('handles'); };
    r.onsuccess=function(){ res(r.result); }; r.onerror=function(){ rej(r.error); };
  }); }
  function ljGet(key){ return ljOpen().then(function(db){ return new Promise(function(res,rej){
    var t=db.transaction('handles','readonly').objectStore('handles').get(key);
    t.onsuccess=function(){ res(t.result); }; t.onerror=function(){ rej(t.error); };
  }); }); }

  var dir = await ljGet('ja2data');
  var meta = (await ljGet('ja2meta')) || {};
  if (!dir) throw new Error('No folder was remembered');
  window.__ja2Dir = dir;                              // handed to setupFolderSaves for on-disk saves
  var perm='prompt';
  try { perm = await dir.queryPermission({mode:'read'}); } catch(e){}
  if (perm !== 'granted'){
    try { perm = await dir.requestPermission({mode:'read'}); } catch(e){}
    if (perm !== 'granted') throw new Error('Read permission is not granted');
  }

  // Users may pick the Data folder, the install root, or a wrapper above it.
  var dataDir = await findDataDir(dir);
  if (!dataDir) throw new Error('No .slf data archives were found in that folder');

  addRunDependency('ja2-owndata');
  try {
    try { FS.mkdirTree('/owndata/data'); } catch(e){}
    var files=0, bytes=0, slf=0;
    async function walk(handle, prefix){
      var entries=[];
      for await (const ent of handle.entries()) entries.push(ent);
      for (const ent of entries){                 // subdirs first (TILECACHE/, stsounds/ …)
        if (ent[1].kind==='directory'){
          var rd = prefix ? prefix+'/'+ent[0] : ent[0];
          try { FS.mkdirTree('/owndata/data/'+rd); } catch(e){}
          await walk(ent[1], rd);
        }
      }
      for (const ent of entries){
        if (ent[1].kind!=='file') continue;
        var rel = prefix ? prefix+'/'+ent[0] : ent[0];
        var file = await ent[1].getFile();
        var buf = new Uint8Array(await file.arrayBuffer());
        FS.writeFile('/owndata/data/'+rel, buf);
        files++; bytes += buf.length; if (/\.slf$/i.test(ent[0])) slf++;
        if (subEl) subEl.textContent = 'Loading your JA2 data… '+files+' files, '+((bytes/1048576)|0)+' MB';
      }
    }
    await walk(dataDir, '');
    if (slf===0) throw new Error('No .slf data archives were found in that folder');
    console.log('own-data: copied '+files+' files ('+((bytes/1048576)|0)+' MB, '+slf+' SLF) → /owndata/data');
  } finally {
    removeRunDependency('ja2-owndata');
  }
  return meta;
}

