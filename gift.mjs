const views=new Map([...document.querySelectorAll('main>.scene')].map(s=>[s.id,s]));
const experience=document.querySelector('#experience'), form=document.querySelector('.keypad-panel'), pinDots=document.querySelector('.pin-indicator');
const error=document.querySelector('#pin-error'), box=document.querySelector('.gift-box'), ribbon=document.querySelector('.ribbon-hit');
const objects=[...document.querySelectorAll('.gift-object')];
let view='entry', digits='', unlocked=false, opening=false, transition=0, returning=false;
const lessMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const persistentViews=new Set(['box','letter','music','album','flowers']);
const remember=(name,mode)=>history[mode+'State']({giftScene:name},'');
function show(name,{rememberAs='push'}={}){
 if(!views.has(name)||name===view||(!unlocked&&name!=='entry'))return;
 const serial=++transition, next=views.get(name), was=views.get(view);
 for(const other of views.values()){
   if(other!==was&&other!==next&&!other.hidden){other.getAnimations().forEach(a=>a.cancel());other.hidden=true;other.classList.remove('is-exiting');}
 }
 was.getAnimations().forEach(a=>a.cancel());next.getAnimations().forEach(a=>a.cancel());
 was.inert=true;was.setAttribute('aria-hidden','true');
 next.classList.remove('is-exiting');next.hidden=false;next.inert=false;next.removeAttribute('aria-hidden');view=name;
 if(rememberAs)remember(name,rememberAs);
 const opts={duration:lessMotion()?0:320,easing:'cubic-bezier(.18,.85,.25,1)'};
 if(window.scrollY>0)window.scrollTo(0,0);
 was.classList.add('is-exiting');
 next.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],opts);
 was.animate([{opacity:1},{opacity:0}],opts).finished.then(()=>{
    if(was.id!==view){was.hidden=true;was.classList.remove('is-exiting');}
    if(serial===transition) next.focus({preventScroll:true});
 }).catch(()=>{});
 document.dispatchEvent(new CustomEvent('scenechange',{detail:name}));
}
function returnToBox(){
 if(view==='box'||!unlocked||returning)return;
 if(history.state?.giftScene===view){returning=true;history.back();}
 else show('box',{rememberAs:'replace'});
}
addEventListener('popstate',event=>{
 returning=false;
 if(!unlocked)return;
 const name=event.state?.giftScene;
 if(persistentViews.has(name))show(name,{rememberAs:null});
});
function update(){
 [...pinDots.children].forEach((dot,i)=>dot.classList.toggle('filled',i<digits.length));
 pinDots.setAttribute('aria-label',digits.length+' de 4 dígitos');
}
function add(digit){if(digits.length<4){digits+=digit;update();}}
function remove(){digits=digits.slice(0,-1);update();}
form.addEventListener('click',event=>{const d=event.target.closest('[data-digit]')?.dataset.digit;if(d!==undefined)add(d);});
document.querySelector('#clear-key').addEventListener('click',remove);
form.addEventListener('submit',event=>{
 event.preventDefault();
 if(digits==='0210'){unlocked=true;digits='';update();show('box',{rememberAs:'replace'});}
 else if(digits.length){digits='';update();error.showModal();experience.classList.add('blurred');}
});
document.querySelector('#close-error').addEventListener('click',()=>error.close());
error.addEventListener('close',()=>{experience.classList.remove('blurred');views.get('entry').querySelector('[data-digit]').focus({preventScroll:true});});
document.addEventListener('keydown',e=>{
 if(error.open||e.altKey||e.ctrlKey||e.metaKey)return;
 if(view!=='entry'){
   if(e.key==='Escape'&&view!=='box'){
     e.preventDefault();
     const letter=views.get('letter').querySelector('.letter-stage');
     if(view==='letter'&&letter.dataset.open==='true')letter.querySelector('.open-letter').click();
     else returnToBox();
   }
   return;
 }
 if(/^[0-9]$/.test(e.key)){e.preventDefault();add(e.key);}
 if(e.key==='Backspace'){e.preventDefault();remove();}
 if(e.key==='Enter'&&!e.target.closest('button')){e.preventDefault();form.requestSubmit();}
});
document.querySelectorAll('[data-destination]').forEach(b=>b.addEventListener('click',()=>b.dataset.destination==='box'?returnToBox():show(b.dataset.destination)));
ribbon.addEventListener('click',async event=>{
 if(opening||box.dataset.gift==='open')return;
 opening=true;ribbon.disabled=true;
 box.dataset.gift='untying';
 const until=ms=>new Promise(resolve=>setTimeout(resolve,lessMotion()?0:ms));
 await until(820);
 box.dataset.gift='sliding';
 await until(880);
 box.dataset.gift='open';opening=false;
 ribbon.hidden=true;objects.forEach(o=>o.disabled=false);
 if(event.detail===0)objects[0].focus({preventScroll:true});
 else views.get('box').focus({preventScroll:true});
});
const positions=[[5,7],[12,19],[88,10],[92,29],[10,60],[6,88],[94,83],[87,69],[15,82],[94,53],[8,36],[84,91],[19,6],[78,8]];
document.querySelector('.stardust').replaceChildren(...positions.map(([x,y],i)=>{
 const s=document.createElement('span');s.style.left=x+'%';s.style.top=y+'%';
 s.style.setProperty('--size',(i%3===0?26:i%3===1?17:13)+'px');
 s.textContent=i%4===1?'♥':'✦';if(i%4===1)s.className='pink';return s;
}));
async function loadAlbum(){
 const art=document.querySelector('.album-art'), mobile=document.querySelector('.album-mobile');
 try{
  const r=await fetch('assets/album.svg');if(!r.ok)throw new Error('album');
  const xml=new DOMParser().parseFromString(await r.text(),'image/svg+xml');
  const svg=xml.documentElement;
  if(svg.localName!=='svg')throw new Error('album SVG');
  const safe=new Set(['svg','rect','path','g','image']);
  for(const el of [...svg.querySelectorAll('*')]){
   if(!safe.has(el.localName)){el.remove();continue;}
   for(const a of [...el.attributes]){if(/^on/i.test(a.name)||/href$/i.test(a.name)&&!/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(a.value))el.removeAttribute(a.name);}
  }
  const cards=[...svg.querySelectorAll('g')].filter(g=>g.querySelector(':scope > image'));
  cards.forEach((g,i)=>{
    const picture=g.querySelector(':scope > image'), card=document.createElement('figure'), img=document.createElement('img');
    img.src=picture.getAttribute('href')||picture.getAttribute('xlink:href');img.alt='Dibujo '+(i+1);
    card.tabIndex=0;card.append(img);mobile.append(card);
    g.classList.add('photo-card');g.setAttribute('tabindex','0');g.setAttribute('role','img');g.setAttribute('aria-label','Dibujo '+(i+1));
    const content=xml.createElementNS('http://www.w3.org/2000/svg','g');content.classList.add('photo-lift');
    content.append(...g.childNodes);g.append(content);
  });
  svg.removeAttribute('width');svg.removeAttribute('height');svg.setAttribute('role','group');svg.setAttribute('aria-label','Seis dibujos colgados de dos hilos');
  art.append(svg);
 }catch{
  const fallback=document.createElement('img');fallback.src='assets/album.svg';fallback.alt='Álbum de dibujos';art.append(fallback);
 }
}
const onceScene=(id,run)=>{
 const listener=event=>{if(event.detail===id){document.removeEventListener('scenechange',listener);run();}};
 document.addEventListener('scenechange',listener);
};
onceScene('album',loadAlbum);

// Reuse the original scaled artwork and glyph outlines rather than substituting web fonts.
async function useFigmaArtwork(file, mount, cls) {
  try{
    const response=await fetch('assets/'+file+'.svg');if(!response.ok)return null;
    const svg=new DOMParser().parseFromString(await response.text(),'image/svg+xml').documentElement;
    if(svg.localName!=='svg')return null;
    svg.classList.add(cls);
    // Retain the light fallback artwork until local SVG textures are decoded.
    const srcList=[...svg.querySelectorAll('image')].map(el=>el.getAttribute('href')||el.getAttribute('xlink:href')).filter(Boolean);
    if(srcList.length){
      const decode=srcList.map(src=>{const img=new Image();img.src=src;return img.decode();});
      await Promise.allSettled(decode);
    }
    mount.prepend(svg);
    return svg;
  }catch{return null;}
}
useFigmaArtwork('figma-entry',document.querySelector('.entry-shell'),'entry-art').then(svg=>{
 if(!svg)return;
 views.get('entry').classList.add('has-entry-art');
 for(const b of form.querySelectorAll('button')){
  const k=b.dataset.digit??(b.id==='clear-key'?'abc':'OK'), g=[...svg.querySelectorAll('[data-key-art]')].find(el=>el.dataset.keyArt===k);
  if(!g)continue;
  b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')g.classList.add('lift');});
  b.addEventListener('pointerleave',()=>g.classList.remove('lift'));
  b.addEventListener('focus',()=>{if(b.matches(':focus-visible'))g.classList.add('lift');});
  b.addEventListener('blur',()=>g.classList.remove('lift'));
 }
});
onceScene('box',()=>useFigmaArtwork('figma-box',document.querySelector('.table'),'table-art').then(svg=>{
 if(!svg)return;
 const table=document.querySelector('.table');
 table.classList.add('has-box-art');
 for(const b of objects){
  const g=svg.querySelector('[data-box-art="'+b.dataset.destination+'"]');
  if(!g)continue;
  b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')g.classList.add('lift');});
  b.addEventListener('focus',()=>{if(b.matches(':focus-visible'))g.classList.add('lift');});
  for(const event of ['pointerleave','blur'])b.addEventListener(event,()=>g.classList.remove('lift'));
 }
}));
onceScene('music',()=>useFigmaArtwork('figma-music',views.get('music'),'music-art').then(svg=>{if(svg)views.get('music').classList.add('has-music-art')}));
onceScene('flowers',()=>useFigmaArtwork('figma-flowers',views.get('flowers'),'flowers-art').then(svg=>{if(svg)views.get('flowers').classList.add('has-flowers-art')}));
