<?php
// Takes the form: <input type="file" name="photos[]"> with data-upload-url="/uploads.php" sends the
// ids as uploaded-photos[]. Each is looked up in the folder of the same person, and only once.
declare(strict_types=1);

session_start();
$folder = __DIR__ . '/../uploads/' . hash('sha256', $_SESSION['uploads'] ?? '');
$photos = [];
foreach ((array) ($_POST['uploaded-photos'] ?? []) as $id) {
    if (!is_string($id) || !preg_match('/^[0-9a-f]{32}$/D', $id) || !is_file("$folder/$id.json")) continue;
    $about = json_decode(file_get_contents("$folder/$id.json"));
    // One that is still on its way is not a photograph yet.
    if (filesize("$folder/$id") !== $about->size) continue;
    if (!rename("$folder/$id", __DIR__ . "/../photos/$id")) continue;
    unlink("$folder/$id.json");
    $photos[$id] = $about->name; // Escape it wherever you show it.
}
