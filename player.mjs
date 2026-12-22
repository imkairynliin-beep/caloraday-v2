export const tracks = [
  {title:'This December', artist:'Ricky Montgomery', id:'YVKmZYhCols'},
  {title:'Day 1', artist:'Red Velvet', id:'KTaa3Pbv9c0'},
  {title:'Look at Me', artist:'TWICE', id:'Q97pvL6GsIA'},
  {title:'Bésame Mucho', artist:'Lisa Ono', id:'7ejA6VDP4Ps'},
  {title:'Feeling Lonely', artist:'boy pablo', id:'CmbHrIEu2gM'}
];
export const durationFor = mode => mode === 'hover' ? 5 : 15;

/** A single player session, never multiple competing audio sources. */
export class PreviewController {
  constructor(adapter, notify = () => {}) {
    this.adapter=adapter; this.notify=notify; this.current=null; this.serial=0;
  }
  emit(status,progress=0) { this.notify({...this.current,status,progress}); }
  start(track,mode) {
    if (!track || !['hover','click'].includes(mode)) return;
    // A mouse pass cannot interrupt a deliberate 15-second play.
    if (mode==='hover' && this.current?.mode==='click') return;
    if (mode==='click' && this.current?.track.id===track.id && this.current.mode==='click') {
      if(this.current.awaiting){this.adapter.play?.();return;}
      this.stop(); return;
    }
    if (this.current) this.adapter.stop();
    const token=++this.serial;
    this.current={track,mode,limit:durationFor(mode),token,started:false,paused:false,awaiting:false};
    this.emit('loading');
    this.adapter.load(track.id,0,this.current.limit,token);
  }
  leave(track) {
    if (this.current?.mode==='hover' && this.current.track.id===track.id) this.stop();
  }
  playing(token) {
    if (!this.current || token!==this.current.token) return;
    this.current.started=true; this.current.paused=false; this.current.awaiting=false;
    this.emit('playing',this.progress());
  }
  pause(token){
    if(!this.current?.started||token!==this.current.token)return;
    this.current.paused=true;
    this.emit('paused',this.progress());
  }
  progress() {
    if (!this.current?.started) return 0;
    const elapsed=Math.max(0,Number(this.adapter.time())||0);
    return Math.min(1,elapsed/this.current.limit);
  }
  tick() {
    if (!this.current?.started || this.current.paused) return;
    const progress=this.progress();
    if (progress>=1) this.stop('finished'); else this.emit('playing',progress);
  }
  blocked(token) {
    if (!this.current || token!==this.current.token) return;
    if(this.current.mode==='click'){
      this.current.awaiting=true;
      this.emit('awaiting_play',this.progress());
      return;
    }
    const old=this.current; this.current=null; ++this.serial; this.adapter.stop();
    this.notify({...old,status:'blocked',progress:0});
  }
  failed(token) {
    if (!this.current || token!==this.current.token) return;
    const old=this.current; this.current=null; ++this.serial; this.adapter.stop();
    this.notify({...old,status:'unavailable',progress:0});
  }
  ended(token) {
    if (token===this.current?.token) this.stop('finished');
  }
  stop(status='stopped') {
    if (!this.current) return;
    const old=this.current; this.current=null; ++this.serial;
    this.adapter.stop(); this.notify({...old,status,progress:status==='finished'?1:0});
  }
}
