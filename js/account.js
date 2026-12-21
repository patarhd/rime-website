/* account.html: a buyer's own Rime. They sign in on Microsoft's page and come back here; Microsoft's signed note goes
   to api/account.php, which knows the rest. Discord is linked the same way. */

(() => {
  const $ = (id) => document.getElementById(id);
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const post = async (what, body = {}) => {
    try {
      const res = await fetch('api/account.php', { method: 'POST', headers: { 'X-Rime': 'account' }, body: new URLSearchParams({ do: what, ...body }) });
      return await res.json();
    } catch (e) { return { error: 'later' }; }
  };
  const mail = ((window.RIME_SITE || {}).contactEmail || '').trim();
  const day = (t) => new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const wrong = {
    slow: 'That was a lot of tries. Wait a while, then try again.',
    later: 'That didn\'t go through. Try again in a minute.',
    closed: 'This isn\'t open yet.',
    sign_in_again: 'That sign-in has run out. Try once more.',
    signed_out: 'You\'ve been signed out. Sign in again.',
    unknown: 'We don\'t know that key. Check it against your email.',
    refunded: 'That order was refunded, so its key no longer works.',
    stopped: 'That key is on hold. Write to ' + mail + ' and we\'ll sort it out.',
    agree: 'One step is left on that order. Open the link in your email to finish it.',
    other_account: 'That key is registered to another Microsoft account. Sign in with that one.',
    pc: 'That key is on a PC already. Open Rime there once and sign in, and it shows up here.',
    link_again: 'That took too long. Press Link Discord once more.',
    discord: 'Discord didn\'t answer. Try again in a minute.',
    none: 'There is no Rime+ here to link.',
  };
  const only = (id) => ['wait', 'out', 'in'].forEach((n) => { $(n).hidden = n !== id; });
  const say = (text) => { $('problem').textContent = text || ''; $('problem').hidden = !text; };
  const failed = (got) => { if (got.error === 'signed_out') only('out'); say(wrong[got.error] || wrong.later); };

  /* ---- Signing in: Microsoft's own page, with a proof (PKCE) that stays in this tab ---- */

  const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const random = () => b64(crypto.getRandomValues(new Uint8Array(48)));
  const kept = 'rime-sign-in';
  const signIn = async () => {
    $('sign-in').disabled = true; say('');
    const got = await post('start');
    if (!got.page) { $('sign-in').disabled = false; failed(got); return; }
    const proof = random(), state = random();
    sessionStorage.setItem(kept, JSON.stringify({ proof, state, page: got.page, app: got.app, back: got.back }));
    location.assign(got.page + '/authorize?' + new URLSearchParams({
      client_id: got.app, response_type: 'code', response_mode: 'fragment', redirect_uri: got.back, scope: 'openid', state, nonce: got.nonce,
      prompt: 'select_account', code_challenge: b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(proof))), code_challenge_method: 'S256',
    }));
  };
  // Back from Microsoft, with a code that this tab swaps for the note.
  const signedIn = async (said) => {
    let mine = null; try { mine = JSON.parse(sessionStorage.getItem(kept)); } catch (e) { /* none */ }
    sessionStorage.removeItem(kept);
    if (said.get('error') === 'access_denied') return { error: 'signed_out', quiet: true };
    if (!mine || said.get('state') !== mine.state || !said.get('code')) return { error: 'sign_in_again' };
    let note = '';
    try {
      const res = await fetch(mine.page + '/token', { method: 'POST', body: new URLSearchParams({ client_id: mine.app, grant_type: 'authorization_code', code: said.get('code'), redirect_uri: mine.back, code_verifier: mine.proof, scope: 'openid' }) });
      note = (await res.json()).id_token || '';
    } catch (e) { return { error: 'later' }; }
    return note ? post('enter', { ms: note }) : { error: 'sign_in_again' };
  };

  /* ---- What is theirs ---- */

  const button = (name, press, cls) => { const b = make('button', 'btn ' + (cls || ''), name); b.type = 'button'; b.addEventListener('click', () => { say(''); press(b); }); return b; };
  const doing = async (b, what, body) => { b.disabled = true; const got = await post(what, body); b.disabled = false; return got; };
  const pill = (node, cls, text) => { node.className = 'pill ' + cls; node.textContent = text; };

  const show = (got) => {
    if (!got.orders) { failed(got); return; }
    only('in'); $('runs').hidden = !got.runs;
    const good = got.orders.filter((o) => o.state === 'good'), has = good.length > 0, off = got.orders[0];
    $('plus').hidden = !has; $('no-plus').hidden = has; $('discord').hidden = !has || (!got.link && !good.some((o) => o.discord));
    $('no-head').textContent = off ? (off.why === 'refunded' ? 'This order was refunded' : 'Your key is on hold') : 'No Rime+ here yet';
    $('no-text').textContent = off ? (off.why === 'refunded' ? 'Its key no longer works. If that isn\'t right, write to ' + mail + '. Bought it again? Put the new key in here.' : 'Write to ' + mail + ' and we\'ll sort it out.')
      : 'Rime+ is what you have once you\'ve bought Rime. Got a key? Put it in and it\'s registered to this Microsoft account, for good.';
    $('soon').hidden = !!off;      // (the place for a key stays: someone who was refunded can have bought it again)
    if (!has) return;
    $('since').textContent = 'Yours since ' + day(Math.min(...good.map((o) => o.made))) + '. Every update is included.';
    $('orders').replaceChildren(...good.map((o) => {
      const box = make('div', 'one'), row = make('div', 'row'), key = make('div', 'key'); key.hidden = true;
      const ask = async (b) => { const k = await doing(b, 'key', { order: o.order }); if (!k.key) failed(k); return k.key; };
      if (got.version) row.append(button('Download Rime', async (b) => {
        const k = await ask(b); if (!k) return;
        $('setup-key').value = k; $('setup').submit(); $('setup-key').value = '';
      }, 'main'));
      const shows = button('Show my key', async (b) => {
        if (!key.hidden) { key.replaceChildren(); key.hidden = true; b.textContent = 'Show my key'; return; }
        const k = await ask(b); if (!k) return;
        const copy = button('Copy', async () => {
          try { await navigator.clipboard.writeText(k); copy.textContent = 'Copied'; } catch (e) { getSelection().selectAllChildren(key.firstChild); }
          setTimeout(() => { copy.textContent = 'Copy'; }, 2000);
        });
        key.replaceChildren(make('code', '', k), copy); key.hidden = false; b.textContent = 'Hide my key';
      });
      row.append(shows);
      box.append(make('p', '', (o.used ? 'On one PC since ' + day(o.since) + '.' : 'Not on a PC yet: open Rime on the one you play on.') + (good.length > 1 ? ' Key ending in ' + o.key + '.' : '')), row, key);
      return box;
    }));
    const linked = good.find((o) => o.discord);
    pill($('discord-is'), linked ? '' : 'wait', linked ? 'Linked' : 'Not linked');
    $('discord-text').textContent = linked ? 'Linked to ' + (linked.name || 'your account') + '. You get the Rime+ role in our server, within a few minutes.' : 'Link it and you get the Rime+ role in our server.';
    const go = async (b) => { const g = await doing(b, 'discord'); if (g.go) location.assign(g.go); else failed(g); };
    $('discord-do').replaceChildren(...(got.link && !linked ? [button('Link Discord', go, 'main')] : []), ...(linked ? [button('Unlink', async (b) => show(await doing(b, 'unlink')))] : []));
    if (window.RIME_SITE && RIME_SITE.discord) { const a = make('a', 'btn', 'Open our server'); a.href = RIME_SITE.discord; a.target = '_blank'; a.rel = 'noopener'; $('discord-do').append(a); }
  };

  $('sign-in').addEventListener('click', signIn);
  // For the person who runs Rime: a fresh way in to keys.html, or first Microsoft's page again when it has been a while.
  $('keys').addEventListener('click', async () => {
    say(''); const got = await doing($('keys'), 'keys');
    if (got.go) location.assign(got.go); else if (got.error === 'again') signIn(); else failed(got);
  });
  $('leave').addEventListener('click', async () => { say(''); await post('leave'); only('out'); });
  $('add').addEventListener('submit', async (e) => {
    e.preventDefault(); say('');
    const got = await doing($('add').querySelector('button'), 'add', { key: $('have').value });
    if (got.orders) $('have').value = '';
    show(got);
  });

  (async () => {
    const hash = new URLSearchParams(location.hash.slice(1)), query = new URLSearchParams(location.search);
    const fromMicrosoft = hash.has('state') && (hash.has('code') || hash.has('error')), fromDiscord = query.has('state');
    if (fromMicrosoft || fromDiscord) history.replaceState(null, '', location.pathname);      // (codes work once; none stays in the address)
    let got = fromMicrosoft ? await signedIn(hash) : fromDiscord && query.has('code') ? await post('linked', { code: query.get('code'), state: query.get('state') }) : await post('see');
    let trouble = got.error && got.error !== 'signed_out' ? wrong[got.error] || wrong.later : '';
    if (fromDiscord && got.error) { const now = await post('see'); if (now.orders) got = now; }
    if (got.orders) show(got); else only('out');
    say(trouble);
  })();
})();
