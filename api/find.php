<?php
// "I lost my key": writes to the address it was bought with. The answer is the same whether or not it was ever used
// here, and is given before anything is looked up, so that nobody can find out who has bought Rime.
declare(strict_types=1);
namespace Rime;
if (PHP_VERSION_ID < 80100) { http_response_code(503); exit; }
require __DIR__ . '/lib.php';

onlyPost();
$email = strtolower(posted('email'));
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) refuse('email', 400);
if (!allowed('find', visitor(), 6, 3600)) refuse('slow', 429);
answerFirst(['ok' => true]);
if (allowed('find email', $email, 3, DAY))
    foreach (run('SELECT * FROM orders WHERE email=? ORDER BY id DESC LIMIT 5', [mark('email', $email)])->fetchAll() as $o)
        if (!ended($o)) writeTo($email, $o);
