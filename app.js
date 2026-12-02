const $=id=>document.getElementById(id);
const read=key=>{try{return localStorage.getItem(key)}catch{return null}};
function save(key,value){try{localStorage.setItem(key,value)}catch{}}
const colors=['','#ad302a','#805400','#315e96','#714682'];
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0');
let song,events,player,ready=false,last=-1,shift=0;
function diagram(chord){
 if(!shapes[chord])return '';
 const [shape,fingers]=shapes[chord];
 const frets=song.displayFrets, left=22, step=252/frets;
 const x=f=>left+(f-.5)*step;
 let grid='',marks='';
 for(let f=0;f<=frets;f++)grid+='<path d="M'+(left+f*step)+' 13v85" stroke-width="'+(f?1.3:2.5)+'"/>';
 for(let j=0;j<6;j++){
  const y=13+j*17,k=5-j,v=shape[k],f=Number(fingers[k]);
  grid+='<path d="M'+left+' '+y+'h252"/>';
  if(!f){marks+='<text x="10" y="'+y+'" font-size="16">'+(v==='x'?'×':'○')+'</text>';continue;}
  const cx=x(song.capo+Number(v));
  marks+='<circle cx="'+cx+'" cy="'+y+'" r="10.5" fill="'+colors[f]+'"/><text x="'+cx+'" y="'+y+'" fill="white" font-size="15" font-weight="bold">'+' 人中薬小'[f]+'</text>';
 }
 for(let f=1;f<=frets;f++)marks+='<text x="'+x(f)+'" y="113" font-size="15">'+f+'</text>';
 const bar=song.capo?'<path stroke="#bc806c" stroke-width="6" d="M'+x(song.capo)+' 5v101"/>':'';
 return '<svg role="img" aria-label="'+chord+'の指板図" viewBox="0 0 282 125">'+bar+'<g fill="none" stroke="#4a535c">'+grid+'</g>'+marks+'</svg>';
}
function card(e,label,active){
 const state=active?' aria-current="step"':'';
 return '<article class="chord'+(active?' active':'')+'"'+state+'><div class="name"><small>'+label+'</small><h2'+((e?.c?.length>2||!shapes[e?.c])?' class="long-name'+(e?.c?.length>5?' extended-name':'')+'"':'')+'>'+(e?.c||'—')+'</h2></div><div class="diagram">'+(diagram(e?.c)||'<div class="idle-diagram" aria-hidden="true"><svg viewBox="0 0 112 72" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 16h96M8 24h96M8 32h96M8 40h96M8 48h96M8 56h96"/></svg></div>')+'<div class="cue">'+(e?.cue||'')+'</div></div></article>';
}
function position(t){let lo=0,hi=events.length;while(lo+1<hi){const m=(lo+hi)>>1;if(events[m].t<=t)lo=m;else hi=m;}return lo;}
function render(raw){const t=Math.max(0,raw+shift),i=position(t),e=events[i];if(i!==last){
 let j=i+1;while(j<events.length&&events[j].c===e.c)j++;
 let k=j+1;while(k<events.length&&events[k].c===events[j].c)k++;
 $('cards').innerHTML=card(e,'今押さえる',true)+card(events[j],'次',false)+card(events[k],'その次',false);$('part').textContent=e.part;last=i;}
 $('clock').textContent=fmt(raw);let first=i,end=i+1;while(first>0&&events[first-1].c===e.c)first--;while(end<events.length&&events[end].c===e.c)end++;const from=events[first].t,next=events[end];$('progress').style.width=(next?100*Math.max(0,Math.min(1,(next.t-t)/(next.t-from))):0)+'%';}
function tick(){if(!ready||player.getVideoData()?.video_id!==song.video)return;render(player.getCurrentTime()||0);}
function adjust(delta){shift=Math.max(-10,Math.min(10,Math.round((shift+delta)*10)/10));save('sync:'+song.id,shift);$('offset').textContent=shift===0?'標準':Math.abs(shift).toFixed(1)+'秒'+(shift>0?'早':'遅');tick();}
function choose(id){song=songs.find(s=>s.id===id)||songs[0];events=song.events;
 song.displayFrets=Math.max(4,...events.flatMap(e=>shapes[e.c]?[...shapes[e.c][0]].filter(v=>v!=='x').map(v=>song.capo+Number(v)):[]));
last=-1;save('practice-song',song.id);$('song').value=song.id;
 $('song-title').textContent=song.title;$('artist').textContent=song.artist;$('capo').textContent='カポ'+(song.capo?' '+song.capo:'なし');document.title=song.title+'｜楽器演奏アプリ';
 $('watch').href='https://www.youtube.com/watch?v='+song.video;$('jump').replaceChildren(new Option('0:00　最初から','0'));
 let prev='';for(const e of events){if(e.part!==prev&&e.c!=='終了'&&e.c!=='待機')$('jump').add(new Option(fmt(e.t)+'　'+e.part,e.t));prev=e.part;}
 shift=Number(read('sync:'+song.id)??(song.id==='odoriko'?read('odoriko-sync'):0))||0;
 mountPlayer();
 adjust(0);render(0);$('msg').textContent='動画の再生ボタンを押してください。';}
for(const s of songs)$('song').add(new Option(s.title,s.id));$('song').onchange=()=>choose($('song').value);choose(read('practice-song'));
$('early').onclick=()=>adjust(.1);$('late').onclick=()=>adjust(-.1);
$('go').onclick=()=>{if(!ready)return;const t=Number($('jump').value);player.seekTo(t,true);player.playVideo();render(t);};
function mountPlayer(){
 const chosen=song.video;
 ready=false;$('go').disabled=true;
 if(player){player.destroy();player=null;}
 const frame=document.createElement('iframe');frame.id='player';
 frame.title=song.title+'｜YouTube';frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';frame.allowFullscreen=true;
 frame.src='https://www.youtube.com/embed/'+chosen+'?enablejsapi=1&playsinline=1&rel=0&origin='+encodeURIComponent(location.origin);
 document.querySelector('.video').replaceChildren(frame);
 if(!window.YT?.Player)return;
 player=new YT.Player(frame,{events:{
  onReady:e=>{if(song.video!==chosen||e.target!==player)return;ready=true;$('go').disabled=false;tick();},
  onStateChange:e=>{if(e.target!==player)return;if(e.data===1)$('msg').textContent='再生位置に同期中';tick();},
  onError:e=>{if(e.target===player)$('msg').textContent='YouTubeの再生エラー（'+e.data+'）。YouTubeで開くこともできます。';}
 }});
}
window.onYouTubeIframeAPIReady=mountPlayer;
const api=document.createElement('script');api.src='https://www.youtube.com/iframe_api';api.onerror=()=>{$('msg').textContent='YouTubeに接続できません。通信環境を確認して再読み込みしてください。';};document.head.append(api);setInterval(tick,100);
