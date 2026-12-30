// SPDX-License-Identifier: GPL-3.0-or-later
// The look of the page's controls over the game: rusty metal, hard edges, pixel icons and the game's own letters,
// so they belong to the panel beside them. Everything is made here when the page starts, there are no picture files:
//   • the metal      brushed steel with rust and scratches, drawn once into a small tile
//   • the icons      drawn below as text, one character per pixel
//   • the letters    the game's bitmap fonts, read from the player's own game data and turned into web fonts.
//                    Nothing of the game is in this repository; without the data the system's font stands in.
// decisions/2026-12-30-pixel-look.md.
// window.__ja2Pixels: icon(name), fit(scale), px and key: how many CSS px a pixel and a button are. In CSS --px and
// --key, the class px-key for a button (px-off: one that points elsewhere), px-metal (px-dark) for any other surface,
// px-text for a few words, "ja2 small" and "ja2 text" as fonts.
(function(){
  var KEY = 27;                                  // the game's own bigger buttons are 27 px (inventory_buttons.sti)
  var TILE = 96;

  // --- Icons: # light, o half as light, + a third. A dark shadow falls to the right and down by itself. ------------
  var ICONS = {
    save: ['##############.', '##..######..###', '##..######..###', '##..######..###', '##..######..###', '##..........###', '###############', '###############', '##ooooooooooo##', '##o.........o##', '##o.ooooooo.o##', '##o.........o##', '##o.ooooooo.o##', '##o.........o##', '###############'],
    load: ['.##...######...', '.##.#########..', '.######...####.', '.#####......##.', '.######......##', '.######......##', '.............##', '##...........##', '##...........##', '###.........##.', '.###.......###.', '..####...####..', '...#########...', '.....#####.....'],
    restart: ['......##......', '......##......', '..##..##..##..', '.###..##..###.', '###...##...###', '##....##....##', '##....##....##', '##..........##', '##..........##', '###........###', '.###......###.', '..##########..', '....######....'],
    level: ['.......#.......', '.....#####.....', '...####.####...', '.####.....####.', '###....#....###', '#.....###.....#', '.....#####.....', '.......#.......', '.......#.......', '.....#####.....', '......###......', '.......#.......', '...............', 'ooooooooooooooo', '###############'],
    next: ['...###.....#....', '..#####....##...', '..#####....###..', '..#####.#######.', '..#####.########', '...###..#######.', '....#......###..', '..#####....##...', '.#######...#....', '#########.......', '#########.......', '#########.......', '#########.......'],
    burst: ['..#.....#.....#..', '.###...###...###.', '.###...###...###.', '.###...###...###.', '.###...###...###.', '.................', 'ooooo.ooooo.ooooo', 'ooooo.ooooo.ooooo', 'ooooo.ooooo.ooooo', 'ooooo.ooooo.ooooo', 'ooooo.ooooo.ooooo', 'ooooo.ooooo.ooooo', '.ooo...ooo...ooo.', 'ooooo.ooooo.ooooo'],
    enemy: ['........#........', '........#........', '.....#######.....', '...###..#..###...', '..##....#....##..', '..#...........#..', '.##....ooo....##.', '.#....ooooo....#.', '####..ooooo..####', '.#....ooooo....#.', '.##....ooo....##.', '..#...........#..', '..##....#....##..', '...###..#..###...', '.....#######.....', '........#........', '........#........'],
    solo: ['......#####......', '.+++..#####..+++.', '+++++.#####.+++++', '+++++.#####.+++++', '+++++..###..+++++', '.+++....#....+++.', '..+...#####...+..', '++++.#######.++++', '+++.#########.+++', '+++.#########.+++', '+++.#########.+++', '+++.#########.+++', '+++.#########.+++'],
    done: ['..............##', '.............###', '............####', '...........####.', '..........####..', '##.......####...', '###.....####....', '####...####.....', '.####.####......', '..#######.......', '...#####........', '....###.........', '.....#..........'],
    stand: ['....###....', '...#####...', '...#####...', '....###....', '..#######..', '.#########.', '.#########.', '.##.###.##.', '.##.###.##.', '.##.###.##.', '.##.###.##.', '....###....', '...##.##...', '...##.##...', '...##.##...', '...##.##...', '..###.###..'],
    crouch: ['.......###.....', '......#####....', '......#####....', '.......###.....', '....#####......', '...#######.....', '...##########..', '...####..#####.', '...#####.......', '...##########..', '...###########.', '..###.....###..', '..###.....##...', '.###......##...', '######....####.'],
    prone: ['.............###.', '............#####', '............#####', '.........##..###.', '.......########..', '..#############..', '###########..##..', '#####........####'],
    sneak: ['..............##.', '.............##..', '.....#####..##...', '...###...####....', '..##..oo.##.##...', '.##..oo.##oo.##..', '##...o.##ooo..##.', '.##...##ooo..##..', '..##.##.oo..##...', '...###....###....', '...##.#####......', '..##.............', '.##..............'],
    left: ['....#####....', '..####o..##..', '.#####o...##.', '.#####o...##.', '######o....##', '######o....##', '######o....##', '#############', '##.........##', '##.........##', '##.........##', '##.........##', '.##.......##.', '.###.....###.', '..#########..', '....#####....'],
    right: ['....#####....', '..##..o####..', '.##...o#####.', '.##...o#####.', '##....o######', '##....o######', '##....o######', '#############', '##.........##', '##.........##', '##.........##', '##.........##', '.##.......##.', '.###.....###.', '..#########..', '....#####....'],
    book: ['.######...######.', '########.########', '##....##.##....##', '##.oo..###..oo.##', '##......#......##', '##.ooo..#..ooo.##', '##......#......##', '##.ooo..#..ooo.##', '##......#......##', '##.ooo..#..ooo.##', '##......#......##', '#######.#.#######', '########.########', '......#####......'],
    door: ['########.........', '########...#.....', '##.........##....', '##.........###...', '##....#########..', '##....##########.', '##....###########', '##....##########.', '##....#########..', '##.........###...', '##.........##....', '########...#.....', '########.........'],
    north: ['.....#.....', '....###....', '...#####...', '..#######..', '.#########.', '###########', '....###....', '....###....', '....###....', '....###....', '....###....'],
    up: ['##....##.....#...', '##....##....###..', '########...#####.', '########..#######', '##....##....###..', '##....##....###..', '########....###..', '########....###..', '##....##....###..', '##....##....###..', '########....###..', '########.........', '##....##.........', '##....##.........'],
    down: ['##....##.........', '##....##.........', '########....###..', '########....###..', '##....##....###..', '##....##....###..', '########....###..', '########....###..', '##....##....###..', '##....##..#######', '########...#####.', '########....###..', '##....##.....#...', '##....##.........'],
    through: ['.....#####.....', '...#########...', '..####...####..', '.###.......###.', '.##....#....##.', '##.....##....##', '##.######....##', '##.#######...##', '##.######....##', '##.....##....##', '##.....#.....##', '##...........##', '##...........##'],
    in: ['.......###.......', '.......###.......', '.....#######.....', '......#####......', '.......###.......', '........#........', '...###########...', '..##....#....##..', '.##.....#.....##.', '#################', '##o###########o##', '#################', '..###.......###..', '..###.......###..'],
    out: ['........#........', '.......###.......', '......#####......', '.....#######.....', '.......###.......', '.......###.......', '.................', '...###########...', '..##....#....##..', '.##.....#.....##.', '#################', '##o###########o##', '#################', '..###.......###..', '..###.......###..'],
    wheel: ['....#######....', '..####...####..', '.###.......###.', '.##.........##.', '##...........##', '##....###....##', '###############', '###############', '##....###....##', '##.....#.....##', '##.....#.....##', '.##....#....##.', '.###...#...###.', '..####.#.####..', '....#######....'],
    raise: ['.....#.....', '....###....', '...#####...', '..#######..', '.#########.', '###########'],
    lower: ['###########', '.#########.', '..#######..', '...#####...', '....###....', '.....#.....'],
    mute: ['.....##.......', '....###.......', '#######.#...#.', '#######.##.##.', '#######..###..', '#######..###..', '#######.##.##.', '....###.#...#.', '.....##.......'],
    bulb: ['..#####..', '.##...##.', '##..o..##', '##.ooo.##', '##..o..##', '.##.o.##.', '..#####..', '..#####..', '.........', '..#####..', '...###...'],
    crate: ['#############', '#o.........o#', '#############', '##.#.....#.##', '##..#...#..##', '##...#.#...##', '##....#....##', '##...#.#...##', '##..#...#..##', '##.#.....#.##', '#############'],
    target: ['.....#.....', '.....#.....', '...#####...', '..##...##..', '..#.....#..', '###..#..###', '..#.....#..', '..##...##..', '...#####...', '.....#.....', '.....#.....'],
    aim: ['.....#.......#...', '.....#......###..', '...#####...#####.', '..##...##....#...', '..#.....#....#...', '###..#..###..#...', '..#.....#....#...', '..##...##....#...', '...#####...#####.', '.....#......###..', '.....#.......#...'],
    close: ['##.....##', '###...###', '.###.###.', '..#####..', '...###...', '..#####..', '.###.###.', '###...###', '##.....##']
  };
  var made = {};
  function runs(g, ch, d){                       // the pixels of one kind as a path, moved by d; a row of them is one piece
    var out = '';
    g.forEach(function(row, y){
      for (var x = 0; x < row.length; x++){
        if (ch ? row[x] !== ch : row[x] === '.') continue;
        var a = x;
        while (x + 1 < row.length && (ch ? row[x + 1] === ch : row[x + 1] !== '.')) x++;
        out += 'M' + (a + d) + ' ' + (y + d) + 'h' + (x + 1 - a) + 'v1h-' + (x + 1 - a) + 'z';
      }
    });
    return out;
  }
  function icon(name){
    if (made[name]) return made[name];
    var g = ICONS[name], w = Math.max.apply(0, g.map(function(r){ return r.length; })), h = g.length;
    var size = function(n){ return 'calc(' + n + '*var(--px))'; };
    return made[name] = '<svg class="px-icon" viewBox="0 0 ' + w + ' ' + h + '" style="width:' + size(w) + ';height:' + size(h) + '" shape-rendering="crispEdges" fill="currentColor" stroke="none" aria-hidden="true">' +
      '<path class="sh" d="' + runs(g, '', 1) + '"/><path d="' + runs(g, '#', 0) + '"/><path opacity=".62" d="' + runs(g, 'o', 0) + '"/><path opacity=".34" d="' + runs(g, '+', 0) + '"/></svg>';
  }

  // --- The metal ---------------------------------------------------------------------------------------------------
  // The same picture at every start: the random numbers are always the same ones.
  function random(seed){ return function(){ seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) / 0x7fffff; }; }
  // Soft noise that goes on at the tile's edges; cells, rows: how many patches side by side and one above the other.
  function noise(seed, cells, rows){
    var rnd = random(seed), v = [];
    rows = rows || cells;
    for (var i = 0; i < cells * rows; i++) v.push(rnd());
    return function(x, y){
      var gx = x * cells / TILE, gy = y * rows / TILE, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      var at = function(a, b){ return v[(b % rows) * cells + a % cells]; };
      return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
    };
  }
  function mix(a, b, k){ return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function ramp(x, from, to){ return Math.max(0, Math.min(1, (x - from) / (to - from))); }
  // look: low and high: the steel. from: where the rust begins, less is more of it; rim, rust, hot: its colours from
  // the thin edge to the thick. rough: the grain; relief: how much the rust stands up; bare: the scratches.
  function metal(look){
    var c = document.createElement('canvas'); c.width = c.height = TILE;
    var ctx = c.getContext('2d'), im = ctx.createImageData(TILE, TILE), rnd = random(look.seed), N = TILE * TILE, x, y, i;
    var big = noise(look.seed + 1, 7), mid = noise(look.seed + 2, 16), fine = noise(look.seed + 3, 36), brush = noise(look.seed + 4, 12, TILE);
    var grain = new Float32Array(N), rust = new Float32Array(N), washed = new Float32Array(N);
    for (i = 0; i < N; i++){
      x = i % TILE; y = i / TILE | 0; grain[i] = rnd();
      rust[i] = ramp(big(x, y) * .42 + mid(x, y) * .3 + fine(x, y) * .2 + grain[i] * .08, look.from, look.from + .2);
    }
    for (x = 0; x < TILE; x++){                                               // the rain washes some of it down
      var w = 0, keep = .86 + .1 * (x * 7919 % 13) / 13;
      for (y = 0; y < TILE * 2; y++){ i = y % TILE * TILE + x; washed[i] = w = Math.max(rust[i], w * keep); }
    }
    for (i = 0; i < N; i++){
      x = i % TILE; y = i / TILE | 0;
      var r = rust[i], p = mix(look.low, look.high, brush(x, y) * .5 + mid(x, y) * .25 + fine(x, y) * .25);
      p = mix(p, look.rim, Math.max(ramp(washed[i], .1, .7) * .55, ramp(r, .05, .3) * .9));
      p = mix(p, look.rust, ramp(r, .3, .75) * (.55 + grain[i] * .45));
      p = mix(p, look.hot, ramp(r, .7, 1) * (grain[i] > .55 ? .8 : .15));
      // Lit from the upper left, like the game's own metal; and a few pits
      var k = 1 + (rust[(y + 1) % TILE * TILE + (x + 1) % TILE] - r) * look.relief + (rnd() - .5) * look.rough;
      if (rnd() > .982) k *= .5;
      im.data[i * 4] = p[0] * k; im.data[i * 4 + 1] = p[1] * k; im.data[i * 4 + 2] = p[2] * k; im.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
    for (var s = 0; s < look.scratches; s++){
      var sx = rnd() * TILE | 0, sy = rnd() * TILE | 0, len = 5 + rnd() * 14 | 0, down = rnd() < .5 ? 1 : -1, slope = .15 + rnd() * .6;
      for (var q = 0; q < len; q++){
        var px = (sx + q) % TILE, py = (sy + Math.round(q * slope) * down + TILE * 2) % TILE;
        ctx.fillStyle = look.bare; ctx.fillRect(px, py, 1, 1);
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(px, (py + 1) % TILE, 1, 1);
      }
    }
    return 'url(' + c.toDataURL() + ')';
  }
  var METAL = { seed:57, from:.43, low:[41, 36, 32], high:[80, 70, 61], rim:[53, 29, 19], rust:[100, 50, 26], hot:[144, 74, 35], rough:.22, relief:.9, scratches:16, bare:'rgba(214,204,186,.2)' };
  var DARK  = { seed:71, from:.45, low:[24, 21, 19], high:[46, 40, 35], rim:[33, 19, 13], rust:[58, 30, 17], hot:[82, 42, 22], rough:.22, relief:.8, scratches:8, bare:'rgba(214,204,186,.12)' };
  var GOLD  = { seed:43, from:.46, low:[156, 110, 40], high:[218, 168, 72], rim:[168, 112, 42], rust:[186, 118, 44], hot:[204, 130, 52], rough:.2, relief:.5, scratches:10, bare:'rgba(255,240,190,.3)' };

  // A row of buttons: each shows another piece of the tile
  var pieces = '';
  for (var n = 2; n < 12; n++) pieces += '.px-key:nth-child(' + n + '){background-position:calc(' + -(n * 37 % TILE) + '*var(--px)) calc(' + -(n * 59 % TILE) + '*var(--px))}\n';
  function bevel(light, dark){
    return 'box-shadow:inset 0 0 0 var(--px) #0d0b06,inset calc(2*var(--px)) calc(2*var(--px)) 0 ' + light + ',inset calc(-2*var(--px)) calc(-2*var(--px)) 0 ' + dark + ';';
  }
  var css = [
    ':root{--px:1px;--key:' + KEY + 'px;--metal:' + metal(METAL) + ';--metal-dark:' + metal(DARK) + ';--metal-gold:' + metal(GOLD) + '}',
    '.px-key,.px-metal{box-sizing:border-box;border:0;border-radius:0;color:#e6dbb4;background:var(--metal) 0 0/calc(' + TILE + '*var(--px));image-rendering:pixelated;' + bevel('rgba(208,188,164,.42)', 'rgba(5,4,2,.6)') + '}',
    '.px-key{position:relative;display:flex;align-items:center;justify-content:center;gap:calc(5*var(--px));min-width:var(--key);height:var(--key);margin:0;padding:0;white-space:nowrap;',
    ' font:400 calc(12*var(--px))/calc(13*var(--px)) "ja2 small",system-ui,-apple-system,sans-serif;text-shadow:var(--px) var(--px) 0 #0d0b06;-webkit-font-smoothing:none;-webkit-text-size-adjust:100%;',
    ' cursor:pointer;pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}',
    '.px-key[hidden]{display:none}',
    pieces,
    '.px-text{font:400 calc(12*var(--px))/1.3 "ja2 text",system-ui,-apple-system,sans-serif;text-shadow:var(--px) var(--px) 0 #0d0b06;-webkit-font-smoothing:none}',
    '.px-metal.px-dark{background-image:var(--metal-dark)}',
    '.px-key.px-off{background-image:var(--metal-dark);color:#b3a67f}',
    '.px-key.on,.px-key.arm{background-image:var(--metal-gold);color:#1d1204;text-shadow:none;' + bevel('rgba(255,232,160,.7)', 'rgba(70,38,8,.6)') + '}',
    '.px-key:active:not(:disabled),.px-key.down{' + bevel('rgba(5,4,2,.7)', 'rgba(208,188,164,.28)') + '}',
    '.px-key:active:not(:disabled) .px-icon{transform:translate(var(--px),var(--px))}',
    // Off: under a hatch, as the game draws its own
    '.px-key:disabled{cursor:default}',
    '.px-key:disabled::after,.px-key.dim:not(.arm)::after{content:"";position:absolute;inset:var(--px);pointer-events:none;opacity:.8;background:conic-gradient(#0d0b06 25%,transparent 0 50%,#0d0b06 0 75%,transparent 0) 0 0/calc(2*var(--px)) calc(2*var(--px))}',
    '.px-icon{display:block;flex:none}',
    '.px-icon .sh{fill:#0d0b06;opacity:.85}',
    '.on>.px-icon .sh,.arm>.px-icon .sh{fill:#ffe9a8;opacity:.45}',
    // What a button is called, for a screen reader and the tests; on the screen it stands above the finger (controls.js)
    '.px-name{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}'
  ].join('\n');
  document.head.appendChild(Object.assign(document.createElement('style'), { id:'ja2-pixels', textContent:css }));

  // --- The size ----------------------------------------------------------------------------------------------------
  // One pixel of ours: as big as one of the game as shown (scale: CSS px per framebuffer px), rounded down to whole
  // pixels of the screen, or they would be uneven. Never less than 1 CSS px: on a phone the game is shown smaller than
  // that, and its own buttons are hard to hit there. At most 2, for the margin beside the map (RAIL_W, page/layout.js).
  function fit(scale){
    var dpr = window.devicePixelRatio || 1, p = Math.max(Math.ceil(dpr - .01), Math.floor(Math.min(2, scale || 1) * dpr + .01)) / dpr;
    if (window.__ja2Booted) fonts();
    if (p === api.px) return;
    api.px = p; api.key = KEY * p;
    document.documentElement.style.setProperty('--px', p + 'px');
    document.documentElement.style.setProperty('--key', KEY * p + 'px');
  }

  // --- The game's letters ------------------------------------------------------------------------------------------
  // Fonts.slf holds a picture for each letter; which is which is in the engine's translation tables. Each row of lit
  // pixels becomes a rectangle in a TrueType font, 12 pixels to the em: at 12 times --px it is sharp.
  var UNIT = 100, EM = 12;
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
  function Bytes(){ this.a = []; }
  Bytes.prototype.u8 = function(){ for (var i = 0; i < arguments.length; i++) this.a.push(arguments[i] & 255); return this; };
  Bytes.prototype.u16 = function(){ for (var i = 0; i < arguments.length; i++) this.a.push(arguments[i] >> 8 & 255, arguments[i] & 255); return this; };
  Bytes.prototype.u32 = function(){ for (var i = 0; i < arguments.length; i++){ var x = arguments[i]; this.a.push(x >>> 24 & 255, x >>> 16 & 255, x >>> 8 & 255, x & 255); } return this; };
  Bytes.prototype.add = function(o){ for (var i = 0; i < o.a.length; i++) this.a.push(o.a[i]); return this; };
  Bytes.prototype.pad = function(){ while (this.a.length % 4) this.a.push(0); return this; };
  function sum(a){ var s = 0; for (var i = 0; i < a.length; i += 4) s = (s + ((a[i] << 24 | a[i + 1] << 16 | a[i + 2] << 8 | a[i + 3]) >>> 0)) >>> 0; return s; }
  function trueType(list, map){
    var base = 0, first = 99, top = 0, low = 0, widest = 0, most = 1;
    list[map.H].lit.forEach(function(r){ base = Math.max(base, r.y + 1); first = Math.min(first, r.y); });          // the line the letters stand on
    var glyf = new Bytes(), loca = new Bytes(), hmtx = new Bytes();
    [{ w:5, lit:[] }].concat(list).forEach(function(g){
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
    var N = list.length + 1, up = (base - first + 3) * UNIT, down = -3 * UNIT, wide = widest * UNIT, over = Math.max(top * UNIT, up), under = Math.min(low * UNIT, down);
    var chars = Object.keys(map).filter(function(c){ return map[c] < list.length; }).map(function(c){ return [c.codePointAt(0), map[c] + 1]; }).sort(function(a, b){ return a[0] - b[0]; });
    if (!chars.some(function(c){ return c[0] === 32; })) chars.unshift([32, 0]);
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
      head:new Bytes().u32(0x10000, 0x10000, 0, 0x5F0F3CF5).u16(0, EM * UNIT).u32(0, 0, 0, 0).u16(0, under, wide, over, 0, 8, 2, 1, 0),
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
  var tried = false;
  function fonts(){
    if (tried || !window.FontFace || !window.FS) return;
    tried = true;
    try {
      var file = find('/game/gamedata/data', 'fonts.slf') || find('/owndata/data', 'fonts.slf') || find('/owndata/Data', 'fonts.slf');
      var b = FS.readFile(file), map = table();
      [['ja2 small', 'font10arialbold'], ['ja2 text', 'font14arial']].forEach(function(f){
        var face = new FontFace(f[0], trueType(letters(b, f[1]), map));
        face.load().then(function(){ document.fonts.add(face); window.dispatchEvent(new Event('ja2fonts')); }, function(e){ console.warn('[pixels]', f[1], e); });
      });
    } catch(e){ console.warn('[pixels] the game\'s fonts could not be read, the system\'s stand in', e); }
  }

  var api = window.__ja2Pixels = { px:1, key:KEY, icon:icon, icons:Object.keys(ICONS), fit:fit };
  fit(1);
})();
