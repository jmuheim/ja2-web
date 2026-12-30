// SPDX-License-Identifier: GPL-3.0-or-later
// The look of the page's controls over the game: rusty metal, hard edges, pixel icons and the game's own letters,
// so they belong to the panel beside them; and that of the screens before, around and over it. Everything is made here
// when the page starts, there are no picture files:
//   • the metal      brushed steel with rust and scratches, drawn once into a small tile
//   • the icons      drawn below as text, one character per pixel
// The letters are in letters.js. decisions/2026-12-30-pixel-look.md.
// window.__ja2Pixels: icon(name), fit(scale), px and key: how many CSS px a pixel and a button are. In CSS --px and
// --key, the class px-key for a button (px-off: one that points elsewhere), px-metal (px-dark) for any other surface,
// px-frame for a frame of it with a screw in each corner around one dark box, px-check for a checkbox, px-text for a
// few words. px-big: everything in it half as big again, for screens that are read, not played on.
// In a page without the game: data-icon on an element puts that icon into it.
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
    sight: ['..........#..........', '..........#..........', '........#####........', '......#########......', '.....###..#..###.....', '....###...#...###....', '...###.........###...', '...##...........##...', '..##.............##..', '..##.....###.....##..', '######...###...######', '..##.....###.....##..', '..##.............##..', '...##...........##...', '...###.........###...', '....###...#...###....', '.....###..#..###.....', '......#########......', '........#####........', '..........#..........', '..........#..........'],
    keyboard: ['###################', '#.................#', '#.##.##.##.##.##..#', '#.##.##.##.##.##..#', '#.................#', '#..##.##.##.##.##.#', '#..##.##.##.##.##.#', '#.................#', '#.##.#########.##.#', '#.##.#########.##.#', '#.................#', '###################'],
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
    ':root{--px:1px;--big:1px;--key:' + KEY + 'px;--metal:' + metal(METAL) + ';--metal-dark:' + metal(DARK) + ';--metal-gold:' + metal(GOLD) + ';',
    // Behind whole screens: the metal at a quarter, on black. A background of its own, not on an element with pictures
    // in it unless they are set to image-rendering:auto.
    ' --rust:linear-gradient(rgba(11,10,8,.75) 0 0),var(--metal) 0 0/' + 2 * TILE + 'px #0b0a08}',
    '.px-key,.px-metal{box-sizing:border-box;border:0;border-radius:0;color:#e6dbb4;background:var(--metal) 0 0/calc(' + TILE + '*var(--px));image-rendering:pixelated;' + bevel('rgba(208,188,164,.42)', 'rgba(5,4,2,.6)') + '}',
    '.px-key{position:relative;display:flex;align-items:center;justify-content:center;gap:calc(5*var(--px));min-width:var(--key);height:var(--key);margin:0;padding:0;white-space:nowrap;',
    ' font:400 calc(12*var(--px))/calc(13*var(--px)) "ja2 small","ja2 caps",system-ui,-apple-system,sans-serif;text-shadow:var(--px) var(--px) 0 #0d0b06;-webkit-font-smoothing:none;-webkit-text-size-adjust:100%;',
    ' cursor:pointer;pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}',
    '.px-key[hidden]{display:none}',
    pieces,
    '.px-text{font:400 calc(12*var(--px))/1.3 "ja2 text","ja2 plain",system-ui,-apple-system,sans-serif;text-shadow:var(--px) var(--px) 0 #0d0b06;-webkit-font-smoothing:none}',
    '.px-metal.px-dark{background-image:var(--metal-dark)}',
    '.px-big{--px:var(--big);--key:calc(' + KEY + '*var(--big))}',
    // A frame: its only child is the box in it. The screws are two pixels wide, lit from the upper left.
    '.px-frame{position:relative;padding:calc(8*var(--px));background-color:#4a3c30}',
    '.px-frame::before{content:"";position:absolute;inset:calc(3*var(--px));pointer-events:none;opacity:.55;--t:linear-gradient(#cdbfa2,#cdbfa2);',
    ' background:var(--t) 0 0,var(--t) 100% 0,var(--t) 0 100%,var(--t) 100% 100%;background-size:calc(2*var(--px)) calc(2*var(--px));background-repeat:no-repeat}',
    '.px-frame>*{background-color:#14110d;box-shadow:0 0 0 var(--px) #0d0b06}',
    '.px-check{-webkit-appearance:none;appearance:none;flex:none;width:calc(13*var(--px));height:calc(13*var(--px));margin:0;border-radius:0;cursor:pointer;background:#0d0b06;',
    ' box-shadow:inset 0 0 0 var(--px) #8d8069,inset calc(2*var(--px)) calc(2*var(--px)) 0 #050402}',
    '.px-check:checked{background:linear-gradient(#dcae4e,#dcae4e) center/calc(5*var(--px)) calc(5*var(--px)) no-repeat #0d0b06}',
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
    if (window.__ja2Booted && window.__ja2Letters) window.__ja2Letters.game();
    // Half as big again: 40 px for a button on an iPad, 36 on a phone. On a screen without that many pixels, as big.
    document.documentElement.style.setProperty('--big', Math.max(p, Math.floor(1.5 * dpr + .01) / dpr) + 'px');
    if (p === api.px) return;
    api.px = p; api.key = KEY * p;
    document.documentElement.style.setProperty('--px', p + 'px');
    document.documentElement.style.setProperty('--key', KEY * p + 'px');
  }

  var api = window.__ja2Pixels = { px:1, key:KEY, icon:icon, icons:Object.keys(ICONS), fit:fit };
  fit(1);
  document.addEventListener('DOMContentLoaded', function(){
    document.querySelectorAll('[data-icon]').forEach(function(el){ el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)); });
  });
})();
