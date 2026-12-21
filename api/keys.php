<?php
// Behind keys.html, the private page with the list of keys. The only way in is a link that the bot gives the person who
// runs Rime (bot.php, `door`): it works once, and then this browser is let in for twelve hours.
declare(strict_types=1);
namespace Rime;
if (PHP_VERSION_ID < 80100) { http_response_code(503); exit; }
require __DIR__ . '/lib.php';
require __DIR__ . '/owner.php';

onlyPost();
// (A header of our own: another website's page cannot send it here.)
if (($_SERVER['HTTP_X_RIME'] ?? '') !== 'keys') refuse('page', 400);
const STAY = 'rime_keys';
$cookie = fn(string $words, int $until) => setcookie(STAY, $words, ['expires' => $until, 'path' => '/api/',
    'secure' => str_starts_with((string)config('site'), 'https:'), 'httponly' => true, 'samesite' => 'Strict']);
$do = posted('do'); $now = time();
if ($do === 'enter') {
    if (!allowed('enter', visitor(), 20, 3600)) refuse('slow', 429);
    $link = row('SELECT * FROM doors WHERE tag=? AND kind=? AND until>?', [mark('door', posted('door')), 'link', $now]);
    if (!$link || run('DELETE FROM doors WHERE tag=?', [$link['tag']])->rowCount() !== 1) refuse('door', 401);
    $words = bin2hex(random_bytes(32));
    run('INSERT INTO doors VALUES(?,?,?,?,?)', [mark('stay', $words), 'stay', $link['who'], $link['name'], $now + DAY / 2]);
    $cookie($words, $now + DAY / 2);
    answer(['name' => $link['name']]);
}
$words = $_COOKIE[STAY] ?? '';
$visit = is_string($words) && $words !== '' ? row('SELECT * FROM doors WHERE tag=? AND kind=? AND until>?', [mark('stay', $words), 'stay', $now]) : null;
if (!$visit) refuse('door', 401);
if ($do === 'who') answer(['name' => $visit['name']]);
if ($do === 'leave') { run('DELETE FROM doors WHERE tag=?', [$visit['tag']]); $cookie('', 1); answer(['ok' => true]); }
answer(ownerDoes($do, $visit['who'], $visit['name']));
