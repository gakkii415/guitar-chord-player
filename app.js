const $=id=>document.getElementById(id);
const read=key=>{try{return localStorage.getItem(key)}catch{return null}};
function save(key,value){try{localStorage.setItem(key,value)}catch{}}
const colors=['','#ad302a','#805400','#315e96','#714682'];
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0');
let song,events,player,ready=false,last=-1,shift=0,lastRaw=null,diagramId=0;
function diagram(chord){
 const fingering=shapes[chord];
 const [shape,fingers]=fingering||['xxxxxx','000000'];
 const frets=song.displayFrets,left=22,step=252/frets,id='neck-'+(++diagramId);
 const x=f=>left+(f-.5)*step;
 // Materials stay below the exact fret/string coordinates used by the fingering data.
 const defs=`<defs>
 <linearGradient id="${id}-wood" x2="0" y2="1"><stop stop-color="#b28259"/><stop offset=".18" stop-color="#96623e"/><stop offset=".62" stop-color="#aa734b"/><stop offset="1" stop-color="#78472b"/></linearGradient>
 <linearGradient id="${id}-metal"><stop stop-color="#716d66"/><stop offset=".35" stop-color="#f4f0e6"/><stop offset=".65" stop-color="#c1bbb1"/><stop offset="1" stop-color="#68655f"/></linearGradient>
 <filter id="${id}-grain" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".009 .14" numOctaves="3" seed="7" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feColorMatrix type="matrix" values=".70 0 0 0 .05 0 .38 0 0 .03 0 0 .17 0 .02 0 0 0 0 1"/></filter>
 <clipPath id="${id}-face"><rect x="22" y="4" width="252" height="102" rx="2"/></clipPath>
 <linearGradient id="${id}-edge" x2="0" y2="1"><stop stop-color="#b58a5c"/><stop offset=".5" stop-color="#70482c"/><stop offset="1" stop-color="#4b2e1c"/></linearGradient>
 <pattern id="${id}-winding" width="1.8" height="4" patternUnits="userSpaceOnUse"><path d="m0 0 1 4" stroke="#554c40" stroke-opacity=".55" stroke-width=".45"/></pattern>
 </defs>`;
 // A warm wooden face sits above a visible lower edge; texture overlays the face
 // instead of replacing its lighting, so the neck stays legible on small screens.
 let board=`<rect x="22" y="6" width="255" height="104" rx="3" fill="url(#${id}-edge)" stroke="#60402a" stroke-width=".7"/>
 <rect x="22" y="4" width="252" height="102" rx="2" fill="url(#${id}-wood)"/>
 <g clip-path="url(#${id}-face)"><rect x="22" y="4" width="252" height="102" filter="url(#${id}-grain)" opacity=".42"/>
 <path d="M22 24C78 14 108 30 160 20S240 9 274 18M22 28C78 18 108 34 160 24S240 13 274 22M22 58C85 72 116 48 180 58S242 70 274 62M22 62C85 76 116 52 180 62S242 74 274 66M22 86C70 78 110 95 164 87S232 77 274 86" fill="none" stroke="#482712" stroke-opacity=".25" stroke-width=".9"/>
 </g><path d="M24 5H272" stroke="#e7c295" stroke-width="1.3"/><path d="M24 105H272" stroke="#d5aa79" stroke-width="1"/><path d="M275 7V107" stroke="#d0a071" stroke-opacity=".65" stroke-width="1"/>`;
 for(const f of [3,5,7,9,12])if(f<=frets){
  for(const y of f===12?[38.5,72.5]:[55.5])board+=`<circle cx="${x(f)}" cy="${y}" r="2.8" fill="#cbbbad" stroke="#9b8d80" stroke-width=".4"/>`;
 }
 for(let f=0;f<=frets;f++)board+=`<rect x="${left+f*step-1}" y="4" width="${f?2:3}" height="102" rx=".8" fill="${f?'url(#'+id+'-metal)':'#e4ddc9'}"/>`;
 let strings='',marks='';
 for(let j=0;j<6;j++){
  const y=13+j*17,k=5-j,v=shape[k],f=Number(fingers[k]),weight=[.7,1.15,1.8,2.7,3.5,4.4][j];
  strings+=`<path d="M22 ${y+.8}h252" stroke="#0b0907" stroke-opacity=".7" stroke-width="${weight+1}"/><path class="guitar-string" data-string="${j+1}" d="M22 ${y}h252" stroke="${j<3?'#e1e0da':'#c3b59b'}" stroke-width="${weight}"/>`;
  if(j>=3)strings+=`<rect x="22" y="${y-weight/2}" width="252" height="${weight}" fill="url(#${id}-winding)"/>`;
  if(!fingering)continue;
  if(!f){marks+='<text x="10" y="'+y+'" font-size="16">'+(v==='x'?'×':'○')+'</text>';continue;}
  const cx=x(song.capo+Number(v));
  marks+='<circle cx="'+cx+'" cy="'+y+'" r="10.5" fill="'+colors[f]+'" stroke="white" stroke-width="1"/><text x="'+cx+'" y="'+y+'" fill="white" font-size="15" font-weight="bold">'+' 人中薬小'[f]+'</text>';
 }
 for(let f=1;f<=frets;f++)marks+='<text x="'+x(f)+'" y="120" font-size="15">'+f+'</text>';
 const bar=song.capo?`<rect x="${x(song.capo)-3}" y="2" width="6" height="106" rx="2" fill="url(#${id}-metal)" stroke="#403c37" stroke-width=".7"/>`:'';
 return '<svg role="img" aria-label="'+(fingering?chord+'の指板図':'指板（押さえるコードなし）')+'" viewBox="0 0 282 130">'+defs+board+strings+bar+marks+'</svg>';
}
function card(e,label,active){
 const state=active?' aria-current="step"':'';
 return '<article class="chord'+(active?' active':'')+'"'+state+'><div class="name"><small>'+label+'</small><h2'+((e?.c?.length>2||!shapes[e?.c])?' class="long-name'+(e?.c?.length>5?' extended-name':'')+'"':'')+'>'+(e?.c||'—')+'</h2></div><div class="diagram">'+diagram(e?.c)+'<div class="cue">'+(e?.cue?(shapes[e.c]?'<span class="cue-label">歌い出し</span>':'')+e.cue.replace(/(\d+拍)/g,'<span class="beat-cue">$1</span>'):'')+'</div></div></article>';
}
function position(t){let lo=0,hi=events.length;while(lo+1<hi){const m=(lo+hi)>>1;if(events[m].t<=t)lo=m;else hi=m;}return lo;}
function clearCardMotion(){
 const cards=$('cards');
 for(const animation of cards.getAnimations({subtree:true}))animation.cancel();
 cards.querySelector('.chord-exit')?.remove();
}
function render(raw,animate=false){
 const motionAllowed=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(!motionAllowed)clearCardMotion();
 const t=Math.max(0,raw+shift),i=position(t),e=events[i];
 if(i!==last){
  clearCardMotion();
  let j=i+1;while(j<events.length&&events[j].c===e.c)j++;
  let k=j+1;while(k<events.length&&events[k].c===events[j].c)k++;
  let previousNext=last+1;
  if(last>=0)while(previousNext<events.length&&events[previousNext].c===events[last].c)previousNext++;
  const advance=motionAllowed&&last>=0&&i===previousNext&&lastRaw!==null&&raw>=lastRaw&&raw-lastRaw<=.35;
  const oldNext=advance?$('cards').children[1]:null;
  const oldNextTop=oldNext?.getBoundingClientRect().top;
  const oldNextSurface=oldNext?getComputedStyle(oldNext).backgroundColor:null;
  const outgoing=advance?$('cards').firstElementChild:null;
  const outgoingWidth=outgoing?.getBoundingClientRect().width;
  // Commit the new chord immediately. Motion never queues or delays playback/rendering.
  $('cards').innerHTML=card(e,'今押さえる',true)+card(events[j],'次',false)+card(events[k],'その次',false);
  $('part').textContent=e.part;last=i;
  if(advance&&oldNextTop!=null){
   const rows=[...$('cards').children],distance=oldNextTop-rows[0].getBoundingClientRect().top;
   const timing={duration:120,easing:'ease-in-out'};
   // Move the complete cards (surface, label, chord and neck) as a single queue.
   // Keep the departing card only as an inaccessible visual until it exits.
   outgoing.classList.add('chord-exit');outgoing.removeAttribute('aria-current');
   outgoing.setAttribute('aria-hidden','true');outgoing.style.width=outgoingWidth+'px';
   $('cards').append(outgoing);
   const departure=outgoing.animate([{transform:'translateY(0)'},{transform:`translateY(${-distance}px)`}],timing);
   departure.onfinish=()=>outgoing.remove();
   rows.forEach((row,index)=>{
    const start={transform:`translateY(${distance}px)`},end={transform:'translateY(0)'};
    if(index===0){start.backgroundColor=oldNextSurface;end.backgroundColor=getComputedStyle(row).backgroundColor;}
    row.animate([start,end],timing);
   });
  }
 }
 lastRaw=raw;$('clock').textContent=fmt(raw);
 let first=i,end=i+1;while(first>0&&events[first-1].c===e.c)first--;while(end<events.length&&events[end].c===e.c)end++;
 const from=events[first].t,next=events[end],remaining=next?Math.max(0,next.t-t):0;
 const percent=next?100*Math.max(0,Math.min(1,remaining/(next.t-from))):0;
 $('progress').style.width=percent+'%';
 $('countdown').textContent=next?remaining.toFixed(1)+'秒':'—';
 $('count-track').setAttribute('aria-valuenow',Math.round(percent));
 $('count-track').setAttribute('aria-valuetext',next?'切り替えまで'+remaining.toFixed(1)+'秒':'次のコードはありません');
}
function tick(animate=true){if(!ready||player.getVideoData()?.video_id!==song.video)return;render(player.getCurrentTime()||0,animate);}
function adjust(delta){shift=Math.max(-10,Math.min(10,Math.round((shift+delta)*10)/10));save('sync:'+song.id,shift);$('offset').textContent=shift===0?'標準':Math.abs(shift).toFixed(1)+'秒'+(shift>0?'早':'遅');tick(false);}
function choose(id){song=songs.find(s=>s.id===id)||songs[0];events=song.events;
 song.displayFrets=Math.max(4,...events.flatMap(e=>shapes[e.c]?[...shapes[e.c][0]].filter(v=>v!=='x').map(v=>song.capo+Number(v)):[]));
last=-1;lastRaw=null;save('practice-song',song.id);$('song').value=song.id;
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
  onReady:e=>{if(song.video!==chosen||e.target!==player)return;ready=true;$('go').disabled=false;tick(false);},
  onStateChange:e=>{if(e.target!==player)return;if(e.data===1)$('msg').textContent='再生位置に同期中';tick(false);},
  onError:e=>{if(e.target===player)$('msg').textContent='YouTubeの再生エラー（'+e.data+'）。YouTubeで開くこともできます。';}
 }});
}
window.onYouTubeIframeAPIReady=mountPlayer;
const api=document.createElement('script');api.src='https://www.youtube.com/iframe_api';api.onerror=()=>{$('msg').textContent='YouTubeに接続できません。通信環境を確認して再読み込みしてください。';};document.head.append(api);setInterval(tick,100);
