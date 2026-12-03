const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

// Exercise the real app callbacks without YouTube/network or third-party packages.
// Non-playing clock changes model the unsafe input path, not live ad detection.
function app(){
 const elements=new Map(),players=[];
 class Element{
  constructor(){this.textContent='';this.innerHTML='';this.style={};this.children=[];this.value='';this.attributes={};}
  add(option){this.children.push(option);}
  append(child){this.children.push(child);}
  replaceChildren(...children){this.children=children;}
  setAttribute(name,value){this.attributes[name]=value;}
  getAnimations(){return[];}
  querySelector(){return null;}
  querySelectorAll(){return[];}
 }
 const element=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
 const context={document:{getElementById:element,createElement:()=>new Element(),querySelector:element,querySelectorAll:()=>[],head:new Element()},
  localStorage:{getItem:()=>null,setItem(){}},Option:function(text,value){return{text,value}},location:{origin:'https://example.test'},
  matchMedia:()=>({matches:false}),setInterval(){},URL};
 context.window=context;
 context.YT={Player:function(frame,options){
  this.video=new URL(frame.src).pathname.split('/').pop();this.time=0;this.state=-1;
  this.options=options;this.getPlayerState=()=>this.state;this.getVideoData=()=>({video_id:this.video});this.getCurrentTime=()=>this.time;
  this.cueVideoById=({videoId,startSeconds})=>{this.video=videoId;this.time=startSeconds;this.state=5;this.cued={videoId,startSeconds};};
  this.seekTo=time=>{if(this.state===1)this.time=time;};
  this.playVideo=()=>this.options.events.onStateChange({target:this,data:this.state});
  this.destroy=()=>{};players.push(this);
 }};
 vm.createContext(context);
 for(const file of ['catalog.js','full-songs.js','timed-scores.js','score-timing.js','guitar-audio.js','app.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
 const run=code=>vm.runInContext(code,context);
 const current=()=>players.at(-1);
 const ready=()=>current().options.events.onReady({target:current()});
 const state=(value,time=current().time)=>{const p=current();p.state=value;p.time=time;p.options.events.onStateChange({target:p,data:value});};
 const snapshot=()=>JSON.stringify([run('contentTime'),...['cards','countdown','progress'].map(id=>{const e=element(id);return[e.innerHTML,e.textContent,e.style.width]})]);
 return{run,current,ready,state,snapshot,element};
}

test('onReady and non-playing callbacks/polls never consume the exposed clock',()=>{
 const a=app(),initial=a.snapshot();a.current().time=18;a.ready();assert.equal(a.snapshot(),initial);
 for(const state of [-1,5,2,3,0])for(const time of [7,15,29]){
  a.state(state,time);a.run('tick()');assert.equal(a.snapshot(),initial,`state ${state}, time ${time}`);
 }
});

test('content pauses through an interruption and resumes at the content position',()=>{
 const a=app();a.ready();a.state(1,6.99);assert.equal(a.run('fmt(contentTime)'),'0:06');
 const before=a.snapshot();for(const state of [3,-1,5,2])for(const time of [0,10,25]){
  a.state(state,time);a.run('tick()');assert.equal(a.snapshot(),before);
 }
 a.state(1,7.1);assert.equal(a.run('fmt(contentTime)'),'0:07');assert.equal(a.element('countdown').textContent,'2.8秒');
 assert.match(a.element('cards').innerHTML,/<h2>G<\/h2>/);
 a.state(1,10);assert.equal(a.run('fmt(contentTime)'),'0:10');assert.match(a.element('cards').innerHTML,/<h2>B7<\/h2>/);
});

test('another video and invalid clocks freeze the last content position',()=>{
 const a=app();a.ready();a.state(1,10);const before=a.snapshot(),video=a.current().video;
 a.current().video='an-ad-video';a.state(1,40);assert.equal(a.snapshot(),before);
 a.current().video=video;
 for(const time of [NaN,Infinity,-1,undefined]){a.current().time=time;a.run('tick()');assert.equal(a.snapshot(),before);}
 a.state(1,11);assert.equal(a.run('fmt(contentTime)'),'0:11');
});

test('paused timing adjustment uses saved content time, not the interruption clock',()=>{
 const a=app();a.ready();a.state(1,9.85);a.state(2,40);a.run('adjust(.1)');
 assert.equal(a.run('fmt(contentTime)'),'0:09');assert.equal(a.element('offset').textContent,'0.1秒早');
 assert.match(a.element('cards').innerHTML,/<h2>B7<\/h2>/);assert.equal(a.element('countdown').textContent,'3.0秒');
 const adjusted=a.snapshot();a.current().time=50;a.run('tick()');assert.equal(a.snapshot(),adjusted);
});

test('seek commands do not preview an unconfirmed jump during an interruption',()=>{
 const a=app();a.ready();a.state(1,10);a.state(2,20);const before=a.snapshot();
 a.element('jump').value='18.679299363057325';a.element('go').onclick();assert.equal(a.snapshot(),before);
 a.state(1,18.7);assert.equal(a.run('fmt(contentTime)'),'0:18');
 a.element('jump').value='6.45';a.element('go').onclick();assert.equal(a.run('fmt(contentTime)'),'0:06');
});

test('song changes reset content time and ignore old player callbacks',()=>{
 const a=app();a.ready();a.state(1,100);const old=a.current();a.run("choose('one-last-kiss')");const initial=a.snapshot();
 old.time=200;old.options.events.onReady({target:old});old.options.events.onStateChange({target:old,data:1});assert.equal(a.snapshot(),initial);
 a.current().time=20;a.ready();assert.equal(a.snapshot(),initial);a.state(1,8);assert.equal(a.run('fmt(contentTime)'),'0:08');
});

test('playback errors retain the last content position instead of continuing to poll',()=>{
 const a=app();a.ready();a.state(1,10);const before=a.snapshot();a.current().options.events.onError({target:a.current(),data:100});
 a.current().time=40;a.run('tick()');assert.equal(a.snapshot(),before);assert.equal(a.element('go').disabled,true);assert.match(a.element('msg').textContent,/100/);
});

test('finger markers stay separated on every song and fingering',()=>{
 const a=app();
 const diagrams=a.run(`songs.flatMap(s=>{choose(s.id);return [...new Set(events.map(e=>e.c))].map(chord=>({song:s.id,chord,svg:diagram(chord)}));})`);
 let checked=0;
 for(const {song,chord,svg} of diagrams){
  const circles=[...svg.matchAll(/class="(?:finger-marker|open-string)" cx="([^"]+)" cy="([^"]+)" r="([^"]+)"/g)].map(m=>m.slice(1).map(Number));
  for(let i=0;i<circles.length;i++)for(let j=i+1;j<circles.length;j++){
   const [x,y,r]=circles[i],[xx,yy,rr]=circles[j];
   assert(Math.hypot(x-xx,y-yy)>r+rr+.8,`${song}: ${chord} markers ${i}/${j} touch`);checked++;
  }
 }
 assert(checked>100);
});

test('missing future chords and the end sentinel have no empty fretboards',()=>{
 const a=app();a.run(`events=[{t:0,c:'G'},{t:2,c:'C'},{t:4,c:'終了'}];last=-1;render(0);`);
 const boardCount=()=>[...a.element('cards').innerHTML.matchAll(/class="fretboard-image"/g)].length;
 assert.equal(boardCount(),2);
 a.run('render(2)');assert.equal(boardCount(),1);
 a.run('render(4)');assert.equal(boardCount(),0);assert.match(a.element('cards').innerHTML,/演奏終了/);
});

test('real blank and rest events keep the same fretboard as playable chords',()=>{
 const a=app();a.run(`events=[{t:0,c:'G'},{t:2,c:''},{t:3,c:'休み'},{t:4,c:'C'},{t:6,c:'終了'}];last=-1;render(2);`);
 const html=a.element('cards').innerHTML;
 assert.equal([...html.matchAll(/class="fretboard-image"/g)].length,3);
 assert.equal([...html.matchAll(/指板（押さえるコードなし）/g)].length,2);
});


test('initial video cue and practice start button use the first playable chord minus three seconds',()=>{
 const a=app();
 const starts=a.run(`songs.map(s=>{choose(s.id);const first=events.find(e=>fingerings()[e.c]&&/[0-9]/.test(fingerings()[e.c][0]));return {id:s.id,expected:Math.max(0,first.t-3),start:practiceStart(),jump:Number($('jump').children[0].value)};})`);
 for(const {id,expected,start,jump} of starts){
  assert.equal(start,expected,id);assert.equal(jump,expected,id);
  a.run(`choose(${JSON.stringify(id)})`);a.ready();assert.equal(a.current().cued.startSeconds,expected,id);assert.equal(a.current().state,5,'cue must not autoplay');
 }
 assert(starts.some(s=>s.start===0));assert(starts.some(s=>s.start>0));
 // Include non-playable entries; retain fractional timing and saved sync adjustment.
 a.run(`events=[{t:0,c:'待機'},{t:2,c:''},{t:4,c:'休み'},{t:10.25,c:'G'}];shift=.2`);
 assert(Math.abs(a.run('practiceStart()')-7.05)<1e-10);
 a.current().state=-1;a.ready();assert.equal(a.current().cued.startSeconds,a.run('practiceStart()'));
});

test('Odoriko rhythm uses down/down-up, follows beat durations, and keeps other songs still',()=>{
 const a=app();a.run("choose('odoriko')");
 const svg=a.run("diagram('C',true)");
 assert.equal([...svg.matchAll(/class="picked-string"/g)].length,5);
 assert(!svg.includes('data-string="6"'));assert(!a.run("diagram('C')").includes('picked-string'));
 const attacks=[];a.element('cards').querySelectorAll=()=>[1,2,3,4,5,6].map(string=>({dataset:{string:String(string)},animate:(_,timing)=>attacks.push({string,...timing})}));
 a.run(`events=[{t:0,c:'G',n:8},{t:4,c:'C',n:4},{t:6,c:'休み',n:2},{t:7,c:'G',n:2},{t:8,c:'終了'}];lastPickRun=-1;pickChord(0);pickChord(.05);pickChord(.5)`);
 assert.equal(attacks.length,6,'downstroke once, then an empty swing');
 assert.deepEqual(attacks.map(a=>a.delay),[35,28,21,14,7,0]);
 a.run('pickChord(1)');assert.equal(attacks.length,12,'downstroke on third subdivision');
 a.run('pickChord(1.5)');assert.equal(attacks.length,15,'upstroke catches only upper three strings');
 assert.deepEqual(attacks.slice(-3).map(a=>[a.string,a.delay]),[[1,0],[2,7],[3,14]]);
 a.run('pickChord(2.3)');assert.equal(attacks.length,15,'skip late seek, never catch up old strokes');
 a.run("matchMedia=()=>({matches:true});pickChord(3)");assert.equal(attacks.length,15);
 a.run("matchMedia=()=>({matches:false});pickChord(6)");assert.equal(attacks.length,15,'rest stays silent/still');
 a.run('pickChord(7)');assert.equal(attacks.length,21,'phase includes the rest');
 a.run("choose('one-last-kiss');pickChord(0)");assert.equal(attacks.length,21);
 assert(!a.run("diagram('C',true)").includes('picked-string'));
});

test('picking waits for the first chord onset and never reads a paused or foreign video clock',()=>{
 const a=app();a.run("choose('odoriko');events=[{t:6,c:'G',n:8},{t:10,c:'C',n:8},{t:14,c:'終了'}];last=-1;lastPickRun=-1");
 let attacks=0;a.element('cards').querySelectorAll=()=>[{dataset:{string:'1'},animate:()=>{attacks++;}}];
 a.ready();a.state(1,3);assert.equal(attacks,0);
 a.state(1,6);assert.equal(attacks,1);
 a.state(2,10);a.run('tick()');assert.equal(attacks,1);
 const video=a.current().video;a.current().video='ad';a.state(1,10);assert.equal(attacks,1);
 a.current().video=video;a.state(1,10);assert.equal(attacks,2);
});

test('sync adjustment updates the first practice option and an unplayed cue',()=>{
 const a=app();a.run("choose('odoriko')");a.ready();const initial=a.current().cued.startSeconds;
 a.run('adjust(1)');assert.equal(Number(a.element('jump').children[0].value),initial-1);assert.equal(a.current().cued.startSeconds,initial-1);
 a.state(1,10);a.state(2,10);a.run('adjust(1)');assert.equal(a.current().time,10,'adjusting a played video must not seek it');
 assert.equal(Number(a.element('jump').children[0].value),initial-2);
});
