<?php
// What the person who runs Rime can see and do with the keys. bot.php (from Discord) and keys.php (from keys.html) use
// this after making sure who is asking; it opens nothing by itself.
declare(strict_types=1);
namespace Rime;
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

// An order as it is shown there: of the key only its last four signs, and nobody's address.
function card(array $o): array {
    $why = ended($o); $test = $o['kind'] === 'stripe' && str_starts_with((string)$o['session'], 'cs_test_');
    return [
        'order' => (int)$o['id'], 'kind' => $o['kind'] === 'gift' ? 'gift' : ($test ? 'test' : 'bought'),
        'state' => $why !== '' ? 'off' : (mustAgree($o) ? 'waiting' : 'good'),
        'why' => $why === '' ? '' : ($o['refunded'] ? 'refunded' : ($o['blocked'] ? 'disabled' : ($o['disputed'] ? 'disputed' : 'test'))),
        'key' => substr(keyOf((int)$o['id']), -4), 'note' => (string)$o['note'], 'made' => (int)$o['made'],
        'country' => (string)$o['country'], 'paid' => (int)$o['paid'], 'currency' => (string)$o['currency'],
        'used' => $o['pc'] !== null, 'since' => (int)$o['pc_since'], 'account' => $o['account'] !== null,
        'discord' => (string)$o['discord'], 'name' => (string)$o['discord_name'], 'claimed' => (int)$o['discord_at'],
    ];
}
function did(array $o, string $what, string $who, string $name): void { run('INSERT INTO acts VALUES(?,?,?,?,?)', [time(), $o['id'], $what, $who, $name]); }
// A way in to keys.html: works once, within five minutes. It is in the part of the address after #, which browsers keep
// to themselves, so it is in no server's records.
function wayIn(string $who, string $name): string {
    $words = bin2hex(random_bytes(24));
    run('DELETE FROM doors WHERE until<?', [time()]);
    run('INSERT INTO doors VALUES(?,?,?,?,?)', [mark('door', $words), 'link', $who, $name, time() + 300]);
    return config('site') . '/keys.html#' . $words;
}
// Whether this Microsoft account is the one of the person who runs Rime (tool.php owner writes down which that is).
function runsRime(string $account): bool {
    $file = home() . '/owner.txt'; $is = is_file($file) ? trim((string)file_get_contents($file)) : '';
    return $is !== '' && hash_equals($is, $account);
}
function isPerson(string $id): bool { return preg_match('/^\d{15,20}$/', $id) === 1; }
// A name or a note on one line, at most 80 letters, and only whole ones: some letters are several bytes.
function plainName(string $name): string {
    return preg_match('/^.{0,80}/us', (string)preg_replace('/[\x00-\x1F\x7F]+/', ' ', $name), $m) ? trim($m[0]) : '';
}
function claimBy(array $o, string $who, string $name): array {      // (only the first of two at the same moment)
    run('UPDATE orders SET discord=?, discord_name=?, discord_at=? WHERE id=? AND discord IS NULL', [$who, $name, time(), $o['id']]);
    return row('SELECT * FROM orders WHERE id=?', [$o['id']]);
}

// Whether an order is what was typed: a key, its last four signs, an order number, the address it was bought with, a
// Discord number or name, or a gift's note.
function sought(string $text): \Closure {
    $t = strtolower(ltrim(trim($text), '#')); if ($t === '') return fn(array $o): bool => true;
    $key = plainKey($text); $tag = $key === '' ? '' : mark('key', $key);
    $email = strpos($t, '@') > 0 ? mark('email', $t) : ''; $name = ltrim($t, '@');
    return fn(array $o): bool => ($tag !== '' && $o['tag'] === $tag) || ($email !== '' && $o['email'] === $email)
        || (ctype_digit($t) ? (string)$o['id'] === $t || $o['discord'] === $t
                            : $name !== '' && (str_contains(strtolower((string)$o['discord_name']), $name) || str_contains(strtolower((string)$o['note']), $name)))
        || (strlen($t) === 4 && strtolower(substr(keyOf((int)$o['id']), -4)) === $t);
}

function ownerDoes(string $do, string $who, string $name): array {
    if ($do === 'list') {
        $is = sought(posted('find')); $show = posted('show'); $each = max(1, min(50, (int)posted('each') ?: 20));
        $count = ['all' => 0, 'good' => 0, 'off' => 0, 'unused' => 0, 'unclaimed' => 0]; $found = [];
        foreach (run('SELECT * FROM orders ORDER BY id DESC')->fetchAll() as $o) {
            if (!$is($o)) continue;
            $c = card($o); $in = ['all' => true, 'good' => $c['state'] === 'good', 'off' => $c['state'] === 'off',
                'unused' => $c['state'] !== 'off' && !$c['used'], 'unclaimed' => $c['state'] !== 'off' && $c['discord'] === ''];
            foreach ($in as $n => $yes) if ($yes) $count[$n]++;
            if ($in[$show] ?? true) $found[] = $c;
        }
        $pages = max(1, (int)ceil(count($found) / $each)); $page = max(0, min($pages - 1, (int)posted('page')));
        return ['orders' => array_slice($found, $page * $each, $each), 'found' => count($found), 'page' => $page, 'pages' => $pages, 'count' => $count];
    }
    if ($do === 'gift') {
        $to = posted('to'); $o = make('gift', ['note' => plainName(posted('note', 400))]);
        did($o, 'gift', $who, $name);
        if (isPerson($to)) $o = claimBy($o, $to, plainName(posted('to_name')));
        return ['key' => keyOf((int)$o['id']), 'order' => card($o)];
    }
    $o = row('SELECT * FROM orders WHERE id=?', [(int)posted('order')]);
    if (!$o) refuse('unknown', 404);
    if ($do === 'order')
        return ['order' => card($o), 'acts' => run('SELECT at, what, name FROM acts WHERE order_id=? ORDER BY rowid DESC LIMIT 12', [$o['id']])->fetchAll()];
    // The whole key, for when it got lost. That it was shown is written down, and only so many are shown in an hour,
    // whoever asks: a browser that was left open does not give away all of them.
    if ($do === 'key') {
        if (!allowed('owner key', 'anyone', 30, 3600)) refuse('slow', 429);
        did($o, 'key', $who, $name);
        return ['key' => keyOf((int)$o['id']), 'order' => card($o)];
    }
    if (in_array($do, CHANGES, true)) {
        if ($do === 'allow' && $o['refunded']) refuse('refunded');
        $o = change($o, $do); did($o, $do, $who, $name);
        return ['order' => card($o)];
    }
    // Who paid. We don't keep that: Stripe is asked each time, and that it was asked is written down.
    if ($do === 'buyer' || $do === 'send') {
        if ($o['kind'] !== 'stripe') refuse('gift');
        if ($do === 'send' && ended($o)) refuse('off');
        if ($do === 'send' && !allowed('owner send', (string)$o['id'], 5, DAY)) refuse('slow', 429);
        try { $s = stripe('/v1/checkout/sessions/' . $o['session']); } catch (StripeTrouble $e) { note($e); refuse('later', 503); }
        if (!$s) refuse('gone', 404);
        $b = $s['customer_details'] ?? []; $email = strtolower(trim((string)($b['email'] ?? '')));
        if ($do === 'send') {
            if ($email === '' || !writeTo($email, $o)) refuse('unsent', 503);
            did($o, 'send', $who, $name); return ['sent' => true];
        }
        did($o, 'buyer', $who, $name);
        return ['buyer' => ['name' => (string)($b['name'] ?? ''), 'email' => $email, 'country' => (string)($b['address']['country'] ?? ''),
            'paid' => (int)($s['amount_total'] ?? 0), 'currency' => strtolower((string)($s['currency'] ?? '')), 'at' => (int)($s['created'] ?? 0), 'payment' => (string)$o['payment']]];
    }
    refuse('what', 400);
}
