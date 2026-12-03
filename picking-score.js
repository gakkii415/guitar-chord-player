// Beginner accompaniment authored for each chord interval of Odoriko.
// One character = one reference-score beat (~0.382s); D/down, U/up, ./no new stroke.
// The half-time feel makes two reference beats one comfortable hand pulse.
// Repeated phrases retain a groove; harmonic turns, rests, and section energy are arranged explicitly.
// This is a practice arrangement, not a transcription of the original guitar part.
const pickingPlans = {
 odoriko: [
  // Intro: leave room for the bass; the C pickup leads into the voice.
  [0,   'D...D...', '余韻を残す'],
  [8,   'D.D....U', '軽くつなぐ'],
  [16,  'D...D.D.', 'ゆったり刻む'],
  [24,  'D..UD.DU', '歌へつなぐ'],
  // Verse 1: less dense on G/Em, a small lift on B7/C. Stop before the break.
  [32,  'D...D..U', '軽く弾む'],
  [40,  'D.DU..D.', '軽く刻む'],
  [48,  'D.D.D...', '余韻を残す'],
  [56,  'D.DU..DU', '軽く弾む'],
  [64,  'D...D..U', '軽く弾む'],
  [72,  'D.DU..D.', '軽く刻む'],
  [80,  'D...D.D.', 'ゆったり刻む'],
  [88,  'D.D...',   '休符へつなぐ'],
  [94,  '..',       '弾かずに待つ'],
  // Chorus 1: a flowing G, steadier B7, and space to hear the C -> Cm change.
  [96,  'D.DU.UDU', '弾むように'],
  [104, 'D.DUD.D.', 'しっかり刻む'],
  [112, 'D.DUD..U', '軽くつなぐ'],
  [120, 'D.DU',     '軽くつなぐ'],
  [124, 'D...',     'Cmを響かせる'],
  [128, 'D.DU.UDU', '弾むように'],
  [136, 'D.DUD.D.', 'しっかり刻む'],
  [144, 'D.DUD..U', '軽くつなぐ'],
  [152, 'D.D.',     '少し落ち着いて'],
  [156, 'D...',     'Cmを響かせる'],
  // Vocal refrain: soften the density without losing the offbeat lift.
  [160, 'D..UD..U', '軽く揺らす'],
  [168, 'D.D...DU', '軽くつなぐ'],
  [176, 'D...D.DU', '軽く弾む'],
  [184, 'D.D.',     '少し落ち着いて'],
  [188, 'D...',     '余韻を残す'],
  // Verse 2: a little more motion than verse 1, still space for the voice.
  [192, 'D.DUD...', '軽く刻む'],
  [200, 'D.DU..DU', '軽く弾む'],
  [208, 'D...D..U', '軽くつなぐ'],
  [216, 'D.DU',     '軽くつなぐ'],
  [220, 'D...',     'Cmを響かせる'],
  [224, 'D.DUD...', '軽く刻む'],
  [232, 'D.DU..DU', '軽く弾む'],
  [240, 'D...D.DU', '少し前へ'],
  [248, 'D.D.',     '少し落ち着いて'],
  [252, 'D...',     '余韻を残す'],
  // Build: the repeated G/Em intervals increase density, then one C and a full rest.
  [256, 'D.D.',     '少し前へ'],
  [260, 'D.DU',     '弾むように'],
  [264, 'D.D.D.DU', 'しっかり刻む'],
  [272, 'D.D.',     '少し前へ'],
  [276, 'D.DU',     '軽くつなぐ'],
  [280, 'D...',     '休符へつなぐ'],
  [284, '....',     '弾かずに待つ'],
  // Chorus 2: restore the groove; a second gentle stroke sustains the Cm turn.
  [288, 'D.DU.UDU', '弾むように'],
  [296, 'D.DUD.D.', 'しっかり刻む'],
  [304, 'D.DUD..U', '軽くつなぐ'],
  [312, 'D.DU',     '軽くつなぐ'],
  [316, 'D.D.',     'Cmを響かせる'],
  [320, 'D.DU.UDU', '弾むように'],
  [328, 'D.DUD.DU', 'しっかり弾む'],
  [336, 'D.DUD..U', '軽くつなぐ'],
  [344, 'D.D.',     '少し落ち着いて'],
  [348, 'D...',     '余韻を残す'],
  // Instrumental: breathe, rebuild, then leave the entire eight-beat break empty.
  [352, 'D...D.D.', 'ゆったり刻む'],
  [360, 'D.D....U', '軽くつなぐ'],
  [368, 'D...D..U', '軽く揺らす'],
  [376, 'D.D.',     '少し落ち着いて'],
  [380, 'D...',     'Cmを響かせる'],
  [384, 'D.DUD...', '少し前へ'],
  [392, 'D.DU..DU', '弾むように'],
  [400, 'D.D.D.DU', 'しっかり刻む'],
  [408, 'D.D.',     '少し落ち着いて'],
  [412, 'D...',     '休符へつなぐ'],
  [416, '........', '弾かずに待つ'],
  // Last chorus: the familiar groove opens up; Cm still gets breathing room.
  [424, 'D.DU.UDU', 'しっかり弾む'],
  [432, 'D.DUD.DU', 'しっかり刻む'],
  [440, 'D.DUD..U', '軽くつなぐ'],
  [448, 'D.DU',     '軽くつなぐ'],
  [452, 'D.D.',     'Cmを響かせる'],
  [456, 'D.DU.UDU', 'しっかり弾む'],
  [464, 'D.DUD.DU', 'しっかり刻む'],
  [472, 'D.DU.UDU', '弾むように'],
  [480, 'D.DU',     '軽くつなぐ'],
  [484, 'D...',     'Cmを響かせる'],
  // Closing refrain: maintain the lift, then thin out before the outro.
  [488, 'D.DU.UDU', '弾むように'],
  [496, 'D.DUD.D.', 'しっかり刻む'],
  [504, 'D.DUD..U', '軽くつなぐ'],
  [512, 'D.DU',     '軽くつなぐ'],
  [516, 'D.D.',     'Cmを響かせる'],
  [520, 'D.DU.UDU', '弾むように'],
  [528, 'D.DU..D.', '少し落ち着いて'],
  [536, 'D...D..U', '軽くつなぐ'],
  [544, 'D.D.',     '余韻を残す'],
  [548, 'D...',     'Cmを響かせる'],
  // Outro: progressively fewer attacks; the final Cm rings to the end.
  [552, 'D...D..U', '軽く揺らす'],
  [560, 'D.D.....', '少し落ち着いて'],
  [568, 'D...D...', '余韻を残す'],
  [576, 'D...',     '一度だけ鳴らす'],
  [580, 'D...',     '最後まで響かせる']
 ]
};

function makePickingScore(song,reference,plan=pickingPlans[song.id]){
 if(!plan)return [];
 if(!reference||reference.video!==song.video)throw new Error('Picking video mismatch');
 const entries=new Map(plan.map(([beat,pattern,feel])=>[beat,{pattern,feel}]));
 if(entries.size!==plan.length||plan.length!==reference.points.length)throw new Error('Incomplete picking arrangement');
 return reference.points.map(([beat,from,harmony],i)=>{
  const [nextBeat,to]=reference.points[i+1]||reference.end,entry=entries.get(beat),length=nextBeat-beat;
  if(!entry||entry.pattern.length!==length||!/^[DU.]+$/.test(entry.pattern)||!(to>from))throw new Error('Invalid picking interval: '+beat);
  if(harmony==='N.C.'&&/[DU]/.test(entry.pattern))throw new Error('Picking during rest: '+beat);
  const chord=harmony==='N.C.'?'休み':(reference.forms[harmony]||harmony);
  return {beat,from,to,chord,...entry,steps:[...entry.pattern].map((direction,slot)=>({direction,t:from+(to-from)*slot/length}))};
 });
}

// A short color pulse derived from the confirmed video clock; no timeout queue or catch-up.
function pickingPulse(row,t,rate=1){
 if(!row||!Number.isFinite(t)||t<row.from||t>=row.to)return -1;
 let slot=0;while(slot+1<row.steps.length&&row.steps[slot+1].t<=t)slot++;
 const step=row.steps[slot];
 const pulse=Math.min(.16*rate,.7*(row.to-row.from)/row.steps.length);
 return step.direction!=='.'&&t-step.t<pulse?slot:-1;
}
