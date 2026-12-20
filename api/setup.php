<?php
// Gives RimeSetup.exe to someone with a good key. The key is put in the file's name, where Rime reads it when it sets
// itself up, so there is nothing to type. The file is the same for everyone.
declare(strict_types=1);
namespace Rime;
if (PHP_VERSION_ID < 80100) { http_response_code(503); exit; }
require __DIR__ . '/lib.php';

// A browser comes here from a button, so what went wrong is told on a page.
$back = function (string $why): never { quiet(); header('Location: /mine.html?problem=' . $why, true, 303); exit; };
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') $back('');
if (!ready()) $back('closed');
if (!allowed('setup', visitor(), 30, 3600)) $back('slow');
$key = plainKey(posted('key'));
$o = orderOf($key);
if (!$o) $back('unknown');
if ($why = ended($o)) $back($why);
if (mustAgree($o)) { quiet(); header('Location: ' . pageOf($o), true, 303); exit; }
if (!allowed('setup key', $key, 20, DAY)) $back('slow');
$version = releases()[0] ?? '';
$file = releaseFile($version, 'RimeSetup.exe');
if (!$file) $back('later');
send($file, 'RimeSetup ' . $key . '.exe');
