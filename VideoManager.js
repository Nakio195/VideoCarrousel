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
  if(index<0) currentIndex=totalItems-1;
  else if(index>=totalItems) currentIndex=0;
  else currentIndex=index;
  document.querySelector('.carousel').style.transform=`translateX(${-currentIndex*100}%)`;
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
