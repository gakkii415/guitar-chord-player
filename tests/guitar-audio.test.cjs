const {test}=require('node:test');
const assert=require('node:assert/strict');
const {GuitarAudio,chordNotes,makeTimeline}=require('../guitar-audio.js');
const shapes={G:['320003','320004'],C:['x32010','032010'],Em7:['020000','020000']};
const midi=[40,44,48,52,56,60,64,68,72];
class Param{constructor(){this.value=1;}setValueAtTime(value){this.value=value;}linearRampToValueAtTime(value){this.value=value;}setTargetAtTime(value){this.value=value;}cancelScheduledValues(){}}
class Context{
 constructor(){this.state='running';this.currentTime=0;this.sources=[];this.destination={};}
 resume(){this.state='running';return Promise.resolve();}
 createGain(){return{gain:new Param(),connect(){},disconnect(){}};}
 createDynamicsCompressor(){return{threshold:{},knee:{},ratio:{},attack:{},release:{},connect(){}};}
 createBufferSource(){const source={playbackRate:{value:1},starts:[],stops:[],connect(){},disconnect(){},start(...args){this.starts.push(args)},stop(t){this.stops.push(t)}};this.sources.push(source);return source;}
 decodeAudioData(){return Promise.resolve({duration:4,length:4,sampleRate:44100,numberOfChannels:1,getChannelData:()=>new Float32Array([0,.2,.8,.1])});}
}
function loaded(events=[{t:0,c:'G',n:4},{t:4,c:'C',n:4},{t:8,c:'終了'}]){
 const g=new GuitarAudio();g.context=new Context();g.master=g.context.createGain();g.enabled=true;
 for(const note of midi)g.buffers.set(note,{buffer:{duration:4},offset:0,gain:1});
 g.setSong(events,shapes,0);return g;
}

test('notes match six-string tuning, muted strings, open strings and capo',()=>{
 assert.deepEqual(chordNotes(shapes.G),[43,47,50,55,59,67]);
 assert.deepEqual(chordNotes(shapes.C,2),[50,54,57,62,66]);
 assert.deepEqual(chordNotes(shapes.Em7,7),[47,54,57,62,66,71]);
 for(const shape of [undefined,['xxxxxx'],['bad']])assert.deepEqual(chordNotes(shape),[]);
});

test('timeline keeps repeated chords, fractional beats and silence boundaries',()=>{
 const timeline=makeTimeline([{t:0,c:'G',n:2},{t:2,c:'G',n:1.5},{t:3.5,c:'休み'},{t:4,c:'C',n:1},{t:5,c:'終了'}],shapes,0);
 assert.deepEqual(timeline.map(e=>e.time),[0,1,2,3,3.5,4,5]);assert.deepEqual(timeline[4].notes,[]);assert.deepEqual(timeline.at(-1).notes,[]);
});

test('default off is silent, allocates no context and does not fetch samples',()=>{
 const g=new GuitarAudio();assert.equal(g.enabled,false);assert.equal(g.context,null);assert.equal(g.loading,null);
 g.setSong([{t:0,c:'G',n:4},{t:4,c:'終了'}],shapes,0);g.sync(1);assert.equal(g.context,null);assert.equal(g.voices.size,0);
});

test('lookahead schedules beats once and changes tempo without changing pitch',()=>{
 for(const rate of [.5,.75,1,1.5,2]){
  const g=loaded();const chartTime=1-.1*rate;g.sync(chartTime,rate);
  const firstBatch=g.context.sources.slice(),nextBeat=firstBatch.find(s=>Math.abs(s.starts[0][0]-.1)<.00001);
  assert(nextBeat,`beat scheduled .1 real seconds ahead at rate${rate}`);
  const before=g.context.sources.length;g.sync(chartTime,rate);assert.equal(g.context.sources.length,before);
  const source=firstBatch[0],nearest=44;
  assert.equal(source.playbackRate.value,2**((43-nearest)/12));
 }
});

test('off cancels queued future notes before they start',()=>{
 const g=loaded();g.sync(.9);const future=g.context.sources.filter(s=>s.starts[0][0]>.03);assert(future.length>0);
 g.disable();assert.equal(g.enabled,false);for(const source of future)assert(source.stops.at(-1)<source.starts[0][0]);
 const before=g.context.sources.length;g.sync(2);assert.equal(g.context.sources.length,before);
});

test('negative timing offsets wait for the first chart beat',()=>{
 const g=loaded();g.sync(-.5);assert.equal(g.context.sources.length,0);
 g.context.currentTime=.4;g.sync(-.1);assert.equal(g.context.sources.length,6);
 assert(Math.abs(g.context.sources[0].starts[0][0]-.5)<.00001);
});

test('repeated hold polling cannot postpone a note release',()=>{
 const g=loaded();g.sync(.9);g.stop();const stopped=g.context.sources.map(source=>source.stops.at(-1));
 g.context.currentTime=.01;g.stop();assert.deepEqual(g.context.sources.map(source=>source.stops.at(-1)),stopped);
});

test('seek, rate change and suspended-tab catch-up cancel old notes without bursts',()=>{
 const g=loaded();g.sync(0);const before=g.context.sources.length;
 g.context.currentTime=5;g.sync(5);assert.equal(g.context.sources.length-before,5,'only the current C voicing, no missed G beats');
 const old=g.context.sources.slice();g.sync(.2,2);assert.equal(g.anchor.rate,2);for(const source of old)assert(source.stops.at(-1)<=5.03);
});

test('rest, end and song replacement silence prior notes',()=>{
 const g=loaded([{t:0,c:'G',n:1},{t:1,c:'休み'},{t:2,c:'終了'}]);g.sync(0);const before=g.context.sources.length;
 g.context.currentTime=.9;g.sync(.9);assert.equal(g.context.sources.length,before);assert.equal(g.group.length,0);
 g.setSong([{t:0,c:'C',n:1},{t:1,c:'終了'}],shapes,2);assert.equal(g.anchor,null);g.sync(.1);assert.equal(g.group.length,5);
});

test('turning off during download cannot enable or play later',async()=>{
 const originalContext=global.AudioContext,originalFetch=global.fetch;let finish;
 const gate=new Promise(resolve=>finish=resolve);
 global.AudioContext=Context;global.fetch=async()=>{await gate;return{ok:true,arrayBuffer:async()=>new ArrayBuffer(0)}};
 try{const g=new GuitarAudio(),enabling=g.enable();assert.equal(g.enabled,true);g.disable();finish();assert.equal(await enabling,false);assert.equal(g.enabled,false);assert.equal(g.context.sources.length,0);}
 finally{global.AudioContext=originalContext;global.fetch=originalFetch;}
});

test('sample failure returns to off and allows a retry',async()=>{
 const originalContext=global.AudioContext,originalFetch=global.fetch;global.AudioContext=Context;global.fetch=async()=>({ok:false});
 try{const g=new GuitarAudio();await assert.rejects(g.enable());assert.equal(g.enabled,false);global.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(0)});assert.equal(await g.enable(),true);assert.equal(g.buffers.size,9);}
 finally{global.AudioContext=originalContext;global.fetch=originalFetch;}
});
