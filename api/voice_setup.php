<?php
// Sets Proximity Chat up on the host, once:   php voice_setup.php wss://203.0.113.7:25582/ <fingerprint>
//
// The address is the voice service's, and the fingerprint (43 letters) that of the certificate it has made for itself: it
// says it as it starts. Rime takes that very certificate and no other. Without a fingerprint the service has to be below
// rimeclient.com, with a certificate that every PC takes:   php voice_setup.php wss://voice.rimeclient.com/
//
// Makes the key that signs voice notes (voice-sign.pem) and the secret behind the days' numbers (voice.json), both in the
// private folder, and prints the public half of the key: it goes into Rime (src/voice_site.hpp) and to the voice service.
// Run again with another address or fingerprint it changes only that, and within ten minutes every Rime knows it; with
// neither it changes nothing and prints the key again. With the word "new" at the end it makes a new key and a new
// secret: every grant and ticket there is ends with it, and Rime has to be given the new key in an update.
declare(strict_types=1);
namespace Rime;
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/lib.php';
require __DIR__ . '/voice_lib.php';

$said = array_slice($argv, 1); $new = end($said) === 'new'; if ($new) array_pop($said);
[$address, $print] = $said ? [$said[0], $said[1] ?? ''] : [voiceSet('service'), voiceSet('print')];
$ours = preg_match('~^(wss://([a-z0-9-]+\.)*rimeclient\.com|ws://(127\.0\.0\.1|localhost))[:/]~', $address) === 1;       // (the second one is a PC trying it out)
if (count($said) > 2 || preg_match('~^wss?://[a-z0-9.-]+(:\d+)?/[a-z0-9/_-]*$~D', $address) !== 1 || ($print === '' ? !$ours : !str_starts_with($address, 'wss:') || preg_match('/^[A-Za-z0-9_-]{43}$/D', $print) !== 1)) {
    fwrite(STDERR, "The voice service's address, please, and the fingerprint of its certificate:\n    php voice_setup.php wss://203.0.113.7:25582/ <the 43 letters it says as it starts>\n"); exit(1); }
if (!is_dir(home())) { fwrite(STDERR, "There is no private folder yet: run tool.php start first.\n"); exit(1); }
umask(0077);
$put = function (string $file, string $words): void {
    $beside = $file . '.' . bin2hex(random_bytes(4));
    if (file_put_contents($beside, $words) !== strlen($words) || !chmod($beside, 0600) || !rename($beside, $file)) { fwrite(STDERR, "Could not write " . basename($file) . ".\n"); exit(1); }
};
$pem = home() . '/voice-sign.pem';
if ($new || !is_file($pem)) {
    $options = ['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1'];
    if ($c = getenv('OPENSSL_CONF')) $options['config'] = $c;      // (as tool.php does, for a PC with Windows)
    $key = openssl_pkey_new($options);
    if (!$key || !openssl_pkey_export($key, $words, null, $options)) { fwrite(STDERR, "OpenSSL could not make a key.\n"); exit(1); }
    $put($pem, $words);
}
$put(home() . '/voice.json', json_encode(['secret' => $new || strlen(voiceSet('secret')) < 64 ? bin2hex(random_bytes(32)) : voiceSet('secret'), 'service' => $address, 'print' => $print, 'xbox' => voiceSet('xbox')], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n");
run('CREATE INDEX IF NOT EXISTS hits_at ON hits(at)');       // (the notes for the limits, cleared at every question: by their age, without reading all of them)
$point = voicePoint();
echo "Voice is set up, for " . $address . ($print === '' ? '' : "\nwith the certificate " . $print) . "\n\nFor src/voice_site.hpp:\n";
foreach (str_split($point, 16) as $line) echo '    ' . implode(',', array_map(fn($c) => sprintf('0x%02X', ord($c)), str_split($line))) . ",\n";
echo "\nFor the voice service (site_key in its settings):\n    " . toUrl($point) . "\n";
