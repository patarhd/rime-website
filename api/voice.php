<?php
// Proximity Chat's notes: who may use Rime's voice service, and whom a player's program belongs to (voice_lib.php).
//
//   do=start   from Rime's launcher, once its player has said yes to voice: the pass it was given (open.php) with its
//              secret, the note Xbox gave it for its player, and the public half of a key it has just made. The answer
//              is a grant for that key.
//   do=renew   from the program with the microphone, about every ten minutes: the grant, signed with that key. The answer
//              is a ticket for the voice service, a card for the other players, and the day's number.
//
// Neither the key a buyer has, nor Microsoft's sign-in, nor the pass ever goes any further than here.
declare(strict_types=1);
namespace Rime;
if (PHP_VERSION_ID < 80100) { http_response_code(503); exit; }
require __DIR__ . '/lib.php';
require __DIR__ . '/voice_lib.php';

onlyPost();
if (!voiceReady()) refuse('closed', 503);
if (!allowed('voice', visitorHome(visitor()), 600, 3600)) refuse('slow', 429);
$now = time(); $do = posted('do', 10);

if ($do === 'start') {
    $pass = posted('pass', 4000); $hold = posted('hold', 64); $point = fromUrl(posted('key', 100));
    $says = json_decode(substr($pass, 129), true); $order = is_array($says) && is_int($says['order'] ?? null) ? $says['order'] : 0; $pc = is_array($says) && is_string($says['pc'] ?? null) ? $says['pc'] : '';
    if (!$order || !isPc($pc) || !ownPass($pass, $pc, $order, $hold)) refuse('signed_out');
    $o = row('SELECT * FROM orders WHERE id=?', [$order]);
    if (!$o) refuse('unknown');
    if ($why = ended($o)) refuse($why);
    if (!hash_equals((string)$o['pc'], mark('pc', $pc))) refuse('other_pc');
    if (!allowed('voice start', 'order ' . $order, 60, DAY)) refuse('slow', 429);
    if (pointKey($point) === null) refuse('key', 400);
    try { $account = xboxAccount(posted('who', 40), posted('xbox', 6000)); } catch (Trouble $e) { note($e); refuse('later', 503); }
    if ($account === '') refuse('xbox');
    // (Half a day touches two days at the most.)
    $refs = []; foreach ([dayOf($now), dayOf($now + VOICE_GRANT)] as $day) $refs[(string)$day] = toUrl(refOf($account, $day));
    answer(['grant' => voiceNote('rime-voice-grant', VOICE_GRANT, ['ord' => $order, 'cnf' => voiceJwk($point), 'refs' => (object)$refs]), 'until' => $now + VOICE_GRANT, 'now' => $now]);
}
if ($do === 'renew') {
    $grant = posted('grant', 4000); $at = posted('time', 20);
    if (!ctype_digit($at) || abs((int)$at - $now) > 120) answer(['error' => 'time', 'now' => $now], 403);      // (this PC's clock is wrong: it is told ours, and asks once more)
    $g = voiceOpen($grant, 'rime-voice-grant'); if (!$g || !is_int($g['ord'] ?? null)) refuse('signed_out');
    $point = fromUrl((string)($g['cnf']['jwk']['x'] ?? '')) . fromUrl((string)($g['cnf']['jwk']['y'] ?? ''));
    if (!signedWith($point, "rime-voice-renew\n" . toUrl(hash('sha256', $grant, true)) . "\n" . $at, fromUrl(posted('sig', 100)))) refuse('signed_out');
    $o = row('SELECT * FROM orders WHERE id=?', [$g['ord']]);
    if (!$o) refuse('unknown');
    if ($why = ended($o)) refuse($why);
    if (!allowed('voice renew', 'order ' . $g['ord'], 600, DAY)) refuse('slow', 429);
    $day = dayOf($now); $salt = random_bytes(16); $who = [];
    foreach ((array)($g['refs'] ?? []) as $d => $ref) if ((int)$d === $day || (int)$d === dayOf($now + VOICE_CARD)) $who[(string)$d] = toUrl(whoOf($salt, fromUrl((string)$ref)));
    if (!isset($who[(string)$day])) refuse('signed_out');
    $key = voiceJwk($point);
    answer([
        // (To the service each buyer is a number that means nothing, another one every day. "at" and "print" are for Rime.)
        'ticket' => voiceNote('rime-voice', VOICE_TICKET, ['sub' => toUrl(substr(hash_hmac('sha256', "voice sub\n" . $g['ord'] . "\n" . $day, voiceSet('secret'), true), 0, 16)), 'cnf' => $key, 'at' => voiceSet('service')] + array_filter(['print' => voiceSet('print')])),
        'card' => voiceNote('rime-peer', VOICE_CARD, ['cnf' => $key, 'salt' => toUrl($salt), 'who' => (object)$who]),
        'days' => (object)[(string)$day => toUrl(dayKey($day)), (string)($day + 1) => toUrl(dayKey($day + 1))],
        'now' => $now, 'next' => VOICE_AGAIN,
    ]);
}
refuse('what', 400);
