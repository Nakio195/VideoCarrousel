<?php
// Récupérer le JSON POST
$playlist = json_decode(file_get_contents('php://input'), true);
if(!$playlist) $playlist = [];
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Video Carousel</title>
<style>
* { margin:0; padding:0; box-sizing:border-box; }
body, html { height:100%; overflow:hidden; font-family: Arial,sans-serif; }

.carousel-container {
  position: relative;
  width: 100%;
  height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  overflow: hidden;
  flex-direction: column;
}

.background {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: url('background.jpg') no-repeat center center;
  background-size: cover;
  filter: blur(8px);
  z-index: -1;
}

.carousel {
  display: flex;
  transition: transform 0.5s ease-in-out;
  width: 100%;
  max-width: 1200px;
  gap: 40px;
  flex: 1;
  align-items: center;
}

.carousel-item {
  min-width: 100%;
  position: relative;
  text-align: center;
  aspect-ratio: 16 / 9; /* toutes les vidéos ont le même ratio */
}

video {
  width: 100%;
  height: 100%;
  object-fit: cover; /* recadre sans déformer */
  border-radius: 8px;
  box-shadow: 0 8px 20px rgba(0,0,0,0.6);
  cursor: pointer;
}

.description {
  position: absolute;
  bottom: 30px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 20px;
  color: white;
  background: rgba(0,0,0,0.5);
  padding: 10px;
  border-radius: 5px;
}


.nav-buttons {
  margin: 20px 0;
  display: flex;
  gap: 20px;
  z-index: 10;
}

.nav-buttons button {
  background-color: rgba(0,0,0,0.6);
  color: white;
  border: none;
  padding: 12px 24px;
  cursor: pointer;
  border-radius: 8px;
  font-size: 16px;
  box-shadow: 0 4px 10px rgba(0,0,0,0.4);
}

.nav-buttons button:hover {
  background-color: rgba(0,0,0,0.8);
}

.overlay { position:fixed; top:0; left:0; width:100%; height:100%; background:black; opacity:0; pointer-events:none; transition:opacity 0.8s ease; z-index:9999; }
.overlay.visible { opacity:1; }
</style>
</head>
<body>

<div class="carousel-container">
<div class="carousel">
<?php foreach($playlist as $v): ?>
  <div class="carousel-item">
    <video 
      src="<?=htmlspecialchars($v['path'])?>" 
      poster="<?=htmlspecialchars($v['thumbnail'] ?? 'thumbnails/default.jpg')?>" 
      preload="auto"  <!-- charge la vidéo en arrière-plan -->
      muted
    ></video>
    <p class="description"><?=htmlspecialchars($v['description'])?></p>
  </div>
<?php endforeach; ?>
</div>

  <div class="nav-buttons">
    <button class="prev">Prev</button>
    <button class="next">Next</button>
  </div>
</div>

<div class="overlay"></div>
<script>

class VideoManager {
  constructor(videos, overlay){
    this.videos = videos;
    this.overlay = overlay;
    this.state = 'idle'; 
    this.currentVideo = null;
    this.cooldown = false;
    this.currentIndex = 0;
    this.exitingByDblClick = false; 
    this.ignorePlay = false; 
    this.ignoreNextFullscreenChange = false;

    this.videos.forEach(v => v.controls = false);
    this.setupVideos();
    this.updateDebug();
  }

  setupVideos(){
    this.videos.forEach((video, index)=>{
      video.addEventListener('click', ()=>{
        if(this.cooldown) return;

        if(index !== this.currentIndex){
          showItem(index);
          return;
        }

        if(this.state==='idle') this.startVideo(video);
        else if(this.state==='playing') { if(!video.paused) this.pauseVideo(video); }
        else if(this.state==='paused') { if(video.paused) this.resumeVideo(video); }
        this.updateDebug();
      });

      video.addEventListener('dblclick', ()=>{
        if(this.state==='playing' || this.state==='paused'){
          this.exitingByDblClick = true;
          this.ignorePlay = true;
          this.ignoreNextFullscreenChange = true;
          this.pauseVideo(video);
          this.exitFullscreen();
          console.log('Native double click detected: exiting fullscreen');
          this.state='idle';
          this.currentVideo=null;
          this.cooldown=true;
          this.updateDebug();

          setTimeout(()=>{
            this.cooldown=false;
            this.exitingByDblClick=false;
            this.ignorePlay=false;
            this.updateDebug();
          },1000);
        }
      });

      video.addEventListener('ended', ()=>this.onEnded(video));
    });

    document.addEventListener('fullscreenchange', ()=>{
      if(!document.fullscreenElement && this.currentVideo){
        if(this.ignoreNextFullscreenChange){
          console.log('Fullscreen change ignored due to dblclick');
          this.ignoreNextFullscreenChange = false;
          return;
        }
        console.log('Fullscreen exited manually');
        this.currentVideo.pause();
        this.currentVideo.controls = false;
        this.state = 'idle';
        this.currentVideo = null;
        this.cooldown = true;
        setTimeout(()=>{ this.cooldown=false; this.updateDebug(); },1000);
        this.updateDebug();
        this.overlay.classList.remove('visible');
      }
    });
  }

  onEnded(video){
    this.fadeOverlay();
    setTimeout(()=>{
      this.exitFullscreen();
      this.state='idle';
      this.currentVideo=null;
      this.overlay.classList.remove('visible');
      this.updateDebug();
    },800);
  }

  startVideo(video){
    if(this.ignorePlay) return; 
    this.currentVideo = video;
    this.state = 'playing';
    this.fadeOverlay();
    setTimeout(()=>{
      this.pauseAllExcept(video);
      video.play().then(()=>{
        if(!this.ignorePlay) this.enterFullscreen(video);
      });
      setTimeout(()=>this.overlay.classList.remove('visible'),800);
      this.updateDebug();
    },500);
  }

  pauseVideo(video){ video.pause(); this.state='paused'; console.log('Video paused'); this.updateDebug(); }
  resumeVideo(video){ if(this.ignorePlay) return; video.play(); this.state='playing'; console.log('Video resumed'); this.updateDebug(); }

  pauseAllExcept(video){
    this.videos.forEach(v=>{
      if(v!==video){ v.pause(); v.currentTime=0; }
    });
  }

  enterFullscreen(video){
    if(this.ignorePlay) return; 
    video.controls = true;
    if(video.requestFullscreen) video.requestFullscreen();
    else if(video.webkitRequestFullscreen) video.webkitRequestFullscreen();
    else if(video.msRequestFullscreen) video.msRequestFullscreen();
    console.log('Entering fullscreen:', video.currentSrc.split('/').pop());
  }

  exitFullscreen(){
    if(this.currentVideo) this.currentVideo.controls = false;
    if(document.fullscreenElement) document.exitFullscreen();
    else if(document.webkitFullscreenElement) document.webkitExitFullscreen();
    else if(document.msFullscreenElement) document.msExitFullscreen();
    console.log('Exited fullscreen');
  }

  fadeOverlay(show=true){
    if(show) this.overlay.classList.add('visible');
    else this.overlay.classList.remove('visible');
  }

  updateDebug(){
    console.log({
      state: this.state,
      currentVideo: this.currentVideo ? this.currentVideo.currentSrc.split('/').pop() : 'None',
      paused: this.currentVideo ? this.currentVideo.paused : 'N/A',
      cooldown: this.cooldown,
      dblclickExit: this.exitingByDblClick,
      ignorePlay: this.ignorePlay,
      ignoreNextFullscreenChange: this.ignoreNextFullscreenChange,
      selectedIndex: this.currentIndex
    });
  }
}

const items = document.querySelectorAll('.carousel-item video');
const overlay = document.querySelector('.overlay');
const manager = new VideoManager(Array.from(items), overlay);

let currentIndex = 0;
const totalItems = items.length;
const prevButton = document.querySelector('.prev');
const nextButton = document.querySelector('.next');

function showItem(index){
    const carousel = document.querySelector('.carousel');
    const items = carousel.querySelectorAll('.carousel-item');
    const gap = parseInt(getComputedStyle(carousel).gap) || 0;
    const itemWidth = items[0].offsetWidth; // largeur réelle de l'élément
    const totalWidth = itemWidth + gap;

    if(index < 0) currentIndex = items.length - 1;
    else if(index >= items.length) currentIndex = 0;
    else currentIndex = index;

    carousel.style.transform = `translateX(${-currentIndex * totalWidth}px)`;
    manager.currentIndex = currentIndex;
    manager.updateDebug();
}
prevButton.addEventListener('click',()=>showItem(currentIndex-1));
nextButton.addEventListener('click',()=>showItem(currentIndex+1));

/* --- Swipe avec pointer events (tactile + souris) --- */
let startX = 0, endX = 0;
const threshold = 50; // px mini pour valider le swipe
const container = document.querySelector('.carousel-container');

container.addEventListener('pointerdown', e => {
  startX = e.clientX;
});

container.addEventListener('pointerup', e => {
  endX = e.clientX;
  const diff = endX - startX;
  if (Math.abs(diff) > threshold) {
    if (diff < 0) showItem(currentIndex + 1);
    else showItem(currentIndex - 1);
  }
});
</script>

<script>
const items = Array.from(document.querySelectorAll('.carousel-item video'));
const overlay = document.querySelector('.overlay');
const manager = new VideoManager(items, overlay);

let currentIndex = 0;
const totalItems = items.length;

function showItem(index){
    if(index<0) currentIndex = totalItems-1;
    else if(index>=totalItems) currentIndex = 0;
    else currentIndex = index;
    document.querySelector('.carousel').style.transform = `translateX(${-currentIndex*100}%)`;
    manager.currentIndex = currentIndex;
    manager.updateDebug();
}

document.querySelector('.prev').addEventListener('click', ()=>showItem(currentIndex-1));
document.querySelector('.next').addEventListener('click', ()=>showItem(currentIndex+1));

// Swipe
let startX=0,endX=0;
const threshold=50;
const container=document.querySelector('.carousel-container');
container.addEventListener('pointerdown', e=>{startX=e.clientX;});
container.addEventListener('pointerup', e=>{
    endX=e.clientX;
    const diff=endX-startX;
    if(Math.abs(diff)>threshold){
        if(diff<0) showItem(currentIndex+1);
        else showItem(currentIndex-1);
    }
});

showItem(0);
</script>
</body>
</html>

