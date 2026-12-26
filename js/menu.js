/* Rime website: the menu you can try. A copy of the client's menu and HUD that works on this page.
   js/modules.js holds the modules and their settings; here is what each of them does to the picture.

   S holds every module's state. paint() puts it on the page after any change; frame() moves what moves. */

(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const MODS = window.RIME_MODULES || [];
  const stage = $('#stage');
  if (!stage || !MODS.length) return;

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = matchMedia('(max-width: 1000px)');
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const rnd = (lo, hi) => lo + Math.random() * (hi - lo);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const two = (n) => String(Math.floor(n)).padStart(2, '0');

  /* ---- Every module's state, with Rime's Style page as one more ---- */

  const ACCENTS = ['#91ddff', '#69cbf7', '#8fe3b4', '#ffd27a', '#ffab91', '#f5a3c7', '#b9a5ff', '#eef4f8'];
  const STYLE = { id: 'style', name: 'Style', say: 'Make Rime yours. Saved with your active preset.', tip: 'The menu and the HUD change together.',
    set: [['acc'], ['sw', [['rainbow', 'Rainbow accent', 0]]], ['sl', 'menu', 'Menu opacity', .65, 1, .97, '%'],
      ['sl', 'size', 'HUD size', .6, 1.6, 1, '%'], ['sl', 'corners', 'HUD corners', 0, 18, 9, 0], ['go', 'style0', 'Reset colors', 1]] };
  const ALL = MODS.concat(STYLE);
  const by = Object.fromEntries(ALL.map((m) => [m.id, m]));
  const first = (m) => {
    const s = {};
    const walk = (list) => list.forEach((c) => {
      if (c[0] === 'sl') s[c[1]] = c[5];
      if (c[0] === 'sw') c[1].forEach(([k, , v]) => { s[k] = !!v; });
      if (c[0] === 'ch') s[c[1]] = c[4];
      if (c[0] === 'look') { s.back = !!c[2]; s.solid = .85; }
      if (c[0] === 'tabs') { s[c[1]] = 0; c[3].forEach(walk); }
    });
    walk(m.set || []);
    return s;
  };
  const S = {};
  ALL.forEach((m) => { S[m.id] = Object.assign({ on: !!m.on }, first(m)); });
  S.style.accent = 0;
  S.shader.java = S.shader.own = false; // java: a Java pack is chosen; own: Rime's own look is on the picture
  S.block_outline.colour = 'ffffff';
  // One size and one opacity for the whole HUD, as in the client: several sheets show the same setting.
  const SAME = { 'keystrokes.scale': 'size' };
  const get = (id, k) => (SAME[id + '.' + k] ? S.style[SAME[id + '.' + k]] : S[id][k]);
  const put = (id, k, v) => { if (SAME[id + '.' + k]) S.style[SAME[id + '.' + k]] = v; else S[id][k] = v; };
  const on = (id) => S[id].on;

  const scene = { night: false, hill: false, open: false, begun: false, editing: false, debug: true, ghost: true };
  const keys = {};
  const pixels = new Set([52, 67, 82, 108, 109, 110, 114, 115, 116, 142, 157, 172]);
  const now = () => performance.now();

  /* ---- The HUD's pieces: where each stands (share of the room left) and what is in it ---- */

  const P = {
    fps: [0, 0, '<div class="p stat"><b>60</b><i>FPS</i></div>'],
    coordinates: [0, .085, '<div class="p stat mid" style="width:24em"><i>XYZ</i><b></b></div>'],
    keystrokes: [0, .2, '<div class="keys">' + [['w', 'W'], ['a', 'A'], ['s', 'S'], ['d', 'D'], ['lmb', 'LMB'], ['rmb', 'RMB'], ['space', 'SPACE'], ['shift', 'SHIFT']]
      .map(([k, n]) => '<span class="p' + (k === 'space' || k === 'shift' ? ' wide' : '') + '" data-k="' + k + '"><b>' + n + '</b></span>').join('') + '</div>'],
    cps: [0, .52, '<div class="p stat" style="width:15em"><b>0 / 0</b><i>CPS</i></div>'],
    memory: [0, .61, '<div class="p stat" style="width:19em"><i>Memory</i><b>1642 MB</b></div>'],
    session_stats: [0, .74, '<div class="p session"><p></p><p></p><p></p></div>'],
    chat_position: [0, .89, '<div class="chat mc"></div>'],
    combo: [.5, .64, '<div class="p stat" style="width:19em"><i>Combo</i><b>0</b></div>'],
    clock: [1, 0, '<div class="p stat mid"><b></b></div>'],
    stopwatch: [1, .085, '<div class="p stat mid" style="width:13.5em"><b>00:00:00</b></div>'],
    minimap: [1, .2, '<div class="map"><div class="land2"><div class="turn"><img src="img/try-map.webp" width="612" height="612" alt=""><i class="grid2"></i></div><span class="way2"><b>H</b></span><i class="pt bad"></i><i class="pt"></i><i class="pt who"></i>'
      + ['N', 'E', 'S', 'W'].map((l) => '<span class="let' + (l === 'N' ? '' : ' o') + '"><b>' + l + '</b></span>').join('')
      + '<svg class="me" viewBox="0 0 20 20"><path d="M10 2l6 15-6-3.4L4 17z" fill="#fff" stroke="#0b1218" stroke-width="1.6" stroke-linejoin="round"/></svg></div><p></p><p>Plains</p></div>'],
    potion_effects: [1, .52, '<div class="p effects"><p>Speed 2<i></i></p><p>Night Vision 1<i></i></p></div>'],
    armor_hud: [1, .76, '<img src="img/try-armor.webp" width="351" height="252" alt="Armor HUD: a helmet, chestplate, boots and sword with how much is left of each">'],
    fps_graph: [.5, .8, '<div class="p graph"><p></p><p></p><canvas></canvas></div>'],
    game_hud: [.5, 1, '<img src="img/try-hotbar.webp" width="828" height="108" alt="Minecraft\'s hotbar">'],
    proximity_chat: [1, 1, '<div class="voice"></div>'],
    list: [0, .74, '<img src="img/try-build-list.webp" width="498" height="620" alt="builderZ\'s list: the blocks this build still needs">'],
  };
  const hud = $('#hud');
  const W = {};
  Object.entries(P).forEach(([id, [x, y, html]]) => {
    const w = document.createElement('div');
    w.className = 'w';
    w.id = 'w-' + id;
    w.innerHTML = html;
    w.style.setProperty('--x', x);
    w.style.setProperty('--y', y);
    hud.append(w);
    W[id] = w;
  });
  const over = (cls, html = '') => { const n = document.createElement('div'); n.className = 'over ' + cls; n.innerHTML = html; hud.append(n); return n; };
  const list9 = over('tabs9 mc', '<p>Players</p><div>' + [['Alex', '#b87a4b'], ['Ari', '#d7a06e'], ['Efe', '#6b4630'], ['Kai', '#e0b48a'], ['Makena', '#8a5a3c'], ['Noor', '#c98f65'], ['Steve', '#a9714b'], ['Sunny', '#e8c39a'], ['Zuri', '#5a3a28'], ['You', '#91ddff']]
    .map(([n, f]) => '<span style="--f:' + f + '">' + n + '</span>').join('') + '</div><p>10 players online</p>');
  const debugL = over('debug left mc');
  const debugR = over('debug right mc');
  const recap = over('recap p', '<p></p><p></p><p>7.5 hearts lost in the last ten seconds</p>');

  /* ---- Where you stand. You face west, across the lake, and Home is 84 blocks ahead. ---- */

  const me = { x: 128.5, y: 64, z: -302.5, walk: 0, sprint: 0, step: 0, sneaking: false, zoom: 1, roll: 0, sink: 0, shift: 0 };
  const HOME = { x: 44.5, z: -302.5 };
  const tally = { left: [], right: [], combo: 0, best: 0, last: 0, reach: 0, hits: 0, deaths: 0, began: now(), watch: 0, watching: false, recap: 0, tab: false, effects: now() };
  const ms = [];
  let fps = 60;

  /* ---- Everything that follows a switch or a setting ---- */

  const aim = $('#aim');
  const way = $('#way');
  const drawAim = () => {
    const k = +getComputedStyle(stage).getPropertyValue('--k') || 1;
    let mark = '';
    if (on('crosshair')) {
      const c = S.crosshair;
      const l = c.size * k;
      const g = c.gap * k;
      const t = c.thick * k;
      if (c.style === 0) mark = '<path d="M' + (60 - g - l) + ' 60h' + l + 'M' + (60 + g) + ' 60h' + l + 'M60 ' + (60 - g - l) + 'v' + l + 'M60 ' + (60 + g) + 'v' + l + '" stroke-width="' + t + '"/>';
      else if (c.style === 1) mark = '<circle cx="60" cy="60" r="' + l + '" stroke-width="' + t + '"/>';
      else if (c.style === 2) mark = '<circle cx="60" cy="60" r="' + t + '" fill="var(--ac)" stroke="none"/>';
      else mark = Array.from(pixels, (i) => '<rect x="' + (60 - 7.5 * 2 + (i % 15) * 2) + '" y="' + (60 - 7.5 * 2 + Math.floor(i / 15) * 2) + '" width="2.05" height="2.05" fill="var(--ac)" stroke="none"/>').join('');
    }
    aim.innerHTML = '<svg class="plus"><path d="M60 52v16M52 60h16" stroke="#fff" stroke-width="2"/></svg><svg fill="none" stroke="var(--ac)">' + mark + '</svg>';
  };

  const paint = () => {
    const st = S.style;
    const ac = ACCENTS[st.accent];
    stage.style.setProperty('--ac', st.rainbow ? 'hsl(var(--hue, 200) 90% 78%)' : ac);
    // the round icons are pictures in Rime's blue: turn them to the accent as well
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(ac.slice(i, i + 2), 16));
    stage.style.setProperty('--icon', Math.round(Math.atan2(1.732 * (g - b), 2 * r - g - b) * 180 / Math.PI + 360) % 360 - 198);
    stage.style.setProperty('--tint', st.rainbow ? 1 : Math.min(1, (Math.max(r, g, b) - Math.min(r, g, b)) / 95).toFixed(2));
    stage.style.setProperty('--hs', st.size);
    stage.style.setProperty('--hr', st.corners / 10 + 'em');
    stage.style.setProperty('--mo', st.menu);

    // the picture: day or night, with the shader over it as strongly as asked
    const sh = S.shader;
    if (!sh.on) sh.own = false; else if (!sh.java) sh.own = true; // with no Java pack to show, what was there stays, as in the game
    const strong = sh.own ? sh.strength : 0;
    const lit = scene.night && on('dynamic_lights') && !sh.own;
    stage.classList.toggle('night', scene.night && !scene.hill);
    stage.classList.toggle('onhill', scene.hill);
    $('#p-day').style.opacity = 1;
    $('#p-dayshader').style.opacity = scene.night ? 0 : strong;
    $('#p-night').style.opacity = scene.night ? 1 : 0;
    $('#p-nightshader').style.opacity = scene.night ? strong : 0;
    const look = 'contrast(' + (1 + (sh.contrast - 1) * .4 + (sh.clarity - 1) * .12) + ') saturate(' + (1 + (sh.colour - 1) * .75) + ') brightness(';
    $('#p-dayshader').style.filter = look + (1 + (sh.clarity - 1) * .05) + ')';
    $('#p-nightshader').style.filter = look + (1 + (sh.night - 1) * .75) + ')';
    const dl = S.dynamic_lights;
    const lamp = $('#p-lit');
    lamp.style.opacity = lit ? clamp(.55 + dl.bright * .45, 0, 1) : 0;
    lamp.style.filter = 'brightness(' + (1 + 1.5 * dl.bright) + ') saturate(1.15)' + (dl.coloured ? ' sepia(.36)' : '');
    lamp.style.setProperty('--reach', dl.reach * 7.4 + '%');
    $('#p-build').style.opacity = on('builderz') && scene.ghost ? S.builderz.solid : 0;

    // the block in the middle: Minecraft's thin black line, or Rime's
    const bo = S.block_outline;
    const line = $('#block path');
    line.style.stroke = bo.on ? (bo.rgb ? 'hsl(var(--spin, 0) 95% 62%)' : '#' + bo.colour) : '#000';
    line.style.strokeWidth = bo.on ? bo.thick * 1.15 : 1;
    line.style.opacity = bo.on ? 1 : .75;

    const wp = S.waypoints;
    way.hidden = !(wp.on && wp.world);
    $('.beam', way).hidden = !wp.beams;
    $('.name', way).hidden = !wp.names;
    $('.dist', way).hidden = !wp.dist;

    // the widgets
    Object.keys(W).forEach((id) => { if (S[id]) W[id].classList.toggle('on', on(id)); });
    W.list.classList.toggle('on', on('builderz') && scene.hill && scene.ghost);
    W.game_hud.classList.add('on');
    W.game_hud.classList.toggle('loose', on('game_hud'));
    W.game_hud.classList.toggle('still', !on('game_hud'));
    if (!on('game_hud')) { W.game_hud.style.setProperty('--x', .5); W.game_hud.style.setProperty('--y', 1); }
    W.fps.style.setProperty('--t', S.fps.text);
    $('i', W.fps).hidden = !S.fps.label;
    const ks = S.keystrokes;
    $$('[data-k="lmb"],[data-k="rmb"]', W.keystrokes).forEach((n) => { n.hidden = !ks.mouse; });
    $('[data-k="space"]', W.keystrokes).hidden = !ks.space;
    $('[data-k="shift"]', W.keystrokes).hidden = !ks.shift;

    const mm = S.minimap;
    const map = $('.map', W.minimap);
    const classic = mm.style === 1;
    const round = mm.round && !classic;
    const half = round ? [34, 50, 68, 84][mm.reach] : [30, 44, 58, 68][mm.reach];      // how much of the land picture shows, from the middle out
    map.className = 'map' + (round ? ' disc' : '') + (classic ? ' classic' : '');
    map.style.setProperty('--size', mm.size / 10 + 'em');
    map.style.setProperty('--rim', mm.frame === 1 ? 'var(--ac)' : mm.frame === 2 ? 'var(--ac)' : 'rgba(90,106,118,.9)');
    map.style.setProperty('--cell', mm.size / 10 * 16 / (2 * half) + 'em');
    $('.land2', map).style.setProperty('outline', mm.frame === 2 && !classic ? '.15em solid var(--ac)' : '0');
    $('.turn', map).style.transform = mm.turn ? 'rotate(90deg)' : '';
    $('.turn img', map).style.width = mm.size / 10 * 204 / (2 * half) + 'em';
    $('.turn img', map).style.filter = ['contrast(.82) saturate(.85) brightness(1.05)', '', 'contrast(1.22) saturate(1.25)'][mm.detail];
    $('.grid2', map).classList.toggle('on', mm.chunks);
    $('.me', map).style.transform = mm.turn ? '' : 'rotate(-90deg)';
    const ring = (deg, r) => { const a = deg * Math.PI / 180; let x = Math.sin(a); let y = -Math.cos(a); if (!round) { const m = Math.max(Math.abs(x), Math.abs(y)); x /= m; y /= m; } return [50 + x * r, 50 + y * r]; };
    $$('.let', map).forEach((n, i) => { const [x, y] = ring(i * 90 + (mm.turn ? 90 : 0), 42); n.style.left = x + '%'; n.style.top = y + '%'; n.hidden = i > 0 && !mm.letters; });
    const marks = { home: ring(mm.turn ? 0 : 270, 43), bad: ring(mm.turn ? 150 : 60, 25), mob: ring(mm.turn ? 310 : 220, 30), who: ring(mm.turn ? 30 : 300, 18) };
    [['.way2', marks.home, mm.marks && wp.on], ['.pt.bad', marks.bad, mm.mobs], ['.pt:not(.bad):not(.who)', marks.mob, mm.mobs], ['.pt.who', marks.who, mm.players]].forEach(([sel, [x, y], there]) => { const n = $(sel, map); n.style.left = x + '%'; n.style.top = y + '%'; n.hidden = !there; });
    const under = $$('p', map);
    under[0].hidden = !mm.coords;
    under[1].hidden = !mm.biome;
    map.half = half;
    map.slack = (round ? 101 - half : 101 - half * 1.414);

    const chat = $('.chat', W.chat_position);
    chat.style.setProperty('--t', [.75, 1, 1.25, 1.5][S.chat_position.size]);
    chat.classList.toggle('shade', S.chat_position.back);

    const dbg = S.debug_screen;
    const up = dbg.on && scene.debug && !scene.editing;
    [debugL, debugR].forEach((n) => { n.classList.toggle('on', up); n.classList.toggle('back2', dbg.back); n.style.setProperty('--t', [.75, 1, 1.25, 1.5][dbg.size]); });
    list9.style.setProperty('--t', S.tab_list.size);
    list9.classList.toggle('on', on('tab_list') && tally.tab && !scene.editing);
    slow();
    voicePaint();
    covered();
    drawAim();

    // each piece's own background
    MODS.forEach((m) => {
      if (!m.set.some(function look(c) { return c[0] === 'look' || (c[0] === 'tabs' && c[3].some((l) => l.some(look))); })) return;
      ({ tab_list: [list9], death_recap: [recap], debug_screen: [debugL, debugR] }[m.id] || [W[m.id]]).forEach((n) => n.style.setProperty('--op', S[m.id].back ? S[m.id].solid : 0));
    });

    // the menu itself
    $$('.m', grid).forEach((m) => {
      const is = on(m.dataset.id);
      m.classList.toggle('on', is);
      const b = $('.sw', m);
      b.setAttribute('aria-checked', is);
      b.textContent = is ? 'On' : 'Off';
    });
    const n = MODS.filter((m) => on(m.id)).length;
    $('#count').innerHTML = '<b>' + n + '</b> of ' + MODS.length + ' on';
    $('#time').textContent = scene.night && !scene.hill ? 'Day' : 'Night';
  };

  // What the Debug Screen, the Tab List or builderZ's list lies over steps aside.
  const covered = () => {
    const shown = [debugL, debugR, list9, W.list].filter((n) => n.classList.contains('on')).map((n) => n.getBoundingClientRect());
    Object.values(W).forEach((w) => {
      if (!w.classList.contains('on') || w === W.list) return;
      const r = w.getBoundingClientRect();
      w.classList.toggle('under', shown.some((s) => r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top));
    });
  };

  /* ---- What changes a few times a second: numbers and lines of text ---- */

  const text = (node, s) => { if (node.textContent !== s) node.textContent = s; };
  const left = (from, span) => { const s = Math.max(0, span - ((now() - from) / 1000) % span); return Math.floor(s / 60) + ':' + two(s % 60); };
  const distance = () => Math.hypot(me.x - HOME.x, me.z - HOME.z);
  const slow = () => {
    const t = now();
    const d = new Date();
    text($('b', W.fps), String(Math.round(fps)));
    text($('b', W.coordinates), Math.floor(me.x) + '  ' + me.y + '  ' + Math.floor(me.z));
    const c = S.clock;
    const h = d.getHours();
    text($('b', W.clock), two(c.h24 ? h : h % 12 || 12) + ':' + two(d.getMinutes()) + (c.seconds ? ':' + two(d.getSeconds()) : '') + (c.h24 ? '' : h < 12 ? ' AM' : ' PM')
      + (c.date ? ' / ' + d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) : ''));
    $('.stat', W.clock).style.minWidth = '11em';
    [tally.left, tally.right].forEach((l) => { while (l.length && t - l[0] > 1000) l.shift(); });
    text($('b', W.cps), tally.left.length + ' / ' + tally.right.length);
    if (tally.combo && t - tally.last > 3000) tally.combo = 0;
    text($('b', W.combo), tally.combo + (S.combo.reach && tally.combo ? '    ' + tally.reach.toFixed(2) + ' blocks' : ''));
    const w = tally.watch + (tally.watching ? t - tally.watchFrom : 0);
    text($('b', W.stopwatch), two(w / 3600000) + ':' + two(w / 60000 % 60) + ':' + two(w / 1000 % 60));
    $$('[data-go="watch"]').forEach((b) => text(b, tally.watching ? 'Pause' : 'Start'));
    const e = $$('i', W.potion_effects);
    text(e[0], left(tally.effects, 143));
    text(e[1], left(tally.effects, 466));
    const s = Math.floor((t - tally.began) / 1000);
    const rows = $$('p', W.session_stats);
    text(rows[0], 'Session  ' + Math.floor(s / 3600) + ':' + two(s / 60 % 60) + ':' + two(s % 60));
    text(rows[1], 'Kills 0    Deaths ' + tally.deaths + '    K/D 0.00');
    text(rows[2], 'Hits ' + tally.hits + '    Best combo ' + tally.best + '    Mobs 0');
    const m = $$('.map p', W.minimap);
    text(m[0], Math.floor(me.x) + ', ' + me.y + ', ' + Math.floor(me.z));
    text($('.dist', way), Math.round(distance()) + 'm');
    recap.classList.toggle('on', t < tally.recap);
    if (debugL.classList.contains('on')) {
      const cx = Math.floor(me.x / 16);
      const cz = Math.floor(me.z / 16);
      const lines = (n, rowsOf) => { n.innerHTML = rowsOf.map(([a, b]) => '<p>' + (a ? '<i>' + a + '</i>' : '') + esc(b || '') + '</p>').join(''); };
      lines(debugL, [['Minecraft ', '1.26.71'], ['Rime ', window.RIME_VERSION], ['FPS: ', Math.round(fps) + ' (' + (1000 / Math.max(1, fps)).toFixed(1) + ' ms)'], ['Dimension: ', 'Overworld'], ['', ''],
        ['XYZ: ', me.x.toFixed(2) + ' / ' + me.y.toFixed(2) + ' / ' + me.z.toFixed(2)], ['Chunk: ', cx + ' 4 ' + cz], ['Facing: ', 'west'], ['Biome: ', 'Plains'], ['', ''],
        ['Time: ', 'Day 12, ' + (scene.night ? '00:00' : '12:00')], ['Weather: ', 'Clear']]);
      lines(debugR, (S.debug_screen.system ? [['CPU: ', (navigator.hardwareConcurrency || '?') + ' threads'], ['Display: ', screen.width + 'x' + screen.height], ['', '']] : [])
        .concat(S.debug_screen.target ? [['Targeted Block', ''], ['', 'Grass Block'], ['', Math.floor(me.x) - 4 + ' 63 ' + Math.floor(me.z)]] : []));
    }
    if (on('fps_graph') && ms.length > 8) {
      const sorted = ms.slice().sort((a, b) => a - b);
      const mean = ms.reduce((a, b) => a + b, 0) / ms.length;
      const g = $$('p', W.fps_graph);
      text(g[0], Math.round(1000 / mean) + ' FPS    1% low ' + Math.round(1000 / sorted[Math.floor(ms.length * .99)]));
      text(g[1], mean.toFixed(1) + ' ms    worst ' + sorted[sorted.length - 1].toFixed(1));
    }
    if (Math.random() < .04) text($('b', W.memory), 1600 + Math.floor(Math.random() * 90) + ' MB');
  };

  /* ---- Chat: a few lines by themselves, and yours ---- */

  const SAID = [['Steve joined the game', '#ffff55'], ['<Alex> anyone up for a duel?'], ['<Steve> gg'], ['<Alex> meet me across the lake'], ['<Steve> on my way'], ['<Alex> nice torch']];
  let saidAt = 0;
  let saidNext = 0;
  const say = (line, colour) => {
    const box = $('.chat', W.chat_position);
    const p = document.createElement('p');
    p.textContent = line;
    if (colour) p.style.color = colour;
    p.at = now();
    box.append(p);
    while (box.children.length > 5) box.firstChild.remove();
  };
  const chatTick = () => {
    if (!on('chat_position')) return;
    const t = now();
    if (t - saidAt > 4600) { saidAt = t; say(...SAID[saidNext++ % SAID.length]); }
    $$('.chat p', W.chat_position).forEach((p) => p.classList.toggle('gone', t - p.at > S.chat_position.stay * 1000));
  };

  /* ---- Proximity Chat: two players near you who say something now and then, and you while you hold V. All of it is
     made up here: no microphone is opened and nothing is heard. The heads are drawings of Rime's own. ---- */

  const voice = $('.voice', W.proximity_chat);
  const NS = 'http://www.w3.org/2000/svg';
  const headOf = (dots, inks) => '<svg class="hd" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">' + Array.from(dots, (c, i) => '<path d="M' + i % 8 + ' ' + Math.floor(i / 8) + 'h1v1h-1z" fill="' + inks['abcde'.indexOf(c)] + '"/>').join('') + '</svg>';
  const HEARD = [
    { key: 'alex', name: 'Alex', from: 700, to: 3900, head: headOf('aaaaaaaaaaaaaaaaaabaaaaaabbbbbbbbcdbbdcbbbbbbbbbbbbeeebbbbbbbbbb', ['#c56f3b', '#efc8a5', '#fff', '#3f8a62', '#d48a79']) },
    { key: 'steve', name: 'Steve', from: 5600, to: 8300, soft: true, head: headOf('aaaaaaaaaaaaaaaaabbbbbbabbbbbbbbbcdbbdcbbbbbbbbbbbeeeebbbeeeeeeb', ['#523b2a', '#c0976f', '#fff', '#3a5a8a', '#68462f']) },
  ];
  voice.innerHTML = HEARD.map((h) => '<div class="p vr" data-v="' + h.key + '"><div class="in"><span><b></b><em><svg aria-hidden="true"></svg>' + (h.soft ? '<i>whispers</i>' : '') + '</em></span>' + h.head + '</div></div>').join('')
    + '<div class="p vr own"><div class="in"><svg class="sign" viewBox="0 0 26 30" aria-hidden="true"><path/><path/><path class="under"/><path class="cross"/></svg><span class="word"><b></b></span>'
    + headOf('aaaaaaaaaaaaaaaaaabbbbbabbbbbbbbbcdbbbcdbbbbbbbbbbeeeebbbbbbbbbb', ['#33475a', '#dcae88', '#fff', '#2f8fc4', '#b9785f']) + '</div></div>';
  const mine = $('.own', voice);
  HEARD.forEach((h) => { h.row = $('[data-v="' + h.key + '"]', voice); h.lines = $('em svg', h.row); });
  let voiceFrom = 0;
  let voiceMuted = false;
  let voiceSoft = false;
  let voiceWord = null;
  let ownLevel = 0;
  // Something that wanders between 0 and 1, so that no two strokes move alike.
  const wander = (x) => { const at = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }; const i = Math.floor(x); const f = x - i; return at(i) + (at(i + 1) - at(i)) * f * f * (3 - 2 * f); };
  const wave = (t, seed, i, level) => .16 + level * (.25 + .75 * (still ? .6 : wander(t / 143 + i * .9 + seed * 13)));
  // One stroke with the lean of Rime's logo, round its middle.
  const slant = (x, y, l) => 'M' + (x - .1923 * l).toFixed(2) + ' ' + (y - .4615 * l).toFixed(2) + 'L' + (x + .1923 * l).toFixed(2) + ' ' + (y + .4615 * l + .001).toFixed(2);
  const voicePaint = () => {
    const v = S.proximity_chat;
    voice.classList.toggle('bare', !v.heads);
    voice.classList.toggle('low', +W.proximity_chat.style.getPropertyValue('--y') > .5);
    voice.classList.toggle('left', +W.proximity_chat.style.getPropertyValue('--x') < .5);
    HEARD.forEach((h) => {
      const name = v.names ? h.name : 'Someone near you';
      const b = $('b', h.row);
      if (b.textContent !== name) b.textContent = name;
      h.row.classList.toggle('nameless', !v.names);
      const many = h.soft ? 5 : clamp(Math.floor((b.offsetWidth / parseFloat(getComputedStyle(voice).fontSize) * 10 + 2.7) / 6), 4, 12);
      if (h.lines.childElementCount !== many) { h.lines.replaceChildren(...Array.from({ length: many }, () => document.createElementNS(NS, 'path'))); h.lines.setAttribute('viewBox', '0 0 ' + many * 6 + ' 12'); h.lines.style.width = many * .6 + 'em'; }
      h.row.style.setProperty('--w', $('.in', h.row).offsetWidth + 'px');
    });
    voiceWord = null;
  };
  const voiceTick = (t) => {
    const v = S.proximity_chat;
    const at = (t - voiceFrom) % 11000;
    HEARD.forEach((h) => {
      const talks = at > h.from && at < h.to;
      const open = v.sign && v[h.key] > 0 && at > h.from && at < h.to + 800;
      h.row.classList.toggle('on', open);
      if (!open) return;
      const level = (talks ? (h.soft ? .3 : .5) + .4 * wander(t / 420 + h.from) : 0) * Math.min(1, v[h.key]);
      Array.from(h.lines.children, (n, k) => n.setAttribute('d', slant(2.8 + k * 6, 6, Math.max(.4, 10 * wave(t, h.from, k, level)))));
    });
    const live = !voiceMuted && (keys.v || (v.sends === 1 && at > 9000 && at < 10600));
    const talks = live && !voiceSoft;
    const soft = live && voiceSoft;
    ownLevel += ((live ? .4 + .6 * wander(t / 380) : 0) * Math.min(1, v.mine) - ownLevel) * .2;
    const [one, two, under, cross] = mine.sign || (mine.sign = $$('.sign path', mine));
    const how = voiceMuted ? 'muted' : talks ? 'talks' : soft ? 'soft' : voiceSoft ? 'hush' : '';
    if (how !== voiceWord) {
      voiceWord = how;
      ['muted', 'talks', 'soft', 'hush'].forEach((c) => mine.classList.toggle(c, c === how));
      const b = $('.word b', mine);
      if (how) b.textContent = { muted: 'Muted', talks: 'Talking', soft: 'Whispering', hush: 'Whisper' }[how];
      $('.word', mine).style.width = how ? b.offsetWidth + 'px' : 0;
      under.setAttribute('d', 'M21.6 7.8L4.4 22.2');
      cross.setAttribute('d', 'M21.6 7.8L4.4 22.2');
    }
    const [a, z] = how === 'talks' ? [.45 + .75 * ownLevel, .45 + .75 * wave(t, 1, 3, ownLevel)] : how === 'soft' ? [.34 + .5 * ownLevel, .34 + .5 * wave(t, 1, 3, ownLevel)] : how === 'muted' ? [.68, .68] : [.3, .3];
    one.setAttribute('d', slant(8.4, 17.3, 14.7 * a));
    two.setAttribute('d', slant(17.6, 12.7, 14.7 * z));
  };

  /* ---- Particles: hits, trails and kill effects, drawn over the picture ---- */

  const fx = $('#fx');
  const pen = fx.getContext('2d');
  const bits = [];
  const shots = [];
  const bolts = [];
  let flash = 0;
  let unit = 1;
  const bit = (x, y, o) => bits.push(Object.assign({ x, y, vx: 0, vy: 0, g: 0, age: 0, life: .8, size: 5, colour: '#fff', shape: 0 }, o));
  const around = (n, speed, make) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283); const v = speed * Math.sqrt(Math.random()); make(Math.cos(a) * v, Math.sin(a) * v); } };
  const BURST = [
    (x, y) => around(16, 190, (vx, vy) => bit(x, y, { vx, vy: vy - 60, g: 420, life: rnd(.35, .7), size: rnd(4, 8), colour: pick(['#d9b36c', '#fff3c4', '#b98a45']) })),
    (x, y) => around(18, 70, (vx, vy) => bit(x, y, { vx, vy: vy - 70, g: -60, life: rnd(.4, .9), size: rnd(5, 10), colour: pick(['#ffd35c', '#ff9b2f', '#ff6a1f']) })),
    (x, y) => around(7, 90, (vx, vy) => bit(x, y, { vx, vy: vy - 70, g: 40, life: rnd(.7, 1.1), size: rnd(11, 16), colour: '#ff5b6b', shape: 1 })),
    (x, y) => around(18, 130, (vx, vy) => bit(x, y, { vx, vy, life: rnd(.5, 1), size: rnd(3, 6), colour: pick(['#ffffff', '#cfeeff', '#ffe9a8']), shape: 2 })),
    (x, y) => around(26, 200, (vx, vy) => bit(x, y, { vx, vy: vy - 90, g: 300, life: rnd(.6, 1.2), size: rnd(4, 8), colour: pick(['#9be24a', '#f5e663', '#54b948']) })),
    (x, y) => around(20, 110, (vx, vy) => bit(x, y, { vx, vy, g: -20, life: rnd(.6, 1.1), size: rnd(4, 8), colour: pick(['#b04be0', '#7a2bb8', '#d98cff']) })),
  ];
  const TRAIL = [1, 3, 5, -1, 2, 4].map((i) => (x, y) => {
    if (i < 0) return bit(x, y, { vx: rnd(-12, 12), vy: rnd(-25, 0), life: rnd(.5, .9), size: rnd(6, 11), colour: pick(['#8e959b', '#b7bec4', '#6d747a']) });
    const was = bits.length;
    BURST[i](x, y);
    const made = bits.splice(was);
    const b = made[0];
    bits.push(Object.assign(b, { vx: b.vx * .15, vy: b.vy * .15, g: 0, life: .55, size: b.size * .8 }));
    return 0;
  });
  const strike = (x, y, effect) => {
    const kind = effect === 8 ? Math.floor(rnd(0, 8)) : effect;
    if (kind === 0) {
      for (let n = 0; n < 2; n++) { const pts = [[x, y]]; for (let i = 1; i < 14; i++) pts.push([x + rnd(-26, 26) * unit, y - i * 46 * unit]); bolts.push({ pts, age: -n * .09 }); }
      flash = 1;
      BURST[3](x, y);
    } else if (kind === 1) {
      around(34, 260, (vx, vy) => bit(x, y, { vx, vy, life: rnd(.5, 1.1), size: rnd(14, 34), colour: pick(['#e8e8e8', '#bdbdbd', '#8c8c8c', '#ffffff']) }));
    } else if (kind === 2) {
      for (let i = 0; i < 90; i++) bit(x, y, { vx: rnd(-170, 170), vy: rnd(-430, -60), g: 480, life: rnd(.9, 1.8), size: rnd(4, 9), colour: pick(['#9be24a', '#f5e663', '#54b948', '#d6ff7a']) });
    } else if (kind === 3) {
      shots.push({ x0: x, y0: y, x1: x + rnd(-30, 30), y1: y - 190 * unit, age: 0, life: .65, trail: 1, end: (a, b) => {
        const c = pick([['#ff7a7a', '#ffd0d0'], ['#7ad0ff', '#e0f5ff'], ['#ffd35c', '#fff3c4'], ['#b48cff', '#ecdfff'], ['#8fe3a0', '#e2ffe8']]);
        for (let i = 0; i < 110; i++) { const r = i / 110 * 6.283; const v = rnd(150, 235); bit(a, b, { vx: Math.cos(r) * v, vy: Math.sin(r) * v, g: 130, life: rnd(.9, 1.6), size: rnd(3, 6), colour: pick(c), shape: 2 }); }
      } });
    } else if (kind === 4) {
      for (let i = 0; i < 60; i++) bit(x + rnd(-34, 34) * unit, y + rnd(-6, 16) * unit, { vx: rnd(-12, 12), vy: rnd(-170, -40), life: rnd(.6, 1.4), size: rnd(6, 13), colour: pick(['#ffd35c', '#ff9b2f', '#ff6a1f', '#ffe9a8']) });
    } else if (kind === 5) {
      for (let i = 0; i < 16; i++) bit(x + rnd(-44, 44) * unit, y + rnd(-34, 24) * unit, { vx: rnd(-14, 14), vy: rnd(-110, -40), life: rnd(.9, 1.7), size: rnd(13, 22), colour: pick(['#ff5b6b', '#ff8390']), shape: 1 });
    } else if (kind === 6) {
      shots.push({ x0: x, y0: y, x1: x, y1: y - 230 * unit, age: 0, life: .9, squid: 1, trail: 0, end: (a, b) => around(60, 230, (vx, vy) => bit(a, b, { vx, vy, g: 260, life: rnd(.7, 1.4), size: rnd(6, 12), colour: pick(['#1d2c40', '#2d4461', '#101a28']) })) });
    } else {
      around(80, 150, (vx, vy) => bit(x - vx * .5, y - vy * .5, { vx: vx * .8, vy: vy * .8 - 20, life: rnd(.8, 1.6), size: rnd(4, 8), colour: pick(['#b04be0', '#7a2bb8', '#d98cff', '#4b1673']) }));
    }
  };
  const heart = (x, y, s) => { pen.beginPath(); pen.moveTo(x, y + s * .42); pen.bezierCurveTo(x - s * .8, y - s * .12, x - s * .36, y - s * .62, x, y - s * .2); pen.bezierCurveTo(x + s * .36, y - s * .62, x + s * .8, y - s * .12, x, y + s * .42); pen.fill(); };
  const particles = (dt) => {
    if (!bits.length && !shots.length && !bolts.length && flash <= 0) { if (fx.dirty) { pen.clearRect(0, 0, fx.width, fx.height); fx.dirty = false; } return; }
    fx.dirty = true;
    pen.clearRect(0, 0, fx.width, fx.height);
    if (flash > 0) { pen.globalAlpha = flash * (still ? .12 : .38); pen.fillStyle = '#fff'; pen.fillRect(0, 0, fx.clientWidth, fx.clientHeight); flash -= dt * 2.6; }
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.age += dt;
      const t = Math.min(1, s.age / s.life);
      const x = s.x0 + (s.x1 - s.x0) * t;
      const y = s.y0 + (s.y1 - s.y0) * t - Math.sin(t * Math.PI) * (s.arc || 0);
      if (s.kind != null) TRAIL[s.kind](x, y); else TRAIL[s.squid ? 3 : 0](x, y);
      pen.globalAlpha = 1;
      pen.fillStyle = s.squid ? '#2d4461' : s.kind != null ? '#2fb39a' : '#ffe9a8';
      const z = (s.squid ? 34 : 9) * unit;
      pen.fillRect(x - z / 2, y - z / 2, z, z);
      if (t >= 1) { shots.splice(i, 1); if (s.end) s.end(x, y); }
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.age += dt;
      if (b.age >= b.life) { bits.splice(i, 1); continue; }
      b.vy += b.g * dt;
      b.x += b.vx * dt * unit;
      b.y += b.vy * dt * unit;
      const f = 1 - b.age / b.life;
      pen.globalAlpha = Math.min(1, f * 1.8);
      pen.fillStyle = b.colour;
      const z = b.size * unit * (b.shape === 2 ? .5 + f * .5 : .7 + f * .3);
      if (b.shape === 1) heart(b.x, b.y, z); else pen.fillRect(b.x - z / 2, b.y - z / 2, z, z);
    }
    pen.lineJoin = 'round';
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.age += dt;
      if (b.age > .34) { bolts.splice(i, 1); continue; }
      if (b.age < 0) continue;
      pen.globalAlpha = 1 - b.age / .34;
      [['#9fc6ff', 13], ['#ffffff', 5]].forEach(([c, w]) => { pen.strokeStyle = c; pen.lineWidth = w * unit; pen.beginPath(); b.pts.forEach(([x, y], n) => (n ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.stroke(); });
    }
    pen.globalAlpha = 1;
  };

  const spot = (fx2, fy) => { const v = $('#view').getBoundingClientRect(); const s = screenBox.getBoundingClientRect(); return [v.left - s.left + v.width * fx2, v.top - s.top + v.height * fy]; };
  const hit = (x, y) => {
    const h = S.hit_effects;
    if (!h.on) return;
    const burst = () => { if (h.burst) BURST[h.style](x, y); };
    if (h.trail) { const [a, b] = spot(.94, 1.02); shots.push({ x0: a, y0: b, x1: x, y1: y, arc: 60 * unit, age: 0, life: .3, kind: h.kind, end: burst }); } else burst();
  };

  /* ---- What the buttons do ---- */

  const toLake = () => { scene.hill = false; };
  const DO = {
    none() { tell('This one needs the game.'); },
    kill() { const [x, y] = spot(.56, .56); strike(x, y, S.kill_effects.effect); },
    hit() { const [x, y] = spot(.5, .45); const was = S.hit_effects.on; S.hit_effects.on = true; hit(x, y); S.hit_effects.on = was; },
    hurt() { me.roll = on('hurt_cam') ? 0 : 1; tally.combo = 0; tell(on('hurt_cam') ? 'Ouch. Your view stayed level.' : 'Ouch. Your view tilted.'); },
    death() {
      tally.recap = now() + 10000;
      tally.deaths++;
      const p = $$('p', recap);
      p[0].textContent = 'You died at ' + Math.floor(me.x) + ', ' + me.y + ', ' + Math.floor(me.z) + '  (Overworld)';
      p[1].textContent = 'Last blows: -3.5 (0.0s before),  -2.5 (1.4s before),  -1.5 (3.9s before)';
      slow();
    },
    watch() { if (tally.watching) tally.watch += now() - tally.watchFrom; else tally.watchFrom = now(); tally.watching = !tally.watching; slow(); },
    watch0() { if (tally.watching && !S.stopwatch.running) { tell('Pause it first, or allow a reset while it runs.'); return; } tally.watch = 0; tally.watchFrom = now(); slow(); },
    time() { scene.night = scene.hill ? scene.night : !scene.night; toLake(); paint(); },
    sneak() { press('shift', true); setTimeout(() => press('shift', false), 160); if (!on('toggle_sneak')) tell('Switched off, sneaking lasts only while you hold the key.'); },
    edit() { arrange(true); },
    ghost() { scene.ghost = !scene.ghost; scene.hill = true; paint(); },
    pixels() { S.crosshair.style = 3; S.crosshair.on = true; paint(); sheet(openId, true); },
    shader0() { Object.assign(S.shader, first(by.shader), { tab: S.shader.tab }); paint(); sheet(openId, true); },
    pack0() { tell(PACKS); },
    gamehud0() { W.game_hud.style.setProperty('--x', .5); W.game_hud.style.setProperty('--y', 1); tell("The game's HUD is back where Minecraft puts it."); },
    style0() { S.style.accent = 0; S.style.rainbow = false; paint(); sheet(openId, true); },
  };
  const HOLD = { walk: (v) => press('w', v), zoom: (v) => press('c', v), talk: (v) => press('v', v), tab: (v) => { if (S.tab_list.toggle) { if (v) tally.tab = !tally.tab; } else tally.tab = v; paint(); } };

  /* ---- The line under the picture: what to try with what was just switched on ---- */

  const act = $('#act');
  let tipFor = '';
  // A phone has no keys to press: say the button instead.
  const touch = matchMedia('(hover: none)').matches;
  const noKeys = (s) => s.replace('Walk with W, A, S and D', 'Hold Walk').replace('Press W, A, S and D, or tap', 'Tap').replace('Hold W to walk', 'Hold Walk')
    .replace('Hold W:', 'Hold Walk:').replace('Hold V to talk. G switches to a whisper and back', 'Hold the button to talk').replace('Hold C to', 'Hold the button to').replace('Click', 'Tap').replace('Tap Shift once. Tap it', 'Press it once. Press it');
  const tell = (s) => { $('#tip').textContent = s; };
  const PACKS = 'Java packs run in the game, not on this page.';
  const tip = (id) => {
    const m = by[id];
    tipFor = id;
    const b = document.createElement('b');
    b.textContent = m.name + (id === 'style' ? '' : on(id) ? '' : ' is off') + '. ';
    const line = id !== 'style' && !on(id) ? m.say : m.ways && S[id].java ? PACKS : m.tip;
    $('#tip').replaceChildren(b, touch ? noKeys(line) : line);
    const what = on(id) ? m.do : null;
    act.hidden = !(what && what[0]);
    if (what) act.textContent = what[0];
    $('#say').hidden = !(what && what[1] === 'say');
  };
  act.addEventListener('click', () => { const w = by[tipFor].do; if (!w[2]) DO[w[1]](); });
  act.addEventListener('pointerdown', (e) => {
    const w = by[tipFor].do;
    if (!w[2]) return;
    act.setPointerCapture(e.pointerId);
    HOLD[w[1]](true);
    const up = () => { HOLD[w[1]](false); act.removeEventListener('pointerup', up); act.removeEventListener('pointercancel', up); };
    act.addEventListener('pointerup', up);
    act.addEventListener('pointercancel', up);
  });
  act.addEventListener('keydown', (e) => { const w = by[tipFor].do; if (w[2] && (e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); HOLD[w[1]](true); } });
  act.addEventListener('keyup', (e) => { const w = by[tipFor].do; if (w[2] && (e.key === ' ' || e.key === 'Enter')) HOLD[w[1]](false); });
  act.addEventListener('contextmenu', (e) => e.preventDefault());
  $('#time').addEventListener('click', DO.time);
  $('#say').addEventListener('submit', (e) => { e.preventDefault(); const box = $('#line'); if (box.value.trim()) say('<You> ' + box.value.trim()); box.value = ''; });

  // The shader's switch at the top of its sheet: off, its own, or a Java pack.
  const JAVA = 'A shader pack made for Minecraft Java.';
  const wayOf = (id) => (on(id) ? (S[id].java ? 2 : 1) : 0);
  const setWay = (id) => {
    const box = $('.src', $('#sheet'));
    if (!box || openId !== id) return;
    const at = wayOf(id);
    box.style.setProperty('--at', at);
    box.classList.toggle('lit', at > 0);
    $$('button', box).forEach((b, i) => { b.classList.toggle('on', i === at); b.setAttribute('aria-pressed', i === at); });
  };
  const flip = (id, to = !on(id)) => {
    S[id].on = to;
    if (to) {
      if (id === 'builderz') { scene.hill = true; scene.ghost = true; }
      if (['shader', 'dynamic_lights', 'block_outline', 'waypoints', 'crosshair', 'zoom'].includes(id)) toLake();
      if (id === 'dynamic_lights') { scene.night = true; S.shader.on = false; }
      if (id === 'debug_screen') scene.debug = true;
      if (id === 'chat_position') saidAt = now() - 3600;
      if (id === 'proximity_chat') { voiceFrom = now(); voiceMuted = false; }
      if (id === 'tab_list') { tally.tab = true; clearTimeout(flip.tab); flip.tab = setTimeout(() => { tally.tab = false; paint(); }, 2600); }
      if (id === 'death_recap') DO.death();
      if (id === 'kill_effects') DO.kill();
      if (id === 'hit_effects') DO.hit();
      if (id === 'stopwatch' && !tally.watching) DO.watch();
    } else {
      if (id === 'builderz') toLake();
      if (id === 'toggle_sneak') me.sneaking = false;
      if (id === 'game_hud') arrange(false);
      if (id === 'death_recap') tally.recap = 0;
    }
    paint();
    tip(id);
    setWay(id);
    const power = $('.power');
    if (power && openId === id) { power.setAttribute('aria-checked', to); $('span', power).textContent = by[id].name + (to ? ' is on' : ' is off'); }
  };

  /* ---- The menu: groups, search, the grid ---- */

  const grid = $('#grid');
  const GEAR = '<svg class="gear" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2.6M12 17.9v2.6M3.5 12h2.6M17.9 12h2.6M6 6l1.8 1.8M16.2 16.2L18 18M18 6l-1.8 1.8M7.8 16.2L6 18"/></svg>';
  const GROUPS = ['All', 'HUD', 'Visual', 'Utility'];
  let group = 0;
  $('#groups').style.setProperty('--n', 4);
  $('#groups').innerHTML = GROUPS.map((g, i) => '<button type="button" data-i="' + i + '">' + g + ' <small>' + (i ? MODS.filter((m) => m.group === g).length : MODS.length) + '</small></button>').join('');
  grid.innerHTML = MODS.map((m) => '<div class="m" data-id="' + m.id + '"><button type="button" class="face" aria-label="' + esc(m.name) + ' settings"><img src="img/i-' + m.id + '.webp" width="74" height="74" alt="">' + esc(m.name) + '</button>' + GEAR
    + '<button type="button" class="sw" role="switch" aria-checked="false" aria-label="' + esc(m.name) + '">Off</button></div>').join('') + '<p class="none" hidden>No module by that name.</p>';
  const sift = () => {
    const q = $('#find').value.trim().toLowerCase();
    let n = 0;
    $$('.m', grid).forEach((c) => {
      const m = by[c.dataset.id];
      const there = (!group || m.group === GROUPS[group]) && (!q || (m.name + ' ' + m.say).toLowerCase().includes(q));
      c.hidden = !there;
      n += there;
    });
    $('.none', grid).hidden = n > 0;
    $('#groups').style.setProperty('--at', group);
    $$('#groups button').forEach((b, i) => { b.classList.toggle('on', i === group); b.setAttribute('aria-pressed', i === group); });
  };
  $('#groups').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { group = +b.dataset.i; grid.scrollTop = 0; sift(); } });
  $('#find').addEventListener('input', sift);
  grid.addEventListener('click', (e) => {
    const card = e.target.closest('.m');
    if (!card) return;
    if (e.target.closest('.sw')) { const id = card.dataset.id; flip(id); if (openId && openId !== id) sheet(null); } else sheet(card.dataset.id);
  });

  /* ---- A module's settings ---- */

  const panel = $('#sheet');
  let openId = null;
  let cameFrom = null;
  const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
  const show = (v, how) => (how === '%' ? Math.round(v * 100) + '%' : how === 1 ? (+v).toFixed(1) : String(Math.round(v)));
  const pills = (k, l, v) => '<button type="button" role="switch" aria-checked="' + !!v + '" data-sw="' + k + '"><span>' + esc(l) + '</span><i class="pill"><i></i></i></button>';
  const row = (id, c) => {
    const [kind, k] = c;
    if (kind === 'sl') { const v = get(id, k); return '<label class="sl"><span>' + esc(c[2]) + '</span><output>' + show(v, c[6]) + '</output><input type="range" data-sl="' + k + '" data-how="' + c[6] + '" min="' + c[3] + '" max="' + c[4] + '" step="' + (c[6] === '%' ? .01 : c[6] === 1 ? .1 : 1) + '" value="' + v + '" style="--f:' + (v - c[3]) / (c[4] - c[3]) * 100 + '%"></label>'; }
    if (kind === 'sw') return '<div class="box">' + k.map(([a, l]) => pills(a, l, get(id, a))).join('') + '</div>';
    if (kind === 'look') return '<div class="look' + (S[id].back ? '' : ' off') + '"><div class="box">' + pills('back', k, S[id].back) + '</div><div' + (S[id].back ? '' : ' inert') + '>' + row(id, ['sl', 'solid', 'Background opacity', c[3], 1, .85, '%']) + '</div></div>';
    if (kind === 'ch') return '<div class="ch" style="--n:' + c[5] + '" role="group" aria-label="' + esc(c[2] || 'Style') + '">' + (c[2] ? '<p>' + esc(c[2]) + '</p>' : '') + '<div>' + c[3].map((n, i) => '<button type="button" data-ch="' + k + '" data-i="' + i + '" aria-pressed="' + (get(id, k) === i) + '">' + esc(n) + '</button>').join('') + '</div></div>';
    if (kind === 'go') return '<button type="button" class="act' + (c[3] ? ' main' : '') + '" data-go="' + k + '">' + esc(c[2]) + '</button>';
    if (kind === 'two') return '<div class="pair"><button type="button" class="act' + (c[3] ? ' main' : '') + '" data-go="' + k + '">' + esc(c[2]) + '</button><button type="button" class="act' + (c[6] ? ' main' : '') + '" data-go="' + c[4] + '">' + esc(c[5]) + '</button></div>';
    if (kind === 'key') return '<div class="key"><span>' + esc(k) + '</span><b>' + esc(c[2]) + '</b></div>';
    if (kind === 'tabs') { const at = S[id][k]; return '<div class="tabs" data-tabs="' + k + '" style="--n:' + c[2].length + ';--at:' + at + '">' + c[2].map((n, i) => '<button type="button" data-i="' + i + '" class="' + (i === at ? 'on' : '') + '" aria-pressed="' + (i === at) + '">' + esc(n) + '</button>').join('') + '</div><div class="pane">' + c[3][at].map((x) => row(id, x)).join('') + '</div>'; }
    if (kind === 'col') return '<div class="col" role="group" aria-label="Colour">' + ['ffffff', '000000', 'ff5555', 'ffaa00', 'ffff55', '55ff55', '00aa00', '55ffff', '91ddff', '5555ff', 'aa00aa', 'ff55ff', 'f78fb3', 'ffc857', 'aaaaaa', '555555']
      .map((h) => '<button type="button" data-col="' + h + '" style="--c:#' + h + '" aria-label="#' + h + '" aria-pressed="' + (!S[id].rgb && S[id].colour === h) + '"></button>').join('') + '</div>';
    if (kind === 'acc') return '<div class="col" role="group" aria-label="Accent">' + ACCENTS.map((h, i) => '<button type="button" data-acc="' + i + '" style="--c:' + h + '" aria-label="Accent ' + h + '" aria-pressed="' + (S.style.accent === i) + '"></button>').join('') + '</div>';
    if (kind === 'px') return S.crosshair.style === 3 ? '<div class="px" aria-hidden="true">' + Array.from({ length: 225 }, (x, i) => '<i class="' + (pixels.has(i) ? 'on' : '') + '"></i>').join('') + '</div><p class="no">Draw on it. Draw over a square again to take it away.</p>' : '';
    return '<p class="' + kind + '">' + esc(k) + '</p>';
  };
  // The light under the open tab is as wide as its name.
  const fit = (still) => {
    const t = $('.tabs', panel);
    if (!t) return;
    const b = $('.on', t);
    t.classList.toggle('still', !!still);
    t.style.setProperty('--x', b.offsetLeft - 3 + 'px');
    t.style.setProperty('--w', b.offsetWidth + 'px');
    if (still) { t.getBoundingClientRect(); t.classList.remove('still'); }
  };
  addEventListener('resize', () => fit(true));
  if (document.fonts) document.fonts.ready.then(() => fit(true));
  const rows = (id) => (by[id].ways && S[id].java ? by[id].java : by[id].set).map((c) => row(id, c)).join('');
  const sheet = (id, keep) => {
    const was = openId;
    const top = keep ? $('.body', panel).scrollTop : 0;
    openId = id;
    panel.classList.toggle('on', !!id);
    panel.inert = !id;
    document.body.classList.toggle('insheet', !!id);       // on a phone the bar at the foot makes room
    $('#style').classList.toggle('on', id === 'style');
    $('#modules').classList.toggle('on', id !== 'style');
    if (!id) { if (was && cameFrom && document.activeElement && panel.contains(document.activeElement)) cameFrom.focus(); return; }
    if (!keep) cameFrom = document.activeElement;
    const m = by[id];
    const style = id === 'style';
    panel.innerHTML = '<div class="name">' + (style ? '<span class="tile">' + $('.menu .tile').innerHTML + '</span>' : '<img src="img/i-' + id + '.webp" width="74" height="74" alt="">') + '<h2>' + esc(m.name) + '</h2><p>' + (style ? 'Colours and size' : m.group + ' module') + '</p><button type="button" class="round" data-close aria-label="Close the settings">' + CROSS + '</button></div><div class="body"><p>' + esc(m.ways && S[id].java ? JAVA : m.say) + '</p>'
      + (style ? '' : m.ways ? '<div class="src" role="group" aria-label="' + esc(m.name) + '">' + m.ways.map((n, i) => '<button type="button" data-way="' + i + '">' + esc(n) + '</button>').join('') + '</div>' : '<button type="button" class="power" role="switch" aria-checked="' + on(id) + '"><span>' + esc(m.name) + (on(id) ? ' is on' : ' is off') + '</span><i class="pill"><i></i></i></button>')
      + (m.keys || []).map(([l, k]) => row(id, ['key', l, k])).join('') + (m.ways ? '<div class="pane" data-rest>' + rows(id) + '</div>' : rows(id)) + '</div><div class="end"><span>Saved</span>' + (m.group === 'HUD' ? '<button type="button" class="edit" data-go="edit">Edit HUD</button>' : '') + '</div>';
    setWay(id);
    fit(true);
    const body = $('.body', panel);
    Array.from(body.children).forEach((n, i) => { if (keep) n.style.animation = 'none'; else n.style.setProperty('--i', i); });
    body.scrollTop = top;
    if (!keep) { panel.focus({ preventScroll: true }); if (id === 'builderz' && on(id)) { scene.hill = true; paint(); } else if (scene.hill && id !== 'builderz' && !style) { toLake(); paint(); } tip(id); }
    slow();
  };
  panel.addEventListener('input', (e) => {
    const r = e.target.closest('[data-sl]');
    if (!r) return;
    put(openId, r.dataset.sl, +r.value);
    r.style.setProperty('--f', (r.value - r.min) / (r.max - r.min) * 100 + '%');
    $('output', r.parentNode).textContent = show(r.value, r.dataset.how === '1' ? 1 : r.dataset.how);
    if (openId === 'crosshair' || openId === 'shader' || openId === 'zoom') toLake();
    paint();
  });
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('close' in d) sheet(null);
    else if (b.classList.contains('power')) flip(openId);
    else if (d.way) {
      const java = S[openId].java;
      if (+d.way) S[openId].java = d.way === '2';
      flip(openId, d.way !== '0');
      if (S[openId].java !== java) {
        $('.body > p', panel).textContent = S[openId].java ? JAVA : by[openId].say;
        const rest = $('[data-rest]', panel);
        rest.innerHTML = rows(openId);
        rest.style.animation = 'none';
        rest.getBoundingClientRect();
        rest.style.cssText = '--i:0';
        fit(true);
      }
    }
    else if (d.sw) { const v = !get(openId, d.sw); put(openId, d.sw, v); b.setAttribute('aria-checked', v); const look = d.sw === 'back' && b.closest('.look'); if (look) { look.classList.toggle('off', !v); look.lastElementChild.inert = !v; } if (openId === 'block_outline') $$('[data-col]', panel).forEach((n) => n.setAttribute('aria-pressed', !v && n.dataset.col === S.block_outline.colour)); paint(); }
    else if (d.ch) {
      put(openId, d.ch, +d.i);
      $$('[data-ch="' + d.ch + '"]', panel).forEach((n) => n.setAttribute('aria-pressed', n === b));
      if (openId === 'minimap' && d.ch === 'style') { S.minimap.letters = d.i === '1'; sheet(openId, true); }
      if (openId === 'crosshair') sheet(openId, true);
      paint();
      if (openId === 'kill_effects' && d.ch === 'effect') DO.kill();
      if (openId === 'hit_effects') DO.hit();
    } else if (b.parentNode.dataset.tabs) { S[openId][b.parentNode.dataset.tabs] = +d.i; b.parentNode.style.setProperty('--at', d.i); $$('button', b.parentNode).forEach((n) => { n.classList.toggle('on', n === b); n.setAttribute('aria-pressed', n === b); }); fit(); const c = by[openId].set.find((x) => x[0] === 'tabs'); b.parentNode.nextElementSibling.innerHTML = c[3][+d.i].map((x) => row(openId, x)).join(''); }
    else if (d.col) { S.block_outline.colour = d.col; S.block_outline.rgb = false; sheet(openId, true); paint(); }
    else if (d.acc) { S.style.accent = +d.acc; S.style.rainbow = false; sheet(openId, true); paint(); }
    else if (d.go) DO[d.go]();
  });
  // The crosshair's paint grid: the first square says whether this stroke draws or takes away.
  panel.addEventListener('pointerdown', (e) => {
    const box = e.target.closest('.px');
    if (!box) return;
    const cells = Array.from(box.children);
    let adding = null;
    const dab = (ev) => {
      const r = box.getBoundingClientRect();
      const x = Math.floor((ev.clientX - r.left) / r.width * 15);
      const y = Math.floor((ev.clientY - r.top) / r.height * 15);
      if (x < 0 || y < 0 || x > 14 || y > 14) return;
      const i = y * 15 + x;
      if (adding === null) adding = !pixels.has(i);
      if (adding) pixels.add(i); else pixels.delete(i);
      cells[i].classList.toggle('on', adding);
      drawAim();
    };
    box.setPointerCapture(e.pointerId);
    dab(e);
    box.addEventListener('pointermove', dab);
    box.addEventListener('lostpointercapture', () => box.removeEventListener('pointermove', dab), { once: true });
  });

  /* ---- Opening and closing ---- */

  const openMenu = (is) => {
    scene.open = is;
    if (is) { scene.begun = true; arrange(false); }
    stage.classList.toggle('docked', is && !narrow.matches);
    stage.classList.toggle('begun', scene.begun);
    $('#menu').inert = !is && !narrow.matches;
    $('#hello').inert = scene.begun;
    $('#bar').inert = !scene.begun;
    $('#reopen').hidden = is;
    if (!is) sheet(null);
    if (is && !tipFor) tip('keystrokes');
    size();
  };
  const begin = () => {
    openMenu(true);
    if (narrow.matches) stage.scrollIntoView({ block: 'start' });
    else $('#menu').focus({ preventScroll: true });
  };
  $('#open').addEventListener('click', begin);
  $('#reopen').addEventListener('click', () => openMenu(true));
  $('#close').addEventListener('click', () => { openMenu(false); tell('Press M to bring the menu back.'); act.hidden = true; $('#say').hidden = true; });
  $('#style').addEventListener('click', () => sheet(openId === 'style' ? null : 'style'));
  $('#modules').addEventListener('click', () => sheet(null));

  /* ---- Edit HUD: take a piece and put it where you want it ---- */

  let snap = true;
  const arrange = (is) => {
    if (scene.editing === is) return;
    if (is && scene.open && !narrow.matches) { openMenu(false); scene.back = true; }
    if (is) { sheet(null); scene.begun = true; stage.classList.add('begun'); $('#bar').inert = false; }
    scene.editing = is;
    stage.classList.toggle('editing', is);
    $('#arrange').hidden = !is;
    if (is) { tell('Drag any piece. The menu comes back when you press Done.'); act.hidden = true; $('#say').hidden = true; if (narrow.matches) screenBox.scrollIntoView({ block: 'start' }); }
    paint();
    if (!is && scene.back) { scene.back = false; openMenu(true); if (tipFor) tip(tipFor); }
  };
  $('#edit').addEventListener('click', () => arrange(true));
  $('#done').addEventListener('click', () => arrange(false));
  $('#snap').addEventListener('click', (e) => { snap = !snap; e.currentTarget.setAttribute('aria-checked', snap); });
  hud.addEventListener('pointerdown', (e) => {
    const w = scene.editing && e.target.closest('.w');
    if (!w || w.classList.contains('still')) return;
    e.preventDefault();
    const room = hud.getBoundingClientRect();
    const box = w.getBoundingClientRect();
    const dx = e.clientX - box.left;
    const dy = e.clientY - box.top;
    const space = [Math.max(1, room.width - box.width), Math.max(1, room.height - box.height)];
    const others = Object.values(W).filter((o) => o !== w && o.classList.contains('on')).map((o) => o.getBoundingClientRect());
    const lines = [document.createElement('i'), document.createElement('i')];
    lines[0].className = 'guide v';
    lines[1].className = 'guide h';
    w.classList.add('held');
    w.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const at = [clamp(ev.clientX - dx - room.left, 0, space[0]), clamp(ev.clientY - dy - room.top, 0, space[1])];
      [0, 1].forEach((i) => {
        lines[i].remove();
        if (!snap) return;
        const size2 = i ? box.height : box.width;
        const from = i ? room.top : room.left;
        const stops = [[0, 0], [space[i] / 2, (i ? room.height : room.width) / 2], [space[i], i ? room.height : room.width]];
        others.forEach((o) => { const a = (i ? o.top : o.left) - from; const b = (i ? o.bottom : o.right) - from; stops.push([a, a], [b - size2, b], [b + 8, b + 8]); });
        const near2 = stops.filter(([p]) => p >= 0 && p <= space[i] && Math.abs(p - at[i]) < 9).sort((a, b) => Math.abs(a[0] - at[i]) - Math.abs(b[0] - at[i]))[0];
        if (near2) { at[i] = near2[0]; lines[i].style[i ? 'top' : 'left'] = near2[1] + 'px'; hud.append(lines[i]); }
      });
      w.style.setProperty('--x', at[0] / space[0]);
      w.style.setProperty('--y', at[1] / space[1]);
    };
    w.addEventListener('pointermove', move);
    w.addEventListener('lostpointercapture', () => { w.removeEventListener('pointermove', move); w.classList.remove('held'); lines.forEach((l) => l.remove()); }, { once: true });
  });

  /* ---- Keys and mouse ---- */

  const light = (k, is) => { const n = $('[data-k="' + k + '"]', W.keystrokes); if (n) n.classList.toggle('down', is); };
  const press = (k, is) => {
    if (!!keys[k] === is) return;
    keys[k] = is;
    if (k === 'g' && is && on('proximity_chat')) voiceSoft = !voiceSoft;
    if (k === 'shift') {
      if (on('toggle_sneak')) { if (is) me.sneaking = !me.sneaking; } else me.sneaking = is;
      light('shift', me.sneaking);
      if (is && on('toggle_sneak')) tell(me.sneaking ? 'Sneaking, and no key held. Tap again to stand up.' : 'Standing again.');
      return;
    }
    light(k, is);
  };
  const KEY = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', Space: 'space', ShiftLeft: 'shift', ShiftRight: 'shift', KeyC: 'c', KeyV: 'v', KeyG: 'g', ArrowUp: '', ArrowDown: '' };
  const inView = () => stage.getBoundingClientRect().bottom > innerHeight * .4;
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !inView()) return;
    const typing = e.target.matches('input:not([type="range"])');
    if (e.key === 'Escape') {
      if (typing) e.target.blur();
      if (scene.editing) arrange(false); else if (openId) sheet(null); else if (scene.open && !narrow.matches) openMenu(false);
      return;
    }
    if (typing) return;
    if (e.code === 'KeyM' && !e.repeat) { e.preventDefault(); if (scene.editing) arrange(false); else if (!scene.begun) begin(); else if (!narrow.matches) openMenu(!scene.open); return; }
    if (e.code === 'F3' && on('debug_screen')) { e.preventDefault(); scene.debug = !scene.debug; paint(); return; }
    if (e.code === 'F9' && on('proximity_chat')) { e.preventDefault(); if (!e.repeat) voiceMuted = !voiceMuted; return; }
    if (e.code === 'KeyT' && on('chat_position')) { e.preventDefault(); tip('chat_position'); $('#line').focus(); return; }
    if (e.code === 'Tab' || !KEY[e.code]) return;
    if (e.code === 'Space' && (e.target.closest('button, a, input') || !scene.begun)) return;
    if (e.code === 'Space') e.preventDefault();
    press(KEY[e.code], true);
  });
  addEventListener('keyup', (e) => { if (KEY[e.code]) press(KEY[e.code], false); });
  const letGo = () => Object.keys(keys).forEach((k) => press(k, false));
  addEventListener('blur', letGo);

  const screenBox = $('#screen');
  screenBox.addEventListener('contextmenu', (e) => { if (!e.target.closest('input, a')) e.preventDefault(); });
  screenBox.addEventListener('pointerdown', (e) => {
    if (scene.editing) return;
    const key = e.target.closest('.keys [data-k]');
    if (key) {
      e.preventDefault();
      const k = key.dataset.k;
      key.setPointerCapture(e.pointerId);
      press(k, true);
      if (k === 'lmb' || k === 'rmb') tally[k === 'lmb' ? 'left' : 'right'].push(now());
      key.addEventListener('lostpointercapture', () => press(k, false), { once: true });
      return;
    }
    if (e.target.closest('.bar, .hello, .arrange') || e.button === 1) return;
    const k = e.button === 2 ? 'rmb' : 'lmb';
    const r = screenBox.getBoundingClientRect();
    press(k, true);
    tally[k === 'lmb' ? 'left' : 'right'].push(now());
    if (k === 'lmb') {
      tally.combo++;
      tally.hits++;
      tally.best = Math.max(tally.best, tally.combo);
      tally.last = now();
      tally.reach = rnd(1.9, 2.98);
      hit(e.clientX - r.left, e.clientY - r.top);
    }
    slow();
  });
  ['pointerup', 'pointercancel'].forEach((n) => addEventListener(n, () => { if (keys.lmb) setTimeout(() => press('lmb', false), 60); if (keys.rmb) setTimeout(() => press('rmb', false), 60); }));

  /* ---- Every frame ---- */

  const world = $('#world');
  const graph = $('canvas', W.fps_graph);
  const size = () => {
    const w = screenBox.clientWidth;
    const h = screenBox.clientHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    fx.width = w * dpr;
    fx.height = h * dpr;
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    const docked = stage.classList.contains('docked');
    const menuW = docked ? $('#menu').offsetWidth + 48 : 24;
    const room = narrow.matches ? w - 28 : w - 116 - menuW;
    unit = clamp(Math.min(room / 740, h / 780), .62, 1.15);
    stage.style.setProperty('--k', unit.toFixed(3));
    me.to = narrow.matches ? (w > 700 ? 48 : 0) : docked ? 116 + room / 2 - w / 2 : 46;
    aim.style.left = narrow.matches ? '50%' : '';
    if (still || !me.sized) { me.shift = me.to; me.sized = true; }
    paint();
  };

  let before = 0;
  let count = 0;
  let since = 0;
  let quarter = 0;
  let running = false;
  const frame = (t) => {
    if (!running) return;
    const gap = t - before;
    const dt = Math.min(.05, gap / 1000);
    before = t;
    if (gap > 0 && gap < 400) { ms.push(gap); if (ms.length > 180) ms.shift(); }
    count++;
    if (t - since >= 1000) { fps = count * 1000 / (t - since); count = 0; since = t; }
    const ease = (rate) => 1 - Math.exp(-dt * rate);

    // walking: west is ahead, over the lake to Home
    const ahead = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
    const side = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
    const going = ahead || side;
    const sprint = on('toggle_sprint') && keys.w && !me.sneaking;
    const speed = me.sneaking ? 1.3 : sprint ? 5.6 : 4.3;
    if (going) {
      const l = Math.hypot(ahead, side);
      me.x = clamp(me.x - ahead / l * speed * dt, 52, 180);
      me.z = clamp(me.z - side / l * speed * dt, -350, -255);
      me.step += dt * speed * 1.55;
    }
    me.walk += ((keys.w ? 1 : keys.s ? -.35 : 0) - me.walk) * ease(1.6);
    me.sprint += ((sprint ? 1 : 0) - me.sprint) * ease(7);
    me.sink += ((me.sneaking ? 1 : 0) - me.sink) * ease(14);
    const far2 = on('zoom') && keys.c ? Math.tan(35 * Math.PI / 180) / Math.tan(S.zoom.fov / 2 * Math.PI / 180) : 1;
    me.zoom += (far2 - me.zoom) * ease(4.2 / S.zoom.time);
    me.shift += (me.to - me.shift) * ease(6.5);
    me.roll = Math.max(0, me.roll - dt * 2.1);
    const bob = going && !still && !me.sneaking ? 1 : 0;
    me.bob = (me.bob || 0) + (bob - (me.bob || 0)) * ease(9);
    const tilt = Math.sin(me.roll * Math.PI) * me.roll * -9;
    const bx = Math.sin(me.step * Math.PI) * 4 * me.bob;
    const byy = Math.abs(Math.cos(me.step * Math.PI)) * 5 * me.bob;
    const scale = me.zoom * (1.03 + me.walk * .045 - me.sprint * .03);
    world.style.transform = 'translate(-50%,-48.1%) translate(' + (me.shift + bx).toFixed(2) + 'px,' + (byy - me.sink * 16 * unit).toFixed(2) + 'px) rotate(' + tilt.toFixed(3) + 'deg) scale(' + scale.toFixed(4) + ')';

    // the land under the minimap, the waypoint's size
    if (on('minimap')) {
      const map = $('.map', W.minimap);
      const room = Math.max(0, map.slack);
      let px = (me.x - 128.5) * .9;
      let pz = (me.z + 302.5) * .9;
      const l = Math.hypot(px, pz);
      if (l > room) { px *= room / l; pz *= room / l; }
      const img = $('.turn img', map);
      const per = img.offsetWidth / 204;
      const to = 'translate(-50%,-50%) translate(' + (-px * per).toFixed(2) + 'px,' + (-pz * per).toFixed(2) + 'px)';
      img.style.transform = to;
      $('.grid2', map).style.transform = to;
    }
    if (on('waypoints')) way.style.setProperty('--s', ([.75, 1, 1.3][S.waypoints.size] * (S.waypoints.shrink ? clamp(70 / distance(), .62, 1.25) : 1.15) / Math.max(1, me.zoom * .8)).toFixed(3));
    if (S.style.rainbow) { stage.style.setProperty('--hue', (t / 22) % 360); stage.style.setProperty('--icon', (t / 22) % 360 - 198); }
    if (on('block_outline') && S.block_outline.rgb) stage.style.setProperty('--spin', (t / 14 * S.block_outline.speed) % 360);

    if (on('fps_graph') && ms.length > 8) {
      const w = graph.clientWidth;
      const h = graph.clientHeight;
      if (graph.width !== w * 2) { graph.width = w * 2; graph.height = h * 2; }
      const g = graph.getContext('2d');
      const mean = ms.reduce((a, b) => a + b, 0) / ms.length;
      const top = Math.max(mean * 2, Math.max(...ms) * 1.05);
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.clearRect(0, 0, w, h);
      g.strokeStyle = getComputedStyle(stage).getPropertyValue('--pale') || '#91ddff';
      if (!/^#|^rgb/.test(g.strokeStyle)) g.strokeStyle = '#91ddff';
      g.strokeStyle = S.style.rainbow ? g.strokeStyle : ACCENTS[S.style.accent];
      g.lineWidth = 1.5;
      g.beginPath();
      ms.forEach((v, i) => { const x = i / (ms.length - 1) * w; const y = h - h * Math.min(1, v / top); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.stroke();
    }
    if (on('proximity_chat')) voiceTick(t);
    particles(dt);
    if (t - quarter > 120) { quarter = t; slow(); chatTick(); }
    requestAnimationFrame(frame);
  };
  const run = (is) => { if (is === running) return; running = is; if (is) { before = now(); since = before; count = 0; requestAnimationFrame(frame); } else letGo(); };
  let seen = true;
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; run(seen && !document.hidden); }).observe(screenBox);
  document.addEventListener('visibilitychange', () => run(seen && !document.hidden));
  addEventListener('resize', () => openMenu(scene.open));
  narrow.addEventListener('change', () => openMenu(scene.open));

  /* ---- Start: FPS and Keystrokes on, as in the game. A link can name a module: menu.html#minimap ---- */

  sift();
  openMenu(false);
  const asked = () => {
    const id = location.hash.slice(1);
    if (!S[id] || id === 'style') return;
    openMenu(true);
    if (!on(id)) flip(id, true);
    sheet(id);
    const card = $('.m[data-id="' + id + '"]', grid);
    if (card && !narrow.matches) grid.scrollTop = card.offsetTop - grid.offsetTop - 60;
  };
  asked();
  addEventListener('hashchange', asked);
  run(true);
})();
