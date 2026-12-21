<?php
// What the pages in this folder share: settings, the list of orders, keys, Stripe, the signed pass and email.
//
// This file is in a public repository and holds no secret. Secrets, the list of orders and Rime's files live in
// the folder rime-private, beside the website's folder and not inside it, so that no web address leads to them.
// tool.php makes that folder.
//
// What is kept about a buyer: which Stripe payment it was and what was paid, the country (for the EU and UK's right to
// cancel), when the key was made, a mark for the one PC the key is used on, made from a number that Rime works out
// there, and a mark for the Microsoft account the key is registered to, made from a number Microsoft gives Rime alone.
// The email address is kept only as a mark that can be compared, never as an address. Keys are not kept either: they
// are worked out again when needed. A buyer who claims Rime+ on our Discord adds their Discord account's number and name.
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
            'sandbox_stripe_key' => '',         // the same three from Stripe's sandbox, used in their place while 'live' is false
            'sandbox_webhook_secret' => '',
            'sandbox_payment_link' => '',
            'secret' => '',                     // keys are worked out from this: changing it would change every key
            'site' => 'https://rimeclient.com',
            'mail_server' => 'smtps://mail.enzonix.com:465',   // (smtps: the password never travels in the open)
            'mail_user' => 'keys@rimeclient.com',              // the mailbox that email is sent from
            'mail_password' => '',              // that mailbox's password
            'mail_reply' => 'hello@rimeclient.com',            // where a buyer's answer goes
            'mail_to_file' => false,            // tests
            'stripe_api' => 'https://api.stripe.com',
            'microsoft_keys' => 'https://login.microsoftonline.com/consumers/discovery/v2.0/keys',
            'microsoft_sign_in' => 'https://login.microsoftonline.com/consumers/oauth2/v2.0',
            'discord_app' => DISCORD_APP,       // empty: account.html doesn't offer to link Discord
            'discord_sign_in' => 'https://discord.com/oauth2/authorize',
            'discord_api' => 'https://discord.com/api/v10',
            'moves' => 0,                       // how often in 30 days a buyer may move their key to another PC themselves
        ];
        // (So trying a purchase in the sandbox means changing only 'live', and the real three are never overwritten
        // or used there.)
        if (!$all['live']) foreach (['stripe_key', 'webhook_secret', 'payment_link'] as $n) $all[$n] = (string)$all["sandbox_$n"];
    }
    return $all[$name];
}
class Trouble extends \Exception {}      // its words are ours, and safe to write down
function note(\Throwable $e): void {
    error_log('Rime: ' . ($e instanceof Trouble ? $e->getMessage() : get_class($e) . ' ' . $e->getCode()) . ' at ' . basename($e->getFile()) . ':' . $e->getLine());
}
function ready(): bool { return strlen((string)config('secret')) >= 32; }

// ---- answers
const AS_JSON = JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE;     // (one spoilt letter must not empty a whole answer)
function answer(array $what, int $status = 200): never {
    http_response_code($status);
    header('Content-Type: application/json');
    quiet();
    echo json_encode($what, AS_JSON);
    exit;
}
// The visitor has their answer now; what the page does after this they neither wait for nor see.
function answerFirst(array $what): void {
    $body = json_encode($what, AS_JSON);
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
    $db->exec('PRAGMA secure_delete=ON');      // (what is deleted is gone from the file as well)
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
    // What was done with a key and by whom, and who is let in to keys.html (tags only: a link's or a visit's own words
    // are never kept).
    $db->exec('CREATE TABLE IF NOT EXISTS acts(at INTEGER, order_id INTEGER, what TEXT, who TEXT, name TEXT)');
    $db->exec('CREATE TABLE IF NOT EXISTS doors(tag TEXT PRIMARY KEY, kind TEXT, who TEXT, name TEXT, until INTEGER)');
    // (A list from before keys were registered to an account, or claimed on Discord. Two visitors at once may both find it so.)
    $has = fn() => array_column($db->query('PRAGMA table_info(orders)')->fetchAll(), 'name');
    foreach (array_diff_key(['account' => 'TEXT', 'discord' => 'TEXT', 'discord_name' => 'TEXT', 'discord_at' => 'INTEGER'], array_flip($has())) as $name => $type)
        try { $db->exec("ALTER TABLE orders ADD COLUMN $name $type"); } catch (\PDOException $e) { if (!in_array($name, $has(), true)) throw $e; }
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
    // A sandbox purchase costs nothing, so its key works only while the website is in the sandbox too.
    if ($o['kind'] === 'stripe' && str_starts_with((string)$o['session'], 'cs_test_') && config('live')) return 'stopped';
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
// What can be done with a key: `reset` lets it be registered on a new PC by the same Microsoft account, `clear` by any;
// `stop` ends it and `allow` takes that back (an open dispute is set aside too; a refunded order stays ended); `unlink`
// takes it from the Discord account that claimed it.
const CHANGES = ['reset', 'clear', 'stop', 'allow', 'unlink'];
function change(array $o, string $do): array {
    $id = $o['id'];
    if ($do === 'reset') run('UPDATE orders SET pc=NULL, pc_since=NULL WHERE id=?', [$id]);
    if ($do === 'clear') run('UPDATE orders SET pc=NULL, pc_since=NULL, account=NULL WHERE id=?', [$id]);
    if ($do === 'stop') run('UPDATE orders SET blocked=? WHERE id=?', [time(), $id]);
    if ($do === 'allow') {
        run('UPDATE orders SET blocked=NULL, disputed=NULL WHERE id=?', [$id]);
        if ($o['payment']) { run('UPDATE ended SET disputed=NULL WHERE payment=?', [$o['payment']]); run('UPDATE disputes SET won=1 WHERE payment=?', [$o['payment']]); }
    }
    if ($do === 'unlink') {      // (their name goes from what was written down about the key too)
        run('UPDATE acts SET who=\'\', name=\'\' WHERE order_id=? AND who=?', [$id, (string)$o['discord']]);
        run('UPDATE orders SET discord=NULL, discord_name=NULL, discord_at=NULL WHERE id=?', [$id]);
    }
    return row('SELECT * FROM orders WHERE id=?', [$id]);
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

// ---- the Microsoft account a key is registered to. Rime's launcher signs the buyer in on Microsoft's own page and gets
// a note from Microsoft (an OpenID Connect id token): who signed in, and that it was to Rime. It opens nothing at
// Microsoft. `sub` in it is a number that Microsoft makes for this person and Rime alone; no name or address is asked for.
const RIME_AT_MICROSOFT = 'c0a9697b-ac5a-4e20-9353-e42c8a5e9afc';      // (Rime's number there: builtInClientId in src/account.hpp. Not a secret.)
const MICROSOFT = 'https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0';     // (how it signs for personal accounts)

// The number of Rime's own application on Discord. Not a secret; it has none here (see account.php).
const DISCORD_APP = '1558739609129717780';

// Whom a note is about; empty if it is not a good one. `nonce`: what must be in it, when it was asked for by a page here.
function accountIn(string $note, ?string $nonce = null): string {
    $parts = explode('.', $note); if (count($parts) !== 3) return '';
    $plain = fn(string $t): string => (string)base64_decode(strtr($t, '-_', '+/'));
    $head = json_decode($plain($parts[0]), true); $says = json_decode($plain($parts[1]), true);
    if (!is_array($head) || !is_array($says) || ($head['alg'] ?? '') !== 'RS256' || !is_string($head['kid'] ?? null)) return '';
    $key = microsoftKey($head['kid']);
    if (!$key || openssl_verify($parts[0] . '.' . $parts[1], $plain($parts[2]), $key, OPENSSL_ALGO_SHA256) !== 1) return '';
    $now = time(); $late = 300;      // (clocks differ a little)
    if (($says['iss'] ?? '') !== MICROSOFT || ($says['aud'] ?? '') !== RIME_AT_MICROSOFT) return '';
    if (!is_int($says['exp'] ?? null) || $says['exp'] < $now - $late || !is_int($says['iat'] ?? null) || $says['iat'] > $now + $late || $says['iat'] < $now - DAY) return '';
    if ($nonce !== null && !hash_equals($nonce, is_string($says['nonce'] ?? null) ? $says['nonce'] : '')) return '';
    $sub = $says['sub'] ?? null;
    return is_string($sub) && strlen($sub) <= 255 ? $sub : '';
}
// The public key Microsoft signed with. Its list is kept for a day, and fetched again before that when a key is not in
// it, but not more than every five minutes. While Microsoft does not answer, the list of the last week will do.
function microsoftKey(string $kid): ?\OpenSSLAsymmetricKey {
    $file = home() . '/microsoft-keys.json';
    $in = function (?string $list) use ($kid): ?string {
        foreach ((json_decode((string)$list, true)['keys'] ?? []) as $k)
            if (is_array($k) && ($k['kid'] ?? '') === $kid && ($k['kty'] ?? '') === 'RSA' && is_string($k['x5c'][0] ?? null)) return $k['x5c'][0];
        return null;
    };
    $list = is_file($file) ? (string)file_get_contents($file) : null; $age = $list === null ? PHP_INT_MAX : time() - (int)filemtime($file);
    $cert = $in($list);
    if ($age > DAY || ($cert === null && $age > 300)) {
        $c = curl_init(config('microsoft_keys'));
        curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_CONNECTTIMEOUT => 6]);
        $new = curl_exec($c);
        if ((int)curl_getinfo($c, CURLINFO_RESPONSE_CODE) === 200 && is_string($new) && !empty(json_decode($new, true)['keys'])) {
            $beside = $file . '.' . bin2hex(random_bytes(4)); file_put_contents($beside, $new); chmod($beside, 0600); rename($beside, $file);
            clearstatcache(); $cert = $in($new);
        } elseif ($cert === null || $age > 7 * DAY) throw new MicrosoftTrouble('Microsoft\'s list of keys cannot be fetched');
    }
    return $cert === null ? null : (openssl_pkey_get_public("-----BEGIN CERTIFICATE-----\n" . chunk_split($cert, 64, "\n") . "-----END CERTIFICATE-----\n") ?: null);
}
class MicrosoftTrouble extends Trouble {}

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
function writeTo(string $email, array $o): bool { return mailTo($email, ...letterOf($o)); }
// The buyer's email: its subject, its plain words, and the same as a page.
function letterOf(array $o): array {
    $find = config('site') . '/mine.html';
    if (mustAgree($o)) {
        return ['Your Rime is ready', "Thank you for buying Rime Client early access.\n\n"
            . "One step is left: open your page, say that your download may start, and your Rime key is there.\n" . pageOf($o) . "\n\n"
            . "Questions? Answer this email.\nRime Client\n",
            letter('One step is left, and then your key is there.', 'Your Rime is <span style="color:#91ddff;">ready</span>',
                letterText('Thank you for buying Rime Client early access. One step is left: open your page, say that your download may start, and your Rime key is there.')
                . letterButton('Open your page', pageOf($o)))];
    }
    $key = keyOf((int)$o['id']);
    $agreed = $o['agreed'] ? 'On ' . gmdate('j F Y, H:i', (int)$o['agreed']) . ' UTC you asked for your download to start at once, and agreed that your right to cancel within 14 days ended when it did.' : '';
    $text = "Thank you for buying Rime Client early access. This is your Rime key:\n\n    " . $key . "\n\n"
        . "When you open Rime, sign in with your Microsoft account. The first time, that registers the key to your account and that PC, so nobody else can use it. After that Rime keeps you signed in.\n\n"
        . "Keep this email: the key is how you get Rime again.\n\n"
        . "Download Rime, now or later:\n" . $find . "\n\n";
    if ($agreed !== '') $text .= $agreed . "\n\n";
    return ['Your Rime key', $text . "Questions? Answer this email.\nRime Client\nNot an official Minecraft product.\n",
        letter('Your key and your download are inside.', 'You\'re in. <span style="color:#91ddff;">Thank you</span>',
            letterText('Thank you for buying Rime Client early access. This is your key. It\'s yours alone, so keep it to yourself.')
            . letterKey($key) . letterButton('Download Rime', $find)
            . letterSteps([['Download Rime', 'Press the button and put in your key. RimeSetup knows it after that, so there\'s nothing else to type.'],
                           ['Sign in with Microsoft', 'The first time, that registers the key to your account and that PC, so nobody else can use it.'],
                           ['Play', 'Rime keeps you signed in after that. Your key works on one PC, the one you register it on.']])
            . letterSmall('Keep this email: the key is how you get Rime again.' . ($agreed !== '' ? ' ' . $agreed : '')))];
}

// ---- how an email looks: Rime's night colours, the launcher's picture and the website's font, written the old way
// (tables, and styles on each tag) because that is what every mail program draws the same. The plain words go with it,
// for mail programs that show only those.
const DISCORD = 'https://discord.gg/zHg2jt8NC6';    // as in js/config.js
const LETTER_FONT = "'Segoe UI','Open Sans',-apple-system,BlinkMacSystemFont,Roboto,Helvetica,Arial,sans-serif";
function esc(string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8'); }
// $preview is the line a mail program shows beside the subject, in place of the first words (which would be the key);
// $title is written here, never from what a buyer sent.
function letter(string $preview, string $title, string $body): string {
    $site = esc((string)config('site')); $f = LETTER_FONT;
    $link = fn(string $to, string $name) => '<a href="' . esc($to) . '" style="color:#a7b6c0;text-decoration:underline;">' . $name . '</a>';
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>Rime Client</title>'
        . '<style>@media (max-width:620px){.pad{padding-left:24px!important;padding-right:24px!important}.title{font-size:30px!important}.key{font-size:16px!important;letter-spacing:0.5px!important;white-space:nowrap}}</style></head>'
        . '<body style="margin:0;padding:0;background:#070b0e;">'
        . '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#070b0e;">' . esc($preview) . str_repeat('&#8199;&#847;', 60) . '</div>'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#070b0e" style="background:#070b0e;"><tr><td align="center" style="padding:32px 12px 40px;">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">'
        . '<tr><td style="padding:0 6px 20px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>'
        . '<td style="vertical-align:middle;"><img src="' . $site . '/img/mail-logo.png" width="40" height="40" alt="" style="display:block;border:0;"></td>'
        . '<td style="vertical-align:middle;padding-left:12px;font:700 18px/1 ' . $f . ';color:#f3f9fd;">Rime Client</td></tr></table></td></tr>'
        . '<tr><td bgcolor="#0c1318" style="background:#0c1318;border:1px solid #1a262e;border-radius:28px;">'
        . '<img src="' . $site . '/img/mail-launcher.jpg" width="598" alt="Rime\'s launcher" style="display:block;width:100%;max-width:598px;height:auto;border:0;border-radius:27px 27px 0 0;">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="pad" style="padding:34px 44px 40px;">'
        . '<h1 class="title" style="margin:0;font:800 36px/1.12 ' . $f . ';letter-spacing:-0.02em;color:#f3f9fd;">' . $title . '</h1>'
        . $body . '</td></tr></table></td></tr>'
        . '<tr><td style="padding:26px 10px 0;text-align:center;font:400 13px/1.7 ' . $f . ';color:#7d8e99;">'
        . 'Questions? Answer this email.<br>' . $link(DISCORD, 'Discord') . ' &nbsp;&middot;&nbsp; ' . $link(config('site') . '/terms.html', 'Terms')
        . ' &nbsp;&middot;&nbsp; ' . $link(config('site') . '/refunds.html', 'Refunds') . ' &nbsp;&middot;&nbsp; ' . $link(config('site') . '/privacy.html', 'Privacy')
        . '<br>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</td></tr>'
        . '</table></td></tr></table></body></html>';
}
function letterText(string $words): string {
    return '<p style="margin:14px 0 0;font:400 16px/1.6 ' . LETTER_FONT . ';color:#c9d6de;">' . esc($words) . '</p>';
}
function letterSmall(string $words): string {
    return '<p style="margin:26px 0 0;padding-top:22px;border-top:1px solid #1a262e;font:400 14px/1.6 ' . LETTER_FONT . ';color:#a7b6c0;">' . esc($words) . '</p>';
}
function letterKey(string $key): string {
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:26px;"><tr>'
        . '<td bgcolor="#101c24" style="background:#101c24;border:1px solid #22343f;border-radius:18px;padding:18px 16px 20px;text-align:center;">'
        . '<div style="font:700 11px/1 ' . LETTER_FONT . ';letter-spacing:0.14em;text-transform:uppercase;color:#a7b6c0;">Your Rime key</div>'
        . '<div class="key" style="margin-top:12px;font:700 23px/1.3 Consolas,\'SF Mono\',Menlo,\'Courier New\',monospace;letter-spacing:2px;color:#f3f9fd;">' . esc($key) . '</div>'
        . '</td></tr></table>';
}
function letterButton(string $name, string $to): string {
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;"><tr>'
        . '<td bgcolor="#91ddff" style="background:#91ddff;border-radius:18px;text-align:center;">'
        . '<a href="' . esc($to) . '" style="display:block;padding:17px 20px;font:700 17px/1.2 ' . LETTER_FONT . ';color:#06202c;text-decoration:none;border-radius:18px;">' . esc($name) . '</a>'
        . '</td></tr></table>';
}
function letterSteps(array $steps): string {
    $out = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:30px;">';
    foreach ($steps as $i => [$head, $words])
        $out .= '<tr><td width="40" valign="top" style="padding:0 0 18px;"><div style="width:28px;height:28px;border-radius:14px;background:#16242d;'
            . 'font:700 13px/28px ' . LETTER_FONT . ';color:#91ddff;text-align:center;">' . ($i + 1) . '</div></td>'
            . '<td valign="top" style="padding:3px 0 18px;font:400 15px/1.55 ' . LETTER_FONT . ';color:#c9d6de;">'
            . '<b style="color:#f3f9fd;">' . esc($head) . '</b><br>' . esc($words) . '</td></tr>';
    return $out . '</table>';
}
function mailTo(string $email, string $subject, string $text, string $html = ''): bool {
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n]/', $email . $subject)) return false;
    if (config('mail_to_file')) return file_put_contents(home() . '/mail.log', "To: $email\nSubject: $subject\n\n$text\n----\n", FILE_APPEND) !== false;
    $from = config('mail_user'); $at = substr(strrchr($from, '@') ?: '@localhost', 1);
    $words = 'Content-Type: text/plain; charset=utf-8' . "\r\n" . 'Content-Transfer-Encoding: 8bit' . "\r\n\r\n" . str_replace("\n", "\r\n", $text);
    if ($html !== '') {      // the plain words first, so a mail program that can draw the page shows that instead
        $b = 'rime-' . bin2hex(random_bytes(12));
        $words = "Content-Type: multipart/alternative; boundary=\"$b\"\r\n\r\n--$b\r\n" . $words
            . "\r\n--$b\r\nContent-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($html), 76, "\r\n") . "--$b--\r\n";
    }
    $letter = implode("\r\n", ['Date: ' . gmdate('D, d M Y H:i:s') . ' +0000', "From: Rime Client <$from>", "To: <$email>",
        'Reply-To: Rime Client <' . config('mail_reply') . '>', 'Subject: ' . $subject, 'Message-ID: <' . bin2hex(random_bytes(16)) . "@$at>",
        'MIME-Version: 1.0', 'Auto-Submitted: auto-generated']) . "\r\n" . $words;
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
// A pass this website gave, for this PC and this order, that has not run out, shown with the secret it was given for.
function ownPass(string $pass, string $pc, int $order, string $hold): bool {
    if ($hold === '') return false;
    if (strlen($pass) < 140 || $pass[128] !== "\n" || !ctype_xdigit(substr($pass, 0, 128))) return false;
    $rs = (string)hex2bin(substr($pass, 0, 128)); $words = substr($pass, 129);
    $int = function (string $b): string { $b = ltrim($b, "\0"); if ($b === '' || (ord($b[0]) & 0x80)) $b = "\0" . $b; return "\x02" . chr(strlen($b)) . $b; };
    $body = $int(substr($rs, 0, 32)) . $int(substr($rs, 32)); $der = "\x30" . chr(strlen($body)) . $body;
    $key = openssl_pkey_get_private((string)@file_get_contents(home() . '/sign.pem'));
    $public = $key ? openssl_pkey_get_public(openssl_pkey_get_details($key)['key']) : false;
    if (!$public || openssl_verify($words, $der, $public, OPENSSL_ALGO_SHA256) !== 1) return false;
    $p = json_decode($words, true); $now = time();
    return is_array($p) && ($p['rime'] ?? '') === 'pass' && ($p['pc'] ?? '') === $pc && ($p['order'] ?? null) === $order
        && is_int($p['until'] ?? null) && $p['until'] >= $now && is_int($p['made'] ?? null) && $p['made'] <= $now + 300
        && is_string($p['held'] ?? null) && hash_equals($p['held'], hash('sha256', $hold));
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
