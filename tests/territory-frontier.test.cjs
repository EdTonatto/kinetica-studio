'use strict';
const assert=require('node:assert/strict'),K=require('../simulations'),M=K.registry.territory,A=require('../audio');
let valid=0;
for(const count of [2,4,6,8])for(let i=0;i<4;i++){
 const seed='K-'+i,config={mode:'territory',count,frontier:{min:60,max:90}};
 const a=K.evaluate(seed,config);if(!a.valid)continue;valid++;
 const s=K.create(seed,a.config);assert.equal(s.eliminationTicks.length,0);
 while(!s.done){
  K.step(s,true);assert.equal(M.countdown(s),null);
  const scores=new Array(count).fill(0);for(const id of s.cells)scores[id]++;
  for(const b of s.balls){assert.equal(b.score,scores[b.id]);if(!b.alive)continue;
   assert.ok(Math.abs(b.x)<=1-K.BALL_R+1e-9&&Math.abs(b.y)<=1-K.BALL_R+1e-9);
   assert.equal(M.overlaps(s,b).length,0,'live ball overlaps hostile cell');
  }
  assert.ok(s.time<=90);
 }
 assert.equal(s.winner,a.winner);assert.equal(s.totalCuts,a.cuts);assert.equal(s.time,a.battleTime);
 assert.ok(a.duration>=60&&a.duration<=90);assert.ok(s.totalCuts>0&&s.totalHits>0);
 assert.deepEqual(K.evaluate(seed,a.config),a);
 assert.equal(A.eventTimeline(K,a).totals.cut,a.cuts);
 assert.equal(K.seek(seed,a.config,a.battleTime).winner,a.winner);
}
assert.ok(valid>=12,'calibration yield '+valid);
const classic=K.create('K-0',{mode:'territory'});assert.ok(classic.eliminationTicks.length);
const invalid=K.evaluate('K-0',{mode:'territory',count:8,frontier:{min:30,max:45,adaptive:false,sudden:false,pace:.18}});
assert.equal(invalid.valid,false);
console.log({valid});
