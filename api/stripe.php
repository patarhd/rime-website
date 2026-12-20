<?php
// Stripe calls this when something happens to a payment, so that a buyer gets their key even if they close the page,
// and a key stops when its money has gone back. Only what carries Stripe's signature counts.
declare(strict_types=1);
namespace Rime;
if (PHP_VERSION_ID < 80100) { http_response_code(503); exit; }
require __DIR__ . '/lib.php';

onlyPost();
$body = (string)file_get_contents('php://input', false, null, 0, 1 << 20);
$secret = (string)config('webhook_secret');
$at = 0; $signatures = [];
foreach (explode(',', (string)($_SERVER['HTTP_STRIPE_SIGNATURE'] ?? '')) as $part) {
    [$name, $value] = explode('=', trim($part), 2) + ['', ''];
    if ($name === 't') $at = (int)$value; elseif ($name === 'v1') $signatures[] = $value;
}
$good = false;
if ($secret !== '' && abs(time() - $at) <= 300)
    foreach ($signatures as $s) if (hash_equals(hash_hmac('sha256', $at . '.' . $body, $secret), $s)) $good = true;
if (!$good) refuse('signature', 400);

$event = json_decode($body, true);
$thing = $event['data']['object'] ?? null;
if (!is_array($thing)) refuse('event', 400);
if (($event['livemode'] ?? null) !== (bool)config('live')) answer(['ok' => 'other mode']);

// The payment's order, and a note for an order that has not been made yet.
$end = function (string $payment, string $what, ?int $when): void {
    if ($payment === '') return;
    run('INSERT OR IGNORE INTO ended(payment) VALUES(?)', [$payment]);
    run("UPDATE ended SET $what=? WHERE payment=?", [$when, $payment]);
    run("UPDATE orders SET $what=? WHERE payment=?", [$when, $payment]);
};
$payment = is_string($thing['payment_intent'] ?? null) ? $thing['payment_intent'] : '';
try {
    switch ($event['type'] ?? '') {
        case 'checkout.session.completed':
        case 'checkout.session.async_payment_succeeded': 
            // (No email yet: Stripe is asked to tell it again later, and it is tried again then.)
            if (($o = fulfil((string)($thing['id'] ?? ''))) && $o['mailed'] === null && !ended($o)) refuse('later', 500);
            break;
        case 'charge.refunded': if (($thing['refunded'] ?? false) === true) $end($payment, 'refunded', time()); break;
        case 'refund.created': case 'refund.updated': case 'refund.failed':
            $failed = in_array($thing['status'] ?? '', ['failed', 'canceled'], true); $id = (string)($thing['id'] ?? '');
            if ($payment === '' || $id === '') break;
            // (Word that a refund failed is the last word on it, in whatever order the words arrive.)
            run('INSERT OR IGNORE INTO refunds(id,payment,amount,currency,failed) VALUES(?,?,?,?,0)',
                [$id, $payment, (int)($thing['amount'] ?? 0), strtolower((string)($thing['currency'] ?? ''))]);
            if ($failed) run('UPDATE refunds SET failed=1 WHERE id=?', [$id]);
            if (!allBack($payment) && $failed) $end($payment, 'refunded', null);      // the money stayed here after all
            break;
        case 'charge.dispute.created': case 'charge.dispute.closed':
            // (One that was won stays won, even if word of its beginning comes after.)
            $id = (string)($thing['id'] ?? '') ?: $payment; if ($payment === '') break;
            run('INSERT OR IGNORE INTO disputes(id,payment,won) VALUES(?,?,0)', [$id, $payment]);
            if ($event['type'] === 'charge.dispute.closed' && in_array($thing['status'] ?? '', ['won', 'warning_closed'], true)) run('UPDATE disputes SET won=1 WHERE id=?', [$id]);
            $end($payment, 'disputed', row('SELECT 1 FROM disputes WHERE payment=? AND won=0', [$payment]) ? time() : null);
            break;
    }
} catch (\Throwable $e) {
    note($e);
    refuse('later', 500);      // Stripe sends it again
}
answer(['ok' => true]);
