<?php
$playlistDir = __DIR__ . '/playlists/';

header('Content-Type: application/json');

// --- Lister les playlists ---
if(isset($_GET['action']) && $_GET['action'] === 'listPlaylists'){
    $files = glob($playlistDir . '*.json');
    $list = array_map('basename', $files);
    echo json_encode($list);
    exit;
}

// --- Charger une playlist ---
if(isset($_GET['action']) && $_GET['action'] === 'getPlaylist' && isset($_GET['name'])){
    $name = basename($_GET['name']); // sécurité
    $file = $playlistDir . $name;

    if(file_exists($file)){
        $content = file_get_contents($file);
        echo $content;
    } else {
        echo json_encode([]);
    }
    exit;
}

// --- Lister toutes les vidéos existantes ---
if(isset($_GET['action']) && $_GET['action'] === 'listVideos'){
    $videoDir = __DIR__ . '/videos/';
    $files = glob($videoDir . '*.mp4');
    $list = array_map('basename', $files);
    echo json_encode($list);
    exit;
}


echo json_encode([]);
