// --- MD5 for upload verification ----------------------------------------------------------------
// The known-good hashes shipped with the engine's resource packs are MD5 and the browser has no
// native MD5, so this is the smallest correct implementation. It is fed in chunks, so a 200 MB
// archive is never held in memory at once. Verified against the RFC 1321 test vectors.
// Incremental MD5 over chunks. The known-good hashes we have from the engine's resource packs are
// MD5, and the browser has no native MD5, so this is the smallest correct implementation that can
// hash a 200 MB archive without ever holding it all in memory.
function md5Ctx(){ return { s:[0x67452301,0xefcdab89,0x98badcfe,0x10325476], buf:new Uint8Array(64), len:0, total:0 }; }
var MD5_K=(function(){ var k=[],i; for(i=0;i<64;i++) k[i]=(Math.abs(Math.sin(i+1))*4294967296)|0; return k; })();
var MD5_S=[7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22, 5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,
           4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23, 6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
function md5Block(c, b, off){
  var M=[], i; for(i=0;i<16;i++) M[i]=b[off+i*4]|(b[off+i*4+1]<<8)|(b[off+i*4+2]<<16)|(b[off+i*4+3]<<24);
  var A=c.s[0], B=c.s[1], C=c.s[2], D=c.s[3], F, g, t;
  for(i=0;i<64;i++){
    if(i<16){ F=(B&C)|(~B&D); g=i; }
    else if(i<32){ F=(D&B)|(~D&C); g=(5*i+1)&15; }
    else if(i<48){ F=B^C^D; g=(3*i+5)&15; }
    else { F=C^(B|~D); g=(7*i)&15; }
    F=(F+A+MD5_K[i]+M[g])|0; A=D; D=C; C=B;
    B=(B+((F<<MD5_S[i])|(F>>>(32-MD5_S[i]))))|0;
  }
  c.s[0]=(c.s[0]+A)|0; c.s[1]=(c.s[1]+B)|0; c.s[2]=(c.s[2]+C)|0; c.s[3]=(c.s[3]+D)|0;
}
function md5Update(c, data){
  c.total += data.length;
  var i = 0;
  if (c.len){ var need = 64 - c.len, take = Math.min(need, data.length);
    c.buf.set(data.subarray(0, take), c.len); c.len += take; i = take;
    if (c.len === 64){ md5Block(c, c.buf, 0); c.len = 0; } }
  for (; i + 64 <= data.length; i += 64) md5Block(c, data, i);
  if (i < data.length){ c.buf.set(data.subarray(i), 0); c.len = data.length - i; }
}
function md5Hex(c){
  var bits = c.total * 8, pad = new Uint8Array(((c.len < 56) ? 56 : 120) - c.len + 8);
  pad[0] = 0x80;
  var lo = bits >>> 0, hi = Math.floor(c.total / 536870912);   // total*8 >>> 32
  pad[pad.length-8]=lo&255; pad[pad.length-7]=(lo>>>8)&255; pad[pad.length-6]=(lo>>>16)&255; pad[pad.length-5]=(lo>>>24)&255;
  pad[pad.length-4]=hi&255; pad[pad.length-3]=(hi>>>8)&255; pad[pad.length-2]=(hi>>>16)&255; pad[pad.length-1]=(hi>>>24)&255;
  md5Update(c, pad); c.total -= pad.length;
  var out='', i, j;
  for(i=0;i<4;i++) for(j=0;j<4;j++) out += ('0'+(((c.s[i]>>>(j*8))&255).toString(16))).slice(-2);
  return out;
}
// Hash a File by streaming it through in slices. onProgress reports bytes read so a 200 MB archive
// does not look frozen.
async function md5File(file, onProgress){
  var CHUNK = 8 * 1024 * 1024, c = md5Ctx(), off = 0;
  while (off < file.size){
    var buf = await file.slice(off, off + CHUNK).arrayBuffer();
    md5Update(c, new Uint8Array(buf));
    off += CHUNK;
    if (onProgress) onProgress(Math.min(off, file.size));
  }
  return md5Hex(c);
}

// --- Local copy of the locker ---------------------------------------------------------------------
// The bytes we just uploaded are already on this machine, and until now they were thrown away the
// moment the PUT succeeded - so the very next session downloaded the whole library back out of
// storage. Keep them in the Cache API, addressed BY CONTENT (md5), which is what the download path
// looks them up by. Content addressing means a file shared between two accounts is stored once and
// a changed file can never be served from a stale entry.
// Best effort throughout: a library larger than the browser's quota simply keeps what fits, and a
// miss only costs a download.
var LOCKER_CACHE = 'ja2-locker-v1';
// Content hash when we have it. Manifests written before the hash was stored fall back to
// path+size, which is stable for a given locker - otherwise those uploads could never be cached.
var cacheKey = function(id){ return '/__ja2-locker/' + id; };
var fileCacheId = function(f){ return f.md5 || ('p:' + f.path + ':' + f.size); };
async function lockerCacheGet(md5){
  if (!md5 || !self.caches) return null;
  try { var c = await caches.open(LOCKER_CACHE); var r = await c.match(cacheKey(md5)); return r || null; }
  catch(e){ return null; }
}
async function lockerCachePut(md5, blob){
  if (!md5 || !self.caches) return;
  try { var c = await caches.open(LOCKER_CACHE); await c.put(cacheKey(md5), new Response(blob)); }
  catch(e){ /* QuotaExceeded and friends: a cache miss only costs a download */ }
}

// --- Cloud Locker upload wizard (first ?src=cloud visit) ----------------------------------------
// Ported from openmw-web: a checklist of the files the account still needs, three ownership
// checkboxes that unlock the folder picker, then one folder pick that finds everything and uploads
// it with live per-file status. Help sheet opens from the "?" and closes via X, backdrop or Escape.
(function(){
  var hb=document.getElementById('lkwiz-help'), sheet=document.getElementById('lkhelp'),
      x=document.getElementById('lkhelp-close');
  if (!hb || !sheet) return;
  function open(){ sheet.classList.add('show'); if (x) x.focus(); }
  function close(){ sheet.classList.remove('show'); hb.focus(); }
  hb.addEventListener('click', function(e){ e.stopPropagation(); open(); });
  if (x) x.addEventListener('click', close);
  sheet.addEventListener('click', function(e){ if (e.target === sheet) close(); });
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape' && sheet.classList.contains('show')){ e.stopPropagation(); close(); }
  });
})();

var wiz = (function(){
  var el=document.getElementById('lkwiz'), list=document.getElementById('lkwiz-list'),
      noteEl=document.getElementById('lkwiz-note'), pick=document.getElementById('lkwiz-pick');
  var rows={};
  return {
    show:function(){ el.classList.add('show'); },
    hide:function(){ el.classList.remove('show'); },
    setPick:function(label,enabled){ pick.textContent=label; pick.disabled=!enabled; },
    note:function(msg,cls){ noteEl.textContent=msg||''; noteEl.className='wz-note'+(cls?' '+cls:''); },
    // needed: [{name,size,required}] - a row per top-level archive, plus one per subfolder.
    render:function(needed){
      list.innerHTML=''; rows={};
      needed.forEach(function(f){
        var key=f.name.toLowerCase();
        var li=document.createElement('li'); li.className='wz-li'+(f.required?'':' opt');
        li.innerHTML='<span class="ic"></span><span class="nm">'+f.name+'</span>'
          +(f.required?'':'<span class="tag">optional</span>')
          +'<span class="st">'+(Math.round(f.size/1048576)||1)+' MB</span>';
        list.appendChild(li);
        rows[key]={li:li,req:f.required,ic:li.querySelector('.ic'),st:li.querySelector('.st')};
      });
    },
    set:function(name,state,text){
      var r=rows[String(name).toLowerCase()]; if(!r) return;
      r.li.className='wz-li'+(r.req?'':' opt')+(state?' '+state:'');
      r.ic.textContent = state==='done'?'✓':(state==='err'?'!':'');
      if(text!=null) r.st.textContent=text;
    }
  };
})();

// The checklist the wizard shows: the recognized edition's top-level archives listed individually
// (they are the names players recognise) and each subfolder rolled into a single row, so a 178-file
// install reads as ~25 rows rather than a wall. Grouping is display only - every file is still
// verified and uploaded individually, and the server re-checks all of it regardless.
// `have` (once a folder is picked) limits the checklist to files THIS copy actually has, and sizes
// them from the real files. Without it the list is drawn from the edition's full manifest, which
// includes loose files many installs keep inside their .slf archives instead - those rows could
// never tick, so a finished upload still looked unfinished.
function cloudNeededRows(ed, have){
  var top=[], groups={};
  Object.keys(ed.files).forEach(function(p){
    if (have && !have[p]) return;                        // not in this copy: do not draw a row for it
    var size = have ? have[p].size : ed.files[p];
    var i=p.indexOf('/');
    if (i<0) top.push({ name:p, size:size, required:true });
    else { var g=p.slice(0,i); groups[g]=(groups[g]||0)+size; }
  });
  top.sort(function(a,b){ return b.size-a.size; });
  return top.concat(Object.keys(groups).sort().map(function(g){
    return { name:g+'/', size:groups[g], required:true };
  }));
}

// Runs the wizard to completion. Resolves once the manifest is committed, i.e. the locker holds a
// verified copy; rejects nothing - failures stay on screen so the player can retry or re-pick.
async function runCloudWizard(){
  var manifests = (await (await fetch('data-manifests.json')).json()).editions;
  return new Promise(function(resolve){
    var boxes=['eula-own','eula-legal','eula-understand'].map(function(id){ return document.getElementById(id); });
    boxes.forEach(function(b){ b.checked=false; });
    wiz.render(cloudNeededRows(manifests[0]));          // GOG list until a folder tells us better
    wiz.setPick('Choose your Data folder', false);
    wiz.note('');
    wiz.show();
    boxes.forEach(function(b){ b.onchange=function(){
      wiz.setPick('Choose your Data folder', boxes.every(function(x){ return x.checked; }));
    }; });

    var busy=false;
    document.getElementById('lkwiz-pick').onclick = async function(){
      if (busy) return;
      var picked;
      try { picked = await window.showDirectoryPicker({ id:'ja2', mode:'read' }); }
      catch(e){
        if (e && e.name==='AbortError') return;
        if (e && (e.name==='SecurityError' || /system files|blocklist/i.test((e&&e.message)||'')))
          return wiz.note('That folder is in a location the browser will not open (Windows blocks Program Files, including Steam’s default folder). Copy your Data folder to Documents or Desktop and pick it there.','err');
        return wiz.note('Could not open that folder: '+(e&&e.message||e),'err');
      }
      busy=true; wiz.setPick('Checking…', false);
      try {
        // The player may pick the Data folder, the game folder, or a wrapper above either.
        var dir = await findDataDir(picked);
        if (!dir){
          busy=false; wiz.setPick('Choose your Data folder', true);
          return wiz.note('No .slf game archives were found in that folder. Pick your Jagged Alliance 2 Data folder (or the game folder that contains it) - tap the ? for where to find it.','err');
        }

        var have={};                                     // pathLower -> {size,handle,rel}
        await (async function walk(h, prefix){
          for await (const ent of h.entries()){
            var rel = prefix ? prefix+'/'+ent[0] : ent[0];
            if (ent[1].kind==='directory') await walk(ent[1], rel);
            else { var f=await ent[1].getFile(); have[rel.toLowerCase()]={size:f.size,handle:ent[1],rel:rel}; }
          }
        })(dir, '');

        // Identify the edition by which files are PRESENT, not by their exact sizes: the game shipped
        // in many builds and a patched or re-released archive has a different length while still
        // being that edition's file. Most names matched wins (a ratio would favour a smaller list).
        var best=null;
        manifests.forEach(function(ed){
          var m=0; Object.keys(ed.files).forEach(function(p){ if (have[p]) m++; });
          if (!best || m>best.matched) best={ ed:ed, matched:m, total:Object.keys(ed.files).length };
        });
        if (!best || best.matched/best.total < 0.85){
          busy=false; wiz.setPick('Choose your Data folder', true);
          return wiz.note('That does not look like a complete Jagged Alliance 2 Data folder ('
            +(best?best.matched:0)+' of '+(best?best.total:0)+' expected files found). Pick the Data folder of a full install.','err');
        }
        wiz.render(cloudNeededRows(best.ed, have));   // only what this copy actually has
        wiz.note(best.ed.name+' detected. Uploading…');

        // Four files in flight, drawn from the checklist order so the list still fills roughly top
        // to bottom. Fully sequential paid 2-3 round trips of dead time per file - across 161 files
        // (most tiny) that was the bulk of the wall clock - and the network idled while a big
        // archive hashed. A small pool overlaps hashing with uploading and hides per-file latency;
        // 4 keeps at most ~4 files' bytes in flight so memory stays flat.
        var rels = Object.keys(best.ed.files).filter(function(p){ return have[p]; });
        var order = {}; cloudNeededRows(best.ed, have).forEach(function(r, i){ order[r.name.toLowerCase()] = i; });
        rels.sort(function(a, b){ return (order[rowKeyFor(a)]|0) - (order[rowKeyFor(b)]|0); });
        // A folder row stands for many files, so it reports "3/18" until its last one lands.
        var total = {}, done = {};
        rels.forEach(function(p){ var k=rowKeyFor(p); total[k]=(total[k]||0)+1; done[k]=0; });
        var doneBytes=0, totalBytes=rels.reduce(function(n,p){ return n+have[p].size; },0);
        var uploaded=[], rejected=[], digests={};     // what landed, and what was refused as not-a-known-release
        var fatal = null;                             // quota/auth/server error: stop starting new files

        // Cloudflare fronts the site and rejects proxied request bodies over ~100 MB, so a
        // same-origin blob upload (local-storage mode) slices anything bigger into 64 MB parts
        // the server reassembles (x-ja2-chunk-offset/x-ja2-total-size). Presigned S3 URLs are
        // not behind Cloudflare and keep the single PUT.
        var CLOUD_CHUNK = 64*1024*1024;
        async function putBlob(url, file, digest, extraHeaders, onSent){
          if (!/^\/api\/blob\//.test(url) || file.size <= CLOUD_CHUNK)
            return fetch(url, { method:'PUT', body:file, headers:extraHeaders||{} });
          var put = null;
          for (var off = 0; off < file.size; off += CLOUD_CHUNK){
            var end = Math.min(off + CLOUD_CHUNK, file.size);
            put = await fetch(url, { method:'PUT', body:file.slice(off, end),
              headers:{ 'x-ja2-chunk-offset':String(off), 'x-ja2-total-size':String(file.size),
                        'x-ja2-md5':digest||'' } });
            if (!put.ok) return put;
            if (onSent) onSent(end);
          }
          return put;
        }

        async function uploadOne(p){
          var k=rowKeyFor(p), many=total[k]>1;
          var file=await have[p].handle.getFile();
          // Hash first: an exact match against a recorded build is what gets a file accepted
          // outright, rather than on the size-tolerance path.
          wiz.set(k,'busy', many ? (done[k]+'/'+total[k]) : 'checking…');
          var digest = await md5File(file);
          if (fatal) return;
          wiz.set(k,'busy', many ? (done[k]+'/'+total[k]) : 'uploading…');
          var pr=await fetch('/api/data/presign',{ method:'POST', credentials:'same-origin',
            headers:{'content-type':'application/json'},
            body:JSON.stringify({ path:have[p].rel, size:file.size, md5:digest }) });
          if (!pr.ok){
            var msg=await pr.json().catch(function(){ return {}; });
            // 422 = this file is not recognised game data. That is a fact about ONE file, so skip it
            // and keep going; a single odd file in an otherwise genuine install must not throw away
            // a gigabyte of good upload. Anything else (quota, auth, server) really is fatal.
            if (pr.status === 422){ rejected.push(have[p].rel); wiz.set(k,'err','not a known release'); return; }
            wiz.set(k,'err','failed'); fatal = msg.error || 'Upload was refused. Try signing in again.'; return;
          }
          var grant=await pr.json();
          var put=await putBlob(grant.url, file, digest, grant.headers, function(sent){
            wiz.set(k,'busy', many ? (done[k]+'/'+total[k]) : ('uploading… '+Math.round(sent/file.size*100)+'%'));
          });
          if (!put.ok){
            // A presigned PUT carries the expected size and, when the size identifies exactly one
            // release, its checksum. Storage answers 400 when the bytes don't match that - i.e. the
            // file is the right name and length but not the release we know. Skip it like a 422.
            if (put.status === 400 && grant.headers && grant.headers['Content-MD5']){
              rejected.push(have[p].rel); wiz.set(k,'err','not a known release'); return;
            }
            wiz.set(k,'err','failed'); fatal = have[p].rel+' failed to upload ('+put.status+').'; return;
          }
          uploaded.push(p); digests[p] = digest;
          // Same key derivation as the download side (md5 first, path+size fallback), so the next
          // ?src=cloud boot on THIS machine reads these bytes instead of downloading them.
          await lockerCachePut(fileCacheId({ path: have[p].rel, size: file.size, md5: digest }), file);
          doneBytes+=file.size; done[k]++;
          if (done[k] >= total[k]) wiz.set(k,'done', many ? 'added' : 'uploaded');
          else wiz.set(k,'busy', done[k]+'/'+total[k]);
          wiz.note('Uploading… '+Math.round(doneBytes/totalBytes*100)+'% ('+((doneBytes/1048576)|0)+' MB)');
        }

        var cursor = 0;
        async function worker(){ while (cursor < rels.length && !fatal) await uploadOne(rels[cursor++]); }
        await Promise.all([worker(), worker(), worker(), worker()]);
        if (fatal){
          busy=false; wiz.setPick('Choose your Data folder', true);
          return wiz.note(fatal,'err');
        }
        if (!uploaded.length){
          busy=false; wiz.setPick('Choose your Data folder', true);
          return wiz.note('None of those files matched a known Jagged Alliance 2 release. Pick the Data folder of an unmodified retail install.','err');
        }
        // Commit ONLY what actually uploaded; the server re-verifies every listed object before the
        // locker counts as usable, so a skipped file must not appear here.
        var mf=await fetch('/api/data/presign',{ method:'POST', credentials:'same-origin',
          headers:{'content-type':'application/json'},
          body:JSON.stringify({ manifest:{ files: uploaded.map(function(p){ return { path:have[p].rel, size:have[p].size, md5:digests[p] }; }) } }) });
        if (!mf.ok){
          var e2=await mf.json().catch(function(){ return {}; });
          busy=false; wiz.setPick('Choose your Data folder', true);
          return wiz.note(e2.error || 'The uploaded files could not be verified.','err');
        }
        wiz.note(rejected.length
          ? 'Added '+uploaded.length+' files. '+rejected.length+' were skipped because they do not match a known release ('+rejected.slice(0,3).join(', ')+(rejected.length>3?' and more':'')+') - the game will run without them. Starting…'
          : 'Done. Starting your game…', 'ok');
        setTimeout(function(){ wiz.hide(); resolve(); }, 700);
      } catch(err){
        busy=false; wiz.setPick('Choose your Data folder', true);
        wiz.note('Could not read that folder: '+(err&&err.message||err),'err');
      }
    };
  });
}
// A file's checklist row: top-level files are their own row, anything in a subfolder rolls up.
function rowKeyFor(p){ var i=p.indexOf('/'); return i<0 ? p : p.slice(0,i)+'/'; }

// ?src=cloud: same shape as mountOwnDataFolder, but the source is the user's own JA2 data uploaded
// to their private S3 prefix (Cloud Locker). The backend returns a manifest of {path,size} with a
// presigned GET url per file; we stream each into the SAME MEMFS target (/owndata/data), so the
// engine reads it identically. Requires a signed-in session cookie + bucket CORS for our origin.
async function mountCloudData(){
  var r = await fetch('/api/data/manifest', { credentials:'same-origin' });
  if (r.status === 401) throw new Error('Not signed in to the Cloud Locker');
  if (!r.ok) throw new Error('Cloud storage is unavailable');
  var files = (await r.json()).files || [];
  // Empty locker on a first visit: run the one-time upload wizard, then read the manifest again.
  // This is where the upload lives - in the game, with the account known - exactly like openmw-web.
  if (!files.length){
    setLoading('');
    await runCloudWizard();
    r = await fetch('/api/data/manifest', { credentials:'same-origin' });
    files = r.ok ? ((await r.json()).files || []) : [];
  }
  if (!files.length) throw new Error('No JA2 data has been uploaded to your Cloud Locker yet');
  addRunDependency('ja2-clouddata');
  try {
    try { FS.mkdirTree('/owndata/data'); } catch(e){}
    var done=0, bytes=0, slf=0, cached=0, total=files.length;
    // The manifest carries every file's size, so the bar can be a true byte percentage rather than
    // a file count - the archives differ by two orders of magnitude, so 14/161 files is not 8%.
    var totalBytes = files.reduce(function(n,f){ return n + (f.size || 0); }, 0);
    function showProgress(seen, current){
      setProgress(seen, totalBytes || seen || 1,
        cached && cached === done ? 'Loading your Cloud Locker…' : 'Downloading your Cloud Locker…',
        done+'/'+total+' files  ·  '+((seen/1048576)|0)+' / '+((totalBytes/1048576)|0)+' MB'
          + (current ? '  ·  '+current : ''));
    }
    showProgress(0, '');
    for (var i=0;i<files.length;i++){
      var f = files[i], rel = f.path;
      var slash = rel.lastIndexOf('/');
      if (slash > 0){ try { FS.mkdirTree('/owndata/data/'+rel.slice(0,slash)); } catch(e){} }
      var id = fileCacheId(f);
      var hit = await lockerCacheGet(id);          // already on this machine from a previous session?
      var buf;
      if (hit){
        buf = new Uint8Array(await hit.arrayBuffer());
        cached++;
        bytes += buf.length;
      } else {
        var fr = await fetch(f.url, { mode:'cors' });
        if (!fr.ok) throw new Error('Download failed for '+rel+' ('+fr.status+')');
        // Read the body in chunks and report as they arrive. Waiting for the whole file made the bar
        // sit still for minutes on the big archives (speech.slf alone is 221 MB), which reads as a hang.
        var reader = fr.body && fr.body.getReader && f.size ? fr.body.getReader() : null;
        if (reader){
          // The manifest's size is server-verified at commit, so stream straight into a pre-sized
          // buffer (no chunk list + join = half the peak memory on a 221 MB archive).
          buf = new Uint8Array(f.size);
          var got = 0, lastPaint = 0;
          for(;;){
            var step = await reader.read();
            if (step.done) break;
            if (got + step.value.length > buf.length) throw new Error(rel+' is larger than the manifest says');
            buf.set(step.value, got); got += step.value.length;
            if (got - lastPaint > 2097152){ lastPaint = got; showProgress(bytes + got, rel); }  // paint every 2 MB
          }
          if (got !== buf.length) throw new Error(rel+' download was cut short');
        } else {
          buf = new Uint8Array(await fr.arrayBuffer());
        }
        bytes += buf.length;
        await lockerCachePut(id, new Blob([buf]));
      }
      FS.writeFile('/owndata/data/'+rel, buf);
      done++; if (/\.slf$/i.test(rel)) slf++;
      showProgress(bytes, rel);
    }
    if (slf===0) throw new Error('Your Cloud Locker has no .slf data archives');
    console.log('cloud-data: '+done+' files ('+((bytes/1048576)|0)+' MB, '+slf+' SLF) → /owndata/data'
      + (cached ? ' - '+cached+' cached, '+(done-cached)+' downloaded' : ''));
  } finally {
    removeRunDependency('ja2-clouddata');
  }
  return {};
}

// --- Cloud save sync (?src=cloud) --------------------------------------------------------------
// Parallel to the folder-saves mirror, against S3 via presigned URLs. S3 is the authoritative copy;
// IDBFS is the working cache. Mirror IN at boot (remote -> MEMFS), mirror OUT on __ja2Sync (changed
// files -> presigned PUT; removed files -> presigned DELETE), coalesced exactly like the folder path.
var __cloudSaves = false, __cloudMirrored = {}, __cloudBusy = false, __cloudAgain = false;
async function setupCloudSaves(){
  try { FS.mkdirTree(__JA2_SAVES); } catch(e){}
  var loaded=0;
  try {
    var r = await fetch('/api/saves', { credentials:'same-origin' });
    if (!r.ok) throw new Error('list '+r.status);
    var saves = (await r.json()).saves || [];
    for (var i=0;i<saves.length;i++){
      var name = saves[i].name; if (!name || name.indexOf('/')>=0) continue;
      try {
        var pr = await fetch('/api/saves/presign', { method:'POST', credentials:'same-origin',
          headers:{'content-type':'application/json'}, body: JSON.stringify({ name: name, op:'get' }) });
        var url = (await pr.json()).url;
        var fr = await fetch(url, { mode:'cors' }); if (!fr.ok) continue;
        FS.writeFile(__JA2_SAVES+'/'+name, new Uint8Array(await fr.arrayBuffer()));
        var mt = Date.parse(saves[i].mtime);   // real save time (list order, autosave slot choice)
        if (mt) FS.utime(__JA2_SAVES+'/'+name, mt, mt);
        try { __cloudMirrored[name]=FS.stat(__JA2_SAVES+'/'+name).mtime.getTime(); } catch(_){}
        loaded++;
      } catch(e){ console.warn('[cloud-saves] loading '+name+' failed', e); }
    }
  } catch(e){ console.warn('[cloud-saves] could not list your cloud saves', e); }
  __cloudSaves = true;
  console.log('[cloud-saves] '+(loaded?('loaded '+loaded+' save(s) from'):'syncing to')+' your Cloud Locker');
  try { window.__ja2Sync(); } catch(e){}
}
async function mirrorSavesToCloud(){
  if (!__cloudSaves) return;
  if (__cloudBusy){ __cloudAgain=true; return; }
  __cloudBusy=true;
  var live={};
  try {
    var names=[]; try { names=FS.readdir(__JA2_SAVES).filter(function(n){ return n!=='.'&&n!=='..'; }); } catch(e){}
    for (var i=0;i<names.length;i++){
      var n=names[i], st; try { st=FS.stat(__JA2_SAVES+'/'+n); if(!FS.isFile(st.mode)) continue; } catch(e){ continue; }
      live[n]=1; var mt=st.mtime.getTime();
      if (__cloudMirrored[n]===mt) continue;
      try {
        var data = FS.readFile(__JA2_SAVES+'/'+n);
        // Size up front: the server quota-checks it and (in S3 mode) binds it into the signed URL.
        var pr = await fetch('/api/saves/presign', { method:'POST', credentials:'same-origin',
          headers:{'content-type':'application/json'}, body: JSON.stringify({ name:n, op:'put', size:data.length }) });
        if (!pr.ok){ console.warn('[cloud-saves] '+n+' rejected ('+pr.status+') - not retrying this cycle');
                     __cloudMirrored[n]=mt; continue; }   // remember it so we don't hammer the API
        var url = (await pr.json()).url;
        var put = await fetch(url, { method:'PUT', mode:'cors', body: data });
        if (put.ok) __cloudMirrored[n]=mt;
      } catch(e){ console.warn('[cloud-saves] uploading '+n+' failed', e); }
    }
    for (var d in __cloudMirrored){ if(!live[d]){
      try { var pr2 = await fetch('/api/saves/presign', { method:'POST', credentials:'same-origin',
              headers:{'content-type':'application/json'}, body: JSON.stringify({ name:d, op:'delete' }) });
            await fetch((await pr2.json()).url, { method:'DELETE', mode:'cors' }); } catch(e){}
      delete __cloudMirrored[d];
    } }
  } catch(e){ console.warn('[cloud-saves] mirror to cloud failed', e); }
  __cloudBusy=false;
  if (__cloudAgain){ __cloudAgain=false; mirrorSavesToCloud(); }
}

