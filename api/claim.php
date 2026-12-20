<?php
// The thank-you page asks this, with the number of the checkout the buyer has just come from, for their key.
// Where the law gives 14 days to cancel, the key waits until the buyer has agreed that the download starts now.
declare(strict_types=1);
namespace Rime;
if (PHP_VERSION_ID < 80100) { http_response_code(503); exit; }
require __DIR__ . '/lib.php';

onlyPost();
$session = posted('session');
if (!isSession($session)) refuse('unknown', 404);
if (!allowed('claim', visitor(), 120, 3600)) refuse('slow', 429);
try { $o = fulfil($session, true); }      // (the key first, the email after: the buyer does not wait for the mail server)
catch (StripeTrouble $e) { note($e); refuse('later', 503); }
if (!$o) answer(['state' => 'waiting']);
if ($why = ended($o)) answer(['state' => $why]);
// Once the key has been given, the address of that page shows it for 30 days; after that, email does.
if (!mustAgree($o) && time() - (int)($o['agreed'] ?: $o['made']) > 30 * DAY) answer(['state' => 'old']);
if (mustAgree($o)) {
    if (posted('agree') !== 'yes') answer(['state' => 'ask']);
    run('UPDATE orders SET agreed=? WHERE id=? AND agreed IS NULL', [time(), $o['id']]);
    $o = row('SELECT * FROM orders WHERE id=?', [$o['id']]);
    // What they agreed to goes to them by email, with the key, as the law asks. The address is Stripe's: it is not kept here.
    try { $email = (string)(stripe('/v1/checkout/sessions/' . $session)['customer_details']['email'] ?? ''); if ($email !== '') writeOrNote($email, $o, true); }
    catch (StripeTrouble $e) { note($e); unmailed($o); }
}
answer(['state' => 'ready', 'key' => keyOf((int)$o['id']), 'version' => releases()[0] ?? '']);
