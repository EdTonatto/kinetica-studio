'use strict';
const assert=require('node:assert/strict'),K=require('../simulations.js'),M=K.registry.territory;
const HZ=Math.round(1/K.DT),eps=1e-8;
let games=0,minFirst=Infinity,maxFirst=0,minGap=Infinity,minDuel=Infinity,minDuration=Infinity,maxDuration=0;
for(let count=2;count<=8;count++)for(let i=0;i<12;i++){
 const config={mode:'territory',count,threads:[24,96,180][i%3],speed:[.16,.33,.65][i%3],spread:[.04,.12,.25][i%3]},seed='K-rounds-'+i;
 const s=K.create(seed,config),deaths=[];let previous=count,warningTicks=0;
 assert.equal(M.countdown(s),null);
 while(!s.done&&s.time<K.MAX_VIDEO-K.INTRO-K.OUTRO){
  K.step(s,true);
  const live=s.balls.filter(b=>b.alive),death=previous-live.length,w=M.countdown(s);
  if(death){
   assert.equal(death,1);
   assert.equal(warningTicks,5*HZ);
   warningTicks=0;deaths.push(s.time+K.INTRO);
   assert.equal(w,null);assert.equal(s.balls.filter(b=>!b.alive&&b.score!==0).length,0);
  }else if(w){
   warningTicks++;
   assert.ok(w.seconds>=1&&w.seconds<=5);
   assert.equal(w.seconds,Math.ceil((s.eliminationTicks[s.round]-s.tick)/HZ));
   assert.ok(w.fraction>0&&w.fraction<=1);
   if(w.id!==null)assert.ok(s.balls[w.id].collapsing);
  }else assert.equal(warningTicks,0);
  for(const b of live)assert.ok(b.score>=1);
  previous=live.length;
 }
 assert.ok(s.done);assert.equal(deaths.length,count-1);assert.ok(s.cells.every(id=>id===s.winner));
 assert.ok(deaths[0]>=20-eps&&deaths[0]<=39+eps);
 for(let j=1;j<deaths.length;j++){const gap=deaths[j]-deaths[j-1];assert.ok(gap>=7-eps);minGap=Math.min(minGap,gap);}
 const duel=count===2?deaths[0]:deaths.at(-1)-deaths.at(-2);assert.ok(duel>=15-eps);minDuel=Math.min(minDuel,duel);
 const duration=deaths.at(-1)+K.OUTRO;assert.ok(duration>=30-eps&&duration<=90+eps);
 const a=K.evaluate(seed,config);assert.ok(a.valid);assert.deepEqual(a.eliminations.map(e=>e.time+K.INTRO),deaths);assert.equal(a.winner,s.winner);
 const timer=K.seek(seed,config,deaths[0]-K.INTRO-5);assert.equal(M.countdown(timer).seconds,5);
 minFirst=Math.min(minFirst,deaths[0]);maxFirst=Math.max(maxFirst,deaths[0]);minDuration=Math.min(minDuration,duration);maxDuration=Math.max(maxDuration,duration);games++;
}
console.log({games,minFirst,maxFirst,minGap,minDuel,minDuration,maxDuration});
