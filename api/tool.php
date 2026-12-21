<?php
// For the person who runs Rime, in the host's Terminal. From the web it does nothing.
//
//   php public_html/api/tool.php start          once: makes the folder rime-private, with its settings and signing key
//   php public_html/api/tool.php check          looks over everything that has to be in place before selling
//   php public_html/api/tool.php mail  ADDRESS  sends a test email there
//   php public_html/api/tool.php gift "for Sam" a key for someone who does not buy one
//   php public_html/api/tool.php send KEY you@example.com   the email a buyer gets with that key (or order number), to try it
//   php public_html/api/tool.php list           the latest orders (no names or addresses: none are kept)
//   php public_html/api/tool.php show  KEY      one order
//   php public_html/api/tool.php reset KEY      lets a key be used on a new PC, with the same Microsoft account; the old PC stops
//   php public_html/api/tool.php clear KEY      forgets the account too: the key can be registered anew by whoever has it
//   php public_html/api/tool.php stop  KEY      a key stops working      (allow KEY: it works again)
//   php public_html/api/tool.php unlink KEY     takes the key from the Discord account that claimed Rime+ with it
//   php public_html/api/tool.php bot   NUMBER   lets the Discord bot ask about keys: the number it shows when it starts
//                                               (bot off: it, and everyone on keys.html, is shut out at once)
//   php public_html/api/tool.php owner KEY      the Microsoft account that key is registered to runs Rime: account.html
//                                               opens keys.html for it      (owner off: for nobody)
declare(strict_types=1);
namespace Rime;
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
if (PHP_VERSION_ID < 80100) exit('Rime needs PHP 8.1 or newer, and the Terminal\'s is ' . PHP_VERSION . ". Pick a newer one under PHP version.\n");
require __DIR__ . '/lib.php';

$say = fn(string $line = '') => print($line . "\n");
[, $do, $what] = $argv + ['', '', ''];
$day = fn($t) => $t ? gmdate('Y-m-d H:i', (int)$t) : '-';

if ($do === 'start') {
    $dir = home();
    if (is_file("$dir/config.php")) { $say("It is set up already, in $dir. Nothing was changed."); exit(1); }
    if (!is_dir("$dir/releases")) mkdir("$dir/releases", 0700, true);
    chmod($dir, 0700);
    $options = ['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1'];
    if ($c = getenv('OPENSSL_CONF')) $options['config'] = $c;
    $key = openssl_pkey_new($options);
    if (!$key || !openssl_pkey_export($key, $pem, null, $options)) { $say('The signing key could not be made: ' . openssl_error_string()); exit(1); }
    file_put_contents("$dir/sign.pem", $pem); chmod("$dir/sign.pem", 0600);
    $secret = bin2hex(random_bytes(32));
    file_put_contents("$dir/config.php", <<<TXT
    <?php
    // Rime's private settings. Never copy this file anywhere, and never change 'secret': every key comes from it.
    return [
        'live' => true,
        'stripe_key' => '',        // paste the restricted key here: rk_live_...
        'webhook_secret' => '',    // paste the webhook's signing secret here: whsec_...
        'payment_link' => '',      // plink_...
        'sandbox_stripe_key' => '',       // the same three from Stripe's sandbox (rk_test_...), used while 'live' is false
        'sandbox_webhook_secret' => '',
        'sandbox_payment_link' => '',
        'mail_password' => '',     // the password of the mailbox keys@rimeclient.com
        'secret' => '$secret',
        'moves' => 0,              // how often in 30 days a buyer may move their key to a new PC without asking you
    ];

    TXT);
    chmod("$dir/config.php", 0600);
    $say("Made $dir.");
    $do = 'public';
}
if ($do === 'public') {
    $d = openssl_pkey_get_details(openssl_pkey_get_private((string)file_get_contents(home() . '/sign.pem')));
    $raw = str_pad($d['ec']['x'], 32, "\0", STR_PAD_LEFT) . str_pad($d['ec']['y'], 32, "\0", STR_PAD_LEFT);
    $say('The public half of the signing key, for siteKey in src\pass.hpp (it is not a secret):');
    foreach (str_split($raw, 16) as $line) $say('    ' . implode(',', array_map(fn($c) => sprintf('0x%02X', ord($c)), str_split($line))) . ',');
    exit(0);
}
if ($do === 'check') {
    $bad = 0;
    $look = function (string $what, bool $ok, string $else) use (&$bad, $say) { $say(($ok ? '  ok   ' : '  NO   ') . $what . ($ok ? '' : ": $else")); if (!$ok) $bad++; };
    $look('PHP 8.1 or newer (' . PHP_VERSION . ')', PHP_VERSION_ID >= 80100, 'pick a newer one under PHP version');
    foreach (['pdo_sqlite', 'openssl', 'curl'] as $e) $look("PHP's $e", extension_loaded($e), 'turn it on under PHP version, Extensions');
    $look('the private folder', is_file(home() . '/config.php'), 'run: php public_html/api/tool.php start');
    if ($bad) exit(1);
    try { config('live'); } catch (Trouble $e) { $say('  NO   ' . $e->getMessage()); exit(1); }
    $look('its secret', ready(), 'it was changed or cut short');
    $look('the signing key', (bool)openssl_pkey_get_private((string)@file_get_contents(home() . '/sign.pem')), 'sign.pem is missing');
    $look('the list of orders', (function () { try { db(); return true; } catch (\Throwable $e) { return false; } })(), 'the folder cannot be written to');
    $in = config('live') ? '' : 'sandbox_';
    $say(config('live') ? '  Stripe: live, with real money.' : "  Stripe: the sandbox, with no real money. Its keys only work while 'live' stays false.");
    $look('the Stripe key is a restricted one', str_starts_with((string)config('stripe_key'), config('live') ? 'rk_live_' : 'rk_test_'), "paste it into config.php, as {$in}stripe_key");
    $look('the webhook secret', str_starts_with((string)config('webhook_secret'), 'whsec_'), "paste it into config.php, as {$in}webhook_secret");
    $look('the payment link', str_starts_with((string)config('payment_link'), 'plink_'), "write it into config.php, as {$in}payment_link");
    $look("Microsoft's keys, for sign-ins", (function () { try { microsoftKey('check'); return is_file(home() . '/microsoft-keys.json'); } catch (\Throwable $e) { return false; } })(), 'they cannot be fetched from here');
    if (config('stripe_key')) $look('Stripe answers', (function () { try { return stripe('/v1/checkout/sessions?limit=1') !== null; } catch (\Throwable $e) { return false; } })(), 'the key may not be allowed to read Checkout Sessions');
    $look("the mailbox's password", config('mail_password') !== '', 'paste it into config.php');
    if (config('mail_password') !== '') $look('the mailbox lets us in', mailServer([CURLOPT_NOBODY => true, CURLOPT_CUSTOMREQUEST => 'NOOP']), 'is its password right?');
    $newest = releases()[0] ?? '';
    $look('Rime\'s files' . ($newest ? " (newest: $newest)" : ''), $newest !== '' && releaseFile($newest, 'RimeSetup.exe') !== null, 'no release is in ' . home() . '/releases');
    $say($bad ? "\n$bad left to do." : "\nEverything is in place.");
    exit($bad ? 1 : 0);
}
if (!ready()) { $say('Run this first: php public_html/api/tool.php start'); exit(1); }
if ($do === 'mail') {
    $sent = mailTo($what, 'Rime can write to you', "This is a test from Rime's website. If it is in your inbox and not in junk, keys will arrive too.\n\nRime Client\n",
        letter("A test from Rime's website.", 'Rime can <span style="color:#91ddff;">write to you</span>',
            letterText("This is a test from Rime's website. If it is in your inbox and not in junk, keys will arrive too.")));
    $say($sent ? 'Sent. Look in the inbox, and in junk.' : 'It could not be sent: see the end of ' . home() . '/errors.log'); exit($sent ? 0 : 1);
}
if ($do === 'send') {
    $o = ctype_digit($what) ? row('SELECT * FROM orders WHERE id=?', [(int)$what]) : orderOf(plainKey($what));
    if (!$o) { $say('No order has that key.'); exit(1); }
    $sent = writeTo((string)($argv[3] ?? ''), $o);
    $say($sent ? 'Sent. Look in the inbox, and in junk.' : 'It could not be sent: is the address right? See the end of ' . home() . '/errors.log'); exit($sent ? 0 : 1);
}
// (The bot has a secret of its own making; what is kept here is only that secret's SHA-256, which opens nothing.)
if ($do === 'owner' && $what === 'off') {
    @unlink(home() . '/owner.txt'); run("DELETE FROM doors WHERE kind<>'me'");
    $say('No account opens keys.html any more, and everyone on it is shut out. Discord\'s /keys still works.'); exit(0);
}
if ($do === 'owner') {
    $o = ctype_digit($what) ? row('SELECT * FROM orders WHERE id=?', [(int)$what]) : orderOf(plainKey($what));
    if (!$o || $o['account'] === null) { $say($o ? 'That key is not registered to a Microsoft account yet.' : 'No order has that key.'); exit(1); }
    $file = home() . '/owner.txt'; file_put_contents($file, $o['account'] . "\n"); chmod($file, 0600);
    $say('The Microsoft account of order ' . $o['id'] . ' can open keys.html from account.html now, and no other.'); exit(0);
}
if ($do === 'bot') {
    $file = home() . '/bot.txt'; $number = strtolower($what);
    if ($what !== 'off' && preg_match('/^[0-9a-f]{64}$/', $number) !== 1) { $say('That is not the bot\'s number: 64 digits and letters from a to f, or the word off.'); exit(1); }
    run("DELETE FROM doors WHERE kind<>'me'");      // (buyers stay signed in on account.html)
    if ($what === 'off') { @unlink($file); $say('The bot is shut out, and so is everyone on keys.html.'); exit(0); }
    file_put_contents($file, $number . "\n"); chmod($file, 0600);
    $say('The bot may ask about keys now.'); exit(0);
}
if ($do === 'gift') {
    $o = make('gift', ['note' => substr($what, 0, 80)]);
    $say(keyOf((int)$o['id'])); exit(0);
}
if ($do === 'list') {
    foreach (run('SELECT * FROM orders ORDER BY id DESC LIMIT 40')->fetchAll() as $o)
        $say(sprintf('%5d  %s  %-6s  %s  %-3s %-9s %s', $o['id'], keyOf((int)$o['id']), $o['kind'], $day($o['made']), $o['country'] ?: '-', ended($o) ?: ($o['pc'] ? 'in use' : 'not used'), $o['note']));
    exit(0);
}
if (in_array($do, ['show', ...CHANGES], true)) {
    $o = orderOf(plainKey($what));
    if (!$o) { $say('No order has that key.'); exit(1); }
    if (in_array($do, CHANGES, true)) { $o = change($o, $do); run('INSERT INTO acts VALUES(?,?,?,?,?)', [time(), $o['id'], $do, '', 'the Terminal']); }
    $say('order ' . $o['id'] . ' (' . $o['kind'] . ($o['note'] ? ', ' . $o['note'] : '') . '), made ' . $day($o['made']));
    if ($o['payment']) $say('Stripe payment ' . $o['payment']);
    if ($o['discord']) $say('claimed on Discord by ' . $o['discord_name'] . ' (' . $o['discord'] . '), ' . $day($o['discord_at']));
    $say('state: ' . (ended($o) ?: 'good') . '; Microsoft account: ' . ($o['account'] ? 'registered' : 'none yet') . '; PC since ' . $day($o['pc_since']) . '; agreed ' . $day($o['agreed']) . '; refunded ' . $day($o['refunded']) . '; disputed ' . $day($o['disputed']));
    exit(0);
}
$say('start, check, mail, send, gift, list, show, reset, clear, stop, allow, unlink, bot, owner, public: see the top of this file.');
exit(1);
