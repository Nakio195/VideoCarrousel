let videos=[];
const playlistSelect=document.getElementById('playlistSelect');
const tabPlaylist=document.getElementById('tabPlaylist');
const tabLibrary=document.getElementById('tabLibrary');
const output=document.getElementById('output');

// --- Fonctions utilitaires ---
function updateTitle(path,newTitle){ const v=videos.find(v=>v.path===path); if(v)v.title=newTitle; }
function updateDesc(path,newDesc){ const v=videos.find(v=>v.path===path); if(v)v.description=newDesc; }

// --- Ajouter vidéo à la playlist ---
function addVideoToPlaylist(video){
    const div=document.createElement('div');
    div.className='video-card';
    div.draggable=true;
    const thumb=video.thumbnail ? video.thumbnail : 'thumbnails/default.jpg';
    div.innerHTML=`
        <img src="${thumb}" alt="vignette">
        <input type="text" value="${video.title}" placeholder="Titre">
        <textarea placeholder="Description">${video.description}</textarea>
        <button class="deleteBtn">Supprimer</button>
    `;

    // Affecter le clavier aux champs dynamiques
    attachKeyboardListeners(div.querySelector('input'));
    attachKeyboardListeners(div.querySelector('textarea'));

    const img=div.querySelector('img');
    img.addEventListener('click',()=>{ window.open(video.path,'_blank'); });

    const inputTitle=div.querySelector('input');
    const inputDesc=div.querySelector('textarea');
    inputTitle.addEventListener('change',()=>updateTitle(video.path,inputTitle.value));
    inputDesc.addEventListener('change',()=>updateDesc(video.path,inputDesc.value));

    div.querySelector('button').addEventListener('click',()=>{
        videos=videos.filter(v=>v.path!==video.path);
        div.remove();
    });
    tabPlaylist.appendChild(div);
    addDnD(div);
}

// --- Drag & Drop ---
let dragSrc=null;
function handleDragStart(e){ dragSrc=this; e.dataTransfer.effectAllowed='move'; }
function handleDragOver(e){ e.preventDefault(); e.dataTransfer.dropEffect='move'; return false; }
function handleDrop(e){
  e.stopPropagation();
  if(dragSrc!==this){
    const nodes=Array.from(tabPlaylist.children);
    const from=nodes.indexOf(dragSrc);
    const to=nodes.indexOf(this);
    [videos[from],videos[to]]=[videos[to],videos[from]];
    refreshPlaylist();
  }
  return false;
}
function addDnD(el){ el.addEventListener('dragstart',handleDragStart); el.addEventListener('dragover',handleDragOver); el.addEventListener('drop',handleDrop); }
function refreshPlaylist(){ tabPlaylist.innerHTML=''; videos.forEach(addVideoToPlaylist); }

// --- Playlists ---

// --- Charger la dernière playlist depuis le localStorage ---
async function loadLastPlaylist() {
    const last = localStorage.getItem('lastPlaylist');
    if (!last) return;

    let { videos: savedVideos, playlistName } = JSON.parse(last);

    // Récupérer les vidéos encore présentes dans la bibliothèque
    const res = await fetch('load.php?action=listVideos');
    const library = await res.json(); // ["video1.mp4", "video2.mp4", ...]

    // Filtrer les vidéos supprimées
    savedVideos = savedVideos.filter(v => library.includes(v.path.split('/').pop()));

    if (savedVideos.length === 0) return; // rien à charger

    // Mettre à jour la playlist courante et l'UI
    videos = savedVideos;
    refreshPlaylist();

    // Remplir le champ du nom de playlist
    document.getElementById('playlistName').value = playlistName || '';

    console.log(`Dernière playlist "${playlistName}" chargée (${savedVideos.length} vidéos).`);
}

playlistSelect.addEventListener('change', loadPlaylist);

async function loadPlaylists(){
  const res=await fetch('load.php?action=listPlaylists');
  const list=await res.json();
  playlistSelect.innerHTML='';
  list.forEach(name=>{
    const opt=document.createElement('option');
    opt.value=name; opt.textContent=name;
    playlistSelect.appendChild(opt);
  });
}



async function loadPlaylist(){
  const name=playlistSelect.value;
  if(!name) return alert("Sélectionnez une playlist.");
  const res=await fetch(`load.php?action=getPlaylist&name=${encodeURIComponent(name)}`);
  videos=await res.json();
  refreshPlaylist();
  document.getElementById('playlistName').value=name.replace('.json','');
}

// --- Ajouter fichiers avec upload + thumbnails ---
document.getElementById('addFilesBtn').addEventListener('click', async () => {
    const input = document.getElementById('fileInput');
    const files = Array.from(input.files);
    if(files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const progressText = document.createElement('div');
        progressText.className='progress';
        progressText.textContent = `Uploading ${file.name} (${i+1}/${files.length})...`;
        output.appendChild(progressText);

        const formData = new FormData();
        formData.append('video', file);

        // Upload + génération thumbnail côté serveur
        const res = await fetch('save.php', { method: 'POST', body: formData });
        const text = await res.text();
        progressText.textContent = `✔ ${text}`;

        // Ajouter à la bibliothèque
        const div = document.createElement('div');
        div.className = 'video-card';
        div.innerHTML = `
            <img src="thumbnails/${file.name.replace('.mp4','.jpg')}" alt="vignette">
            <span>${file.name}</span>
            <button class="addBtn">Ajouter à la playlist</button>
            <button class="deleteBtn">Supprimer</button>
        `;

        div.querySelector('.addBtn').addEventListener('click', () => {
            videos.push({
                path:'videos/' + file.name,
                title:file.name.replace('.mp4',''),
                description:'',
                order: videos.length + 1,
                thumbnail:'thumbnails/' + file.name.replace('.mp4','.jpg')
            });
            refreshPlaylist();
        });

        div.querySelector('.deleteBtn').addEventListener('click', async ()=>{
            if(!confirm("Supprimer définitivement cette vidéo ?")) return;
            const form = new FormData();
            form.append('video', file.name);
            const res = await fetch('delete.php',{method:'POST',body:form});
            alert(await res.text());
            div.remove();
        });

        tabLibrary.appendChild(div);
    }

    input.value='';
});

// Supprimer une playlist
document.getElementById('deletePlaylistBtn').addEventListener('click', async () => {
    const name = playlistSelect.value;
    if (!name) return alert("Sélectionnez une playlist à supprimer.");
    if (!confirm(`Voulez-vous vraiment supprimer la playlist "${name}" ?`)) return;

    // Envoi du nom de la playlist dans le POST
    const form = new FormData();
    form.append('playlist', name);

    const res = await fetch('delete.php', { method: 'POST', body: form });
    const text = await res.text();
    alert(text);

    // Recharger la liste des playlists
    await loadPlaylists();

    // Si des playlists restent, sélectionner la première
    if (playlistSelect.options.length > 0) {
        playlistSelect.selectedIndex = 0;
        await loadPlaylist(); // charger automatiquement la playlist sélectionnée
    } else {
        // Sinon, vider la playlist actuelle
        videos = [];
        refreshPlaylist();
        document.getElementById('playlistName').value = '';
    }
});

// --- Sauvegarder playlist ---
document.getElementById('savePlaylistBtn').addEventListener('click',async()=>{
  const name=document.getElementById('playlistName').value.trim();
  if(!name) return alert("Donnez un nom à la playlist.");
  const formData=new FormData();
  videos.forEach(v=>formData.append("videos[]",v.path));
  formData.append("playlist",JSON.stringify(videos));
  formData.append("playlistName",name);
  const res=await fetch("save.php",{method:"POST",body:formData});
  output.textContent=await res.text();
  await loadPlaylists();
});

// --- Charger la bibliothèque existante au démarrage ---
async function loadLibrary() {
    const res = await fetch('load.php?action=listVideos');
    const list = await res.json();
    tabLibrary.innerHTML = '';
    list.forEach(file => {
        const div = document.createElement('div');
        div.className = 'video-card';
        div.innerHTML = `
            <img src="thumbnails/${file.replace('.mp4','.jpg')}" alt="vignette">
            <span>${file}</span>
            <button class="addBtn">Ajouter à la playlist</button>
            <button class="deleteBtn">Supprimer</button>
        `;
        div.querySelector('.addBtn').addEventListener('click', () => {
            videos.push({
                path: 'videos/' + file,
                title: file.replace('.mp4',''),
                description: '',
                order: videos.length + 1,
                thumbnail: 'thumbnails/' + file.replace('.mp4','.jpg')
            });
            refreshPlaylist();
        });
        div.querySelector('.deleteBtn').addEventListener('click', async ()=>{
            if(!confirm("Supprimer définitivement cette vidéo ?")) return;
            const form = new FormData();
            form.append('video', file);
            const res = await fetch('delete.php',{method:'POST',body:form});
            alert(await res.text());
            div.remove();
        });
        tabLibrary.appendChild(div);
    });
}

// --- Charger la dernière playlist au démarrage ---
window.addEventListener("DOMContentLoaded", async () => {
  await loadLastPlaylist();

});

// --- Fonction pour lancer le carrousel sur la page courante ---
async function launchCarousel(videosToPlay) {
    // Sauvegarder les vidéos dans sessionStorage
    sessionStorage.setItem('carouselVideos', JSON.stringify(videosToPlay));
    localStorage.setItem('lastPlaylist', JSON.stringify({videos, playlistName}));
    // Redirection vers carousel.php
    window.location.href = 'carousel.html';
}

// --- Bouton Lancer ---
document.getElementById('openCarousel').addEventListener('click', () => {
    const playlistName = document.getElementById('playlistName').value || 'default';
    launchCarousel(videos);
});

let inactivityTime = 10; // secondes
let inactivityTimer;
let triggered = false; // pour ne déclencher qu'une seule fois
let autoRedirectEnabled = true; // permet de bloquer la redirection

function resetInactivityTimer() {
    if (triggered || !autoRedirectEnabled) return;
    clearTimeout(inactivityTimer);
    inactivityTimer = setTimeout(async () => {
        const last = localStorage.getItem('lastPlaylist');
        if (last) {
            triggered = true;
            const { videos, playlistName } = JSON.parse(last);
            console.log("Inactivité détectée, lancement automatique de la playlist :", playlistName);
            await launchCarousel(videos);
        }
    }, inactivityTime * 1000);
}

// Désactive définitivement la redirection dès la première interaction
["click", "keydown", "touchstart"].forEach(evt => {
    document.addEventListener(evt, () => {
        autoRedirectEnabled = false;
        clearTimeout(inactivityTimer);
        console.log("Auto-redirection désactivée suite à une interaction utilisateur");
    }, { once: true });
});

// Lancer le timer au chargement de la page
resetInactivityTimer();


// Clavier Visuel
let currentInput = null;
const keyboardContainer = document.getElementById('keyboardContainer');
let shift = false;
// Créer le clavier
let keyboard = new SimpleKeyboard.default({
    onChange: input => {
        if (currentInput) currentInput.value = input;
    },
    onKeyPress: button => {
        if (button === "{enter}" || button === "{close}") {
            closeKeyboard();
        }
        if (button === "{bksp}") {
            if (currentInput) currentInput.value = currentInput.value.slice(0, -1);
            keyboard.setInput(currentInput.value);
        }
        else if (button === "{shift}")
        {
            shift = !shift;
            keyboard.setOptions({
                layoutName: shift ? "shift" : "default"
            });
        }
    },
    theme: "hg-theme-default hg-layout-default",
    layout: {
        default: [
            "& é \" ' ( - è _ ç à ) = {bksp}",
            "a z e r t y u i o p ^ $",
            "q s d f g h j k l m ù *",
            "{shift} < w x c v b n , ; : ! {shift}",
            "{space} {enter}"
        ],
        shift: [
            "1 2 3 4 5 6 7 8 9 0 ° + {bksp}",
            "A Z E R T Y U I O P ¨ µ",
            "Q S D F G H J K L M % %",
            "{shift} > W X C V B N ? . / {shift}",
            "{space} {enter}"
        ]
    }
});

// Fonction pour fermer clavier
function closeKeyboard() {
    currentInput = null;
    if (keyboardContainer) keyboardContainer.style.display = 'none';
}

// Ouvrir le clavier sur focus d'un input/textarea
document.querySelectorAll('input[type="text"], textarea').forEach(input => {
    input.addEventListener('focus', e => {
        currentInput = e.target;
        keyboard.setInput(currentInput.value || '');
        if (keyboardContainer) keyboardContainer.style.display = 'block';
    });
});

// Fermer le clavier si on clique ailleurs
document.addEventListener('click', e => {
    if (!keyboardContainer.contains(e.target) &&
        !(e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
        closeKeyboard();
    }
});


function attachKeyboardListeners(el) {
    el.addEventListener('focus', e => {
        currentInput = e.target;
        keyboard.setInput(currentInput.value || '');
        keyboardContainer.style.display = 'block';
    });
}


// Démarrer le timer au chargement
resetInactivityTimer();


// Appeler au démarrage
loadLibrary();


// --- Initialisation ---
loadPlaylists();