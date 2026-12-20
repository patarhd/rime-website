/* The buyer's two pages. thanks.html: asks our own server for the key that belongs to the checkout just finished.
   mine.html: the key or the download again. */

(() => {
  const $ = (id) => document.getElementById(id);
  const post = async (page, body) => {
    const res = await fetch('api/' + page, { method: 'POST', body: new URLSearchParams(body) });
    const got = await res.json().catch(() => ({}));
    return { status: res.status, ...got };
  };
  const only = (id) => ['waiting', 'ask', 'ready', 'other'].forEach((n) => { $(n).hidden = n !== id; });
  // (Nobody is thanked over a refund, or over an address that was opened without a checkout.)
  const say = (head, text, thank) => { if (!thank) document.querySelector('.big').innerHTML = 'Your <em>Rime</em>'; $('other-head').textContent = head; $('other-text').textContent = text; only('other'); };
  const tooMany = 'That was a lot of tries. Wait a while, then try again.';
  const closed = 'Early access isn\'t open yet, so there are no keys to find.';
  const mail = ((window.RIME_SITE || {}).contactEmail || '').trim();

  /* ---- thanks.html ---- */

  if ($('ready')) {
    const session = new URLSearchParams(location.search).get('session_id') || '';
    const show = (got) => {
      if (got.state === 'ask') { only('ask'); return true; }
      if (got.state === 'ready') {
        $('key').textContent = got.key;
        $('setup-key').value = got.key;
        $('version').textContent = got.version ? 'Version ' + got.version + ', for Windows' : '';
        only('ready');
        return true;
      }
      if (got.state === 'refunded') { say('This order was refunded', 'Its key no longer works. If that isn\'t right, write to ' + mail + '.'); return true; }
      if (got.state === 'stopped') { say('This key is on hold', 'Write to ' + mail + ' and we\'ll sort it out.'); return true; }
      if (got.state === 'old') { say('Your key is in your email', 'This page shows it for 30 days. Can\'t find the email? The page "Get Rime again" sends it once more.', true); return true; }
      if (got.error === 'unknown') { say('We don\'t know this checkout', 'If you paid, your key is on its way to your email.', true); return true; }
      return false;
    };
    const ask = async () => {
      only('waiting');
      // Stripe is nearly always quicker than this page. If not, the key still goes out by email.
      for (let i = 0; i < 20; i++) {
        let got = {};
        try { got = await post('claim.php', { session }); } catch (e) { /* no connection: tried again */ }
        if (show(got)) return;
        if (i === 4) $('waiting-text').textContent = 'Still checking. You can close this page: your key comes by email too.';
        await new Promise((r) => setTimeout(r, i < 5 ? 2000 : 5000));
      }
      say('This is taking longer than usual', 'Your key comes by email as soon as Stripe tells us. Nothing after an hour? Write to ' + mail + '.', true);
    };
    if (session) ask(); else say('Looking for your key?', 'It\'s in the email we sent after you paid. The page "Get Rime again" can send it once more.');
    if ($('other')) {
      const a = document.createElement('a');
      a.className = 'btn'; a.href = 'mine.html'; a.textContent = 'Get Rime again';
      $('other').append(a);
    }
    $('ask').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!$('agree').checked) return;
      only('waiting');
      let got = {};
      try { got = await post('claim.php', { session, agree: 'yes' }); } catch (x) { /* below */ }
      if (!show(got)) { only('ask'); }
    });
    $('copy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText($('key').textContent); $('copy').textContent = 'Copied'; }
      catch (e) { getSelection().selectAllChildren($('key')); }
      setTimeout(() => { $('copy').textContent = 'Copy'; }, 2000);
    });
  }

  /* ---- mine.html ---- */

  if ($('find')) {
    const why = {
      unknown: 'We don\'t know that key. Check it against your email.',
      refunded: 'That order was refunded, so its key no longer works.',
      stopped: 'That key is on hold. Write to ' + mail + ' and we\'ll sort it out.',
      slow: tooMany,
      closed,
      later: 'The download isn\'t answering right now. Try again in a few minutes.',
    }[new URLSearchParams(location.search).get('problem') || ''];
    if (why) { $('problem').textContent = why; $('problem').hidden = false; }
    $('find').addEventListener('submit', async (e) => {
      e.preventDefault();
      let got = {};
      try { got = await post('find.php', { email: $('email').value }); } catch (x) { /* below */ }
      $('found').textContent = got.ok ? 'If that address bought Rime, its key is on the way. Look in the junk folder too.'
        : got.error === 'slow' ? tooMany : got.error === 'closed' ? closed : 'That didn\'t go through. Check the address, then try again.';
      $('found').hidden = false;
    });
  }
})();
