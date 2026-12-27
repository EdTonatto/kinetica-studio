'use strict';
const assert=require('node:assert/strict'),K=require('../simulations.js'),A=require('../audio.js'),M=require('../music.js'),mode=K.registry.tiles;
let games=0,collisions=0,lo=Infinity,hi=0;
for(let count=2;count<=8;count++)for(let i=0;i<12;i++){
 const seed='T-'+i,config={mode:'tiles',count,threads:[24,96,180][i%3],speed:[.16,.33,.65][i%3],spread:[.04,.12,.25][i%3]};
 const result=K.evaluate(seed,config);assert.ok(result.valid);assert.deepEqual(result,K.evaluate(seed,config));
 const s=K.create(seed,config),prev=new Array(s.tiles.length).fill(0);let alive=count;
 assert.ok(s.tiles.every(t=>t.crackedAt===-1&&t.brokenAt===-1));
 while(!s.done&&s.time<87){
  K.step(s,true);const live=s.balls.filter(b=>b.alive);
  assert.ok(live.length<=alive);alive=live.length;
  for(const b of s.balls){
   assert.ok(Math.hypot(b.x,b.y)<=1-K.BALL_R+1e-7);
   if(!b.alive)assert.ok(b.unsupported>=.18);
   // Every point in the playable circle has an actual hex cell.
   assert.ok(mode.tileAt(s,b.x,b.y));
  }
  for(let j=0;j<s.tiles.length;j++){const t=s.tiles[j];assert.ok(t.damage>=prev[j]&&t.damage<=1);prev[j]=t.damage;
   if(t.brokenAt>=0)assert.ok(t.crackedAt>=0&&t.brokenAt>t.crackedAt&&t.damage===1);
  }
  assert.equal(s.broken,s.balls.reduce((sum,b)=>sum+b.score,0));
 }
 assert.ok(s.done);assert.equal(alive,1);assert.equal(s.winner,result.winner);assert.equal(result.eliminations.length,count-1);
 assert.ok(s.broken>0);assert.equal(s.broken,s.tiles.filter(t=>t.brokenAt>=0).length);
 assert.equal(K.seek(seed,config,result.battleTime).winner,result.winner);assert.deepEqual(K.clone(s).tiles,s.tiles);
 if(i===0){const t=A.eventTimeline(K,result);assert.equal(t.totals.eliminate,count);assert.equal(t.totals.cut,result.cuts);assert.equal(t.totals.wall,result.hits);assert.ok(t.events.some(e=>e.type==='wall'));for(const pcm of [A.synthesize(t,8000),M.synthesize(t,8000)]){assert.equal(pcm.length,Math.ceil(result.duration*8000));assert.ok(pcm.some(v=>Math.abs(v)>.002));assert.ok(pcm.every(Number.isFinite))}}
 games++;collisions+=s.collisions;lo=Math.min(lo,result.duration);hi=Math.max(hi,result.duration)
}
assert.ok(collisions>0);console.log({games,collisions,minDuration:lo,maxDuration:hi});
