const $=id=>document.getElementById(id);
const read=key=>{try{return localStorage.getItem(key)}catch{return null}};
function save(key,value){try{localStorage.setItem(key,value)}catch{}}
const colors=['','#a84439','#956014','#52679c','#774882'];
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0');
let song,events,player,ready=false,last=-1,shift=0;
function diagram(chord){
 if(!shapes[chord])return '';
 const [shape,fingers]=shapes[chord],cap=song.capo,N=Math.max(4,cap+Math.max(...[...shape].filter(v=>v!=='x').map(Number))),step=25,W=28+N*step;
 let grid='',marks='';
 for(let f=0;f<=N;f++)grid+='<path d="M'+(20+f*step)+' 10v65" stroke-width="'+(f?1:2)+'"/>';
 for(let j=0;j<6;j++){
  const y=10+j*13,k=5-j,v=shape[k],f=Number(fingers[k]);grid+='<path d="M20 '+y+'h'+(N*step)+'"/>';
  if(!f){marks+='<text x="9" y="'+y+'" font-size="13">'+(v==='x'?'×':'○')+'</text>';continue;}
  const x=20+(cap+Number(v)-.5)*step;marks+='<circle cx="'+x+'" cy="'+y+'" r="8.3" fill="'+colors[f]+'"/><text x="'+x+'" y="'+y+'" fill="white" font-size="12" font-weight="bold">'+' 人中薬小'[f]+'</text>';}
 for(let f=1;f<=N;f++)marks+='<text x="'+(20+(f-.5)*step)+'" y="88" font-size="12">'+f+'</text>';
 const bar=cap?'<path stroke="#db958a" stroke-width="5" d="M'+(20+(cap-.5)*step)+' 6v73"/>':'';
 return '<svg role="img" aria-label="'+chord+'の指板図" viewBox="0 0 '+W+' 98">'+bar+'<g fill="none" stroke="#7f7a75">'+grid+'</g>'+marks+'</svg>';
}
function card(e,label,active){return '<article class="chord '+(active?'active':'')+'"><div><small>'+label+'</small><h2>'+(e?.c||'—')+'</h2></div><div class="diagram">'+diagram(e?.c)+(e?.cue?'<div class="cue">'+e.cue+'</div>':'')+'</div></article>';}
function position(t){let lo=0,hi=events.length;while(lo+1<hi){const m=(lo+hi)>>1;if(events[m].t<=t)lo=m;else hi=m;}return lo;}
function render(raw){const t=Math.max(0,raw+shift),i=position(t),e=events[i];if(i!==last){
 let j=i+1;while(j<events.length&&events[j].c===e.c)j++;
 let k=j+1;while(k<events.length&&events[k].c===events[j].c)k++;
 $('cards').innerHTML=card(events[k],'その次',false)+card(events[j],'次',false)+card(e,'今押さえる',true);$('part').textContent=e.part;last=i;}
 $('clock').textContent=fmt(raw);const next=events[i+1];$('progress').style.width=(next?100*Math.min(1,(t-e.t)/(next.t-e.t)):100)+'%';}
function tick(){if(!ready||player.getVideoData()?.video_id!==song.video)return;render(player.getCurrentTime()||0);}
function adjust(delta){shift=Math.max(-10,Math.min(10,Math.round((shift+delta)*10)/10));save('sync:'+song.id,shift);$('offset').textContent=shift===0?'標準':Math.abs(shift).toFixed(1)+'秒'+(shift>0?'早':'遅');tick();}
function choose(id){song=songs.find(s=>s.id===id)||songs[0];events=song.events;last=-1;save('practice-song',song.id);$('song').value=song.id;
 $('artist').textContent=song.artist;$('capo').textContent='カポ'+(song.capo?' '+song.capo:'なし');document.title=song.title+'｜楽器演奏アプリ';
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
