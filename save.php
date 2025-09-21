<?php
// Répertoires
$videoDir = __DIR__ . '/videos/';
$thumbDir = __DIR__ . '/thumbnails/';
$playlistDir = __DIR__ . '/playlists/';

// Créer les dossiers si non existants
foreach([$videoDir, $thumbDir, $playlistDir] as $dir){
    if(!is_dir($dir)) mkdir($dir, 0777, true);
}

// --- UPLOAD VIDEO ---
if(isset($_FILES['video'])){
    $file = $_FILES['video'];
    $filename = basename($file['name']);
    $target = $videoDir . $filename;

    // Vérifier erreurs PHP
    if($file['error'] !== UPLOAD_ERR_OK){
        echo "Erreur upload pour $filename";
        exit;
    }

    // Déplacer fichier
    if(!move_uploaded_file($file['tmp_name'], $target)){
        echo "Impossible de sauvegarder $filename (permissions?)";
        exit;
    }

    // Générer thumbnail avec ffmpeg
    $thumbFile = $thumbDir . preg_replace('/\.mp4$/i','.jpg',$filename);
    $cmd = "ffmpeg -i " . escapeshellarg($target) . " -ss 00:00:01.000 -vframes 1 -q:v 2 " . escapeshellarg($thumbFile) . " 2>&1";
    exec($cmd, $output, $return_var);

    if($return_var === 0){
        echo "Vidéo $filename uploadée et miniature générée";
    } else {
        echo "Vidéo $filename uploadée mais échec thumbnail";
    }
    exit;
}

// --- SAUVEGARDE PLAYLIST ---
if(isset($_POST['playlist']) && isset($_POST['playlistName'])){
    $playlistName = preg_replace('/[^a-zA-Z0-9_\-]/','_', $_POST['playlistName']) . '.json';
    $playlistFile = $playlistDir . $playlistName;

    $playlistData = $_POST['playlist'];

    if(file_put_contents($playlistFile, $playlistData) !== false){
        echo "Playlist '$playlistName' sauvegardée avec succès";
    } else {
        echo "Erreur lors de la sauvegarde de la playlist";
    }
    exit;
}

echo "Aucune action valide détectée";
