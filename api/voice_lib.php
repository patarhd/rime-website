<?php
// Proximity Chat: what voice.php and voice_setup.php share. Nothing in here is asked for by an address of its own.
//
// Two players' programs have to be sure of each other: that the one on the other end belongs to the player who stands
// there in Minecraft. This website is the one that can say so, because Xbox tells it whose account it is. It says it with
// signed notes, and names nobody in them:
//
//   grant   for half a day, for the launcher that signed in. Kept on the player's PC, shown here again for the next two.
//   ticket  for a quarter of an hour, for Rime's voice service: somebody who may use it. Without a word on who. It also
//           says to Rime where that service is, and what its certificate has to be.
//   card    for an hour, for the other player's program. It fits one account only, but one has to know the account already
//           to see that (from Minecraft, where that player is seen): it cannot be read out of the card.
//
// They are signed with a key of their own, not the one for Rime's passes. Nothing about them is kept here: neither the
// account, nor who talks. The number of an Xbox account is worked with while an answer is made, and gone after it. (So that
// nobody can ask without end, the address and the order that asked are noted for a day, as for the site's other pages.)
declare(strict_types=1);
namespace Rime;

if (PHP_SAPI !== 'cli' && realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

const VOICE_GRANT = 12 * 3600, VOICE_TICKET = 900, VOICE_CARD = 3600, VOICE_AGAIN = 600;
// How often a number is stirred before it stands for an account (src/voice_ticket.hpp has the same): it keeps somebody
// with a list of accounts from trying them all.
const VOICE_STIR = 20000;

// voice.json, in the private folder, as voice_setup.php writes it: the secret, where the voice service is, the fingerprint
// of its certificate, and Xbox.
function voiceSet(string $name): string {
    static $all = null;
    if ($all === null) {
        $file = home() . '/voice.json'; $got = is_file($file) ? json_decode((string)file_get_contents($file), true) : null;
        $all = (is_array($got) ? $got : []) + ['secret' => '', 'service' => '', 'print' => '', 'xbox' => 'https://profile.xboxlive.com'];
    }
    return (string)$all[$name];
}
function voiceReady(): bool { return strlen(voiceSet('secret')) >= 64 && voiceSet('service') !== '' && is_file(home() . '/voice-sign.pem'); }

// Where somebody asks from, only for the limits. Each house has all the addresses of a /64 of IPv6: counted by the whole
// address, nobody there would ever come to a limit.
function visitorHome(string $address): string {
    $b = @inet_pton($address); if ($b === false) return 'unknown';
    if (strlen($b) === 16) $b = str_starts_with($b, str_repeat("\0", 10) . "\xff\xff") ? substr($b, 12) : substr($b, 0, 8) . str_repeat("\0", 8);
    return (string)inet_ntop($b);
}

function toUrl(string $b): string { return rtrim(strtr(base64_encode($b), '+/', '-_'), '='); }
function fromUrl(string $t): string {      // (only the one way of writing each; empty for anything else)
    if ($t === '' || preg_match('/^[A-Za-z0-9_-]+$/', $t) !== 1) return '';
    $b = base64_decode(strtr($t, '-_', '+/'), true);
    return is_string($b) && toUrl($b) === $t ? $b : '';
}

// ---- signatures: ES256, r and s of 32 bytes each, as web tokens have them.
function rawOf(string $der): string {
    $at = 2; $out = '';
    for ($i = 0; $i < 2; $i++) { $n = ord($der[$at + 1]); $out .= str_pad(ltrim(substr($der, $at + 2, $n), "\0"), 32, "\0", STR_PAD_LEFT); $at += 2 + $n; }
    return $out;
}
function derOf(string $rs): string {
    $int = function (string $b): string { $b = ltrim($b, "\0"); if ($b === '' || (ord($b[0]) & 0x80)) $b = "\0" . $b; return "\x02" . chr(strlen($b)) . $b; };
    $body = $int(substr($rs, 0, 32)) . $int(substr($rs, 32)); return "\x30" . chr(strlen($body)) . $body;
}
// A public key from its two numbers; null if there is no such point.
function pointKey(string $point): ?\OpenSSLAsymmetricKey {
    if (strlen($point) !== 64) return null;
    $der = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . "\x04" . $point;
    $key = @openssl_pkey_get_public("-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($der), 64, "\n") . "-----END PUBLIC KEY-----\n");
    while (openssl_error_string());
    return $key ?: null;
}
function signedWith(string $point, string $words, string $rs): bool {
    $key = strlen($rs) === 64 ? pointKey($point) : null;
    return $key !== null && openssl_verify($words, derOf($rs), $key, OPENSSL_ALGO_SHA256) === 1;
}
function voiceKey(): \OpenSSLAsymmetricKey {
    static $key = null;
    $key ??= openssl_pkey_get_private((string)@file_get_contents(home() . '/voice-sign.pem'));
    if (!$key) throw new Trouble('The voice key cannot be read.');
    return $key;
}
// The two numbers of the key that signs the notes: Rime has them built in.
function voicePoint(): string {
    $ec = openssl_pkey_get_details(voiceKey())['ec'];
    return str_pad($ec['x'], 32, "\0", STR_PAD_LEFT) . str_pad($ec['y'], 32, "\0", STR_PAD_LEFT);
}
function voiceNote(string $for, int $seconds, array $says): string {
    $now = time();
    $words = toUrl('{"alg":"ES256","typ":"JWT"}') . '.' . toUrl((string)json_encode(['aud' => $for, 'iat' => $now, 'exp' => $now + $seconds] + $says, AS_JSON));
    if (!openssl_sign($words, $der, voiceKey(), OPENSSL_ALGO_SHA256)) throw new Trouble('A voice note could not be signed.');
    return $words . '.' . toUrl(rawOf($der));
}
// What one of our own notes says; null if it is none, has run out, or is for something else.
function voiceOpen(string $note, string $for): ?array {
    $parts = explode('.', $note); if (count($parts) !== 3) return null;
    $head = json_decode(fromUrl($parts[0]), true);
    if (!is_array($head) || ($head['alg'] ?? '') !== 'ES256' || !signedWith(voicePoint(), $parts[0] . '.' . $parts[1], fromUrl($parts[2]))) return null;
    $says = json_decode(fromUrl($parts[1]), true); $now = time();
    return is_array($says) && ($says['aud'] ?? '') === $for && is_int($says['iat'] ?? null) && is_int($says['exp'] ?? null) && $says['iat'] <= $now + 5 && $says['exp'] > $now ? $says : null;
}
// A key as it stands in a note.
function voiceJwk(string $point): array { return ['jwk' => ['kty' => 'EC', 'crv' => 'P-256', 'x' => toUrl(substr($point, 0, 32)), 'y' => toUrl(substr($point, 32))]]; }

// ---- accounts, without naming them. All of this changes every day, by the clock of Greenwich.
function dayOf(int $at): int { return intdiv($at, DAY); }
function dayKey(int $day): string { return hash_hmac('sha256', "voice day\n" . $day, voiceSet('secret'), true); }
function refOf(string $account, int $day): string { return hash_pbkdf2('sha256', $account, "rime-voice-ref\n" . dayKey($day), VOICE_STIR, 16, true); }
function whoOf(string $salt, string $ref): string { return substr(hash_hmac('sha256', "rime-voice-who\n" . $ref, $salt, true), 0, 16); }

// Whose account this Xbox note is, asked of Xbox itself: its number, or empty when Xbox does not know the note. It goes
// there once, over a line of its own, and is written down nowhere.
function xboxAccount(string $who, string $note): string {
    if (preg_match('/^\d{1,24}$/', $who) !== 1 || preg_match('/^[A-Za-z0-9._=-]{100,6000}$/', $note) !== 1) return '';
    $c = curl_init(voiceSet('xbox') . '/users/me/profile/settings?settings=Gamerscore');
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_HTTPHEADER => ['Authorization: XBL3.0 x=' . $who . ';' . $note, 'x-xbl-contract-version: 2', 'Accept: application/json']]);
    $body = curl_exec($c); $status = (int)curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    if ($status === 401 || $status === 403) return '';
    $got = is_string($body) ? json_decode($body, true) : null; $id = $got['profileUsers'][0]['id'] ?? null; if (is_int($id)) $id = (string)$id;
    if ($status !== 200 || !is_string($id) || preg_match('/^\d{14,20}$/', $id) !== 1) throw new Trouble('Xbox answered ' . $status);
    return $id;
}
