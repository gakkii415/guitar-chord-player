const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const context={structuredClone};vm.createContext(context);
for(const file of ['catalog.js','full-songs.js','timed-scores.js','score-timing.js','picking-score.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context);
const run=code=>vm.runInContext(code,context);
run("const chosen=songs.find(s=>s.id==='odoriko');const arranged=makePickingScore(chosen,timedScores.odoriko)");

test('every chord interval and rest has an explicit full-length arrangement',()=>{
 const rows=run('arranged'),points=run('timedScores.odoriko.points');
 assert.equal(rows.length,points.length);
 assert.equal(new Set(rows.map(r=>r.beat)).size,rows.length);
 rows.forEach((r,i)=>{
  assert.equal(r.from,points[i][1]);assert.equal(r.to,i+1<points.length?points[i+1][1]:230.029);
  for(const [slot,step] of r.steps.entries()){
   assert(step.t>=r.from&&step.t<r.to);
   if(step.direction==='U')assert.equal(slot%2,1,'upstrokes fit a regular down/up hand motion');
   if(step.direction==='D')assert.equal(slot%2,0,'downstrokes fit a regular down/up hand motion');
  }
  if(r.chord==='休み')assert(!/[DU]/.test(r.pattern));else assert(r.pattern.startsWith('D'));
 });
});

test('arrangement changes with harmony, section, short changes, and the ending',()=>{
 const row=beat=>run(`arranged.find(r=>r.beat===${beat})`);
 assert.notEqual(row(0).pattern,row(8).pattern,'intro G and B7 have distinct phrases');
 assert.notEqual(row(0).pattern,row(96).pattern,'the same G changes between intro and chorus');
 assert.notEqual(row(32).pattern,row(192).pattern,'second verse grows from first verse');
 assert.equal(row(120).pattern.length,4);assert.equal(row(124).pattern,'D...','Cm gets room to ring');
 assert.equal(row(88).pattern.length,6);assert.equal(row(94).pattern,'..','short break remains silent');
 assert.equal(row(416).pattern,'........');
 assert.equal(row(580).pattern,'D...','final chord rings instead of repeating the generic groove');
 assert(run('new Set(arranged.map(r=>r.pattern)).size')>10);
});

test('each arrow pulse follows its own timestamp at every playback speed; rests never flash',()=>{
 for(const rate of [.5,.75,1,1.5,2])for(const row of run('arranged'))for(const [slot,step] of row.steps.entries()){
  context.rowUnderTest=row;context.rateUnderTest=rate;
  const at=t=>{context.timeUnderTest=t;return run('pickingPulse(rowUnderTest,timeUnderTest,rateUnderTest)');};
  assert.equal(at(step.t),step.direction==='.'?-1:slot);
  assert.equal(at(step.t+.08*rate),step.direction==='.'?-1:slot);
  assert.equal(at(step.t+.17*rate),-1,'old strokes do not fire on a late seek');
 }
 assert.equal(run('pickingPulse(arranged[0],0)'),-1);
 assert.equal(run('pickingPulse(arranged.at(-1),230.029)'),-1);
});

test('timing edits mechanically retime arrows and malformed arrangements are rejected',()=>{
 const result=run(`(()=>{const ref=structuredClone(timedScores.odoriko);ref.points[0][1]+=0.1;return makePickingScore(chosen,ref)[0]})()`);
 assert(Math.abs(result.from-6.944)<1e-9);assert.equal(result.steps[0].t,result.from);
 assert.throws(()=>run('makePickingScore(chosen,timedScores.odoriko,pickingPlans.odoriko.slice(1))'));
 assert.throws(()=>run("makePickingScore(chosen,{...timedScores.odoriko,video:'wrong'})"));
 assert.equal(run("makePickingScore(songs.find(s=>s.id==='one-last-kiss'),undefined).length"),0);
});
