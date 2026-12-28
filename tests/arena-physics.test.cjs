'use strict';
const assert=require('node:assert/strict'),K=require('../simulations.js'),TAU=2*Math.PI;
let completed=0,collisions=0,minimumGap=Infinity,territoryGames=0;
for(const config of [{count:6,threads:96,speed:.33,spread:.12},{count:8,threads:180,speed:.45,spread:.18},{count:3,threads:48,speed:.25,spread:.09}]){
 for(let i=0;i<12;i++){
  const seed='K-'+i;let s=K.create(seed,{...config,mode:'territory'}),previous=s.balls.length,deaths=0;
  while(!s.done&&s.time<86.5){K.step(s,true);const live=s.balls.filter(b=>b.alive);assert.ok(live.length<=previous);previous=live.length;deaths+=s.events.filter(e=>e.type==='eliminate'&&!s.done).length;const counts=new Array(s.balls.length).fill(0);for(const id of s.cells)counts[id]++;for(const b of s.balls){assert.equal(b.score,counts[b.id]);if(!b.alive){assert.equal(b.score,0);continue}assert.ok(Math.abs(b.x)<=1-K.BALL_R+1e-8&&Math.abs(b.y)<=1-K.BALL_R+1e-8);for(const a of live)if(a.id>b.id)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=2*K.BALL_R-.003)}}
  assert.ok(s.done);assert.equal(s.balls.filter(b=>b.alive).length,1);assert.ok(s.cells.every(id=>id===s.winner));assert.ok(s.balls.filter(b=>!b.alive).every(b=>b.eliminatedAt>0));collisions+=s.collisions;territoryGames++;
  s=K.create(seed,{...config,mode:'ring'});let previousStages=s.balls.map(b=>b.stage);
  while(!s.done&&s.time<86.5){K.step(s,true);for(const b of s.balls){assert.ok(Math.abs(b.stage-previousStages[b.id])<=1);for(const ring of s.rings){if(ring.removedAt!==null)continue;let a=Math.abs(Math.atan2(Math.sin(b.angle-ring.a-s.time*ring.omega),Math.cos(b.angle-ring.a-s.time*ring.omega)));const d=a>=ring.gap?Math.abs(b.r-ring.r):Math.sqrt(Math.max(0,b.r*b.r+ring.r*ring.r-2*b.r*ring.r*Math.cos(ring.gap-a)));minimumGap=Math.min(minimumGap,d-b.ballRadius);assert.ok(d>=b.ballRadius-1e-6,'sphere intersects solid ring '+seed)}}previousStages=s.balls.map(b=>b.stage)}
  if(s.done){assert.equal(s.balls[s.winner].stage,s.rings.length);completed++}
 }
}
assert.ok(collisions>0);assert.ok(completed>=20);
console.log({territoryGames,collisions,ringCompleted:completed,minimumGap});

