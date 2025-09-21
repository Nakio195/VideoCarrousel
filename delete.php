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

// Récupération du nom de fichier
$video = $_POST['video'] ?? '';
$video = trim($video);
if ($video === '') {
    http_response_code(400);
    echo "Aucun nom de fichier fourni";
    exit;
}

// Nettoyage / validation du nom (empêche traversée de répertoire)
$base = basename($video);

// N'accepter que des noms raisonnables (avec extension .mp4)
if (!preg_match('/^[a-zA-Z0-9._\-\s]+\.mp4$/i', $base)) {
    http_response_code(400);
    echo "Nom de fichier invalide";
    exit;
}

// Vérifier que la vidéo existe et que le chemin est bien dans le dossier videos/
$realVideoDir = realpath($videoDir);
$realVideoPath = realpath($videoDir . $base);

if (!$realVideoPath || strpos($realVideoPath, $realVideoDir) !== 0 || !is_file($realVideoPath)) {
    http_response_code(404);
    echo "Fichier vidéo introuvable";
    exit;
}

// Tentative de suppression du fichier vidéo
$deletedVideo = false;
if (@unlink($realVideoPath)) {
    $deletedVideo = true;
}

// Supprimer la miniature (jpg ou png) si elle existe
$thumbBase = pathinfo($base, PATHINFO_FILENAME);
$deletedThumb = false;
$thumbCandidates = [$thumbDir . $thumbBase . '.jpg', $thumbDir . $thumbBase . '.jpeg', $thumbDir . $thumbBase . '.png'];

foreach ($thumbCandidates as $t) {
    if (file_exists($t) && @unlink($t)) {
        $deletedThumb = true;
        break;
    }
}

// Mettre à jour les playlists qui contiennent la vidéo (supprime l'entrée)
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
            // Sauvegarde sécurisée (écriture atomique)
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

// Construire le message de retour
$parts = [];
if ($deletedVideo) $parts[] = "Vidéo '{$base}' supprimée.";
else $parts[] = "Échec suppression vidéo '{$base}' (permissions ?).";

if ($deletedThumb) $parts[] = "Miniature supprimée.";
else $parts[] = "Aucune miniature trouvée.";

if ($playlistsUpdated > 0) $parts[] = "{$playlistsUpdated} playlist(s) mises à jour.";
else $parts[] = "Aucune playlist modifiée.";

echo implode(' ', $parts);
exit;
