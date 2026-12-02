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
 }
 const element=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
 const context={document:{getElementById:element,createElement:()=>new Element(),querySelector:element,querySelectorAll:()=>[],head:new Element()},
  localStorage:{getItem:()=>null,setItem(){}},Option:function(text,value){return{text,value}},location:{origin:'https://example.test'},
  matchMedia:()=>({matches:false}),setInterval(){},URL};
 context.window=context;
 context.YT={Player:function(frame,options){
  this.video=new URL(frame.src).pathname.split('/').pop();this.time=0;this.state=-1;
  this.options=options;this.getPlayerState=()=>this.state;this.getVideoData=()=>({video_id:this.video});this.getCurrentTime=()=>this.time;
  this.seekTo=time=>{if(this.state===1)this.time=time;};
  this.playVideo=()=>this.options.events.onStateChange({target:this,data:this.state});
  this.destroy=()=>{};players.push(this);
 }};
 vm.createContext(context);
 for(const file of ['catalog.js','full-songs.js','guitar-audio.js','app.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
 const run=code=>vm.runInContext(code,context);
 const current=()=>players.at(-1);
 const ready=()=>current().options.events.onReady({target:current()});
 const state=(value,time=current().time)=>{const p=current();p.state=value;p.time=time;p.options.events.onStateChange({target:p,data:value});};
 const snapshot=()=>JSON.stringify(['cards','clock','part','countdown','progress'].map(id=>{const e=element(id);return[e.innerHTML,e.textContent,e.style.width]}));
 return{run,current,ready,state,snapshot,element};
}

test('onReady and non-playing callbacks/polls never consume the exposed clock',()=>{
 const a=app(),initial=a.snapshot();a.current().time=18;a.ready();assert.equal(a.snapshot(),initial);
 for(const state of [-1,5,2,3,0])for(const time of [7,15,29]){
  a.state(state,time);a.run('tick()');assert.equal(a.snapshot(),initial,`state ${state}, time ${time}`);
 }
});

test('content pauses through an interruption and resumes at the content position',()=>{
 const a=app();a.ready();a.state(1,6.6);assert.equal(a.element('clock').textContent,'0:06');
 const before=a.snapshot();for(const state of [3,-1,5,2])for(const time of [0,10,25]){
  a.state(state,time);a.run('tick()');assert.equal(a.snapshot(),before);
 }
 a.state(1,6.7);assert.equal(a.element('clock').textContent,'0:06');assert.equal(a.element('countdown').textContent,'2.8秒');
 assert.match(a.element('cards').innerHTML,/<h2>G<\/h2>/);
 a.state(1,10);assert.equal(a.element('clock').textContent,'0:10');assert.match(a.element('cards').innerHTML,/<h2>B<\/h2>/);
});

test('another video and invalid clocks freeze the last content position',()=>{
 const a=app();a.ready();a.state(1,10);const before=a.snapshot(),video=a.current().video;
 a.current().video='an-ad-video';a.state(1,40);assert.equal(a.snapshot(),before);
 a.current().video=video;
 for(const time of [NaN,Infinity,-1,undefined]){a.current().time=time;a.run('tick()');assert.equal(a.snapshot(),before);}
 a.state(1,11);assert.equal(a.element('clock').textContent,'0:11');
});

test('paused timing adjustment uses saved content time, not the interruption clock',()=>{
 const a=app();a.ready();a.state(1,9.48);a.state(2,40);a.run('adjust(.1)');
 assert.equal(a.element('clock').textContent,'0:09');assert.equal(a.element('offset').textContent,'0.1秒早');
 assert.match(a.element('cards').innerHTML,/<h2>B<\/h2>/);assert.equal(a.element('countdown').textContent,'3.0秒');
 const adjusted=a.snapshot();a.current().time=50;a.run('tick()');assert.equal(a.snapshot(),adjusted);
});

test('seek commands do not preview an unconfirmed jump during an interruption',()=>{
 const a=app();a.ready();a.state(1,10);a.state(2,20);const before=a.snapshot();
 a.element('jump').value='18.679299363057325';a.element('go').onclick();assert.equal(a.snapshot(),before);
 a.state(1,18.7);assert.equal(a.element('clock').textContent,'0:18');
 a.element('jump').value='6.45';a.element('go').onclick();assert.equal(a.element('clock').textContent,'0:06');
});

test('song changes reset content time and ignore old player callbacks',()=>{
 const a=app();a.ready();a.state(1,100);const old=a.current();a.run("choose('one-last-kiss')");const initial=a.snapshot();
 old.time=200;old.options.events.onReady({target:old});old.options.events.onStateChange({target:old,data:1});assert.equal(a.snapshot(),initial);
 a.current().time=20;a.ready();assert.equal(a.snapshot(),initial);a.state(1,8);assert.equal(a.element('clock').textContent,'0:08');
});

test('playback errors retain the last content position instead of continuing to poll',()=>{
 const a=app();a.ready();a.state(1,10);const before=a.snapshot();a.current().options.events.onError({target:a.current(),data:100});
 a.current().time=40;a.run('tick()');assert.equal(a.snapshot(),before);assert.equal(a.element('go').disabled,true);assert.match(a.element('msg').textContent,/100/);
});
