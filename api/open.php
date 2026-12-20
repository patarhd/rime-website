<?php
// Rime asks this each time it opens: its key, and the number of the PC it is on. A good key gets a pass.
// A key is registered the first time Rime is opened with it: to that PC, and to the Microsoft account that signs in
// there (ms: Microsoft's note about who that is). After that the same account signs in each time Rime opens; while Rime
// stays open, the pass it was last given stands for that (pass), so that it is renewed without a sign-in. Rime sends a
// secret of its own with each (hold), kept in its memory only: the pass holds its hash, and is taken only with it, so a
// copy of the pass file renews nothing.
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
$hold = posted('hold', 64); if (preg_match('/^[0-9a-f]{32}$/', $hold) !== 1) $hold = '';
// Who has signed in. Nothing goes on without someone, or with someone else than the key is registered to.
$whose = function (string $nobody) use (&$o): string {
    $note = posted('ms', 8000);
    if ($note === '') refuse($nobody);
    try { $who = accountIn($note); } catch (MicrosoftTrouble $e) { note($e); refuse('later', 503); }
    if ($who === '') refuse('sign_in_again');
    $who = mark('account', $who);
    if ($o['account'] !== null && !hash_equals((string)$o['account'], $who)) refuse('other_account');
    return $who;
};
if ($o['pc'] === null || ($o['account'] === null && hash_equals((string)$o['pc'], $mine))) {
    $who = $whose('sign_in');
    // (Two PCs at the same moment: only the first one is written down, and the other hears so below.)
    run('UPDATE orders SET account=?, pc=?, pc_since=? WHERE id=? AND (account IS NULL OR account=?) AND (pc IS NULL OR pc=?)', [$who, $mine, time(), $o['id'], $who, $mine]);
    $o = row('SELECT * FROM orders WHERE id=?', [$o['id']]);
    if (!hash_equals((string)$o['account'], $who)) refuse('other_account');
} elseif (hash_equals((string)$o['pc'], $mine)) {
    if (!ownPass(posted('pass', 4000), $pc, (int)$o['id'], $hold)) $whose('signed_out');
}
if (!hash_equals((string)$o['pc'], $mine)) {
    $left = (int)config('moves') - (int)run('SELECT COUNT(*) FROM moves WHERE order_id=? AND at>?', [$o['id'], time() - 30 * DAY])->fetchColumn();
    if ($left <= 0) refuse('other_pc');
    if (posted('move') !== 'yes') answer(['error' => 'other_pc', 'may_move' => true], 403);
    $who = $whose('sign_in'); if ($o['account'] === null) run('UPDATE orders SET account=? WHERE id=? AND account IS NULL', [$who, $o['id']]);
    run('INSERT INTO moves VALUES(?,?)', [$o['id'], time()]);
    run('UPDATE orders SET pc=?, pc_since=? WHERE id=?', [$mine, time(), $o['id']]);
}
$now = time();
$pass = signed(json_encode(['rime' => 'pass', 'pc' => $pc, 'made' => $now, 'until' => $now + DAY, 'order' => (int)$o['id']]
    + ($hold === '' ? [] : ['held' => hash('sha256', $hold)])));
quiet(); header('Content-Type: text/plain'); header('Content-Length: ' . strlen($pass));
echo $pass;
