<?php
// Takes files in parts, for PHP 8.2 or newer. It speaks tus 1.0.0: POST starts an upload, HEAD says
// how far it is, PATCH adds to it and DELETE drops it. The answer to the last byte is the id that
// your form sends.
declare(strict_types=1);

const FOLDER = __DIR__ . '/../uploads'; // Outside of what the web server shows.
const MOST = 2 * 1024 ** 3; // Bytes in one file.
const FILES = 200; // Uploads that one person can have here.
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'application/pdf'];
const DAYS = 7; // How long an upload waits for the rest of it, or for its form.

function answer(int $status, string $text = '', array $headers = []): never
{
    http_response_code($status);
    $always = ['Tus-Resumable' => '1.0.0', 'Cache-Control' => 'no-store', 'Content-Type' => 'text/plain; charset=utf-8'];
    foreach ($headers + $always as $name => $value) header("$name: $value");
    exit($text);
}

// Another site cannot send this header, so it also keeps out forms that are not yours.
if (($_SERVER['HTTP_TUS_RESUMABLE'] ?? '') !== '1.0.0') answer(412, 'This address speaks tus 1.0.0.');
// Read and let go at once, or the uploads of one person would wait for each other. The page with the
// form has given this session its key: session_start(); $_SESSION['uploads'] ??= bin2hex(random_bytes(16));
session_start(['read_and_close' => true]);
$person = $_SESSION['uploads'] ?? '';
if ($person === '') answer(401, 'Load this page again.');
$folder = FOLDER . '/' . hash('sha256', $person);
$method = $_SERVER['REQUEST_METHOD'];
$id = $_GET['id'] ?? '';

if ($method === 'POST') {
    $size = filter_var($_SERVER['HTTP_UPLOAD_LENGTH'] ?? '', FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
    if ($size === false) answer(400, 'How large is it?');
    if ($size > MOST) answer(413, 'A file can have up to 2 GB.');
    if (!is_dir($folder)) mkdir($folder, 0700, true);
    foreach (glob(FOLDER . '/*/*') as $old) if (filemtime($old) < time() - DAYS * 86400) @unlink($old);
    if (count(glob("$folder/*.json")) >= FILES) answer(403, 'Too many files are waiting.');
    // The name is only something to show. The file is stored under an id that nobody can guess.
    preg_match('/(?:^|,)filename ([A-Za-z0-9+\/=]*)/', $_SERVER['HTTP_UPLOAD_METADATA'] ?? '', $found);
    $name = mb_substr(basename(mb_scrub(base64_decode($found[1] ?? ''))), 0, 200);
    $id = bin2hex(random_bytes(16));
    touch("$folder/$id");
    $about = ['size' => $size, 'name' => $name];
    file_put_contents("$folder/$id.json", json_encode($about));
} elseif (!is_string($id) || !preg_match('/^[0-9a-f]{32}$/D', $id) || !is_file("$folder/$id.json")) {
    answer(404);
} else {
    $about = json_decode(file_get_contents("$folder/$id.json"), true);
    $size = $about['size'];
}

$path = "$folder/$id";
if ($method === 'HEAD') answer(200, '', ['Upload-Offset' => filesize($path), 'Upload-Length' => $size]);
if ($method === 'DELETE') {
    unlink($path);
    unlink("$path.json");
    answer(204);
}
if (!in_array($method, ['POST', 'PATCH'], true)) answer(405);

// One request at a time adds to a file, only at its end, and never more than was announced.
$file = fopen($path, 'cb');
if (!flock($file, LOCK_EX | LOCK_NB)) answer(423);
$offset = fstat($file)['size'];
if ($method === 'PATCH' && ($_SERVER['HTTP_UPLOAD_OFFSET'] ?? '') !== (string) $offset) answer(409);
fseek($file, $offset);
stream_copy_to_stream(fopen('php://input', 'rb'), $file, $size - $offset);
fflush($file);
$offset = fstat($file)['size'];

$headers = ['Upload-Offset' => $offset];
if ($method === 'POST') $headers['Location'] = strtok($_SERVER['REQUEST_URI'], '?') . "?id=$id";
$status = $method === 'POST' ? 201 : 200;
if ($offset < $size) answer($status, '', $headers);

// All of it is here. What it is shows in its bytes, and not in its name.
$type = (new finfo(FILEINFO_MIME_TYPE))->file($path);
if (!in_array($type, TYPES, true)) {
    unlink($path);
    unlink("$path.json");
    answer(415, 'Only photographs, MP4 films and PDF documents.');
}
// Only a file with a type has been checked, so a form that is sent too early gets nothing.
file_put_contents("$path.new", json_encode($about + ['type' => $type]));
rename("$path.new", "$path.json");
answer($status, $id, $headers);
