// --- What's new, and the question before an update -----------------------------------------------------
// releases.json lists the releases for the player, the newest first: { version, date, new: [], fixed: [] }. sw.js
// keeps a version with a new release back until the player wants it: this page is then the version of before,
// complete, and __ja2Update has the releases it does not know. ask() shows them on the loading screen before
// anything big is loaded, once for each release; dialog() lists all of them on the options screen and takes a
// late yes. decisions/2026-12-30-whats-new-and-ask-before-an-update.md.
var whatsNew = (function(){
  var LATER = 'ja2_update_later';                      // localStorage: the release the player did not want yet
  var news = window.__ja2Update || [], wanted = false;

  // This version's own list: from its set (sw.js), so also without network.
  var all = fetch('releases.json').then(function(r){ return r.ok ? r.json() : []; }).catch(function(e){ console.warn('[releases]', e); return []; });
  var version = all.then(function(list){ return list.length ? list[0].version : null; });
  version.then(function(v){ flight.add('start', 'version ' + v + (news.length ? ', version ' + news[0].version + ' is waiting' : '')); });

  function date(r){ return new Date(r.date + 'T12:00').toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' }); }
  // The releases as headings and lists. `mark` says something about each one in its heading.
  function listOf(list, mark){
    var el = document.createElement('div');
    el.className = 'ja2-releases';
    function add(tag, text){ var x = document.createElement(tag); x.textContent = text; if (tag !== 'ul') x.className = 'px-caps'; el.appendChild(x); return x; }
    list.forEach(function(r){
      add('h3', 'Version ' + r.version).appendChild(document.createElement('small')).textContent = date(r) + (mark ? mark(r) : '');
      [['New', r.new], ['Fixed', r.fixed]].forEach(function(p){
        if (!p[1] || !p[1].length) return;
        add('h4', p[0]);
        var ul = add('ul', '');
        p[1].forEach(function(t){ ul.appendChild(document.createElement('li')).textContent = t; });
      });
    });
    return el;
  }
  // A list that goes on below its edge fades out there: iOS shows no scroll bar.
  function fade(el){
    function look(){ el.classList.toggle('more', el.scrollHeight - el.scrollTop - el.clientHeight > 8); }
    el.addEventListener('scroll', look);
    window.addEventListener('resize', look);
    look();
  }
  // Tells sw.js that the next start may take the new version. Resolves to whether it has noted that.
  function want(){
    return new Promise(function(done){
      var c = new MessageChannel(), sw = navigator.serviceWorker && navigator.serviceWorker.controller;
      c.port1.onmessage = function(e){ done(!!e.data); };
      setTimeout(function(){ done(false); }, 5000);
      if (sw) sw.postMessage('ja2-update', [c.port2]); else done(false);
    });
  }

  // Before the start: go() starts this version. A restart that loads the quick save by itself asks nothing.
  function ask(go){
    var said = null;
    try { said = localStorage.getItem(LATER); } catch(e){}
    if (!news.length || resuming || said === String(news[0].version)) return go();
    var box = document.createElement('div');
    box.id = 'ld-new';
    box.appendChild(listOf(news));
    box.insertAdjacentHTML('beforeend', '<div class="ld-btns"><button type="button" class="ld-play px-key on" data-act="update">Update</button>' +
      '<button type="button" class="ld-play ld-older px-key" data-act="later">Not now</button></div>');
    function say(title, detail, err){ statusEl.classList.toggle('err', !!err); ldStatusEl.textContent = title; subEl.textContent = detail; }
    function button(act){ return box.querySelector('[data-act="' + act + '"]'); }
    statusEl.classList.remove('indet');
    statusEl.classList.add('ask');
    say('A new version is here', 'Your savegames stay as they are.');
    version.then(function(v){ if (v && box.isConnected && !button('update').disabled) subEl.textContent = 'You have version ' + v + '. Your savegames stay as they are.'; });
    subEl.after(box);
    fade(box.firstChild);
    button('update').addEventListener('click', function(){
      button('update').disabled = button('later').disabled = true;
      say('Updating…', '');
      want().then(function(ok){
        if (ok) return location.reload();
        button('update').disabled = button('later').disabled = false;
        say('The update did not work', 'Try again, or play the version you have.', true);
      });
    });
    button('later').addEventListener('click', function(){
      try { localStorage.setItem(LATER, String(news[0].version)); } catch(e){}
      box.remove();
      statusEl.classList.remove('ask', 'err');
      statusEl.classList.add('indet');
      say('Starting the game…', '');
      go();
    });
  }

  // On the options screen. An update from here waits for the next start: the page would be gone with the game.
  function dialog(){
    var d = document.createElement('div');
    d.id = 'ja2-new'; d.className = 'ja2-box px-big';
    d.innerHTML = '<div class="px-frame px-metal px-dark"><div class="box"><h2 class="px-caps">What\u2019s new</h2><div class="list"></div><p hidden></p>' +
      '<button type="button" class="px-key on" data-act="update" hidden></button><button type="button" class="px-key close" data-act="close">Close</button></div></div>';
    var note = d.querySelector('p'), update = d.querySelector('[data-act="update"]');
    function show(){
      update.hidden = !news.length || wanted;
      if (news.length) update.textContent = 'Update to version ' + news[0].version;
      note.hidden = !wanted;
      note.textContent = 'The next start brings version ' + (news.length && news[0].version) + ': Quit on the main menu and tap Play again, or close and reopen the app.';
    }
    show();
    all.then(function(list){
      var mine = list.length && list[0].version;
      var el = d.querySelector('.list');
      el.appendChild(listOf(news.concat(list), function(r){
        return news.indexOf(r) >= 0 ? ' \u00b7 not installed yet' : news.length && r.version === mine ? ' \u00b7 you have this one' : '';
      }));
      fade(el);
    });
    ['mousedown', 'mouseup', 'touchstart', 'touchend'].forEach(function(n){ d.addEventListener(n, function(e){ e.stopPropagation(); }); });
    d.addEventListener('click', function(e){
      var b = e.target.closest('button');
      if (e.target === d || b && b.dataset.act === 'close') return d.remove();
      if (!b) return;
      b.blur();                                        // Space/Enter belong to the game, not this button
      b.disabled = true;
      want().then(function(ok){
        b.disabled = false;
        wanted = ok;
        show();
        scaleSetting.update();                         // the button there
        if (!ok){ note.hidden = false; note.textContent = 'The update did not work. Try again.'; }
      });
    });
    document.body.appendChild(d);
  }

  return { ask: ask, dialog: dialog, version: version, waiting: function(){ return news.length > 0 && !wanted; } };
})();
