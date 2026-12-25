/* keys.html: the private list of keys. Discord's /keys gives the way in; everything here comes from api/keys.php, and
   every word of it is put on the page as text, never as a page's code. */

(() => {
  const $ = (id) => document.getElementById(id);
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const post = async (what, body = {}) => {
    const res = await fetch('api/keys.php', { method: 'POST', headers: { 'X-Rime': 'keys' }, body: new URLSearchParams({ do: what, ...body }) });
    const got = await res.json().catch(() => ({ error: 'later' }));
    if (got.error === 'door' && what !== 'enter') shut();
    return got;
  };
  const wrong = { slow: 'That was a lot of tries. Wait a while, then try again.', later: 'No answer just now. Try again in a minute.', refunded: 'That order was refunded, so its key stays off.', gone: 'Stripe doesn\'t know this payment any more.', unsent: 'The email could not be sent.', unknown: 'That order isn\'t there any more.' };
  const day = (t) => (t ? new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const moment = (t) => new Date(t * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const money = (n, c) => (c ? new Intl.NumberFormat('en', { style: 'currency', currency: c.toUpperCase() }).format(n / 100) : '');
  const country = (c) => { try { return c ? new Intl.DisplayNames(['en'], { type: 'region' }).of(c) : ''; } catch (e) { return c; } };

  const shows = [['all', 'All'], ['good', 'Working'], ['off', 'Off'], ['unused', 'Never used'], ['unclaimed', 'Not claimed']];
  const state = { find: '', show: 'all', page: 0 };
  let turn = 0;

  const shut = (head, text) => {
    if (head) { $('shut-head').textContent = head; $('shut-text').textContent = text; }
    $('shut').hidden = false; $('open').hidden = true; $('me').hidden = true;
  };
  const stateOf = (o) => (o.state === 'off' ? ['off', { refunded: 'Refunded', disabled: 'Disabled', disputed: 'Disputed', test: 'Test, off' }[o.why] || 'Off'] : o.state === 'waiting' ? ['wait', 'Must agree first'] : ['', 'Working']);
  const pill = (o) => { const [cls, text] = stateOf(o); return make('span', 'pill ' + cls, text); };
  const whose = (o) => (o.discord ? o.name || o.discord : o.note || (o.kind === 'gift' ? 'A gift' : 'Not claimed yet'));

  // A whole key, with a button that copies it.
  const whole = (key) => {
    const box = make('div', 'key'), code = make('code', '', key), copy = make('button', 'btn', 'Copy');
    copy.type = 'button';
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(key); copy.textContent = 'Copied'; } catch (e) { getSelection().selectAllChildren(code); }
      setTimeout(() => { copy.textContent = 'Copy'; }, 2000);
    });
    box.append(code, copy);
    return box;
  };

  const row = (o) => {
    const li = make('li'), line = make('button', 'line');
    line.type = 'button'; line.setAttribute('aria-expanded', 'false');
    const who = make('span'); who.append(make('b', '', whose(o)), make('small', '', o.discord ? 'On Discord' + (o.note ? ', ' + o.note : '') : o.kind === 'gift' ? 'Gift key' : 'Hasn\'t claimed Rime+ on Discord'));
    const when = make('span'); when.append(make('b', '', 'ends in ' + o.key), make('small', '', (o.kind === 'bought' ? 'Bought ' : o.kind === 'gift' ? 'Made ' : 'Test, ') + day(o.made)));
    line.append(make('span', '', '#' + o.order), who, when, pill(o));
    const more = make('div', 'more-of'); more.hidden = true;
    line.addEventListener('click', async () => {
      const open = more.hidden; more.hidden = !open; li.classList.toggle('on', open); line.setAttribute('aria-expanded', String(open));
      if (open) fill(o.order, li, more);
    });
    li.append(line, more);
    return li;
  };
  const swap = (li, o) => { const fresh = row(o); li.replaceWith(fresh); fresh.querySelector('.line').click(); };

  const fill = async (order, li, more) => {
    const got = await post('order', { order });
    if (!got.order) { more.replaceChildren(make('p', 'quiet', wrong[got.error] || wrong.later)); return; }
    const o = got.order, facts = make('dl', 'facts2');
    const fact = (n, v) => { if (!v) return; const d = make('div'); d.append(make('dt', '', n), make('dd', '', v)); facts.append(d); };
    fact('Discord', o.discord ? o.name + ' (' + o.discord + ')' : 'Not claimed');
    if (o.claimed) fact('Claimed', day(o.claimed));
    fact('PC', o.used ? 'Registered ' + day(o.since) : 'None yet');
    fact('Microsoft account', o.account ? 'Registered' : 'None yet');
    if (o.kind !== 'gift') { fact('Paid', money(o.paid, o.currency)); fact('Country', country(o.country)); }
    const said = make('div'), acts = make('div', 'acts'), past = make('ul', 'past');
    said.setAttribute('role', 'status');
    const button = (name, press, cls) => { const b = make('button', 'btn ' + (cls || ''), name); b.type = 'button'; b.addEventListener('click', press); acts.append(b); return b; };
    // Anything that changes a key says first what it will do.
    const ask = (what, words, yes) => () => {
      const box = make('div', 'sure'), both = make('div', 'acts'), go = make('button', 'btn main', yes), no = make('button', 'btn', 'Leave it');
      go.type = no.type = 'button'; both.append(go, no); box.append(make('p', '', words), both); said.replaceChildren(box);
      no.addEventListener('click', () => said.replaceChildren());
      go.addEventListener('click', async () => {
        go.disabled = no.disabled = true;
        const done = await post(what, { order });
        if (done.order) swap(li, done.order);
        else said.replaceChildren(make('p', '', done.sent ? 'Sent to the address it was bought with.' : wrong[done.error] || wrong.later));
      });
      go.focus();
    };
    button('Show key', async () => {
      const got2 = await post('key', { order });
      if (!got2.key) { said.replaceChildren(make('p', '', wrong[got2.error] || wrong.later)); return; }
      const box = whole(got2.key), hide = make('button', 'btn', 'Hide');
      hide.type = 'button'; hide.addEventListener('click', () => said.replaceChildren());
      box.append(hide); said.replaceChildren(box);
    });
    if (o.state === 'off') { if (o.why !== 'refunded' && o.why !== 'test') button('Turn it back on', ask('allow', 'The key works again the next time Rime opens.', 'Turn it on'), 'main'); }
    else button('Disable', ask('stop', 'Rime stops opening with this key: at once if it is closed, within four hours if it is open. Their Rime+ role goes too. You can turn it back on.', 'Disable it'));
    if (o.used) button('New PC', ask('reset', 'The key can then be registered on another PC by the same Microsoft account. The old PC stops.', 'Allow a new PC'));
    if (o.account) button('New account', ask('clear', 'Whoever has the key can then register it, with any Microsoft account. Do this only if they lost their old account.', 'Forget the account'));
    if (o.discord) button('Unlink Discord', ask('unlink', 'They lose the Rime+ role, and the key can be claimed again by any Discord account.', 'Unlink'));
    if (o.kind !== 'gift') {
      button('Who bought it?', async () => {
        const got2 = await post('buyer', { order }), b = got2.buyer;
        if (!b) { said.replaceChildren(make('p', '', wrong[got2.error] || wrong.later)); return; }
        const box = make('div', 'sure'), list = make('dl', 'facts2');
        [['Name', b.name], ['Email', b.email], ['Paid', money(b.paid, b.currency) + ', ' + day(b.at)], ['Country', country(b.country)], ['Stripe payment', b.payment]].forEach(([n, v]) => { if (!v) return; const d = make('div'); d.append(make('dt', '', n), make('dd', '', v)); list.append(d); });
        box.append(list, make('p', 'quiet', 'Straight from Stripe. Nothing of this is kept here.')); said.replaceChildren(box);
      });
      if (o.state !== 'off') button('Email the key again', ask('send', 'Their key goes to the address they paid with.', 'Send it'));
    }
    const words = { stop: 'Disabled', allow: 'Turned back on', reset: 'Allowed on a new PC', clear: 'Account forgotten', unlink: 'Discord unlinked', claim: 'Rime+ claimed', leave: 'Rime+ given up', gift: 'Made as a gift', send: 'Key emailed again', buyer: 'Buyer looked up', key: 'Key shown', add: 'Added on the account page' };
    (got.acts || []).forEach((a) => { const l = make('li'); l.append(make('time', '', moment(a.at)), ' ' + (words[a.what] || a.what) + (a.name ? ', ' + a.name : '')); past.append(l); });
    more.replaceChildren(facts, acts, said, past);
  };

  const list = async () => {
    const mine = ++turn, got = await post('list', state);
    if (mine !== turn) return;
    if (!got.orders) { $('none').textContent = wrong[got.error] || wrong.later; $('none').hidden = false; return; }
    $('pick').replaceChildren(...shows.map(([id, name]) => {
      const b = make('button', id === state.show ? 'on' : '', name); b.type = 'button'; b.append(make('b', '', got.count[id]));
      b.setAttribute('aria-pressed', String(id === state.show));
      b.addEventListener('click', () => { state.show = id; state.page = 0; list(); });
      return b;
    }));
    $('keys').replaceChildren(...got.orders.map(row));
    $('none').textContent = state.find ? 'Nothing matches that.' : 'No keys here yet.'; $('none').hidden = got.orders.length > 0;
    state.page = got.page; $('turn').hidden = got.pages < 2; $('at').textContent = (got.page + 1) + ' of ' + got.pages;
    $('back').disabled = got.page === 0; $('on').disabled = got.page + 1 >= got.pages;
    if (state.find && got.orders.length === 1) $('keys').querySelector('.line').click();
  };

  let typing = 0;
  $('find').addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(() => { state.find = $('find').value.trim(); state.page = 0; list(); }, 350); });
  $('back').addEventListener('click', () => { state.page--; list(); });
  $('on').addEventListener('click', () => { state.page++; list(); });
  $('gift').addEventListener('click', () => { $('new').hidden = !$('new').hidden; $('made').hidden = true; if (!$('new').hidden) $('note').focus(); });
  $('new').addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = e.submitter || $('new').querySelector('button'); b.disabled = true;
    const got = await post('gift', { note: $('note').value }); b.disabled = false;
    if (got.key) { $('made').replaceChildren(whole(got.key)); $('note').value = ''; list(); }
    else $('made').textContent = wrong[got.error] || wrong.later;
    $('made').hidden = false;
  });
  $('leave').addEventListener('click', async () => { await post('leave'); shut('Signed out', 'Open it from your account, or type /keys in the Rime Client server, to come back.'); });

  (async () => {
    const door = location.hash.slice(1); let got;
    if (/^[0-9a-f]{48}$/.test(door)) {
      history.replaceState(null, '', location.pathname);      // (it works once; nothing of it stays in the address)
      got = await post('enter', { door });
      if (got.error === 'door') { got = await post('who'); if (got.error) { shut('That link has run out', 'Each one works once, within five minutes. Open it from your account, or type /keys in the Rime Client server, for a new one.'); return; } }
    } else got = await post('who');
    if (got.error) { shut(got.error === 'door' ? '' : 'No answer', got.error === 'door' ? '' : wrong[got.error] || wrong.later); return; }
    $('name').textContent = got.name || 'You'; $('me').hidden = false; $('open').hidden = false; list();
  })();
})();
