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
function newPlaylist(){ videos=[]; refreshPlaylist(); document.getElementById('playlistName').value=''; }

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

async function openCarouselInNewTab(videosToPlay){
    const w = window.open(); // nouvel onglet
    const res = await fetch('carousel.php', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify(videosToPlay)
    });
    const html = await res.text();
    w.document.write(html);
}

// Lancement du carousel
document.getElementById('openCarousel').addEventListener('click', async ()=>{
    const playlistName = document.getElementById('playlistName').value || 'default';
    localStorage.setItem('lastPlaylist', JSON.stringify({videos, playlistName}));
    await openCarouselInNewTab(videos);
});

let inactivityTime = 100; // secondes
let inactivityTimer;
let triggered = false; // pour ne déclencher qu'une seule fois

function resetInactivityTimer() {
    if(triggered) return;
    clearTimeout(inactivityTimer);
    inactivityTimer = setTimeout(async () => {
        const last = localStorage.getItem('lastPlaylist');
        if(last){
            triggered = true;
            const {videos, playlistName} = JSON.parse(last);
            console.log("Inactivité détectée, lancement automatique de la playlist :", playlistName);
            await openCarouselInNewTab(videos);
        }
    }, inactivityTime * 1000);
}
// Écoute des interactions
['click'].forEach(evt => {
    document.addEventListener(evt, resetInactivityTimer, false);
});

// Démarrer le timer au chargement
resetInactivityTimer();


// Appeler au démarrage
loadLibrary();


// --- Initialisation ---
document.getElementById('loadPlaylistBtn').addEventListener('click',loadPlaylist);
document.getElementById('newPlaylistBtn').addEventListener('click',newPlaylist);
loadPlaylists();
