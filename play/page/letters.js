// SPDX-License-Identifier: GPL-3.0-or-later
// The letters in pixels, as web fonts. All are made here when the page starts, there are no font files:
//   • ours           drawn below as text, one character per pixel: "ja2 caps", capitals two pixels wide for headings
//                    and buttons (small letters show as capitals), and "ja2 plain", thin and with small letters, for
//                    short lines. They are there before the game is: on the start page and the loading screen.
//   • the game's     "ja2 small" and "ja2 text", from the player's own game data, once the engine has it. Nothing of
//                    the game is in this repository; without the data ours stand in.
// Every font is 12 pixels to the em: at 12 times --px (pixels.js) one of its pixels is one of ours, and sharp.
// In the page: class px-caps or px-plain for ordinary text. px-gold with the same text in data-text: a word out of
// brushed metal, twice as fine, so that a stroke has room for a light and a dark edge.
// decisions/2026-12-30-pixel-look.md.
(function(){
  // Nine rows from the top of a capital to the line it stands on. Strokes are two pixels wide.
  var CAPS = {
    A:'.#####. ##...## ##...## ##...## ####### ##...## ##...## ##...## ##...##',
    B:'######. ##...## ##...## ##...## ######. ##...## ##...## ##...## ######.',
    C:'.#####. ##...## ##..... ##..... ##..... ##..... ##..... ##...## .#####.',
    D:'######. ##...## ##...## ##...## ##...## ##...## ##...## ##...## ######.',
    E:'###### ##.... ##.... ##.... #####. ##.... ##.... ##.... ######',
    F:'###### ##.... ##.... ##.... #####. ##.... ##.... ##.... ##....',
    G:'.#####. ##...## ##..... ##..... ##.#### ##...## ##...## ##...## .#####.',
    H:'##...## ##...## ##...## ##...## ####### ##...## ##...## ##...## ##...##',
    I:'## ## ## ## ## ## ## ## ##',
    J:'....## ....## ....## ....## ....## ....## ##..## ##..## .####.',
    K:'##...## ##..##. ##.##.. ####... ###.... ####... ##.##.. ##..##. ##...##',
    L:'##.... ##.... ##.... ##.... ##.... ##.... ##.... ##.... ######',
    M:'##.....## ###...### ####.#### ######### ##.###.## ##..#..## ##.....## ##.....## ##.....##',
    N:'##....## ###...## ####..## ##.##.## ##.##.## ##..#### ##...### ##....## ##....##',
    O:'.#####. ##...## ##...## ##...## ##...## ##...## ##...## ##...## .#####.',
    P:'######. ##...## ##...## ##...## ######. ##..... ##..... ##..... ##.....',
    Q:'.#####. ##...## ##...## ##...## ##...## ##...## ##.#.## ##..### .######',
    R:'######. ##...## ##...## ##...## ######. ##.##.. ##..##. ##...## ##...##',
    S:'.#####. ##...## ##..... ##..... .#####. .....## .....## ##...## .#####.',
    T:'######## ...##... ...##... ...##... ...##... ...##... ...##... ...##... ...##...',
    U:'##...## ##...## ##...## ##...## ##...## ##...## ##...## ##...## .#####.',
    V:'##....## ##....## ##....## ##....## ##....## .##..##. .##..##. ..####.. ...##...',
    W:'##.....## ##.....## ##.....## ##..#..## ##.###.## ######### ####.#### ###...### ##.....##',
    X:'##....## ##....## .##..##. ..####.. ...##... ..####.. .##..##. ##....## ##....##',
    Y:'##....## ##....## .##..##. .##..##. ..####.. ...##... ...##... ...##... ...##...',
    Z:'####### .....## ....##. ....##. ...##.. ..##... .##.... ##..... #######',
    0:'.#####. ##...## ##...## ##...## ##...## ##...## ##...## ##...## .#####.',
    1:'..## .### #### ..## ..## ..## ..## ..## ..##',
    2:'.#####. ##...## .....## .....## ....##. ...##.. ..##... .##.... #######',
    3:'.#####. ##...## .....## .....## ..####. .....## .....## ##...## .#####.',
    4:'....### ...#### ..##.## .##..## ##...## ####### .....## .....## .....##',
    5:'####### ##..... ##..... ######. .....## .....## .....## ##...## .#####.',
    6:'.#####. ##...## ##..... ##..... ######. ##...## ##...## ##...## .#####.',
    7:'####### .....## .....## ....##. ....##. ...##.. ...##.. ..##... ..##...',
    8:'.#####. ##...## ##...## ##...## .#####. ##...## ##...## ##...## .#####.',
    9:'.#####. ##...## ##...## ##...## .###### .....## .....## ##...## .#####.',
    '.':'.. .. .. .. .. .. .. ## ##', ',':'.. .. .. .. .. .. ## ## #.', ':':'.. .. ## ## .. .. .. ## ##', ';':'.. .. ## ## .. .. ## ## #.',
    '!':'## ## ## ## ## ## .. ## ##', '?':'.#####. ##...## .....## ....##. ...##.. ...##.. ....... ...##.. ...##..',
    "'":'## ## #.', '\u2019':'## ## #.', '"':'##.## ##.## #..#.', '-':'..... ..... ..... ..... #####', '\u2013':'...... ...... ...... ...... ######',
    '\u2026':'........ ........ ........ ........ ........ ........ ........ ##.##.## ##.##.##', '\u00b7':'.. .. .. ## ##',
    '+':'...... ...... ..##.. ..##.. ###### ..##.. ..##..', '=':'...... ...... ...... ###### ...... ######', '\u00d7':'....... ....... ##...## .##.##. ..###.. ...#... ..###.. .##.##. ##...##',
    '(':'..## .##. ##.. ##.. ##.. ##.. ##.. .##. ..##', ')':'##.. .##. ..## ..## ..## ..## ..## .##. ##..', '/':'....## ....## ...##. ...##. ..##.. .##... .##... ##.... ##....',
    '%':'##...## ##...## ....##. ....##. ...##.. ..##... ..##... ##...## ##...##', '$':'...##.. .#####. ##.##.. ##.##.. .#####. ..##.## ..##.## .#####. ..##...',
    '&':'..###... .##.##.. .##.##.. ..###... .###.... ##.##.## ##..###. ##...##. .####.##',
    '\u2665':'.##...##. ####.#### ######### ######### ######### .#######. ..#####.. ...###... ....#....'
  };
  // Seven rows to the line, small letters five of them, and two rows below it. Strokes are one pixel wide.
  var PLAIN = {
    A:'.###. #...# #...# ##### #...# #...# #...#', B:'####. #...# #...# ####. #...# #...# ####.', C:'.###. #...# #.... #.... #.... #...# .###.',
    D:'####. #...# #...# #...# #...# #...# ####.', E:'##### #.... #.... ####. #.... #.... #####', F:'##### #.... #.... ####. #.... #.... #....',
    G:'.###. #...# #.... #.### #...# #...# .####', H:'#...# #...# #...# ##### #...# #...# #...#', I:'### .#. .#. .#. .#. .#. ###',
    J:'...# ...# ...# ...# ...# #..# .##.', K:'#...# #..#. #.#.. ##... #.#.. #..#. #...#', L:'#... #... #... #... #... #... ####',
    M:'#...# ##.## #.#.# #.#.# #...# #...# #...#', N:'#...# ##..# ##..# #.#.# #..## #..## #...#', O:'.###. #...# #...# #...# #...# #...# .###.',
    P:'####. #...# #...# ####. #.... #.... #....', Q:'.###. #...# #...# #...# #.#.# #..#. .##.#', R:'####. #...# #...# ####. #.#.. #..#. #...#',
    S:'.#### #.... #.... .###. ....# ....# ####.', T:'##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..', U:'#...# #...# #...# #...# #...# #...# .###.',
    V:'#...# #...# #...# #...# .#.#. .#.#. ..#..', W:'#...# #...# #...# #.#.# #.#.# ##.## #...#', X:'#...# #...# .#.#. ..#.. .#.#. #...# #...#',
    Y:'#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..', Z:'##### ....# ...#. ..#.. .#... #.... #####',
    a:'.... .... .##. ...# .### #..# .###', b:'#... #... ###. #..# #..# #..# ###.', c:'.... .... .### #... #... #... .###', d:'...# ...# .### #..# #..# #..# .###',
    e:'.... .... .##. #..# #### #... .###', f:'..# .#. ### .#. .#. .#. .#.', g:'.... .... .### #..# #..# #..# .### ...# .##.', h:'#... #... ###. #..# #..# #..# #..#',
    i:'# . # # # # #', j:'.# .. .# .# .# .# .# .# #.', k:'#... #... #..# #.#. ##.. #.#. #..#', l:'#. #. #. #. #. #. .#', m:'..... ..... ##.#. #.#.# #.#.# #.#.# #.#.#',
    n:'.... .... ###. #..# #..# #..# #..#', o:'.... .... .##. #..# #..# #..# .##.', p:'.... .... ###. #..# #..# #..# ###. #... #...', q:'.... .... .### #..# #..# #..# .### ...# ...#',
    r:'... ... #.# ##. #.. #.. #..', s:'.... .... .### #... .##. ...# ###.', t:'.#. .#. ### .#. .#. .#. ..#', u:'.... .... #..# #..# #..# #..# .###',
    v:'..... ..... #...# #...# .#.#. .#.#. ..#..', w:'..... ..... #...# #.#.# #.#.# #.#.# .#.#.', x:'..... ..... #...# .#.#. ..#.. .#.#. #...#',
    y:'.... .... #..# #..# #..# #..# .### ...# .##.', z:'.... .... #### ...# .##. #... ####',
    0:'.##. #..# #..# #..# #..# #..# .##.', 1:'.#.. ##.. .#.. .#.. .#.. .#.. ###.', 2:'.##. #..# ...# ..#. .#.. #... ####', 3:'###. ...# ...# .##. ...# ...# ###.',
    4:'..#. .##. #.#. #.#. #### ..#. ..#.', 5:'#### #... ###. ...# ...# #..# .##.', 6:'.##. #... #... ###. #..# #..# .##.', 7:'#### ...# ...# ..#. ..#. .#.. .#..',
    8:'.##. #..# #..# .##. #..# #..# .##.', 9:'.##. #..# #..# .### ...# ...# .##.',
    '.':'. . . . . . #', ',':'.. .. .. .. .. .. .# #.', ':':'. . # . . . #', ';':'.. .. .# .. .. .. .# #.', '!':'# # # # # . #', '?':'.##. #..# ...# ..#. .#.. .... .#..',
    "'":'# #', '\u2019':'.# .# #.', '\u2018':'.# #. #.', '"':'#.# #.#', '\u201c':'.#..# #..#. #..#.', '\u201d':'.#..# .#..# #..#.', '-':'... ... ... ###', '\u2013':'.... .... .... ####', '\u2014':'...... ...... ...... ######',
    '\u2026':'..... ..... ..... ..... ..... ..... #.#.#', '\u00b7':'. . . #', '\u2022':'... ... ### ### ###', '+':'..... ..#.. ..#.. ##### ..#.. ..#..', '=':'.... .... #### .... ####',
    '\u00d7':'..... ..... #...# .#.#. ..#.. .#.#. #...#', '(':'.# #. #. #. #. #. .#', ')':'#. .# .# .# .# .# #.', '[':'## #. #. #. #. #. ##', ']':'## .# .# .# .# .# ##',
    '/':'..# ..# .#. .#. .#. #.. #..', '\\':'#.. #.. .#. .#. .#. ..# ..#', '%':'##..# ##..# ...#. ..#.. .#... #..## #..##', '&':'.##.. #..#. #..#. .##.. #.#.# #..#. .##.#',
    '#':'.#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.', '$':'..#.. .#### #.#.. .###. ..#.# ####. ..#..', '*':'..... ..#.. #.#.# .###. #.#.# ..#..', '_':'..... ..... ..... ..... ..... ..... ..... #####',
    '<':'... ..# .#. #.. .#. ..#', '>':'... #.. .#. ..# .#. #..', '|':'# # # # # # # #', '~':'..... ..... ..... .##.# #.##.', '@':'.###. #...# #.### #.#.# #.### #.... .###.',
    '\u2192':'..... ..#.. ...#. ##### ...#. ..#..', '\u21bb':'.###.# #...## #..### #..... #..... #....# .####.'
  };

  // --- Ours ----------------------------------------------------------------------------------------------------------
  // The letters of one alphabet for trueType(). fine: every pixel becomes four; take(x, y, lit): which of them to draw.
  function drawn(abc, fine, take){
    var map = {}, list = Object.keys(abc).map(function(ch, i){
      var g = abc[ch].split(' '), lit = [], w = g[0].length;
      map[ch] = i;
      if (fine) g = g.reduce(function(out, r){ r = r.replace(/./g, '$&$&'); return out.concat(r, r); }, []);
      var on = function(x, y){ return !!g[y] && g[y][x] === '#'; };
      g.forEach(function(row, y){
        for (var x = 0; x < row.length; x++){
          if (!on(x, y) || take && !take(x, y, on)) continue;
          var a = x;
          while (on(x + 1, y) && (!take || take(x + 1, y, on))) x++;
          lit.push({ y:y, a:a, b:x + 1 });
        }
      });
      return { w:(w + 1) * (fine ? 2 : 1), lit:lit };
    });
    if (!abc.a) 'abcdefghijklmnopqrstuvwxyz'.split('').forEach(function(ch){ map[ch] = map[ch.toUpperCase()]; });
    return { list:list, map:map };
  }
  function ours(){
    if (!window.FontFace) return;
    var low = function(x, y, on){ return !(on(x + 1, y) && on(x, y + 1)); }, high = function(x, y, on){ return !(on(x - 1, y) && on(x, y - 1)); };
    [['ja2 caps', CAPS, 9, 6], ['ja2 plain', PLAIN, 7, 4], ['ja2 caps low', CAPS, 9, 6, low], ['ja2 caps high', CAPS, 9, 6, high]].forEach(function(f){   // lit from the upper left, like the metal
      try {
        var k = f[4] ? 2 : 1, d = drawn(f[1], k > 1, f[4]);
        document.fonts.add(new FontFace(f[0], trueType(d.list, d.map, k, 0, f[2] * k, f[3])));
      } catch(e){ console.warn('[letters]', f[0], e); }
    });
  }

  // --- TrueType --------------------------------------------------------------------------------------------------------
  // Each row of lit pixels becomes a rectangle. list: the letters, { w, lit:[{ y, a, b }] }; map: which character is
  // which of them; k: how many of their pixels are one of ours; first, base: the rows where a capital begins and ends;
  // space: how wide a space is.
  var UNIT = 100, EM = 12;
  function Bytes(){ this.a = []; }
  Bytes.prototype.u8 = function(){ for (var i = 0; i < arguments.length; i++) this.a.push(arguments[i] & 255); return this; };
  Bytes.prototype.u16 = function(){ for (var i = 0; i < arguments.length; i++) this.a.push(arguments[i] >> 8 & 255, arguments[i] & 255); return this; };
  Bytes.prototype.u32 = function(){ for (var i = 0; i < arguments.length; i++){ var x = arguments[i]; this.a.push(x >>> 24 & 255, x >>> 16 & 255, x >>> 8 & 255, x & 255); } return this; };
  Bytes.prototype.add = function(o){ for (var i = 0; i < o.a.length; i++) this.a.push(o.a[i]); return this; };
  Bytes.prototype.pad = function(){ while (this.a.length % 4) this.a.push(0); return this; };
  function sum(a){ var s = 0; for (var i = 0; i < a.length; i += 4) s = (s + ((a[i] << 24 | a[i + 1] << 16 | a[i + 2] << 8 | a[i + 3]) >>> 0)) >>> 0; return s; }
  function trueType(list, map, k, first, base, space){
    var top = 0, low = 0, widest = 0, most = 1;
    var glyf = new Bytes(), loca = new Bytes(), hmtx = new Bytes();
    [{ w:space * k, lit:[] }].concat(list).forEach(function(g){
      var r = g.lit.map(function(q){ return [q.a, base - q.y - 1, q.b, base - q.y]; }), left = 0;
      loca.u32(glyf.a.length); widest = Math.max(widest, g.w);
      if (r.length){
        var min = function(i){ return Math.min.apply(0, r.map(function(q){ return q[i]; })); }, max = function(i){ return Math.max.apply(0, r.map(function(q){ return q[i]; })); };
        left = min(0); top = Math.max(top, max(3)); low = Math.min(low, min(1)); most = Math.max(most, r.length);
        glyf.u16(r.length, left * UNIT, min(1) * UNIT, max(2) * UNIT, max(3) * UNIT);
        r.forEach(function(q, i){ glyf.u16(i * 4 + 3); });
        glyf.u16(0);
        r.forEach(function(){ glyf.u8(1, 1, 1, 1); });
        [[0, 0, 2, 2], [1, 3, 3, 1]].forEach(function(corner){
          var at = 0;
          r.forEach(function(q){ corner.forEach(function(c){ glyf.u16((q[c] - at) * UNIT); at = q[c]; }); });
        });
        glyf.pad();
      }
      hmtx.u16(g.w * UNIT, left * UNIT);
    });
    loca.u32(glyf.a.length);
    // As much room above a capital as below the line: so the words stand in the middle of a button
    var N = list.length + 1, up = (base - first + 3 * k) * UNIT, down = -3 * k * UNIT, wide = widest * UNIT, over = Math.max(top * UNIT, up), under = Math.min(low * UNIT, down);
    var chars = Object.keys(map).filter(function(c){ return map[c] < list.length; }).map(function(c){ return [c.codePointAt(0), map[c] + 1]; });
    [160, 32].forEach(function(c){ if (!chars.some(function(x){ return x[0] === c; })) chars.push([c, 0]); });
    chars.sort(function(a, b){ return a[0] - b[0]; });
    var cmap = new Bytes().u16(0, 1, 3, 10).u32(12).u16(12, 0).u32(16 + chars.length * 12, 0, chars.length);
    chars.forEach(function(c){ cmap.u32(c[0], c[0], c[1]); });
    var name = new Bytes().u16(0, 4, 54), text = new Bytes();
    [[1, 'JA2'], [2, 'Regular'], [4, 'JA2'], [6, 'JA2']].forEach(function(e){
      name.u16(3, 1, 0x409, e[0], e[1].length * 2, text.a.length);
      for (var i = 0; i < e[1].length; i++) text.u16(e[1].charCodeAt(i));
    });
    var os2 = new Bytes().u16(4, wide >> 1, 400, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0).u8(0, 0, 0, 0, 0, 0, 0, 0, 0, 0).u32(0, 0, 0, 0, 0x4A413220)
      .u16(64 | 128, 32, 255, up, down, 0, over, -under).u32(0, 0).u16(base * UNIT, base * UNIT, 0, 32, 1);
    var parts = {
      'OS/2':os2, cmap:cmap, glyf:glyf, loca:loca, hmtx:hmtx, name:name.add(text),
      head:new Bytes().u32(0x10000, 0x10000, 0, 0x5F0F3CF5).u16(0, EM * k * UNIT).u32(0, 0, 0, 0).u16(0, under, wide, over, 0, 8, 2, 1, 0),
      hhea:new Bytes().u32(0x10000).u16(up, down, 0, wide, 0, 0, wide, 1, 0, 0, 0, 0, 0, 0, 0, N),
      maxp:new Bytes().u32(0x10000).u16(N, most * 4, most, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0),
      post:new Bytes().u32(0x30000, 0).u16(0, 0).u32(0, 0, 0, 0, 0)
    };
    var tags = Object.keys(parts).sort(), at = 12 + tags.length * 16, out = new Bytes().u32(0x10000).u16(tags.length, 128, 3, tags.length * 16 - 128), body = new Bytes(), head = 0;
    tags.forEach(function(t){
      var len = parts[t].a.length, a = parts[t].pad();
      if (t === 'head') head = at;
      out.u8(t.charCodeAt(0), t.charCodeAt(1), t.charCodeAt(2), t.charCodeAt(3)).u32(sum(a.a), at, len);
      at += a.a.length; body.add(a);
    });
    out.add(body);
    new Bytes().u32((0xB1B0AFBA - sum(out.a)) >>> 0).a.forEach(function(x, i){ out.a[head + 8 + i] = x; });
    return new Uint8Array(out.a);
  }

  // --- The game's ----------------------------------------------------------------------------------------------------
  // Fonts.slf holds a picture for each letter; which is which is in the engine's translation tables.
  function find(dir, name){
    try { return FS.readdir(dir).filter(function(n){ return n.toLowerCase() === name; }).map(function(n){ return dir + '/' + n; })[0]; } catch(e){ return null; }
  }
  function table(){
    var RES = { FRENCH:'fr', RUSSIAN:'rus', RUSSIAN_GOLD:'rus-gold', SIMPLIFIED_CHINESE:'chs' }, res = '';   // DefaultContentManager::loadTranslationTable
    try { res = JSON.parse(FS.readFile('/userdata/.ja2/ja2.json', { encoding:'utf8' })).resversion; } catch(e){}
    return JSON.parse(FS.readFile(TABLES + (RES[res] || 'eng') + '.json', { encoding:'utf8' }).replace(/^\s*\/\/.*$/gm, ''));
  }
  var TABLES = '/game/externalized/translation_tables/translation-table-';
  // The letters of one font: how wide, and which pixels are lit. SLF: a list of 280 bytes per file at the end; STI:
  // 64 bytes, a palette, 16 bytes per picture, then rows of runs (bit 7: that many empty pixels). Pixel 1 is the shadow.
  function letters(b, name){
    var v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getInt32(512, true), base = -1, out = [];
    for (var i = 0; i < n && base < 0; i++){
      var o = b.length - (n - i) * 280, s = '';
      for (var k = 0; k < 256 && b[o + k]; k++) s += String.fromCharCode(b[o + k]);
      if (s.toLowerCase() === name + '.sti') base = v.getUint32(o + 256, true);
    }
    if (base < 0) throw new Error(name + ' is not in Fonts.slf');
    var count = v.getUint16(base + 28, true), list = base + 64 + 768, data = list + count * 16;
    for (i = 0; i < count; i++){
      var e = list + i * 16, p = data + v.getUint32(e, true), ox = v.getInt16(e + 8, true), oy = v.getInt16(e + 10, true), h = v.getUint16(e + 12, true), w = v.getUint16(e + 14, true), lit = [];
      for (var y = 0; y < h; y++){
        var x = 0, c, from = -1;
        while ((c = b[p++])){
          if (c & 0x80){ x += c & 0x7f; continue; }
          while (c--){
            var last = lit[lit.length - 1];
            if (b[p++] > 1){ if (last && last.y === y + oy && last.b === x + ox) last.b++; else lit.push({ y:y + oy, a:x + ox, b:x + ox + 1 }); }
            x++;
          }
        }
      }
      out.push({ w:w + ox, lit:lit });
    }
    return out;
  }
  var tried = false;
  function game(){
    if (tried || !window.FontFace || !window.FS) return;
    tried = true;
    try {
      var file = find('/game/gamedata/data', 'fonts.slf') || find('/owndata/data', 'fonts.slf') || find('/owndata/Data', 'fonts.slf');
      var b = FS.readFile(file), map = table();
      [['ja2 small', 'font10arialbold'], ['ja2 text', 'font14arial']].forEach(function(f){
        var list = letters(b, f[1]), capital = list[map.H].lit;
        var face = new FontFace(f[0], trueType(list, map, 1, capital[0].y, capital[capital.length - 1].y + 1, 5));
        face.load().then(function(){ document.fonts.add(face); window.dispatchEvent(new Event('ja2fonts')); }, function(e){ console.warn('[letters]', f[1], e); });
      });
    } catch(e){ console.warn('[letters] the game\'s fonts could not be read, ours stand in', e); }
  }

  var css = [
    '.px-caps{font:400 calc(12*var(--px))/calc(15*var(--px)) "ja2 caps",system-ui,-apple-system,sans-serif;-webkit-font-smoothing:none}',
    '.px-plain{font:400 calc(12*var(--px))/calc(13*var(--px)) "ja2 plain",system-ui,-apple-system,sans-serif;-webkit-font-smoothing:none}',
    '.px-gold{position:relative;display:inline-block;font:400 calc(24*var(--px))/calc(28*var(--px)) "ja2 caps",system-ui,sans-serif;-webkit-font-smoothing:none;',
    ' color:transparent;background:var(--metal-gold) 0 0/calc(96*var(--px)) #c9a54a;image-rendering:pixelated;-webkit-background-clip:text;background-clip:text;filter:drop-shadow(var(--px) var(--px) 0 #0d0b06)}',
    '.px-gold::before,.px-gold::after{position:absolute;left:0;top:0;white-space:nowrap;content:attr(data-text);content:attr(data-text) / ""}',
    '.px-gold::before{font-family:"ja2 caps low";color:rgba(42,20,5,.7)}',
    '.px-gold::after{font-family:"ja2 caps high";color:rgba(255,240,184,.75)}',
    '.px-gold.red{background:none;color:#b3301f}',
    '.px-gold.red::after{color:rgba(255,143,116,.75)}'
  ].join('\n');
  document.head.appendChild(Object.assign(document.createElement('style'), { id:'ja2-letters', textContent:css }));
  ours();
  window.__ja2Letters = { game:game };
})();
