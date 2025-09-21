<?php
// delete.php
header('Content-Type: text/plain; charset=utf-8');

$videoDir    = __DIR__ . '/videos/';
$thumbDir    = __DIR__ . '/thumbnails/';
$playlistDir = __DIR__ . '/playlists/';

// Méthode
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo "Méthode non autorisée";
    exit;
}

// Supprimer une playlist si param playlist présent
if (isset($_POST['playlist'])) {
    $playlist = trim($_POST['playlist']);
    $base = basename($playlist);

    // Sécurité : ne supprimer que des fichiers JSON
    if (!preg_match('/^[a-zA-Z0-9._\-\s]+\.json$/', $base)) {
        http_response_code(400);
        echo "Nom de playlist invalide";
        exit;
    }

    $realPath = realpath($playlistDir . $base);
    $realDir  = realpath($playlistDir);
    if (!$realPath || strpos($realPath, $realDir) !== 0 || !is_file($realPath)) {
        http_response_code(404);
        echo "Playlist introuvable";
        exit;
    }

    if (@unlink($realPath)) {
        echo "Playlist '{$base}' supprimée.";
    } else {
        echo "Échec suppression playlist '{$base}' (permissions ?).";
    }
    exit;
}

// Supprimer une vidéo
$video = $_POST['video'] ?? '';
$video = trim($video);
if ($video === '') {
    http_response_code(400);
    echo "Aucun nom de fichier fourni";
    exit;
}

$base = basename($video);
if (!preg_match('/^[a-zA-Z0-9._\-\s]+\.mp4$/i', $base)) {
    http_response_code(400);
    echo "Nom de fichier invalide";
    exit;
}

$realVideoDir  = realpath($videoDir);
$realVideoPath = realpath($videoDir . $base);

if (!$realVideoPath || strpos($realVideoPath, $realVideoDir) !== 0 || !is_file($realVideoPath)) {
    http_response_code(404);
    echo "Fichier vidéo introuvable";
    exit;
}

$deletedVideo = false;
if (@unlink($realVideoPath)) $deletedVideo = true;

$thumbBase = pathinfo($base, PATHINFO_FILENAME);
$deletedThumb = false;
$thumbCandidates = [$thumbDir . $thumbBase . '.jpg', $thumbDir . $thumbBase . '.jpeg', $thumbDir . $thumbBase . '.png'];
foreach ($thumbCandidates as $t) {
    if (file_exists($t) && @unlink($t)) {
        $deletedThumb = true;
        break;
    }
}

// Mettre à jour les playlists qui contiennent la vidéo
$playlistsUpdated = 0;
if (is_dir($playlistDir)) {
    $files = glob($playlistDir . '*.json');
    foreach ($files as $pfile) {
        $content = @file_get_contents($pfile);
        if ($content === false) continue;
        $data = json_decode($content, true);
        if (!is_array($data)) continue;

        $origCount = count($data);
        $data = array_values(array_filter($data, function($entry) use ($base) {
            $path = $entry['path'] ?? '';
            return $path !== 'videos/' . $base;
        }));

        if (count($data) !== $origCount) {
            $tmp = $pfile . '.tmp';
            if (file_put_contents($tmp, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES)) !== false) {
                rename($tmp, $pfile);
                $playlistsUpdated++;
            } else {
                @unlink($tmp);
            }
        }
    }
}

// Retour
$parts = [];
if ($deletedVideo) $parts[] = "Vidéo '{$base}' supprimée.";
else $parts[] = "Échec suppression vidéo '{$base}' (permissions ?).";

if ($deletedThumb) $parts[] = "Miniature supprimée.";
else $parts[] = "Aucune miniature trouvée.";

if ($playlistsUpdated > 0) $parts[] = "{$playlistsUpdated} playlist(s) mises à jour.";
else $parts[] = "Aucune playlist modifiée.";

echo implode(' ', $parts);
exit;
