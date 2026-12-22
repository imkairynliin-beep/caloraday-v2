import {tracks,PreviewController} from './player.mjs';
const list=document.querySelector('#track-list'), status=document.querySelector('#player-status'), placeholder=document.querySelector('#player-placeholder'), sourceLink=document.querySelector('#source-link');
let yt, ready=false, pending=null, tokenAtLoad=null, requestedVideo=null, booting=false, bootTimer=null, playbackWatchdog=null;
const ringLength=2*Math.PI*23;
const buttons=tracks.map((track,i)=>{
  const li=document.createElement('li'), btn=document.createElement('button');
  btn.type='button';btn.className='track';btn.dataset.id=track.id;btn.setAttribute('aria-label','Reproducir '+track.title);
  btn.innerHTML='<span class="track-name"><span class="track-no"></span><span class="track-copy"><strong></strong><small></small></span></span><span class="control" aria-hidden="true"><svg viewBox="0 0 52 52"><circle class="ring-track" cx="26" cy="26" r="23"/><circle class="ring-fill" cx="26" cy="26" r="23"/></svg><span class="play-icon"></span></span>';
  btn.querySelector('.track-no').textContent=String(i+1).padStart(2,'0');btn.querySelector('strong').textContent=track.title;btn.querySelector('small').textContent=track.artist;
  const ring=btn.querySelector('.ring-fill');ring.style.strokeDasharray=String(ringLength);ring.style.strokeDashoffset=String(ringLength);
  btn.addEventListener('pointerenter',ev=>{if(ev.pointerType==='mouse' && matchMedia('(hover:hover)').matches)controller.start(track,'hover')});
  btn.addEventListener('pointerleave',()=>controller.leave(track));
  btn.addEventListener('click',()=>controller.start(track,'click'));
  li.append(btn);list.append(li);return btn;
});
const adapter={
  load(id,start,end,token){if(location.protocol==='file:'){queueMicrotask(()=>controller.failed(token));return;}pending={id,start,end,token};if(ready)launch();else boot();},
  stop(){clearTimeout(playbackWatchdog);pending=null;tokenAtLoad=null;requestedVideo=null;try{if(ready)yt.stopVideo()}catch{}},
  play(){try{if(ready)yt.playVideo()}catch{}},
  time(){try{return yt.getCurrentTime()}catch{return 0}}
};
function render(s){
  const active=['loading','playing','paused','awaiting_play'].includes(s.status);
  for(const b of buttons){
    const match=b.dataset.id===s.track?.id, live=active&&match;
    b.dataset.active=String(live);
    b.dataset.playing=String(live&&['playing','paused'].includes(s.status));
    b.dataset.loading=String(live&&s.status==='loading');
    const action=live&&s.mode==='click'&&s.status!=='awaiting_play'?'Detener ':'Reproducir ';
    b.setAttribute('aria-label',action+b.querySelector('strong').textContent);
    b.querySelector('.ring-fill').style.strokeDashoffset=String(ringLength*(live?1-s.progress:1));
  }
  if(s.track){
    document.querySelector('#music').classList.add('music-used');
    sourceLink.href='https://music.youtube.com/watch?v='+s.track.id;
    sourceLink.hidden=false;
  }
  const copy={
    blocked:'Para escuchar, pulsa el botón de la canción.',
    awaiting_play:'Pulsa ▶ en el reproductor de YouTube para iniciar la muestra.',
    unavailable:location.protocol==='file:'
      ?'La copia descargada abre las canciones en YouTube Music.'
      :'YouTube no pudo iniciar la muestra aquí. Puedes abrir la canción en YouTube Music.',
    paused:'Muestra pausada.',
    finished:'Muestra finalizada.',
    stopped:'Muestra detenida.'
  };
  const message = s.status==='loading' ? 'Cargando '+s.track.title+'…'
    : s.status==='playing' ? s.track.title+' · '+Math.min(s.limit,Math.floor(s.progress*s.limit))+' / '+s.limit+' s'
    : copy[s.status]||'Muestras de YouTube';
  if(status.textContent!==message)status.textContent=message;
  const container=document.querySelector('.player-holder');
  container.hidden=['unavailable','blocked'].includes(s.status);
}
const controller=new PreviewController(adapter,render);
function boot(){
  if(booting)return;booting=true;
  // The official player remains visible; no extracted sound or hidden video.
  const mount=()=>{
    if(yt)return;
    yt=new YT.Player('yt-player',{width:'100%',height:'100%',playerVars:{playsinline:1,enablejsapi:1,controls:1,rel:0,origin:location.origin},events:{
      onReady:()=>{clearTimeout(bootTimer);ready=true;placeholder.hidden=true;if(pending)launch();},
      onAutoplayBlocked:()=>{clearTimeout(playbackWatchdog);if(tokenAtLoad!=null)controller.blocked(tokenAtLoad);},
      onError:()=>{if(tokenAtLoad!=null)controller.failed(tokenAtLoad);},
      onStateChange:e=>{
        if(tokenAtLoad==null)return;
        try{const id=yt.getVideoData().video_id;if(id&&id!==requestedVideo)return}catch{}
        if(e.data===YT.PlayerState.PLAYING){clearTimeout(playbackWatchdog);controller.playing(tokenAtLoad);}
        else if(e.data===YT.PlayerState.PAUSED)controller.pause(tokenAtLoad);
        else if(e.data===YT.PlayerState.ENDED)controller.ended(tokenAtLoad);
      }
    }});
  };
  if(window.YT?.Player){mount();return;}
  window.onYouTubeIframeAPIReady=mount;
  const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.onerror=()=>{booting=false;script.remove();const p=pending;if(p)controller.failed(p.token);};document.head.append(script);
  bootTimer=setTimeout(()=>{if(!ready){booting=false;script.remove();const p=pending;if(p)controller.failed(p.token);placeholder.hidden=false;}},12000);
}
function launch(){if(!pending||!ready)return;const p=pending;pending=null;tokenAtLoad=p.token;requestedVideo=p.id;clearTimeout(playbackWatchdog);playbackWatchdog=setTimeout(()=>controller.failed(p.token),12000);try{yt.loadVideoById({videoId:p.id,startSeconds:p.start,endSeconds:p.end});}catch{controller.failed(p.token);}}
setInterval(()=>controller.tick(),100);
document.addEventListener('visibilitychange',()=>{if(document.hidden)controller.stop();});
document.addEventListener("scenechange", e => { if (e.detail !== "music") controller.stop(); });
const letter=document.querySelector('.letter-stage'), letterButton=document.querySelector('.open-letter');
function toggleLetter(){
 const open=letter.dataset.open!=='true';
 letter.dataset.open=String(open);letterButton.setAttribute('aria-expanded',String(open));
 letterButton.querySelector('span').textContent=open?'Cerrar carta':'Abrir carta';
 letterButton.setAttribute('aria-label',open?'Cerrar carta':'Abrir sobre');
 document.querySelector('#letter-status').textContent=open?'Carta abierta.':'Toca el sobre.';
 const sheet=document.querySelector('.sheet');
 sheet.setAttribute('aria-hidden',String(!open));sheet.inert=!open;
 if(open)sheet.scrollTop=0;
}
letterButton.addEventListener('click',toggleLetter);
document.querySelector('.envelope').addEventListener('click',e=>{if(!e.target.closest('.sheet')||letter.dataset.open!=='true')toggleLetter()});
document.querySelector('#letter-text').textContent = `En este día tan especial, quiero que la pases tan bien como yo, porque lo mereces. No sabes cuánto te amo y cuánto te aprecio, desde un tiempo hacia aquí siento que las cosas han mejora mucho gracias a tí. Hasta ahora has Sido más que mi novio p, te puedo hablar como a un amigo, pero también con cariño y sé que va a estar bien. Puedo ser contigo quien soy de verdad y sin buscar la perfección, me siento muy afortunada de que estés aquí para mí, en especial hoy. Gracias p, por darme un año lleno de experiencias únicas y que no voy a olvidar nunca, y que quiero seguir repitiendo, pero contigo, de verdad eres mi cariño y mi amor p. Quiero estar contigo mucho tiempo más porque siento que eres una persona que de verdad vale la pena y en la que puedo confiar a pesar de la distancia, de verdad eres muy único para mí y eso no lo cambiaría por nada ni por nadie. Creo que sin miedo puedo decir que eres lo mejor que me ha pasado este año porque tengo aquí a una persona muy cariñosa, atenta, inteligente y linda (osea tú) y no podría pedir nada más de tí porque estoy bastante a gusto. Me quiero quedar contigo aaaa, experimentar cosas nuevas, quererte mucho y valorarte, tu más que nadie mereces mucho cariño y amor, y para eso estoy pe, no importa cuántas veces lo diga, estoy muy feliz de tenerte. Yo sé que no soy alguien perfecta, pero trato de mejorar un poco todos los días gracias a tí. Gracias por hacerme reír, pasar un buen rato, jugar conmigo y mucho más, en general por todo tu tiempo y el amor que dedicas.

En fin, yo si estoy dispuesta a quedarme contigo porque te amo te amo te amo te amo mucho mucho bastante. Para mí nunca va a ser relevante la distancia, solo el cuánto me quieres

Gracias por tanto novio lindo bonito guapo, mi esposo ppp te prometo que te voy a hacer muy feliz siempre y que estaré contigo para todo, para estudiar, reír, trabajar y mucho más.

Te quiere

Lynn`;
