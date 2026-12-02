const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({});
for (const file of ['catalog.js','full-songs.js','timed-scores.js','score-timing.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context);
}
const {songs, timedScores, shapes} = vm.runInContext('({songs,timedScores,shapes})',context);
const legacy = new Set('tadakiminihare one-last-kiss shanghai-honey moves-like-jagger payphone the-middle tie-me-down happy-now yoru-odoriko hadaka-live seven-explicit buriki k-bump'.split(' '));
function pitch(name) {
  const note = {C:0,D:2,E:4,F:5,G:7,A:9,B:11}[name[0]];
  return (note + ({'#':1,'♭':-1,b:-1}[name[1]] || 0) + 12) % 12;
}
test('new scores identify the recording and carry chord/time pairs',()=>{
  assert.equal(new Set(songs.map(s=>s.id)).size,songs.length);
  for(const s of songs){
    const ref=timedScores[s.id];
    if(!ref){assert.ok(legacy.has(s.id),'Missing reference for '+s.id);continue;}
    assert.equal(ref.video,s.video);
    assert.ok(new URL(ref.source).protocol==='https:');
    const played=s.events.filter(e=>e.c!=='待機' && e.c!=='終了');
    assert.equal(played.length,ref.points.length);
    for(const [i,[beat,sec,harmony]] of ref.points.entries()){
      const e=played[i];
      assert.equal(e.t,sec);
      if(harmony==='N.C.'){assert.equal(e.c,'休み');continue;}
      const form=(s.shapes||shapes)[e.c][0];
      const notes=[...form].flatMap((f,j)=>f==='x'?[]:[([4,9,2,7,11,4][j]+s.capo+Number(f))%12]);
      const quality=harmony.split('/')[0].replace(/^[A-G][#♭b]?/,'');
      const intervals={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],dim:[0,3,6],add9:[0,2,4,7]}[quality];
      assert.ok(intervals,'Unreviewed chord quality: '+quality);
      const expected=new Set(intervals.map(v=>(v+pitch(harmony))%12));
      assert.deepEqual(new Set(notes),expected,s.id+' chord at beat '+beat);
      if(harmony.includes('/'))assert.equal(notes[0],pitch(harmony.split('/')[1]));
    }
  }
});
test('video mismatch is rejected, and a local timing correction does not shift its neighbors',()=>{
 const s=songs[0],ref=structuredClone(timedScores[s.id]);
 assert.throws(()=>context.eventsFromReference(s,{...ref,video:'other'}),/Video mismatch/);
 ref.points[1][1]+=0.1;
 const updated=context.eventsFromReference(s,ref);
 assert.equal(updated[1].t,s.events[1].t);
 assert.equal(updated[2].t,s.events[2].t+0.1);
 assert.equal(updated[3].t,s.events[3].t);
});
