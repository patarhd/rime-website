<?php
// Behind account.html, where a buyer sees what is theirs. They sign in on Microsoft's own page with the account their
// key is registered to, as in Rime itself; what comes here is Microsoft's signed note about who that is (accountIn).
// What is kept of a sign-in is a mark of a secret in this browser's cookie, for thirty days.
// From here they can link their Discord account, which claims Rime+ there: they say yes on Discord's own page, we ask
// Discord once who that was (its number and name), and give the permission back.
declare(strict_types=1);
namespace Rime;
if (PHP_VERSION_ID < 80100) { http_response_code(503); exit; }
require __DIR__ . '/lib.php';
require __DIR__ . '/owner.php';

onlyPost();
// (A header of our own: another website's page cannot send it here.)
if (($_SERVER['HTTP_X_RIME'] ?? '') !== 'account') refuse('page', 400);
const ME = 'rime_me';
const START = 'rime_start';
$cookie = fn(string $name, string $words, int $until) => setcookie($name, $words, ['expires' => $until, 'path' => '/api/',
    'secure' => str_starts_with((string)config('site'), 'https:'), 'httponly' => true, 'samesite' => 'Strict']);
$kept = fn(string $name): string => is_string($_COOKIE[$name] ?? null) ? $_COOKIE[$name] : '';
$here = config('site') . '/account.html';
$do = posted('do'); $now = time();

// What someone sees of their own orders. (The note on a gift is ours, not theirs.)
$see = function (string $me): array {
    $orders = array_map(function (array $o): array { $c = card($o); unset($c['note']); return $c; }, ofAccount($me));
    return ['orders' => $orders, 'version' => releases()[0] ?? '', 'link' => config('discord_app') !== ''] + (runsRime($me) ? ['runs' => true] : []);
};
function ofAccount(string $me): array { return run('SELECT * FROM orders WHERE account=? ORDER BY id DESC LIMIT 20', [$me])->fetchAll(); }

// The way to Microsoft: the note it gives must have this browser's own number in it, so a note made elsewhere is no use here.
if ($do === 'start') {
    $words = bin2hex(random_bytes(32)); $cookie(START, $words, $now + 1800);
    answer(['page' => config('microsoft_sign_in'), 'app' => RIME_AT_MICROSOFT, 'back' => $here, 'nonce' => hash('sha256', $words)]);
}
if ($do === 'enter') {
    if (!allowed('me', visitor(), 40, 3600)) refuse('slow', 429);
    $words = $kept(START); if ($words === '') refuse('sign_in_again');
    try { $sub = accountIn(posted('ms', 8000), hash('sha256', $words)); } catch (MicrosoftTrouble $e) { note($e); refuse('later', 503); }
    if ($sub === '') refuse('sign_in_again');
    $cookie(START, '', 1);
    $me = mark('account', $sub); $words = bin2hex(random_bytes(32));
    run('DELETE FROM doors WHERE until<?', [$now]);
    run('INSERT INTO doors VALUES(?,?,?,?,?)', [mark('me', $words), 'me', $me, '', $now + 30 * DAY]);
    $cookie(ME, $words, $now + 30 * DAY);
    answer($see($me));
}
$words = $kept(ME);
$visit = $words === '' ? null : row('SELECT * FROM doors WHERE tag=? AND kind=? AND until>?', [mark('me', $words), 'me', $now]);
if (!$visit) refuse('signed_out', 401);
$me = $visit['who'];
if ($do === 'see') answer($see($me));
if ($do === 'leave') {      // (and out of keys.html, if this browser is in there)
    foreach ([$visit['tag'], mark('stay', $kept('rime_keys'))] as $tag) run('DELETE FROM doors WHERE tag=?', [$tag]);
    $cookie(ME, '', 1); answer(['ok' => true]);
}
// The way to keys.html for the person who runs Rime. A sign-in here lasts thirty days, but the keys want one from the
// last twelve hours, as keys.html does itself.
if ($do === 'keys') {
    if (!runsRime($me)) refuse('what', 400);
    if ($visit['until'] - 30 * DAY < $now - DAY / 2) refuse('again');
    $names = array_filter(array_column(ofAccount($me), 'discord_name'));
    answer(['go' => wayIn('account', (string)(reset($names) ?: ''))]);
}

// A key that was never used is registered to this account here, as Rime does it the first time it opens. One that is on
// a PC without an account gets its account there and nowhere else (open.php).
if ($do === 'add') {
    if (!allowed('add', $me, 12, 3600) || !allowed('add from', visitor(), 30, 3600)) refuse('slow', 429);
    $o = orderOf(plainKey(posted('key')));
    if (!$o) refuse('unknown');
    if ($why = ended($o)) refuse($why);
    if (mustAgree($o)) refuse('agree');
    if ($o['account'] === null) {
        if ($o['pc'] !== null) refuse('pc');
        if (run('UPDATE orders SET account=? WHERE id=? AND account IS NULL AND pc IS NULL', [$me, $o['id']])->rowCount() === 1) did($o, 'add', '', '');
        $o = row('SELECT * FROM orders WHERE id=?', [$o['id']]);
    }
    if (!hash_equals((string)$o['account'], $me)) refuse('other_account');
    answer($see($me));
}
// Their own key, when they ask for it.
if ($do === 'key') {
    if (!allowed('own key', $me, 30, DAY)) refuse('slow', 429);
    foreach (ofAccount($me) as $o) if ((string)$o['id'] === posted('order') && ended($o) === '') answer(['key' => keyOf((int)$o['id'])]);
    refuse('unknown', 404);
}

// ---- Discord. No secret is needed: the code Discord gives is only good together with words that never left this server.
$discord = function (string $path, ?array $fields, array $headers = []): ?array {
    $c = curl_init(config('discord_api') . $path);
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 12, CURLOPT_CONNECTTIMEOUT => 6,
        CURLOPT_USERAGENT => 'DiscordBot (https://rimeclient.com, 1)', CURLOPT_HTTPHEADER => $headers]
        + ($fields === null ? [] : [CURLOPT_POST => true, CURLOPT_POSTFIELDS => http_build_query($fields)]));
    $body = curl_exec($c); $status = (int)curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    $got = is_string($body) ? json_decode($body, true) : null;
    return $status === 200 && is_array($got) ? $got : null;
};
$app = (string)config('discord_app');
if ($do === 'discord') {
    if ($app === '') refuse('closed', 503);
    if (!allowed('discord', $me, 20, 3600)) refuse('slow', 429);
    $state = bin2hex(random_bytes(16)); $verifier = rtrim(strtr(base64_encode(random_bytes(48)), '+/', '-_'), '=');
    run('INSERT INTO doors VALUES(?,?,?,?,?)', [mark('state', $state), 'discord', $me, $verifier, $now + 900]);
    answer(['go' => config('discord_sign_in') . '?' . http_build_query(['client_id' => $app, 'response_type' => 'code', 'redirect_uri' => $here, 'scope' => 'identify',
        'state' => $state, 'code_challenge' => rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '='), 'code_challenge_method' => 'S256'])]);
}
if ($do === 'linked') {
    $door = row('SELECT * FROM doors WHERE tag=? AND kind=? AND who=? AND until>?', [mark('state', posted('state')), 'discord', $me, $now]);
    if (!$door || run('DELETE FROM doors WHERE tag=?', [$door['tag']])->rowCount() !== 1) refuse('link_again');
    $good = array_filter(ofAccount($me), fn(array $o): bool => ended($o) === '');
    if (!$good) refuse('none');
    $token = $discord('/oauth2/token', ['client_id' => $app, 'grant_type' => 'authorization_code', 'code' => posted('code'), 'redirect_uri' => $here, 'code_verifier' => $door['name']]);
    $pass = is_string($token['access_token'] ?? null) ? $token['access_token'] : '';
    $user = $pass === '' ? null : $discord('/users/@me', null, ['Authorization: Bearer ' . $pass]);
    if ($pass !== '') $discord('/oauth2/token/revoke', ['client_id' => $app, 'token' => $pass]);
    $id = (string)($user['id'] ?? ''); $name = plainName((string)($user['global_name'] ?? '') ?: (string)($user['username'] ?? ''));
    if (!isPerson($id)) refuse('discord', 503);
    // (Whoever the key is registered to has the last word: a Discord account that claimed it before loses it.)
    foreach ($good as $o) if ($o['discord'] !== $id) { claimBy(change($o, 'unlink'), $id, $name); did($o, 'claim', $id, $name); }
    answer($see($me));
}
if ($do === 'unlink') {
    foreach (ofAccount($me) as $o) if ($o['discord'] !== null) { change($o, 'unlink'); did($o, 'leave', '', ''); }
    answer($see($me));
}
refuse('what', 400);
