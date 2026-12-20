/* Rime website: the launcher you can try, on the home page. A copy of the real one that works here: the same pages,
   sizes and words, measured in the launcher's own window of 1200 by 750. It starts nothing on the visitor's PC. The
   player counts, worlds and replays are examples.

   After a release, raise RIME and OLDER below, and NEWS if the launcher's What's new has changed. */

(() => {
  const root = document.querySelector('#try-launcher');
  if (!root) return;

  const RIME = '0.2.57', OLDER = '0.2.56';
  const HEADLINE = 'A whole new launcher';
  const NEWS = [
    ['New launcher', "A fresh look, to match Rime's menu."],
    ['Servers on the side', 'Hover for player counts, click to join.'],
    ['Continue', 'Opens the world you played last.'],
    ['Library', 'All your worlds and replays in one place.'],
    ['Versions', 'Pick another one and switch on one page.']];
  const SERVERS = [['hive', 'The Hive', 21847, '#2c2513'], ['cubecraft', 'CubeCraft', 10680, '#14273a'], ['witherbe', 'WitherBE', 64, '#1d1e26'],
    ['lifeboat', 'Lifeboat', 3905, '#2b1a1a'], ['galaxite', 'Galaxite', 1288, '#1d1a38'], ['mineville', 'Mineville', 2046, '#1a2a1c']];
  const VERSIONS = [['1.26.71', '1.26.7101.0'], ['1.26.70', '1.26.7003.0'], ['1.26.65', '1.26.6501.0'], ['1.26.63', '1.26.6301.0'], ['1.26.62', '1.26.6201.0'],
    ['1.26.60', '1.26.6005.0'], ['1.26.52', '1.26.5203.0'], ['1.26.51', '1.26.5101.0'], ['1.26.50', '1.26.5004.0'], ['1.26.45', '1.26.4501.0'],
    ['1.26.44', '1.26.4403.0'], ['1.26.42', '1.26.4201.0'], ['1.26.40', '1.26.4005.0'], ['1.26.33', '1.26.3301.0']];
  const worlds = [['Frostvale', '2 hours ago'], ['Skyblock with friends', 'Yesterday'], ['Creative testing', '4 days ago'], ['The Long Winter', 'Last week'],
    ['Redstone lab', '2 weeks ago'], ['Parkour practice', '3 weeks ago'], ['Old survival', 'Last month']];
  const replays = [['Last night', 'Yesterday', '10:23', '10 min 23 s'], ['Boat race', '2 days ago', '17:34', '17 min 34 s'], ['Castle, first day', '3 days ago', '24:45', '24 min 45 s'],
    ['The long jump', '4 days ago', '3:12', '3 min 12 s'], ['Ender Dragon', '5 days ago', '31:56', '31 min 56 s'], ['House tour', 'Last week', '8:07', '8 min 7 s']];
  const ACCENTS = ['#91ddff', '#7fb8ff', '#8ff0d0', '#b9a6ff', '#e6f4fb'];

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(max-width: 560px)');
  const PLAY = '<svg class="play" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2.8v14.4a1 1 0 001.5.85l11.7-7.2a1 1 0 000-1.7L6.5 1.95A1 1 0 005 2.8z"/></svg>';
  const line = (cls, d) => '<svg class="ln ' + cls + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
  const TICK = line('tick', 'M5 12.5l4.7 4.7L19 7.5');
  const CROSS = line('cross', 'M6.5 6.5l11 11M17.5 6.5l-11 11');

  /* ---- The window ---- */

  const row = (name, hint, control) => '<div class="lset"><p><b>' + name + '</b>' + hint + '</p>' + control + '</div>';
  const flip = (id, name, on) => '<button type="button" class="lflip" role="switch" data-flip="' + id + '" aria-label="' + name + '" aria-checked="' + on + '"></button>';

  root.innerHTML = `
<div class="lw" data-page="home" data-game="ready">
  <div class="lsky" aria-hidden="true"><i></i><i></i><i></i></div>
  <div class="lin">
    <nav class="ltabs" aria-label="The launcher's pages">
      <button type="button" data-open="home">Home</button><button type="button" data-open="versions">Versions</button><button type="button" data-open="library">Library</button>
    </nav>
    <div class="ltop">
      <button type="button" class="lpill" data-do="update" hidden>${line('', 'M12 4v14M6 12.500l6 6 6-6')}<span></span></button>
      <button type="button" class="lme" data-do="me" aria-expanded="false"><img src="img/l-head.png" width="28" height="28" alt="">RimePlayer</button>
      <button type="button" class="lwin" data-do="hide" aria-label="Minimise">${line('', 'M6.5 12h11')}</button>
      <button type="button" class="lwin shut" data-do="hide" aria-label="Close">${CROSS}</button>
    </div>
    <p class="lnote" aria-live="polite"></p>

    <div class="lpage" data-is="home">
      <svg class="lmark word" viewBox="0 0 860 170" aria-hidden="true"><defs>
        <linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset=".32" stop-color="#fff"/><stop class="foot" offset=".82"/></linearGradient>
        <clipPath id="lc"><text x="0" y="132">Rime</text><text class="wide" x="393" y="132">Client</text></clipPath></defs>
        <text x="0" y="132" fill="url(#lg)">Rime</text><text class="o wide" x="393" y="132">Client</text>
        <g clip-path="url(#lc)"><rect class="shine" width="190" height="180" fill="url(#l)" opacity=".5" transform="skewX(-22)"/></g></svg>
      <div class="lbig lgo"><i class="fill"></i>
        <button type="button" data-do="launch"><b>${PLAY}<span>Launch</span></b><small></small></button>
        <button type="button" class="ver" data-open="versions" aria-label="Versions"><span></span>${line('', 'M6 9l6 6 6-6')}</button>
      </div>
      <button type="button" class="lflat lcont" data-do="continue"><small>Continue</small><b></b><span class="ldisc">${PLAY}</span></button>
      <button type="button" class="lflat lnews" data-open="news"><small>What's new</small><b>${HEADLINE}</b>${line('', 'M9 6l6 6-6 6')}</button>
    </div>

    <div class="lpage" data-is="versions">
      <p class="ltitle">Minecraft<br><span class="which"></span></p>
      <ul class="lwarn"><li>Minecraft has to be closed.</li><li>Your worlds are backed up first.</li><li>Windows downloads it from Microsoft.</li><li>Worlds from a newer version may not open.</li><li>Windows may update Minecraft again later.</li></ul>
      <div class="lbig lflat lhere">${TICK}<b>Installed</b></div>
      <div class="lbig lbusy"><i class="fill"></i><b>Switching</b><small></small></div>
      <button type="button" class="lbig lice lswitch" data-do="switch"><b>Switch</b></button>
      <button type="button" class="lflat lside2" data-do="cancel">Cancel</button>
      <div class="lflat lcard"><div class="lrows" data-list="versions"></div><i class="lthumb"></i></div>
    </div>

    <div class="lpage" data-is="library">
      <button type="button" class="ltitle" data-side="worlds">Worlds</button>
      <button type="button" class="ltitle two2" data-side="replays">Replays</button>
      <button type="button" class="lbig lice lplay" data-do="play"><b>${PLAY}<span>Play</span></b></button>
      <p class="lpicked"><b></b><span></span></p>
      <div class="lflat lcard"><div class="lrows" data-list="library"></div><i class="lthumb"></i></div>
    </div>

    <div class="lpage" data-is="settings">
      <p class="ltitle two2">Settings</p>
      <div class="lbig lflat labout"><p><b>Rime ${RIME}</b><span>Up to date</span></p><button type="button" class="lsmall" data-do="check">Check</button></div>
      <button type="button" class="lflat lside2" data-do="licenses">Licenses</button>
      <div class="lflat lcard sets">
        ${row('Accent', 'Used here and in the in-game menu.', '<div class="laccents"><i></i>' + ACCENTS.map((c, i) => '<button type="button" data-accent="' + i + '" style="background:' + c + '" aria-label="Accent ' + (i + 1) + '" aria-pressed="' + !i + '"></button>').join('') + '</div>')}
        ${row('Discord Rich Presence', 'Shares your world or server and session time.', flip('discord', 'Discord Rich Presence', true))}
        ${row('Snap HUD to grid', 'Widgets line up on a grid while you arrange them.', flip('snap', 'Snap HUD to grid', true))}
        ${row('Reduced motion', 'Stops the moving light and the animations.', flip('reduced', 'Reduced motion', false))}
        ${row('Keep Rime in the tray', 'Closing the launcher hides it by the clock.', flip('tray', 'Keep Rime in the tray', true))}
        ${row('Rime folder', 'Where Rime and your settings are kept.', '<button type="button" class="lsmall" data-do="folder">Open</button>')}
      </div>
    </div>

    <div class="lpage" data-is="news">
      <p class="lover2">Rime ${RIME}</p>
      <p class="ltitle two2">What's new</p>
      <a class="lbig lflat ldiscord" data-discord2 target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.317 4.37a19.8 19.8 0 00-4.885-1.515.07.07 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.3 18.3 0 00-5.487 0 12.6 12.6 0 00-.617-1.25.08.08 0 00-.079-.037A19.7 19.7 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.058a.08.08 0 00.031.056 19.900 19.900 0 005.993 3.030.08.08 0 00.084-.028 14.100 14.100 0 001.226-1.994.08.08 0 00-.041-.106 13.100 13.100 0 01-1.872-.892.08.08 0 01-.008-.128 10 10 0 00.372-.292.07.07 0 01.077-.010c3.928 1.793 8.180 1.793 12.062 0a.07.07 0 01.078.010c.12.098.246.198.373.292a.08.08 0 01-.006.127 12.300 12.300 0 01-1.873.892.08.08 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.08.08 0 00.084.028 19.800 19.800 0 006.002-3.030.08.08 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.660a.06.06 0 00-.031-.030zM8.020 15.330c-1.183 0-2.157-1.085-2.157-2.419s.956-2.419 2.157-2.419c1.210 0 2.176 1.096 2.157 2.420 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419s.955-2.419 2.157-2.419c1.210 0 2.176 1.096 2.157 2.420 0 1.333-.946 2.418-2.157 2.418z"/></svg>Join our Discord</a>
      <div class="lflat lcard items">${NEWS.map((n) => '<p><b>' + n[0] + '</b>' + n[1] + '</p>').join('')}</div>
    </div>

    <div class="lside">
      <div class="lglass"><svg viewBox="0 0 40 40" aria-hidden="true"><rect x="7" y="8" width="9.5" height="27" rx="4.7" transform="rotate(-24 11.7 21.5)"/><rect x="22" y="4" width="9.5" height="27" rx="4.7" fill="#eff7fd" transform="rotate(-24 26.7 17.5)"/></svg></div>
      <button type="button" class="lbar" tabindex="-1" aria-hidden="true"><b></b><span><i></i><strong></strong>playing</span>${line('arrow', 'M5 12h14M13 6l6 6-6 6')}</button>
      ${SERVERS.map((s, i) => '<button type="button" class="lserver" data-server="' + i + '" style="top:' + (95 + i * 66) + 'px" aria-label="' + s[1] + ', join"><span style="background:' + s[3] + '"><img src="img/l-' + s[0] + '.webp" width="32" height="32" alt=""></span></button>').join('')}
      <button type="button" class="lgear" data-open="settings" aria-label="Settings">${line('', 'M12 8.8a3.2 3.2 0 100 6.4 3.2 3.2 0 000-6.4zM12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1')}</button>
    </div>

    <div class="lmecard" hidden><img src="img/l-head.png" width="40" height="40" alt=""><p><b>RimePlayer</b>Xbox account</p><p class="say">You sign in once, to register your key. It puts your own name and face here.</p></div>
    <div class="ldim" hidden></div>
    <div class="lsheet" data-sheet="update" role="dialog" aria-label="Update available" hidden>
      <button type="button" class="lx" data-do="later" aria-label="Close">${CROSS}</button>
      <p class="top2">Update available</p><h3>Rime ${RIME}</h3>
      <ul>${NEWS.map((n) => '<li>' + n[0] + '</li>').join('')}</ul>
      <div class="foot"><p>You have ${OLDER}</p><button type="button" class="lsmall" data-do="later">Later</button><button type="button" class="lsmall ice" data-do="now">Update now</button></div>
      <div class="bar" hidden><p></p><i><b></b></i></div>
    </div>
    <div class="lsheet" data-sheet="licenses" role="dialog" aria-label="Licenses" hidden>
      <button type="button" class="lx" data-do="later" aria-label="Close">${CROSS}</button>
      <h3>Licenses</h3><p class="say">Rime is built with other people's open software. In the launcher, each licence is here to read in full, so its folder holds only Rime's own files.</p>
    </div>
  </div>

  <div class="lgame" aria-hidden="true">
    <img class="pic2" alt="">
    <div class="lhud" aria-hidden="true"><p>144 <small>FPS</small></p><p><small>XYZ</small> 212, 71, -48</p><div class="k"><i class="down">W</i><i>A</i><i>S</i><i>D</i><i class="w2">SPACE</i></div>
      <div class="m"><img alt=""><svg viewBox="0 0 24 24"><path d="M12 3l7 18-7-5-7 5z"/></svg></div></div>
    <div class="lafter"><p><b></b><span></span></p><a class="btn main"></a><button type="button" class="btn" data-do="back">Back to the launcher</button></div>
  </div>
  <div class="ltray" hidden><p>Rime is still there, by the clock.</p><button type="button" class="btn main" data-do="show">Open Rime</button></div>
</div>`;

  const lw = root.firstElementChild;
  const $ = (sel) => lw.querySelector(sel);
  const $$ = (sel) => Array.from(lw.querySelectorAll(sel));
  const S = { page: 'home', version: 0, picked: -1, busy: false, side: 'worlds', world: 0, replay: 0, game: 'ready', updating: false };

  /* ---- Its size: the window is drawn at its own size and scaled to the room there is ---- */

  const fit = () => lw.style.setProperty('--s', root.clientWidth / (phone.matches ? 520 : 1200));
  fit();
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(root); else addEventListener('resize', fit);

  /* ---- One line above a page's name: what Rime is doing ---- */

  let noteGone = 0;
  const note = (words, ms) => {
    const n = $('.lnote');
    clearTimeout(noteGone);
    if (words) n.textContent = words;
    n.classList.toggle('on', !!words);
    if (words && ms) noteGone = setTimeout(() => note(''), ms);
  };

  /* ---- Pages ---- */

  const asks = document.querySelectorAll('[data-ask]');
  const told = (what) => asks.forEach((b) => { b.classList.toggle('on', b.dataset.ask === what); });
  const open = (page) => {
    S.page = page;
    lw.dataset.page = page;
    const tab = page === 'news' ? 'home' : page;
    $$('.ltabs button, .lgear').forEach((b) => { if (b.dataset.open === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $$('.lpage').forEach((p) => { p.inert = p.dataset.is !== page; });
    if (page !== 'versions') S.picked = -1;
    if (!S.busy && S.game === 'ready') note('');
    paintVersions();
    cover();
    told(page === 'versions' || page === 'library' ? page : '');
  };

  /* ---- The servers: a bar stretches out of the panel at the one pointed at, glides to the next, and joins ---- */

  let slot = -1, shownSlot = 0, counted = 0, counting = 0, swap = 0;
  const count = (to) => {
    cancelAnimationFrame(counting);
    const from = counted, begin = performance.now();
    const step = (now) => {
      const t = still ? 1 : Math.min(1, (now - begin) / 600), e = 1 - Math.pow(1 - t, 3);
      counted = Math.round(from + (to - from) * e);
      $('.lbar strong').textContent = counted.toLocaleString('en-US');
      if (t < 1) counting = requestAnimationFrame(step);
    };
    counting = requestAnimationFrame(step);
  };
  // What lies under the open bar steps back, so that the words on the bar stay easy to read.
  const cover = () => {
    const top = 98 + slot * 66, tall = phone.matches;
    $$('.ltitle, .lwarn, .lmark').forEach((n) => n.classList.remove('under'));
    if (slot < 0 || tall) return;
    const scale = lw.getBoundingClientRect().height / lw.offsetHeight || 1, from = lw.getBoundingClientRect().top;
    $$('.lpage[data-is="' + S.page + '"] .ltitle, .lpage[data-is="' + S.page + '"] .lwarn').forEach((n) => {
      const r = n.getBoundingClientRect(), a = (r.top - from) / scale, b = (r.bottom - from) / scale;
      n.classList.toggle('under', Math.min(b, top + 60) - Math.max(a + 10, top) > 4);
    });
  };
  const point = (i) => {
    if (i === slot) return;
    const bar = $('.lbar'), was = slot;
    slot = i;
    cover();
    $$('.lserver').forEach((b, k) => b.classList.toggle('on', k === i));
    clearTimeout(swap);
    if (i < 0) { bar.classList.remove('on'); return; }
    if (was < 0 && !bar.classList.contains('on')) { bar.style.transition = 'none'; bar.style.top = (98 + i * 66) + 'px'; bar.getBoundingClientRect(); bar.style.transition = ''; counted = 0; }
    bar.style.top = (98 + i * 66) + 'px';
    const words = () => { shownSlot = i; bar.querySelector('b').textContent = SERVERS[i][1]; bar.classList.remove('turn'); count(SERVERS[i][2]); };
    if (was < 0 || shownSlot === i) words(); else { bar.classList.add('turn'); swap = setTimeout(words, 150); }
    bar.classList.add('on');
  };
  const side = $('.lside');
  side.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const b = e.target.closest('.lserver');
    if (b) point(+b.dataset.server); else if (!e.target.closest('.lbar')) point(-1);
  });
  side.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') point(-1); });
  side.addEventListener('focusin', (e) => { const b = e.target.closest('.lserver'); if (b && b.matches(':focus-visible')) point(+b.dataset.server); });
  side.addEventListener('focusout', () => { if (!side.matches(':hover')) point(-1); });
  let finger = false;
  lw.addEventListener('pointerdown', (e) => { finger = e.pointerType === 'touch'; }, true);

  /* ---- Lists: rows with one of them lit; the light glides to the row picked ---- */

  const bars = (box) => {
    const card = box.parentElement, most = box.scrollHeight - box.clientHeight, track = box.clientHeight - 40;
    const size = Math.max(40, track * box.clientHeight / Math.max(1, box.scrollHeight)), thumb = card.querySelector('.lthumb');
    thumb.hidden = most < 2;
    thumb.style.height = size + 'px';
    thumb.style.transform = 'translateY(' + (20 + (track - size) * box.scrollTop / Math.max(1, most)) + 'px)';
    box.classList.toggle('up', box.scrollTop > 2);
    box.classList.toggle('down', box.scrollTop < most - 2);
  };
  $$('.lrows').forEach((box) => box.addEventListener('scroll', () => bars(box), { passive: true }));
  const fill = (box, rows, lit) => {
    box.innerHTML = '<i class="llit"></i>' + rows.map((r) => '<button type="button"><span><b></b><small></small></span><em></em></button>').join('');
    Array.from(box.querySelectorAll('button')).forEach((b, i) => { b.querySelector('b').textContent = rows[i][0]; b.querySelector('small').textContent = rows[i][1]; });
    light(box, lit, true);
    box.scrollTop = 0;
    bars(box);
  };
  const light = (box, lit, at) => {
    const l = box.querySelector('.llit');
    if (at) l.style.transition = 'none';
    l.style.setProperty('--at', lit);
    l.style.opacity = lit < 0 ? 0 : '';
    if (at) { l.getBoundingClientRect(); l.style.transition = ''; }
    Array.from(box.querySelectorAll('button')).forEach((b, i) => { b.classList.toggle('on', i === lit); b.setAttribute('aria-pressed', i === lit); });
  };

  /* ---- Versions ---- */

  const vbox = $('[data-list="versions"]');
  let share = 0, phase = '';
  const paintVersions = () => {
    const asking = S.picked >= 0 && !S.busy, shown = S.picked >= 0 ? S.picked : S.version;
    const page = $('[data-is="versions"]');
    page.classList.toggle('asking', asking);
    page.classList.toggle('busy', S.busy);
    page.querySelector('.which').textContent = VERSIONS[shown][0];
    light(vbox, shown);
    Array.from(vbox.querySelectorAll('button')).forEach((b, i) => {
      const e = b.querySelector('em');
      if (S.busy && i === S.picked) e.textContent = phase === 'back' ? 'Backing up' : 'Installing ' + Math.round(share * 100) + '%';
      else if (i === S.version) e.innerHTML = (i === shown ? TICK : '') + 'Installed';
      else e.textContent = i === shown ? 'Picked' : '';
    });
    paintGo();
  };
  const install = () => {
    const to = S.picked;
    S.busy = true; share = 0; phase = 'back';
    note('Switching to Minecraft ' + VERSIONS[to][0] + '. Keep Rime open.');
    paintVersions();
    const begin = performance.now();
    const step = (now) => {
      const t = (now - begin - 1100) / 3600;
      if (t > 0) { phase = 'in'; share = Math.min(1, t * t * (3 - 2 * t)); }
      if (t < 1) { paintVersions(); requestAnimationFrame(step); return; }
      S.busy = false; S.version = to; S.picked = -1;
      note('Minecraft ' + VERSIONS[to][0] + ' is in.', 2600);
      paintVersions();
      bars(vbox);
    };
    requestAnimationFrame(step);
  };
  vbox.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || S.busy) return;
    const i = Array.from(vbox.querySelectorAll('button')).indexOf(b);
    S.picked = i === S.version ? -1 : i;
    paintVersions();
    cover();
  });

  /* ---- Library ---- */

  const lbox = $('[data-list="library"]');
  const paintLibrary = (again) => {
    const r = S.side === 'replays', list = r ? replays : worlds, lit = r ? S.replay : S.world;
    if (again) {
      fill(lbox, list, lit);
      Array.from(lbox.querySelectorAll('button em')).forEach((e, i) => { e.innerHTML = '<span class="ldisc">' + PLAY + '</span>' + (r ? '<small>' + list[i][2] + '</small>' : ''); });
      lbox.classList.remove('fresh'); lbox.getBoundingClientRect(); lbox.classList.add('fresh');
    } else light(lbox, lit);
    $$('[data-side]').forEach((b) => { b.classList.toggle('on', b.dataset.side === S.side); b.setAttribute('aria-pressed', b.dataset.side === S.side); });
    $('.lplay span').textContent = r ? 'Watch' : 'Play';
    $('.lpicked b').textContent = list[lit][0];
    $('.lpicked span').textContent = list[lit][r ? 3 : 1];
  };
  lbox.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const i = Array.from(lbox.querySelectorAll('button')).indexOf(b), was = b.classList.contains('on');
    S[S.side === 'replays' ? 'replay' : 'world'] = i;
    paintLibrary();
    if (was && e.target.closest('.ldisc')) playPicked();
  });
  const playPicked = () => {
    if (S.side === 'replays') start('replay', replays[S.replay][0]);
    else playWorld(S.world);
  };
  // The world played last is the one Continue shows, and the first in the list.
  const playWorld = (i) => {
    const name = worlds[i][0];
    start('world', name, () => { worlds.unshift([worlds.splice(i, 1)[0][0], 'Just now']); S.world = 0; paintLibrary(true); $('.lcont b').textContent = name; });
  };

  /* ---- Launch: the launcher starts Minecraft, and the window opens into the game ---- */

  const paintGo = () => {
    const go = $('.lgo'), word = go.querySelector('b span'), under = go.querySelector('small');
    lw.dataset.game = S.busy ? 'busy' : S.game;
    word.textContent = S.busy ? 'Switching' : S.game === 'starting' ? 'Starting' : 'Launch';
    under.textContent = S.busy ? (phase === 'back' ? 'Backing up your worlds' : 'Installing ' + Math.round(share * 100) + '%') : S.game === 'starting' ? 'Minecraft is opening' : '';
    $$('.lbusy small').forEach((n) => { n.textContent = under.textContent; });
    $$('.fill').forEach((n) => { n.style.width = (S.busy ? share * 100 : 0) + '%'; });
    go.querySelector('.ver span').textContent = VERSIONS[S.version][0];
  };
  let run = 0;
  const start = (kind, name, then) => {
    if (S.busy || S.game !== 'ready') return;
    S.game = 'starting';
    const at = ++run;
    point(-1);
    note({ game: 'Opening Minecraft with Rime...', server: 'Opening Minecraft and joining ' + name + '...', world: 'Opening Minecraft and ' + name + '...', replay: 'Opening Minecraft and your replay...' }[kind]);
    paintGo();
    const game = $('.lgame'), pic = game.querySelector('.pic2');
    pic.src = kind === 'replay' ? 'img/studio.webp' : 'img/try-day.webp';
    game.querySelector('.m img').src = 'img/try-map.webp';
    game.dataset.kind = kind;
    game.querySelector('.lafter b').textContent = { game: 'Minecraft, with Rime in it', server: 'Straight onto ' + name, world: 'Straight into ' + name, replay: 'Your replay, in Rime Studio' }[kind];
    game.querySelector('.lafter span').textContent = { game: "M opens Rime's menu.", server: 'Minecraft opens and joins by itself.', world: 'Minecraft opens and loads it by itself.', replay: 'Fly the camera, then save it as a video.' }[kind];
    const to = game.querySelector('a');
    to.href = kind === 'replay' ? '#replays' : 'menu.html';
    to.textContent = kind === 'replay' ? 'See replays' : 'Try the menu';
    const ready = pic.decode ? pic.decode().catch(() => {}) : Promise.resolve();
    Promise.all([ready, new Promise((r) => setTimeout(r, 2300))]).then(() => {
      if (at !== run) return;
      S.game = 'in';
      lw.classList.add('gone');
      game.removeAttribute('aria-hidden');
      $('.lin').inert = true;
      note('');
      if (then) then();
      if (lw.contains(document.activeElement)) game.querySelector('.btn').focus({ preventScroll: true });
    });
  };
  const back = () => {
    run++;
    S.game = 'ready';
    lw.classList.remove('gone');
    $('.lgame').setAttribute('aria-hidden', 'true');
    $('.lin').inert = false;
    paintGo();
  };
  addEventListener('keydown', (e) => {
    if (S.game !== 'in' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') back();
    if ((e.key === 'm' || e.key === 'M') && $('.lgame').dataset.kind !== 'replay') {
      const r = root.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) location.href = 'menu.html';
    }
  });

  /* ---- Over the page: the update, the licences, the account ---- */

  const sheet = (which) => {
    $$('.lsheet').forEach((s) => { s.hidden = s.dataset.sheet !== which; });
    $('.ldim').hidden = !which;
  };
  const offer = () => {
    const s = $('[data-sheet="update"]');
    s.querySelector('.foot').hidden = false;
    s.querySelector('.bar').hidden = true;
    $('.lpill').hidden = false;
    $('.lpill span').textContent = 'Update to ' + RIME;
    $('.labout b').textContent = 'Rime ' + OLDER;
    $('.labout span').textContent = RIME + ' is available';
    sheet('update');
  };
  const update = () => {
    if (S.updating) return;
    S.updating = true;
    const s = $('[data-sheet="update"]'), bar = s.querySelector('.bar'), words = bar.querySelector('p'), full = 6.6;
    s.querySelector('.foot').hidden = true;
    bar.hidden = false;
    const begin = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - begin) / 2600), done = t * t * (3 - 2 * t);
      words.textContent = 'Downloading, ' + (full * done).toFixed(1) + ' of ' + full + ' MB';
      bar.querySelector('b').style.width = done * 100 + '%';
      $('.lpill span').textContent = 'Updating ' + Math.round(done * 100) + '%';
      if (t < 1) { requestAnimationFrame(step); return; }
      words.textContent = 'Restarting Rime...';
      $('.lpill span').textContent = 'Finishing update';
      setTimeout(() => { lw.classList.add('away'); }, 900);
      setTimeout(() => {
        S.updating = false;
        sheet('');
        $('.lpill').hidden = true;
        $('.labout b').textContent = 'Rime ' + RIME;
        $('.labout span').textContent = 'Up to date';
        open('home');
        reopen();
        note("You're on the newest Rime.", 3200);
      }, 1500);
    };
    requestAnimationFrame(step);
  };
  // The window comes back as it opens: its name draws itself again.
  const reopen = () => {
    const mark = $('.lmark');
    mark.replaceWith(mark.cloneNode(true));
    lw.classList.remove('away');
    $('.ltray').hidden = true;
    $('.lin').inert = false;
  };

  /* ---- Everything that can be pressed ---- */

  const doing = {
    launch: () => start('game'),
    continue: () => playWorld(0),
    play: playPicked,
    switch: install,
    cancel: () => { S.picked = -1; paintVersions(); cover(); },
    back,
    update: () => sheet('update'),
    now: update,
    later: () => sheet(''),
    licenses: () => sheet('licenses'),
    folder: () => note("On your PC, this opens Rime's folder.", 3200),
    me: () => { const c = $('.lmecard'); c.hidden = !c.hidden; $('.lme').setAttribute('aria-expanded', !c.hidden); },
    check: () => {
      const s = $('.labout span');
      if (!$('.lpill').hidden) { sheet('update'); return; }
      s.textContent = 'Checking for updates';
      setTimeout(() => { if (s.textContent === 'Checking for updates') s.textContent = 'Up to date'; }, 1100);
    },
    hide: () => { lw.classList.add('away'); $('.lin').inert = true; $('.ltray').hidden = false; },
    show: reopen,
  };
  let touched = false;
  lw.addEventListener('click', (e) => {
    touched = true;
    const b = e.target.closest('button, a');
    if (!$('.lmecard').hidden && !e.target.closest('.lme, .lmecard')) doing.me();
    if (e.target.classList.contains('ldim') && !S.updating) sheet('');
    if (!b) { if (finger) point(-1); return; }
    if (b.dataset.server !== undefined) {
      // A finger has no hover: the first tap shows the server, the second joins it.
      const i = +b.dataset.server;
      if (finger && slot !== i) point(i); else start('server', SERVERS[i][1]);
      return;
    }
    if (b.classList.contains('lbar')) { start('server', SERVERS[shownSlot][1]); return; }
    if (finger) point(-1);
    if (b.dataset.open) open(b.dataset.open);
    else if (b.dataset.do) doing[b.dataset.do]();
    else if (b.dataset.side && S.side !== b.dataset.side) { S.side = b.dataset.side; paintLibrary(true); }
    else if (b.dataset.accent) {
      lw.style.setProperty('--ac', ACCENTS[b.dataset.accent]);
      $('.laccents').style.setProperty('--at', b.dataset.accent);
      $$('[data-accent]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    } else if (b.dataset.flip) {
      const now = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', now);
      if (b.dataset.flip === 'reduced') lw.classList.toggle('quiet', now);
    }
  });

  /* ---- The list beside it: press a line and the launcher shows that part ---- */

  let showing = 0, touring = false;
  const stop = () => { showing++; delete lw.dataset.spot; };
  const spot = (what, ms) => { const at = ++showing; lw.dataset.spot = what; setTimeout(() => { if (at === showing) delete lw.dataset.spot; }, ms); };
  const tour = async (slots, hold) => {
    const at = ++showing, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    touring = true;
    for (const i of slots) { if (at !== showing) return; point(i); await wait(hold); }
    if (at === showing) { point(-1); touring = false; }
  };
  const settle = () => { stop(); point(-1); if (S.game !== 'ready') back(); if (!S.updating) { sheet(''); if (lw.classList.contains('away')) reopen(); } };
  const asked = {
    servers: () => { open('home'); tour([0, 1, 2, 3, 4, 5], 1150); },
    continue: () => { open('home'); spot('continue', 2600); },
    versions: () => open('versions'),
    library: () => open('library'),
    updates: () => { if (!S.updating) { open('home'); offer(); } },
  };
  asks.forEach((b) => b.addEventListener('click', () => {
    touched = true;
    settle();
    asked[b.dataset.ask]();
    told(b.dataset.ask);
    const r = root.getBoundingClientRect();
    if (r.bottom > innerHeight || r.top < 0) root.scrollIntoView({ block: innerWidth <= 1280 ? 'center' : 'nearest', behavior: still ? 'auto' : 'smooth' });
  }));
  // A pointer in the launcher takes over from whatever is being shown.
  const mine = () => { touched = true; stop(); if (touring && !side.matches(':hover')) point(-1); touring = false; };
  lw.addEventListener('pointerenter', mine);
  lw.addEventListener('focusin', mine);

  /* ---- Ready ---- */

  const discord = (window.RIME_SITE || {}).discord;
  if (discord) $('[data-discord2]').href = discord; else $('[data-discord2]').hidden = true;
  $('.lcont b').textContent = worlds[0][0];
  fill(vbox, VERSIONS.map((v) => [v[0], 'Build ' + v[1]]), 0);
  paintLibrary(true);
  open('home');
  root.classList.add('ready');
  phone.addEventListener('change', () => { fit(); $$('.lrows').forEach(bars); });
  // The first time it comes into view, the bar passes three servers by itself, to show that they can be pointed at.
  const box = root.closest('.rise');
  if (box && !still) box.addEventListener('seen', () => setTimeout(() => { if (!touched) tour([0, 1, 4], 1700); }, 1300));
})();
