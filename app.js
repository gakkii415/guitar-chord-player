function fingerings(){return song?.shapes || shapes;}
const $=id=>document.getElementById(id);
const read=key=>{try{return localStorage.getItem(key)}catch{return null}};
function save(key,value){try{localStorage.setItem(key,value)}catch{}}
const fingerColor='#0066cc';
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0');
let song,events,player,ready=false,last=-1,shift=0,lastRaw=null,diagramId=0;
let contentTime=0,syncing=false;
const guitar=new GuitarAudio();
let requestedRate=1,soundRequest=0;
// Pixel coordinates measured on the original brown fretboard photograph.
// Crop around the capo, then scale both axes equally to preserve the real neck.
const neckPhoto={width:2172,height:724,left:8,top:134,heightCrop:466,
 frets:[66,333,592,834,1063,1280,1496,1694,1887,2065],
 strings:[182,251,322,399,473,548]};
function diagram(chord,showCountdown=false){
 const fingering=fingerings()[chord],frets=song.displayFrets,id='neck-'+(++diagramId);
 const [shape,fingers]=fingering||['xxxxxx','000000'];
 const first=song.displayStart;
 const cropLeft=first===1?neckPhoto.left:neckPhoto.frets[first-1]-8;
 const cropWidth=neckPhoto.frets[frets]+9-cropLeft;
 const scale=252/cropWidth,boardHeight=neckPhoto.heightCrop*scale;
 const stringGap=Math.min(...neckPhoto.strings.slice(1).map((value,index)=>value-neckPhoto.strings[index]))*scale;
 const fingerRadius=Math.min(7,stringGap*.44),fingerText=fingerRadius*1.5;
 const x=f=>22+((neckPhoto.frets[f-1]+neckPhoto.frets[f])/2-cropLeft)*scale;
 const y=j=>4+(neckPhoto.strings[j]-neckPhoto.top)*scale;
 let marks='';
 for(let j=0;j<6;j++){
  if(!fingering)continue;
  const k=5-j,v=shape[k],finger=Number(fingers[k]);
  if(!finger){
   marks+=v==='x'?'<text x="10" y="'+y(j)+'" font-size="'+Math.min(13,stringGap*.85)+'">×</text>':'<circle class="open-string" cx="10" cy="'+y(j)+'" r="'+fingerRadius+'" fill="none" stroke="currentColor" stroke-width=".8"/>';
   continue;
  }
  const cx=x(song.capo+Number(v));
  marks+='<circle class="finger-marker" cx="'+cx+'" cy="'+y(j)+'" r="'+fingerRadius+'" fill="'+fingerColor+'" stroke="white" stroke-width=".8"/><text x="'+cx+'" y="'+y(j)+'" fill="white" font-size="'+fingerText+'" font-weight="bold">'+' 人中薬小'[finger]+'</text>';
 }
 for(let f=first;f<=frets;f++)marks+='<text x="'+x(f)+'" y="'+(boardHeight+18)+'" font-size="15">'+f+'</text>';
 const bar=song.capo?`<defs><linearGradient id="${id}-capo"><stop stop-color="#242629"/><stop offset=".35" stop-color="#777c80"/><stop offset=".7" stop-color="#33373a"/><stop offset="1" stop-color="#181a1c"/></linearGradient></defs><rect x="${x(song.capo)-3}" y="2" width="6" height="${boardHeight+4}" rx="2" fill="url(#${id}-capo)" stroke="#bfc4c8" stroke-width=".5"/>`:'';
 const board=`<svg class="fretboard-image" x="22" y="4" width="252" height="${boardHeight}" viewBox="${cropLeft} ${neckPhoto.top} ${cropWidth} ${neckPhoto.heightCrop}" aria-hidden="true"><image href="assets/guitar-fretboard.png?v=12" width="${neckPhoto.width}" height="${neckPhoto.height}"/></svg>`;
 const countdownBar=showCountdown?'<g class="next-countdown" aria-hidden="true"><rect x="22" y="'+(boardHeight+32)+'" width="252" height="4" rx="2"/><rect id="next-change-fill" x="22" y="'+(boardHeight+32)+'" width="0" height="4" rx="2"/><rect id="next-length-fill" x="22" y="'+(boardHeight+32)+'" width="0" height="4" rx="2"/><rect id="next-change-divider" x="22" y="'+(boardHeight+31)+'" width="1" height="6"/><text class="bar-label current-label" x="22" y="'+(boardHeight+44)+'">今の残り</text><text class="bar-label next-label" x="274" y="'+(boardHeight+44)+'">次の長さ</text></g>':'';
 return '<svg role="img"'+(showCountdown?' id="next-chord-diagram"':'')+' aria-label="'+(fingering?chord+'の指板図':'指板（押さえるコードなし）')+'（'+first+'〜'+frets+'フレット）" viewBox="0 0 282 '+(boardHeight+52)+'">'+board+bar+marks+countdownBar+'</svg>';
}
function card(index,label,active,showCountdown=false){
 const e=events[index];
 if(!e||(!active&&e.c==='終了'))return '';
 if(e.c==='終了')return '<article class="chord active chord-ended" aria-current="step"><div class="name"><h2 class="long-name">演奏終了</h2></div></article>';
 const state=active?' aria-current="step"':'';
 return '<article class="chord'+(active?' active':'')+'"'+state+'><div class="name"><small>'+label+'</small><h2'+((e?.c?.length>2||!fingerings()[e?.c])?' class="long-name'+(e?.c?.length>5?' extended-name':'')+'"':'')+'>'+(e?.c||'—')+'</h2></div><div class="diagram">'+diagram(e?.c,showCountdown)+'<div class="cue">'+(e?.cue?(fingerings()[e.c]?'<span class="cue-label">歌い出し</span>':'')+e.cue.replace(/(\d+拍)/g,'<span class="beat-cue">$1</span>'):'')+'</div></div></article>';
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
  $('cards').innerHTML=card(i,'現在のコード',true)+card(j,'次',false,true)+card(k,'その次',false);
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
 // One fixed time scale for this pair: current remainder + the full next run.
 // Elapsed space grows on the left; the blue/gray boundary never drifts.
 const nextFill=$('next-change-fill');
 if(nextFill&&next&&next.c!=='終了'){
  let nextEnd=end+1;while(nextEnd<events.length&&events[nextEnd].c===next.c)nextEnd++;
  const currentLength=next.t-from,nextLength=Math.max(0,(events[nextEnd]?.t??next.t)-next.t);
  const scale=252/(currentLength+nextLength),boundary=22+currentLength*scale;
  const currentWidth=Math.min(currentLength,remaining)*scale;
  nextFill.setAttribute('x',boundary-currentWidth);nextFill.setAttribute('width',currentWidth);
  $('next-length-fill').setAttribute('x',boundary);$('next-length-fill').setAttribute('width',nextLength*scale);
  $('next-change-divider').setAttribute('x',boundary-.5);
  $('next-chord-diagram').setAttribute('aria-label',next.c+'の指板図（'+song.displayStart+'〜'+song.displayFrets+'フレット）。原速で現在の残り'+remaining.toFixed(1)+'秒、次のコードの長さ'+nextLength.toFixed(1)+'秒');
 }
 $('countdown').textContent=next?remaining.toFixed(1)+'秒':'—';
 $('count-track').setAttribute('aria-valuenow',Math.round(percent));
 $('count-track').setAttribute('aria-valuetext',next?'切り替えまで'+remaining.toFixed(1)+'秒':'次のコードはありません');
}
function holdSync(){
 guitar.stop();
 if(syncing){clearCardMotion();lastRaw=null;}
 syncing=false;
}
function playbackMessage(message){if($('msg').textContent!==message)$('msg').textContent=message;}
function tick(animate=true){
 if(!ready||!player)return;
 const state=player.getPlayerState(),sameVideo=player.getVideoData()?.video_id===song.video;
 // A loaded video's ID can remain unchanged while an ad clock is exposed.
 // Never consume that clock unless the selected video reports PLAYING.
 if(state!==1||!sameVideo){
  holdSync();
  playbackMessage(!sameVideo?'本編の再生を待っています。':state===2?'一時停止中':state===0?'再生が終了しました。':state===3?'本編の再開を待っています。':'本編の再生を待っています。');
  return;
 }
 const raw=player.getCurrentTime();
 if(!Number.isFinite(raw)||raw<0){holdSync();return;}
 const motion=animate&&syncing;
 contentTime=raw;syncing=true;
 render(raw,motion);playbackMessage('再生位置に同期中');
 const rate=player.getPlaybackRate?.()||1;
 guitar.sync(raw+shift,rate);
}
function adjust(delta){shift=Math.max(-10,Math.min(10,Math.round((shift+delta)*10)/10));save('sync:'+song.id,shift);$('offset').textContent=shift===0?'標準':Math.abs(shift).toFixed(1)+'秒'+(shift>0?'早':'遅');guitar.stop();render(contentTime);}
function choose(id){song=songs.find(s=>s.id===id)||songs[0];events=song.events;
 const evidence=$('score-evidence'),ref=timedScores[song.id];
 if(ref){const link=document.createElement('a');link.href=ref.source;link.target='_blank';link.rel='noopener';link.textContent='同じ動画の同期譜';evidence.replaceChildren(link);}
 else evidence.textContent='従来の譜面データ';
 song.displayFrets=Math.max(5,...events.flatMap(e=>fingerings()[e.c]?[...fingerings()[e.c][0]].filter(v=>v!=='x').map(v=>song.capo+Number(v)):[]));
 song.displayStart=song.capo?Math.max(1,Math.min(song.capo,song.displayFrets-4)):1;
last=-1;lastRaw=null;contentTime=0;syncing=false;save('practice-song',song.id);$('song').value=song.id;
 guitar.setSong(events,fingerings(),song.capo);
 $('song-title').textContent=song.title;$('artist').textContent=song.artist;$('capo').textContent='カポ'+(song.capo?' '+song.capo:'なし');document.title=song.title+'｜楽器演奏アプリ';
 $('watch').href='https://www.youtube.com/watch?v='+song.video;$('jump').replaceChildren(new Option('0:00　最初から','0'));
 let prev='';for(const e of events){if(e.part!==prev&&e.c!=='終了'&&e.c!=='待機')$('jump').add(new Option(fmt(e.t)+'　'+e.part,e.t));prev=e.part;}
 shift=Number(read('sync:'+song.id)??(song.id==='odoriko'?read('odoriko-sync'):0))||0;
 mountPlayer();
 adjust(0);render(0);$('msg').textContent='動画の再生ボタンを押してください。';}
for(const s of songs)$('song').add(new Option(s.title,s.id));$('song').onchange=()=>choose($('song').value);choose(read('practice-song'));
$('early').onclick=()=>adjust(.1);$('late').onclick=()=>adjust(-.1);
$('go').onclick=()=>{if(!ready)return;guitar.stop();const t=Number($('jump').value);player.seekTo(t,true);player.playVideo();tick(false);};
function refreshRates(){
 const rates=ready?(player.getAvailablePlaybackRates?.()||[]):[];
 const actual=ready?(player.getPlaybackRate?.()||1):1;
 document.querySelectorAll('[data-rate]').forEach(button=>{
  const rate=Number(button.dataset.rate);
  button.disabled=!ready||(rates.length>0&&!rates.includes(rate));
  button.setAttribute('aria-pressed',String(rate===actual));
 });
}
document.querySelectorAll('[data-rate]').forEach(button=>button.onclick=()=>{
 if(!ready)return;
 requestedRate=Number(button.dataset.rate);guitar.stop();player.setPlaybackRate(requestedRate);refreshRates();
});
function soundControls(message){
 $('guitar-toggle').setAttribute('aria-checked',String(guitar.enabled));
 $('guitar-toggle').textContent=guitar.enabled?'オン':'オフ';
 $('guitar-volume').disabled=!guitar.enabled;
 $('guitar-status').textContent=message;
}
$('guitar-toggle').onclick=async()=>{
 const request=++soundRequest;
 if(guitar.enabled){guitar.disable();soundControls('コードが変わるときに、電子音で一度鳴らします。');return;}
 // Resume audio directly in this user gesture (including iOS).
 const enabling=guitar.enable();soundControls('ガイド音を準備しています…');
 try{
  const enabled=await enabling;if(request!==soundRequest)return;
  if(enabled){soundControls('コードが変わるときに、電子音で一度鳴らします。');tick(false);}
 }catch{if(request===soundRequest)soundControls('音を準備できませんでした。もう一度オンにしてください。');}
};
$('guitar-volume').oninput=()=>{
 const value=Number($('guitar-volume').value);guitar.setVolume(value/100);$('guitar-volume-value').textContent=value+'%';
};
function mountPlayer(){
 const chosen=song.video;
 ready=false;holdSync();$('go').disabled=true;refreshRates();
 if(player){player.destroy();player=null;}
 const frame=document.createElement('iframe');frame.id='player';
 frame.title=song.title+'｜YouTube';frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';frame.allowFullscreen=true;
 frame.src='https://www.youtube.com/embed/'+chosen+'?enablejsapi=1&playsinline=1&rel=0&origin='+encodeURIComponent(location.origin);
 document.querySelector('.video').replaceChildren(frame);
 if(!window.YT?.Player)return;
 player=new YT.Player(frame,{events:{
  onReady:e=>{if(song.video!==chosen||e.target!==player)return;ready=true;$('go').disabled=false;player.setPlaybackRate?.(requestedRate);refreshRates();tick(false);},
  onStateChange:e=>{if(e.target!==player)return;refreshRates();tick(false);},
  onPlaybackRateChange:e=>{if(e.target!==player)return;requestedRate=e.data;guitar.stop();refreshRates();tick(false);},
  onError:e=>{if(e.target!==player)return;ready=false;holdSync();$('go').disabled=true;refreshRates();$('msg').textContent='YouTubeの再生エラー（'+e.data+'）。YouTubeで開くこともできます。';}
 }});
}
window.onYouTubeIframeAPIReady=mountPlayer;
const api=document.createElement('script');api.src='https://www.youtube.com/iframe_api';api.onerror=()=>{$('msg').textContent='YouTubeに接続できません。通信環境を確認して再読み込みしてください。';};document.head.append(api);setInterval(tick,100);
