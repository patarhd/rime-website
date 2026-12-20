<?php
// Rime asks this each time it opens: its key, and the number of the PC it is on. A good key gets a pass.
// A key belongs to the first PC it is used on.
declare(strict_types=1);
namespace Rime;
if (PHP_VERSION_ID < 80100) { http_response_code(503); exit; }
require __DIR__ . '/lib.php';

onlyPost();
$key = plainKey(posted('key')); $pc = posted('pc');
if (!isPc($pc)) refuse('pc', 400);
$o = orderOf($key);
// Guessing is slow; a wrong key typed a few times is not.
if (!$o) refuse(allowed('wrong key', visitor(), 30, 3600) ? 'unknown' : 'slow');
if ($why = ended($o)) refuse($why);
if (mustAgree($o)) refuse('agree');
if (!allowed('open', $key, 300, DAY)) refuse('slow', 429);
$mine = mark('pc', $pc);
if ($o['pc'] === null) {
    run('UPDATE orders SET pc=?, pc_since=? WHERE id=? AND pc IS NULL', [$mine, time(), $o['id']]);
    $o = row('SELECT * FROM orders WHERE id=?', [$o['id']]);
}
if (!hash_equals((string)$o['pc'], $mine)) {
    $left = (int)config('moves') - (int)run('SELECT COUNT(*) FROM moves WHERE order_id=? AND at>?', [$o['id'], time() - 30 * DAY])->fetchColumn();
    if ($left <= 0) refuse('other_pc');
    if (posted('move') !== 'yes') answer(['error' => 'other_pc', 'may_move' => true], 403);
    run('INSERT INTO moves VALUES(?,?)', [$o['id'], time()]);
    run('UPDATE orders SET pc=?, pc_since=? WHERE id=?', [$mine, time(), $o['id']]);
}
$now = time();
$pass = signed(json_encode(['rime' => 'pass', 'pc' => $pc, 'made' => $now, 'until' => $now + DAY]));
quiet(); header('Content-Type: text/plain'); header('Content-Length: ' . strlen($pass));
echo $pass;
