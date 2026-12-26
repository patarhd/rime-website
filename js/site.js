/* Rime website: the small moving parts every page shares.
   The pages read fine without this file. It fills in what js/config.js holds
   (early access, contact, Discord, X) and the newest release from GitHub. */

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
  [['[data-discord]', webLink(cfg.discord)], ['[data-x]', webLink(cfg.x)]].forEach(([where, link]) => {
    if (link) $$(where).forEach((a) => { a.href = link; a.target = '_blank'; a.rel = 'noopener'; a.hidden = false; });
  });
  const madeBy = clean(cfg.madeBy);
  if (madeBy) {
    $$('[data-madeby]').forEach((s) => { s.textContent = 'Made by ' + madeBy + '.'; s.hidden = false; });
  }

  /* ---- Early access: "Coming soon" until there is a payment link ---- */

  const early = cfg.earlyAccess || {};
  const price = clean(early.price);
  const pay = /^https:\/\/buy\.stripe\.com\//i.test(clean(early.link)) ? webLink(early.link) : '';
  const selling = early.open === true && !!pay;
  if (price) $$('[data-price]').forEach((n) => { n.textContent = price; });
  $$('[data-buy-soon]').forEach((n) => { n.hidden = selling; });
  $$('[data-buy-open]').forEach((n) => { n.hidden = !selling; });
  if (selling) $$('[data-buy]').forEach((a) => { a.href = pay; });

  const open = cfg.downloadsOpen === true;
  $$('[data-open]').forEach((n) => { n.hidden = !open; });

  /* ---- Motion: parts rise as they come into view; the panel's light follows the section ---- */

  const still = !('IntersectionObserver' in window)
    || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const watcher = still ? null : new IntersectionObserver((seen) => {
    seen.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      watcher.unobserve(e.target);
      e.target.dispatchEvent(new Event('seen'));
    });
  }, { threshold: 0.12 });
  if (watcher) {
    document.documentElement.classList.add('motion');
    $$('.rise').forEach((n) => watcher.observe(n));
    // Coming from another page of the site, what is on screen is simply there: only the rest rises.
    const inside = !!window.rimeInside;
    if (inside || location.hash) {
      if (inside) document.documentElement.classList.add('calm');
      const goal = /^#\w+$/.test(location.hash) && $(location.hash);      // the browser has not scrolled to it yet
      const there = goal ? $$('.rise', goal) : $$('.rise').filter((n) => n.getBoundingClientRect().top < innerHeight);
      there.forEach((n) => { n.style.transition = 'none'; n.classList.add('in'); });
      requestAnimationFrame(() => requestAnimationFrame(() => there.forEach((n) => { n.style.transition = ''; })));
    }
  }

  const links = $$('.rail a.go');
  const dot = $('.rail .dot');
  const samePage = (a) => a.pathname === location.pathname;
  const mark = (link) => {
    if (!link || link.classList.contains('on')) return;
    links.forEach((a) => a.classList.toggle('on', a === link));
    if (dot) dot.style.top = link.offsetTop + 'px';
  };
  const parts = $$('section[id]').map((s) => [s, links.find((a) => samePage(a) && a.hash === '#' + s.id)]).filter(([, a]) => a);
  const current = () => {
    const here = parts.find(([s]) => { const r = s.getBoundingClientRect(); return r.top <= innerHeight * .47 && r.bottom > innerHeight * .47; });
    return here && here[1];
  };

  // The light starts where the last page left it, then glides to this page's button.
  const first = links.find((a) => a.hash && a.hash === location.hash && samePage(a)) || $('.rail [data-here]');
  let held = true;                       // while held, passing other parts doesn't move the light
  let letGo = 0;
  let pressed = false;
  const hold = (ms) => { held = true; clearTimeout(letGo); letGo = setTimeout(() => { held = false; mark(current()); }, ms); };
  hold(700);
  requestAnimationFrame(() => requestAnimationFrame(() => { if (dot) dot.style.transition = ''; if (!pressed) mark(first); }));
  addEventListener('load', () => setTimeout(() => document.documentElement.classList.add('smooth'), 80));

  let asked = false;
  addEventListener('scroll', () => {
    if (asked || !parts.length) return;
    asked = true;
    requestAnimationFrame(() => { asked = false; if (!held) mark(current()); });
  }, { passive: true });
  addEventListener('scrollend', () => { if (held) hold(60); });
  ['wheel', 'touchmove'].forEach((n) => addEventListener(n, () => { held = false; }, { passive: true }));
  links.forEach((a) => a.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || !samePage(a)) return;
    if (a.hash) { pressed = true; if (dot) dot.style.transition = ''; mark(a); hold('onscrollend' in window ? 5000 : 1600); return; }   // the light goes there at once
    e.preventDefault();                  // the page you are on: stay, and go back to its top
    scrollTo({ top: 0 });
  }));
  addEventListener('resize', () => { const a = links.find((x) => x.classList.contains('on')); if (dot && a) dot.style.top = a.offsetTop + 'px'; });
  addEventListener('pagehide', () => {
    const at = links.findIndex((a) => a.classList.contains('on'));
    window.rimeBag.set('rime-left', Date.now());
    window.rimeBag.set('rime-rail', at < 0 ? '' : at);
  });

  /* ---- The newest release, straight from GitHub ---- */

  if (!($('[data-version]') || $('#log')) || !window.fetch) return;

  const KEY = 'rime-releases-3';
  const TEN_MINUTES = 10 * 60 * 1000;

  // A release's notes are short lines that start with "- ". Anything after them
  // (the "how to install" line) is left out.
  const notesOf = (body) => {
    const lines = clean(body).split(/\r?\n/).map((s) => s.trim()).filter((s) => !/licen[sc]e/i.test(s)); // (none are shown on the site: 0.2.40's notes speak of a window that is gone)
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
        const list = all.filter((r) => !r.draft && !r.prerelease).map((r) => ({
          version: clean(r.tag_name).replace(/^v/i, ''),
          date: r.published_at,
          notes: notesOf(r.body),
        })).filter((r) => r.version);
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
    $$('[data-version]').forEach((n) => { n.textContent = list[0].version; });

    const news = $('#news-list');
    if (news && list[0].notes.length) {
      news.textContent = '';
      list[0].notes.slice(0, 3).forEach((line) => news.append(make('li', null, line)));
    }

    const log = $('#log');
    if (log) {
      log.textContent = '';
      list.forEach((r) => {
        const card = make('article', 'card rel rise');
        const top = make('div');
        top.append(make('h2', null, 'Rime ' + r.version));
        const when = make('time', null, niceDate(r.date));
        when.dateTime = clean(r.date).slice(0, 10);
        top.append(when);
        const notes = make('ul', 'dots');
        r.notes.forEach((line) => notes.append(make('li', null, line)));
        card.append(top, notes);
        log.append(card);
        if (watcher) watcher.observe(card);
      });
    }
  };

  load().then(show).catch(() => { /* the page keeps what it was built with */ });
})();
