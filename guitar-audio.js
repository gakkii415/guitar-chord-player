/* Acoustic sample playback. No AudioContext or network request until enabled. */
(function(root){
 const tuning=[40,45,50,55,59,64];
 const samples=[[40,'E2'],[44,'Gs2'],[48,'C3'],[52,'E3'],[56,'Gs3'],[60,'C4'],[64,'E4'],[68,'Gs4'],[72,'C5']];
 function chordNotes(shape,capo=0){
  if(!shape||!/^([0-9x]){6}$/.test(shape[0]))return[];
  return [...shape[0]].flatMap((fret,string)=>fret==='x'?[]:[tuning[string]+Number(fret)+capo]);
 }
 function makeTimeline(events,shapes,capo){
  return events.flatMap((event,index)=>{
   const notes=chordNotes(shapes[event.c],capo),end=events[index+1]?.t;
   const beats=notes.length&&Number.isFinite(event.n)&&event.n>0&&Number.isFinite(end)&&end>event.t?event.n:1;
   return Array.from({length:Math.ceil(beats)},(_,beat)=>({time:event.t+(beats>1?beat*(end-event.t)/beats:0),notes}));
  });
 }
 class GuitarAudio{
  constructor(){
   this.enabled=false;this.context=null;this.buffers=new Map();this.loading=null;this.volume=.5;
   this.voices=new Set();this.group=[];this.timeline=[];this.anchor=null;this.cursor=0;this.generation=0;
  }
  async enable(){
   const generation=++this.generation;this.enabled=true;
   try{
    if(!this.context){
     const AudioContext=root.AudioContext||root.webkitAudioContext;
     if(!AudioContext)throw new Error('AudioContext unavailable');
     this.context=new AudioContext({latencyHint:'interactive'});
     this.master=this.context.createGain();this.master.gain.value=this.volume;
     this.limiter=this.context.createDynamicsCompressor();
     this.limiter.threshold.value=-6;this.limiter.knee.value=6;this.limiter.ratio.value=12;
     this.limiter.attack.value=.003;this.limiter.release.value=.1;
     this.master.connect(this.limiter);this.limiter.connect(this.context.destination);
    }
    // Start resume during the click gesture, before awaiting sample downloads (iOS).
    const resumed=this.context.resume();
    if(!this.loading)this.loading=Promise.all(samples.map(async([midi,name])=>{
     if(this.buffers.has(midi))return;
     const response=await fetch('assets/guitar/'+name+'.mp3');
     if(!response.ok)throw new Error('Sample download failed');
     const buffer=await this.context.decodeAudioData(await response.arrayBuffer());
     let peak=0,offset=buffer.length;
     for(let channel=0;channel<buffer.numberOfChannels;channel++){
      const data=buffer.getChannelData(channel);
      for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]));
     }
     if(peak===0)throw new Error('Silent sample');
     for(let channel=0;channel<buffer.numberOfChannels;channel++){
      const data=buffer.getChannelData(channel);
      for(let i=0;i<data.length;i++)if(Math.abs(data[i])>peak*.012){offset=Math.min(offset,Math.max(0,i-80));break;}
     }
     this.buffers.set(midi,{buffer,offset:offset/buffer.sampleRate,gain:.7/peak});
    })).catch(error=>{this.loading=null;throw error;});
    await Promise.all([resumed,this.loading]);
    return this.enabled&&generation===this.generation;
   }catch(error){if(generation===this.generation)this.disable();throw error;}
  }
  disable(){this.enabled=false;this.generation++;this.stop();}
  setVolume(value){
   this.volume=Math.max(0,Math.min(1,value));
   if(this.context)this.master.gain.setTargetAtTime(this.volume,this.context.currentTime,.015);
  }
  setSong(events,shapes,capo){this.stop();this.timeline=makeTimeline(events,shapes,capo);}
  release(voice,when){
   const t=Math.max(this.context.currentTime,when);
   if(voice.releaseAt!==undefined&&voice.releaseAt<=t)return;
   voice.releaseAt=t;
   voice.gain.gain.cancelScheduledValues(t);
   voice.gain.gain.setValueAtTime(voice.level,t);
   voice.gain.gain.linearRampToValueAtTime(0,t+.025);
   try{voice.source.stop(t+.03);}catch{}
  }
  stop(){
   if(this.context)for(const voice of this.voices)this.release(voice,this.context.currentTime);
   this.group=[];this.anchor=null;this.cursor=0;
  }
  strum(notes,when,rate){
   for(const voice of this.group)this.release(voice,when);
   this.group=[];
   notes.forEach((midi,index)=>{
    const [nearest]=samples.reduce((a,b)=>Math.abs(b[0]-midi)<Math.abs(a[0]-midi)?b:a);
    const sample=this.buffers.get(nearest),source=this.context.createBufferSource(),gain=this.context.createGain();
    const start=when+index*.012/Math.sqrt(rate),level=.32*sample.gain;
    source.buffer=sample.buffer;source.playbackRate.value=2**((midi-nearest)/12);
    gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(level,start+.003);
    source.connect(gain);gain.connect(this.master);
    const voice={source,gain,level,start};this.voices.add(voice);this.group.push(voice);
    source.onended=()=>{this.voices.delete(voice);source.disconnect();gain.disconnect();};
    source.start(start,sample.offset);source.stop(start+Math.min(4,(sample.buffer.duration-sample.offset)/source.playbackRate.value));
   });
  }
  sync(time,rate=1){
   if(!this.enabled||this.buffers.size!==samples.length||this.context?.state!=='running')return;
   const now=this.context.currentTime;
   const expected=this.anchor?this.anchor.time+(now-this.anchor.audioTime)*this.anchor.rate:time;
   const missed=this.timeline[this.cursor]?.time<time-.18*rate;
   if(this.anchor&&(this.anchor.rate!==rate||Math.abs(time-expected)>.35*rate||missed))this.stop();
   if(!this.anchor){
    // Resume at the current beat, never play a backlog after a seek or suspended tab.
    let lo=0,hi=this.timeline.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(this.timeline[mid].time<=time)lo=mid+1;else hi=mid;}
    this.cursor=lo;
    const current=this.timeline[lo-1],next=this.timeline[lo];
    if(current&&(!next||(next.time-time)/rate>.08))this.strum(current.notes,now,rate);
   }
   while(this.cursor<this.timeline.length&&this.timeline[this.cursor].time<=time+.16*rate){
    const event=this.timeline[this.cursor++];
    this.strum(event.notes,now+Math.max(0,(event.time-time)/rate),rate);
   }
   this.anchor={time,audioTime:now,rate};
  }
 }
 root.GuitarAudio=GuitarAudio;
 if(typeof module!=='undefined')module.exports={GuitarAudio,chordNotes,makeTimeline};
})(typeof window!=='undefined'?window:globalThis);
