<?php
// What the pages in this folder share: settings, the list of orders, keys, Stripe, the signed pass and email.
//
// This file is in a public repository and holds no secret. Secrets, the list of orders and Rime's files live in
// the folder rime-private, beside the website's folder and not inside it, so that no web address leads to them.
// tool.php makes that folder.
//
// What is kept about a buyer: which Stripe payment it was and what was paid, the country (for the EU and UK's right to
// cancel), when the key was made, and a mark for the one PC the key is used on, made from a number that Rime works
// out there. The email address is kept only as a mark that can be compared, never as an address. Keys are not kept
// either: they are worked out again when needed.
declare(strict_types=1);
namespace Rime;

if (PHP_SAPI !== 'cli' && realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

// What goes wrong is written down in the private folder, never shown on a page and never with what was being handled
// (a key, an address, a setting).
ini_set('display_errors', PHP_SAPI === 'cli' ? '1' : '0');
ini_set('zend.exception_ignore_args', '1');
ini_set('log_errors', '1');
if (is_dir(home())) ini_set('error_log', home() . '/errors.log');
if (PHP_SAPI !== 'cli') set_exception_handler(function (\Throwable $e): void { note($e); if (!headers_sent()) refuse('later', 500); });

// 32 signs, without the ones that are easily mistaken for each other (0 and O, 1 and I).
const SIGNS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
// Where a buyer may cancel within 14 days unless they agree that the download starts now: the EU, the rest of the
// European Economic Area, and the UK.
const MAY_CANCEL = ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL',
                    'PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB'];
const DAY = 86400;

function home(): string {
    $set = getenv('RIME_PRIVATE');
    return $set !== false && $set !== '' ? $set : dirname(__DIR__, 2) . '/rime-private';
}
function config(string $name): mixed {
    static $all = null;
    if ($all === null) {
        $file = home() . '/config.php';
        // (A value pasted without its quotes stops PHP with a message that has the value in it.)
        try { $set = is_file($file) ? require $file : []; } catch (\Throwable) { $set = null; }
        if (!is_array($set)) throw new Trouble('config.php cannot be read: is every value between quotes, with a comma after it?');
        $all = $set + [
            'live' => true,                     // false: Stripe's sandbox
            'stripe_key' => '',                 // a restricted key that may only read Checkout Sessions
            'webhook_secret' => '',
            'payment_link' => '',               // plink_...: only payments made through this link count
            'secret' => '',                     // keys are worked out from this: changing it would change every key
            'site' => 'https://rimeclient.com',
            'mail_server' => 'smtps://mail.enzonix.com:465',   // (smtps: the password never travels in the open)
            'mail_user' => 'keys@rimeclient.com',              // the mailbox that email is sent from
            'mail_password' => '',              // that mailbox's password
            'mail_reply' => 'hello@rimeclient.com',            // where a buyer's answer goes
            'mail_to_file' => false,            // tests
            'stripe_api' => 'https://api.stripe.com',
            'moves' => 0,                       // how often in 30 days a buyer may move their key to another PC themselves
        ];
    }
    return $all[$name];
}
class Trouble extends \Exception {}      // its words are ours, and safe to write down
function note(\Throwable $e): void {
    error_log('Rime: ' . ($e instanceof Trouble ? $e->getMessage() : get_class($e) . ' ' . $e->getCode()) . ' at ' . basename($e->getFile()) . ':' . $e->getLine());
}
function ready(): bool { return strlen((string)config('secret')) >= 32; }

// ---- answers
function answer(array $what, int $status = 200): never {
    http_response_code($status);
    header('Content-Type: application/json');
    quiet();
    echo json_encode($what, JSON_UNESCAPED_SLASHES);
    exit;
}
// The visitor has their answer now; what the page does after this they neither wait for nor see.
function answerFirst(array $what): void {
    $body = json_encode($what, JSON_UNESCAPED_SLASHES);
    header('Content-Type: application/json'); header('Content-Length: ' . strlen($body)); quiet();
    echo $body;
    letGo();
}
// Kept until the visitor has their answer, whatever it turns out to be.
function afterwards(\Closure $do): void {
    register_shutdown_function(function () use ($do): void { letGo(); try { $do(); } catch (\Throwable $e) { note($e); } });
}
function letGo(): void {
    ignore_user_abort(true);
    if (function_exists('litespeed_finish_request')) litespeed_finish_request();
    elseif (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
    else { while (ob_get_level()) ob_end_flush(); flush(); }
}
function quiet(): void {
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex');
    header('X-Content-Type-Options: nosniff');
}
function refuse(string $why, int $status = 403): never { answer(['error' => $why], $status); }
function posted(string $name, int $longest = 300): string {
    $v = $_POST[$name] ?? '';
    return is_string($v) && strlen($v) <= $longest ? trim($v) : '';
}
function onlyPost(): void {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { header('Allow: POST'); refuse('post', 405); }
    if (!ready()) refuse('closed', 503);
}

// ---- the list of orders
function db(): \PDO {
    static $db = null;
    if ($db) return $db;
    $db = new \PDO('sqlite:' . home() . '/rime.db');
    $db->setAttribute(\PDO::ATTR_ERRMODE, \PDO::ERRMODE_EXCEPTION);
    $db->setAttribute(\PDO::ATTR_DEFAULT_FETCH_MODE, \PDO::FETCH_ASSOC);
    $db->exec('PRAGMA busy_timeout=5000');
    $db->exec('CREATE TABLE IF NOT EXISTS orders(
        id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, session TEXT UNIQUE, payment TEXT, tag TEXT UNIQUE,
        email TEXT, country TEXT, note TEXT, made INTEGER NOT NULL, agreed INTEGER, mailed INTEGER,
        refunded INTEGER, disputed INTEGER, blocked INTEGER, pc TEXT, pc_since INTEGER, paid INTEGER, currency TEXT)');
    $db->exec('CREATE INDEX IF NOT EXISTS orders_payment ON orders(payment)');
    $db->exec('CREATE INDEX IF NOT EXISTS orders_email ON orders(email)');
    $db->exec('CREATE TABLE IF NOT EXISTS ended(payment TEXT PRIMARY KEY, refunded INTEGER, disputed INTEGER)');
    $db->exec('CREATE TABLE IF NOT EXISTS disputes(id TEXT PRIMARY KEY, payment TEXT, won INTEGER)');
    $db->exec('CREATE TABLE IF NOT EXISTS refunds(id TEXT PRIMARY KEY, payment TEXT, amount INTEGER, currency TEXT, failed INTEGER)');
    $db->exec('CREATE TABLE IF NOT EXISTS moves(order_id INTEGER, at INTEGER)');
    $db->exec('CREATE TABLE IF NOT EXISTS hits(what TEXT, who TEXT, at INTEGER)');
    $db->exec('CREATE INDEX IF NOT EXISTS hits_who ON hits(what, who, at)');
    return $db;
}
function run(string $sql, array $with = []): \PDOStatement { $s = db()->prepare($sql); $s->execute($with); return $s; }
function row(string $sql, array $with = []): ?array { $r = run($sql, $with)->fetch(); return $r ?: null; }

function mark(string $kind, string $text): string { return hash_hmac('sha256', $kind . "\n" . $text, (string)config('secret')); }

// True while `who` has done `what` fewer than `most` times in the last `seconds`; counts this time too.
function allowed(string $what, string $who, int $most, int $seconds): bool {
    $now = time(); $who = substr(mark('hit', $who), 0, 24);
    run('DELETE FROM hits WHERE at < ?', [$now - DAY]);
    $n = (int)run('SELECT COUNT(*) FROM hits WHERE what=? AND who=? AND at>?', [$what, $who, $now - $seconds])->fetchColumn();
    if ($n >= $most) return false;
    run('INSERT INTO hits VALUES(?,?,?)', [$what, $who, $now]);
    return true;
}
function visitor(): string { return (string)($_SERVER['REMOTE_ADDR'] ?? ''); }

// ---- keys: RIME-XXXX-XXXX-XXXX-XXXX
function keyOf(int $order): string {
    $raw = hash_hmac('sha256', "key\n" . $order, (string)config('secret'), true);
    $bits = ''; for ($i = 0; $i < 10; $i++) $bits .= str_pad(decbin(ord($raw[$i])), 8, '0', STR_PAD_LEFT);
    $out = ''; for ($i = 0; $i < 16; $i++) $out .= SIGNS[bindec(substr($bits, $i * 5, 5))];
    return 'RIME-' . implode('-', str_split($out, 4));
}
// A key as it may be typed or pasted, put in order; empty if it cannot be one.
function plainKey(string $text): string {
    $t = preg_replace('/[^A-Z0-9]/', '', strtoupper($text));
    if (strlen($t) === 20 && str_starts_with($t, 'RIME')) $t = substr($t, 4);
    if (strlen($t) !== 16 || strspn($t, SIGNS) !== 16) return '';
    return 'RIME-' . implode('-', str_split($t, 4));
}
function orderOf(string $key): ?array { return $key === '' ? null : row('SELECT * FROM orders WHERE tag=?', [mark('key', $key)]); }
// Why this order's key no longer works; empty if it does.
function ended(array $o): string {
    if ($o['refunded']) return 'refunded';
    if ($o['blocked'] || $o['disputed']) return 'stopped';
    return '';
}
// (A buyer whose country Stripe does not say is asked too.)
function mustAgree(array $o): bool { return $o['kind'] === 'stripe' && !$o['agreed'] && ($o['country'] === '' || in_array($o['country'], MAY_CANCEL, true)); }
// Stripe tells of money going back in two ways: the charge, when all of it is back, and each refund by itself. Either
// ends the order; the refunds are added up here.
function allBack(string $payment): bool {
    $o = row('SELECT * FROM orders WHERE payment=? AND paid>0', [$payment]); if (!$o) return false;
    $back = (int)run('SELECT COALESCE(SUM(amount),0) FROM refunds WHERE payment=? AND currency=? AND failed=0', [$payment, $o['currency']])->fetchColumn();
    if ($back < (int)$o['paid']) return false;
    run('UPDATE orders SET refunded=COALESCE(refunded,?) WHERE id=?', [time(), $o['id']]);
    return true;
}
function make(string $kind, array $with): array {
    $db = db();
    $db->beginTransaction();
    try {
        run('INSERT OR IGNORE INTO orders(kind,session,payment,email,country,note,made,paid,currency) VALUES(?,?,?,?,?,?,?,?,?)',
            [$kind, $with['session'] ?? null, $with['payment'] ?? null, $with['email'] ?? null, $with['country'] ?? '', $with['note'] ?? '', time(), $with['paid'] ?? null, $with['currency'] ?? null]);
        $o = isset($with['session']) ? row('SELECT * FROM orders WHERE session=?', [$with['session']])
                                     : row('SELECT * FROM orders WHERE id=?', [(int)$db->lastInsertId()]);
        if (!$o['tag']) run('UPDATE orders SET tag=? WHERE id=?', [mark('key', keyOf((int)$o['id'])), $o['id']]);
        // (The money can have gone back before Stripe's word that it was paid arrives.)
        if ($o['payment'] && ($e = row('SELECT * FROM ended WHERE payment=?', [$o['payment']])))
            run('UPDATE orders SET refunded=?, disputed=? WHERE id=?', [$e['refunded'], $e['disputed'], $o['id']]);
        if ($o['payment']) allBack((string)$o['payment']);
        $db->commit();
    } catch (\Throwable $e) { $db->rollBack(); throw $e; }
    return row('SELECT * FROM orders WHERE id=?', [$o['id']]);
}

// ---- Stripe
class StripeTrouble extends Trouble {}
function stripe(string $path): ?array {      // null: Stripe knows no such thing
    $c = curl_init(config('stripe_api') . $path);
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . config('stripe_key')]]);
    $body = curl_exec($c); $status = (int)curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    if ($status === 404) return null;
    $got = is_string($body) ? json_decode($body, true) : null;
    if ($status !== 200 || !is_array($got)) throw new StripeTrouble('Stripe answered ' . $status);
    return $got;
}
function isSession(string $s): bool { return preg_match('/^cs_(live|test)_[A-Za-z0-9]{10,240}$/', $s) === 1; }
// The order that a finished, paid checkout stands for, made the first time it is asked for. Null while it is not paid,
// or if it was not for Rime. Stripe is asked, never the visitor believed.
function fulfil(string $session, bool $mailAfter = false): ?array {
    if (!isSession($session)) return null;
    $o = row('SELECT * FROM orders WHERE session=?', [$session]);
    if ($o && ($o['mailed'] !== null || ended($o))) return $o;
    // (An order whose email has not gone out yet: the address is Stripe's to tell, and it is tried again.)
    try { $s = stripe('/v1/checkout/sessions/' . $session); } catch (StripeTrouble $e) { if ($o) return $o; throw $e; }
    if (!$s || ($s['id'] ?? '') !== $session || ($s['status'] ?? '') !== 'complete' || ($s['payment_status'] ?? '') !== 'paid') return null;
    if (($s['livemode'] ?? null) !== (bool)config('live') || config('payment_link') === '' || ($s['payment_link'] ?? '') !== config('payment_link')) return null;
    $buyer = $s['customer_details'] ?? [];
    $email = strtolower(trim((string)($buyer['email'] ?? '')));
    $payment = $s['payment_intent'] ?? null; if (is_array($payment)) $payment = $payment['id'] ?? null;
    $o = make('stripe', ['session' => $session, 'payment' => $payment, 'email' => $email === '' ? null : mark('email', $email),
        'country' => strtoupper((string)($buyer['address']['country'] ?? '')),
        'paid' => (int)($s['amount_total'] ?? 0), 'currency' => strtolower((string)($s['currency'] ?? ''))]);
    if (!ended($o)) {
        // Only the first one here writes to the buyer. (mailed: 0 if there is no address to write to.)
        if (run('UPDATE orders SET mailed=? WHERE id=? AND mailed IS NULL', [$email === '' ? 0 : time(), $o['id']])->rowCount() === 1)
            if ($email !== '') writeOrNote($email, $o, $mailAfter);
    }
    return row('SELECT * FROM orders WHERE id=?', [$o['id']]);
}

// ---- email: through a mailbox, as a mail app sends it. The domain tells the world to refuse what comes from anywhere
// else, the website's own server included, so PHP's mail() is not used.
function writeOrNote(string $email, array $o, bool $after): void {
    $write = function () use ($email, $o): void { if (!writeTo($email, $o)) unmailed($o); };
    if ($after) afterwards($write); else $write();
}
function unmailed(array $o): void {      // it did not go out: the next time the order is asked for, it is tried again
    run('UPDATE orders SET mailed=NULL WHERE id=?', [$o['id']]);
    error_log('Rime: the email of order ' . $o['id'] . ' could not be sent.');
}
function pageOf(array $o): string { return config('site') . '/thanks.html?session_id=' . $o['session']; }
function writeTo(string $email, array $o): bool {
    $find = config('site') . '/mine.html';
    if (mustAgree($o)) {
        return mailTo($email, 'Your Rime is ready', "Thank you for buying Rime Client early access.\n\n"
            . "One step is left: open your page, say that your download may start, and your Rime key is there.\n" . pageOf($o) . "\n\n"
            . "Questions? Answer this email.\nRime Client\n");
    }
    $text = "Thank you for buying Rime Client early access. This is your Rime key:\n\n    " . keyOf((int)$o['id']) . "\n\n"
        . "Keep this email: the key is how you get Rime again. It works on one PC and is yours alone.\n\n"
        . "Download Rime, now or later:\n" . $find . "\n\n";
    if ($o['agreed']) $text .= 'On ' . gmdate('j F Y, H:i', (int)$o['agreed']) . " UTC you asked for your download to start at once, and agreed that your right to cancel within 14 days ended when it did.\n\n";
    return mailTo($email, 'Your Rime key', $text . "Questions? Answer this email.\nRime Client\nNot an official Minecraft product.\n");
}
function mailTo(string $email, string $subject, string $text): bool {
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n]/', $email . $subject)) return false;
    if (config('mail_to_file')) return file_put_contents(home() . '/mail.log', "To: $email\nSubject: $subject\n\n$text\n----\n", FILE_APPEND) !== false;
    $from = config('mail_user'); $at = substr(strrchr($from, '@') ?: '@localhost', 1);
    $letter = implode("\r\n", ['Date: ' . gmdate('D, d M Y H:i:s') . ' +0000', "From: Rime Client <$from>", "To: <$email>",
        'Reply-To: Rime Client <' . config('mail_reply') . '>', 'Subject: ' . $subject, 'Message-ID: <' . bin2hex(random_bytes(16)) . "@$at>",
        'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: 8bit', 'Auto-Submitted: auto-generated'])
        . "\r\n\r\n" . str_replace("\n", "\r\n", $text);
    $sent = 0;
    return mailServer([CURLOPT_MAIL_FROM => "<$from>", CURLOPT_MAIL_RCPT => ["<$email>"], CURLOPT_UPLOAD => true,
        CURLOPT_INFILESIZE => strlen($letter), CURLOPT_READFUNCTION => function ($c, $file, int $most) use ($letter, &$sent): string {
            $part = substr($letter, $sent, $most); $sent += strlen($part); return $part; }]);
}
// Signs in to the mailbox and does one thing there. What goes wrong is written down as numbers only: the server's own
// words can have the buyer's address in them.
function mailServer(array $do): bool {
    if ((string)config('mail_password') === '') { error_log("Rime: no email can be sent: the mailbox's password is not in config.php."); return false; }
    $c = curl_init(config('mail_server') . '/' . (parse_url(config('site'), PHP_URL_HOST) ?: 'localhost'));
    curl_setopt_array($c, $do + [CURLOPT_USERNAME => config('mail_user'), CURLOPT_PASSWORD => (string)config('mail_password'),
        CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_TIMEOUT => 20]);
    curl_exec($c);
    if (curl_errno($c) === 0) return true;
    error_log('Rime: the mail server did not take it: curl ' . curl_errno($c) . ', answer ' . (int)curl_getinfo($c, CURLINFO_RESPONSE_CODE) . '.');
    return false;
}

// ---- the pass: what Rime is given when it opens with a good key. A signature line, then the words it signs, as an
// update's list is (src/updater.hpp): 128 hex digits for r and s, a newline, then JSON.
function signed(string $words): string {
    $key = openssl_pkey_get_private((string)@file_get_contents(home() . '/sign.pem'));
    if (!$key || !openssl_sign($words, $der, $key, OPENSSL_ALGO_SHA256)) throw new Trouble('The pass could not be signed.');
    // DER: 30 len 02 len r 02 len s
    $at = 2; $out = '';
    for ($i = 0; $i < 2; $i++) {
        $n = ord($der[$at + 1]); $out .= str_pad(ltrim(substr($der, $at + 2, $n), "\0"), 32, "\0", STR_PAD_LEFT); $at += 2 + $n;
    }
    return bin2hex($out) . "\n" . $words;
}
function isPc(string $pc): bool { return preg_match('/^[0-9a-f]{32}$/', $pc) === 1; }

// ---- Rime's own files: rime-private/releases/v0.2.58/, as tools/publish_release.ps1 packs them
function releases(): array {      // versions, newest first
    $all = [];
    foreach (glob(home() . '/releases/v*', GLOB_ONLYDIR) ?: [] as $dir)
        if (preg_match('/^v(\d+\.\d+\.\d+)$/', basename($dir), $m) && is_file($dir . '/rime-update.txt')) $all[] = $m[1];
    usort($all, fn($a, $b) => version_compare($b, $a));
    return $all;
}
function releaseFile(string $version, string $asset): ?string {
    if (!preg_match('/^\d+\.\d+\.\d+$/', $version) || !preg_match('/^[A-Za-z0-9_-][A-Za-z0-9._-]*$/', $asset)) return null;
    $file = home() . "/releases/v$version/$asset";
    return is_file($file) ? $file : null;
}
function send(string $file, ?string $saveAs = null): never {
    quiet();
    header('Content-Type: application/octet-stream');
    header('Content-Length: ' . filesize($file));
    if ($saveAs !== null) header('Content-Disposition: attachment; filename="' . $saveAs . '"');
    while (ob_get_level()) ob_end_clean();
    readfile($file);
    exit;
}
