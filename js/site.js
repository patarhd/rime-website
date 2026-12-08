/* Rime website: the small moving parts.
   The pages read fine without this file. It fills in what js/config.js holds
   (contact, Discord, whether downloads are open) and the newest release from GitHub
   (version, notes, download). */

(() => {
  const cfg = window.RIME_SITE || {};
  const repo = cfg.releasesRepo || 'patarhd/rime-releases';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const make = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const clean = (value) => String(value == null ? '' : value).trim();
  const webLink = (value) => (/^https:\/\/\S+$/i.test(clean(value)) ? clean(value) : '');

  /* ---- Foot of the page ---- */

  const email = clean(cfg.contactEmail);
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    $$('[data-contact]').forEach((a) => { a.href = 'mailto:' + email; a.textContent = email; a.hidden = false; });
  }
  const discord = webLink(cfg.discord);
  if (discord) {
    $$('[data-discord]').forEach((a) => { a.href = discord; a.rel = 'noopener'; a.hidden = false; });
  }
  const madeBy = clean(cfg.madeBy);
  if (madeBy) {
    $$('[data-madeby]').forEach((s) => { s.textContent = 'Made by ' + madeBy + '.'; s.hidden = false; });
  }

  /* ---- Download buttons: "Soon" until Rime is out ---- */

  const open = cfg.downloadsOpen === true;
  $$('[data-soon]').forEach((n) => { n.hidden = open; });
  $$('[data-open]').forEach((n) => { n.hidden = !open; });
  if (open) {
    $$('[data-download]').forEach((a) => {
      a.href = 'https://github.com/' + repo + '/releases/latest';
      a.removeAttribute('aria-disabled');
    });
  }

  /* ---- Numbered pins: point at a pin or at its line in the key, and both light up ---- */

  $$('[data-pins]').forEach((fig) => {
    const parts = $$('.pin[data-pin]', fig).concat($$('[data-key="' + fig.getAttribute('data-pins') + '"] [data-pin]'));
    const light = (n, on) => parts.forEach((el) => { if (el.getAttribute('data-pin') === n) el.classList.toggle('lit', on); });
    parts.forEach((el) => {
      const n = el.getAttribute('data-pin');
      el.addEventListener('mouseenter', () => light(n, true));
      el.addEventListener('mouseleave', () => light(n, false));
    });
  });

  /* ---- Motion: parts drift in as they come into view, pictures lean toward the mouse ---- */

  const still = !('IntersectionObserver' in window)
    || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const watcher = still ? null : new IntersectionObserver((seen) => {
    seen.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      watcher.unobserve(e.target);
      if (e.target.onSeen) e.target.onSeen();
    });
  }, { rootMargin: '0px 0px -6% 0px' });

  // Shows `nodes` one after another, `step` seconds apart, once they come into view.
  const reveal = (nodes, step = 0.08, start = 0) => {
    if (!watcher) return;
    nodes.forEach((n, i) => {
      n.setAttribute('data-reveal', '');
      n.style.setProperty('--d', Math.min(start + i * step, 0.9).toFixed(2) + 's');
      watcher.observe(n);
    });
  };

  if (watcher) {
    document.documentElement.classList.add('motion');

    reveal($$('.hero > *'), 0.1);
    reveal($$('.hero-shot'), 0, 0.4);
    reveal($$('.glance li'), 0.06);
    $$('.head, .page-head').forEach((head) => reveal(Array.from(head.children), 0.08));
    reveal($$('.section-title'));
    reveal($$('.explain > .frame, .studio-shot'));
    $$('.key').forEach((key) => reveal($$('li', key), 0.05, 0.1));
    reveal($$('.panels figure'), 0.1);
    reveal($$('.tags li'), 0.03);
    reveal($$('.world article'), 0.12);
    reveal($$('.answers .qa'), 0.06);
    reveal($$('.log .rel'), 0.08);
    reveal($$('.more, .note .card'));

    // The pins pop onto each picture one after another, once the picture itself is in.
    $$('[data-pins]').forEach((fig) => {
      const after = (parseFloat(fig.style.getPropertyValue('--d')) || 0) + 0.6;
      $$('.pin', fig).forEach((pin, i) => {
        (pin.closest('.callout') || pin).style.setProperty('--pd', (after + i * 0.14).toFixed(2) + 's');
      });
    });

    // A plain number at a glance counts up the first time it is seen.
    $$('.glance li').forEach((li) => {
      const b = $('b', li);
      if (!b || !/^\d+$/.test(b.textContent.trim())) return;
      const to = parseInt(b.textContent, 10);
      li.onSeen = () => {
        const begin = performance.now();
        const tick = (now) => {
          const p = Math.min(1, (now - begin) / 1400);
          b.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3))));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        setTimeout(() => { b.textContent = String(to); }, 1600); // lands on the number even if frames stall
      };
    });

    // With a mouse, pictures lean a little toward it and a soft light follows it.
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      $$('.frame, .panel-pic, .qa, .glance').forEach((el) => {
        const leans = el.matches('.frame, .panel-pic');
        let queued = 0;
        el.addEventListener('pointermove', (ev) => {
          cancelAnimationFrame(queued);
          queued = requestAnimationFrame(() => {
            const box = el.getBoundingClientRect();
            const x = (ev.clientX - box.left) / box.width;
            const y = (ev.clientY - box.top) / box.height;
            el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
            el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
            if (leans) {
              el.style.setProperty('--ry', ((x - 0.5) * 5).toFixed(2) + 'deg');
              el.style.setProperty('--rx', ((0.5 - y) * 4).toFixed(2) + 'deg');
            }
          });
        });
        el.addEventListener('pointerleave', () => {
          cancelAnimationFrame(queued);
          el.style.removeProperty('--rx');
          el.style.removeProperty('--ry');
        });
      });
    }
  }

  /* ---- The newest release, straight from GitHub ---- */

  const wantsReleases = $('[data-version]') || $('[data-download]') || $('#log');
  if (!wantsReleases || !window.fetch) return;

  const KEY = 'rime-releases-2';
  const TEN_MINUTES = 10 * 60 * 1000;

  // A release's notes are short lines that start with "- ". Anything after them
  // (the "how to install" line) is left out.
  const notesOf = (body) => {
    const lines = clean(body).split(/\r?\n/).map((s) => s.trim());
    const dashed = lines.filter((s) => /^[-*]\s+/.test(s)).map((s) => s.replace(/^[-*]\s+/, ''));
    if (dashed.length) return dashed;
    const first = [];
    for (const line of lines) {
      if (!line) { if (first.length) break; continue; }
      first.push(line);
    }
    return first;
  };

  const load = () => {
    try {
      const kept = JSON.parse(sessionStorage.getItem(KEY));
      if (kept && Date.now() - kept.at < TEN_MINUTES) return Promise.resolve(kept.list);
    } catch (e) { /* nothing kept */ }

    return fetch('https://api.github.com/repos/' + repo + '/releases?per_page=30', {
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((res) => { if (!res.ok) throw new Error('GitHub said ' + res.status); return res.json(); })
      .then((all) => {
        const list = all.filter((r) => !r.draft && !r.prerelease).map((r) => {
          // New players get RimeSetup.exe, which sets Rime up for them. Releases
          // from before it only have the zip.
          const assets = r.assets || [];
          const setup = assets.find((a) => /^RimeSetup\.exe$/i.test(a.name));
          const zip = assets.find((a) => /win64\.zip$/i.test(a.name));
          const file = setup || zip;
          return {
            version: clean(r.tag_name).replace(/^v/i, ''),
            date: r.published_at,
            notes: notesOf(r.body),
            download: webLink(file && file.browser_download_url) || webLink(r.html_url),
            setup: !!setup,
          };
        }).filter((r) => r.version);
        try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), list })); } catch (e) { /* private mode */ }
        return list;
      });
  };

  const niceDate = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const show = (list) => {
    if (!list.length) return;
    const newest = list[0];

    $$('[data-version]').forEach((n) => { n.textContent = newest.version; });
    if (open && newest.download) $$('[data-download]').forEach((a) => { a.href = newest.download; });
    // The steps say "run the setup" or "unpack the zip", to match the file.
    const kind = newest.setup ? 'setup' : 'zip';
    $$('[data-when]').forEach((n) => { n.hidden = n.getAttribute('data-when') !== kind; });

    const news = $('#news-list');
    if (news && newest.notes.length) {
      news.textContent = '';
      newest.notes.slice(0, 3).forEach((line) => news.append(make('li', null, line)));
    }

    const log = $('#log');
    if (log) {
      log.textContent = '';
      list.forEach((r) => {
        const card = make('article', 'card rel');
        const top = make('div', 'rel-top');
        top.append(make('h2', null, 'Rime ' + r.version));
        const when = make('time', null, niceDate(r.date));
        when.dateTime = clean(r.date).slice(0, 10);
        top.append(when);
        const notes = make('ul', 'dots');
        r.notes.forEach((line) => notes.append(make('li', null, line)));
        card.append(top, notes);
        log.append(card);
      });
      reveal($$('.rel', log), 0.08);
    }
  };

  load().then(show).catch(() => { /* the page keeps what it was built with */ });
})();
