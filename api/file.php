<?php
// Rime fetches its updates here. The names are the ones it used on GitHub: latest/download/rime-update.txt and
// download/v0.2.58/Rime.exe. Every file is checked by Rime against the release's signed list, wherever it came from.
declare(strict_types=1);
namespace Rime;
if (PHP_VERSION_ID < 80100) { http_response_code(503); exit; }
require __DIR__ . '/lib.php';

onlyPost();
$key = plainKey(posted('key')); $pc = posted('pc');
$o = orderOf($key);
if (!$o) refuse(allowed('wrong key', visitor(), 30, 3600) ? 'unknown' : 'slow');
if ($why = ended($o)) refuse($why);
if (mustAgree($o)) refuse('agree');
// (A key that is not registered yet may fetch Rime too: that is how it is set up. It opens nothing before it is.)
if (!isPc($pc) || ($o['pc'] !== null && !hash_equals((string)$o['pc'], mark('pc', $pc)))) refuse('other_pc');
if (!allowed('file', $key, 400, DAY)) refuse('slow', 429);
$name = posted('name'); $file = null;
if ($name === 'latest/download/rime-update.txt') $file = releaseFile(releases()[0] ?? '', 'rime-update.txt');
elseif (preg_match('#^download/v(\d+\.\d+\.\d+)/([^/]+)$#', $name, $m)) $file = releaseFile($m[1], $m[2]);
if (!$file) refuse('no file', 404);
send($file);
