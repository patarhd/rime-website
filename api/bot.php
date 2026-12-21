<?php
// Rime's Discord bot asks here: for someone who claims Rime+ with their key, and for the person who runs Rime, who looks
// after the keys from Discord. The bot shows a secret only it has; what is kept of it here is its SHA-256
// (rime-private/bot.txt, put there with tool.php bot). The bot makes sure who presses its buttons.
declare(strict_types=1);
namespace Rime;
if (PHP_VERSION_ID < 80100) { http_response_code(503); exit; }
require __DIR__ . '/lib.php';
require __DIR__ . '/owner.php';

onlyPost();
$known = trim((string)@file_get_contents(home() . '/bot.txt'));
if (strlen($known) !== 64) refuse('closed', 503);
if (!hash_equals($known, hash('sha256', posted('bot', 100)))) refuse(allowed('bot', visitor(), 20, 3600) ? 'bot' : 'slow');
$do = posted('do'); $who = posted('who'); $name = plainName(posted('name'));

// Everyone's Rime+ at once: the Discord accounts that claimed a key, and whether one of their keys is good. The bot sends
// along the names that have changed since.
if ($do === 'people') {
    $names = json_decode(posted('names', 60000), true);
    foreach (is_array($names) ? $names : [] as $id => $new)
        if (isPerson((string)$id) && is_string($new) && plainName($new) !== '') run('UPDATE orders SET discord_name=? WHERE discord=? AND discord_name<>?', [plainName($new), (string)$id, plainName($new)]);
    $people = [];
    foreach (run('SELECT * FROM orders WHERE discord IS NOT NULL')->fetchAll() as $o)
        $people[$o['discord']] = ['good' => ($people[$o['discord']]['good'] ?? false) || ended($o) === '', 'name' => (string)$o['discord_name']];
    answer(['people' => (object)$people]);
}
if (!isPerson($who)) refuse('who', 400);
if ($do === 'claim') {
    if (!allowed('claim', $who, 12, 3600)) refuse('slow', 429);
    $o = orderOf(plainKey(posted('key')));
    if (!$o) refuse('unknown');
    if ($why = ended($o)) refuse($why);
    if (mustAgree($o)) refuse('agree');
    $had = $o['discord'] === $who;
    if (!$had) { $o = claimBy($o, $who, $name); if ($o['discord'] !== $who) refuse('claimed'); did($o, 'claim', $who, $name); }
    answer(['order' => card($o), 'again' => $had]);
}
if ($do === 'mine') answer(['orders' => array_map(card(...), run('SELECT * FROM orders WHERE discord=? ORDER BY id DESC LIMIT 20', [$who])->fetchAll())]);
if ($do === 'leave') {
    $all = run('SELECT * FROM orders WHERE discord=?', [$who])->fetchAll();
    foreach ($all as $o) { change($o, 'unlink'); did($o, 'leave', '', ''); }
    answer(['left' => count($all)]);
}
// A way in to keys.html: works once, within five minutes. It is in the part of the address after #, which browsers keep
// to themselves, so it is in no server's records.
if ($do === 'door') {
    $words = bin2hex(random_bytes(24));
    run('DELETE FROM doors WHERE until<?', [time()]);
    run('INSERT INTO doors VALUES(?,?,?,?,?)', [mark('door', $words), 'link', $who, $name, time() + 300]);
    answer(['link' => config('site') . '/keys.html#' . $words]);
}
answer(ownerDoes($do, $who, $name));
