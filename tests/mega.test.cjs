'use strict';
const assert=require('node:assert/strict'),K=require('../simulations.js'),A=require('../audio.js'),M=K.registry.mega;
let maxBurst=0,validTotal=0,maxArcs=0;
for(const megaRings of [100,1000,5000,10000])for(const speed of [.16,.33,.60]){
 let valid=0;
 for(let j=0;j<20;j++){
  const c={mode:'mega',megaRings,speed,megaStyle:'solar',megaTimer:true},seed='K-'+j,a=K.evaluate(seed,c);
  assert.deepEqual(a,K.evaluate(seed,c));if(!a.valid)continue;valid++;validTotal++;
  const s=K.create(seed,c),b=s.balls[0];let last=0,burst=0,previousCut=-10;
  while(!s.done){
   K.step(s,true);assert.ok(b.stage>=last&&b.stage<=megaRings);assert.equal(b.stage,b.score);assert.equal(b.stage,s.totalCuts);assert.ok(Number.isFinite(b.r)&&b.r>=2);assert.ok(s.cameraRadius>=b.r*1.18-1e-8);assert.ok(s.trail.length<=22);
   const arcs=M.visibleIndices(s,190);assert.ok(arcs.length<=190);maxArcs=Math.max(maxArcs,arcs.length);assert.ok(arcs.every(i=>i>=b.stage&&i<megaRings));
   if(b.stage<megaRings){const next=M.ringRadius(b.stage);assert.ok(b.r<next+M.CLEAR+1e-6);if(b.r>next-M.CLEAR+1e-6)assert.ok(M.isOpen(s,b.stage,b.angle,s.time));}
   if(b.stage>last){burst=(s.time-previousCut<.101?burst:0)+(b.stage-last);maxBurst=Math.max(maxBurst,burst);previousCut=s.time}
   last=b.stage;
  }
  assert.equal(b.stage,megaRings);assert.equal(s.winner,0);assert.equal(a.cuts,megaRings);assert.equal(a.hits,s.totalHits);
  const timeline=A.eventTimeline(K,a);assert.equal(timeline.totals.cut,megaRings);assert.equal(timeline.totals.wall,a.hits);assert.equal(timeline.totals.eliminate,1);assert.equal(timeline.mode,'mega');assert.deepEqual(K.seek(seed,c,a.battleTime),K.seek(seed,c,a.battleTime));
 }
 assert.ok(valid>=5);console.log(megaRings,speed,valid+'/20 valid seeds');
}
assert.ok(maxBurst>100);assert.equal(K.options({mode:'mega',megaRings:99999}).megaRings,10000);assert.equal(K.options({mode:'mega',megaRings:2}).megaRings,100);
console.log({validTotal,maxBurst,maxArcs});
