'use strict';
const assert=require('node:assert/strict'),K=require('../simulations.js'),A=require('../audio.js');
let completed=0,removals=0,collisions=0,hits=0;
for(let seed=0;seed<20;seed++){
 const config={mode:'ring',count:6,threads:96,speed:.33,spread:.12},result=K.evaluate('K-'+seed,config);
 assert.deepEqual(result,K.evaluate('K-'+seed,config));const s=K.create(result.seed,config);let oldRemoved=0,oldCamera=s.cameraRadius;
 while(!s.done&&s.time<86.5){
  K.step(s,true);
  assert.ok(s.cameraRadius>=oldCamera-1e-9);oldCamera=s.cameraRadius;
  for(const b of s.balls){assert.ok(Number.isFinite(b.x)&&Number.isFinite(b.y));assert.ok(Math.hypot(b.x,b.y)+b.ballRadius<=s.cameraRadius+1e-7);assert.ok(b.stage>=s.removedCount);}
  assert.ok(s.removedCount>=oldRemoved);
  for(let i=oldRemoved;i<s.removedCount;i++){const r=s.rings[i];assert.ok(s.balls.every(b=>b.stage>i&&Math.hypot(b.x,b.y)>=r.r+b.ballRadius+.004-1e-6));assert.ok(Number.isFinite(r.removedAt));removals++}
  oldRemoved=s.removedCount;
 }
 collisions+=s.ballCollisions;hits+=s.totalHits;if(s.done){completed++;assert.equal(s.balls[s.winner].stage,s.rings.length);const timeline=A.eventTimeline(K,result);assert.equal(timeline.totals.wall,s.totalHits);assert.equal(timeline.totals.cut,s.totalCuts);assert.equal(timeline.totals.eliminate,1);}
}
assert.ok(completed>=10);assert.ok(removals>0);assert.ok(collisions>0);assert.ok(hits>0);
// Equal-mass head-on collision in unobstructed space conserves momentum and energy.
const s=K.create('collision',{mode:'ring',count:2}),[a,b]=s.balls;Object.assign(a,{x:-.043,y:0,vx:.8,vy:0});Object.assign(b,{x:.043,y:0,vx:-.4,vy:0});const momentum=a.vx+b.vx,energy=a.vx**2+b.vx**2;K.step(s,true);assert.ok(s.ballCollisions>0);assert.ok(Math.abs(a.vx+b.vx-momentum)<1e-9);assert.ok(Math.abs(a.vx**2+b.vx**2-energy)<1e-9);assert.ok(a.vx<0&&b.vx>0);
console.log({completed,removals,collisions,hits});
