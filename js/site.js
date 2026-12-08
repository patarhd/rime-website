/* Rime website: the small moving parts.
   The pages read fine without this file. It fills in what js/config.js holds
   (tip jar, contact, whether downloads are open) and the newest release from GitHub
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

  /* ---- Tip jar ---- */

  const jar = $('#tip-jar');
  if (jar) {
    const box = $('.amounts', jar);
    const go = $('#chip-in');
    const tips = (Array.isArray(cfg.tips) ? cfg.tips : []).filter((t) => t && clean(t.label));
    const middle = Math.floor((tips.length - 1) / 2);

    box.textContent = '';
    tips.forEach((tip, i) => {
      const input = make('input');
      input.type = 'radio';
      input.name = 'tip';
      input.id = 'tip-' + i;
      input.checked = i === middle;
      const label = make('label', null, clean(tip.label));
      label.htmlFor = input.id;
      box.append(input, label);
    });
    box.hidden = tips.length < 2;

    const sync = () => {
      const chosen = tips[Math.max(0, $$('input', box).findIndex((n) => n.checked))];
      const link = webLink(chosen && chosen.link) || webLink(cfg.tipLink);
      if (link) {
        go.href = link;
        go.rel = 'noopener';
        go.removeAttribute('aria-disabled');
        go.textContent = 'Chip in';
      } else {
        go.removeAttribute('href');
        go.setAttribute('aria-disabled', 'true');
        go.textContent = 'Opens soon';
      }
    };
    box.addEventListener('change', sync);
    sync();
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
    }
  };

  load().then(show).catch(() => { /* the page keeps what it was built with */ });
})();
