'use strict';
const assert=require('node:assert/strict'),K=require('../simulations.js'),Thread=require('../engine.js'),A=require('../audio.js'),Music=require('../music.js');
const config={count:6,threads:96,speed:.33,spread:.12};
assert.deepEqual(K.evaluate('K-152',{...config,mode:'thread'}),Thread.evaluate('K-152',config));
for(const mode of Object.keys(K.registry)){
 let valid=0;for(let i=0;i<20;i++){const seed='K-'+i,c={...config,mode},a=K.evaluate(seed,c);assert.deepEqual(a,K.evaluate(seed,c));if(!a.valid)continue;valid++;
 const s=K.seek(seed,c,a.battleTime);assert.equal(s.done,true);assert.equal(s.winner,a.winner);assert.equal(s.totalCuts,a.cuts);assert.ok(a.duration>=30&&a.duration<=90);assert.ok(a.cuts>0);
 if(mode==='territory'){assert.equal(s.balls.reduce((n,b)=>n+b.score,0),s.cells.filter(x=>x>=0).length);assert.equal(s.balls[s.winner].score,Math.max(...s.balls.map(b=>b.score)))}
 if(mode==='ring')assert.equal(s.balls[s.winner].stage,s.rings.length);
 if(mode==='race')assert.equal(s.balls[s.winner].score,100);
 if(mode==='poly')assert.equal(s.winner,null);
 if(i===0){assert.deepEqual(K.clone(s).balls,s.balls);const t=A.eventTimeline(K,a);assert.equal(t.totals.cut,a.cuts);assert.ok(t.events.every(e=>e.time>=K.INTRO&&e.time<=a.duration));for(const synth of [()=>A.synthesize(t,8000),()=>Music.synthesize(t,8000)]){const pcm=synth();assert.equal(pcm.length,Math.ceil(a.duration*8000));assert.ok(pcm.some(x=>Math.abs(x)>.001));assert.ok(pcm.every(Number.isFinite))}}
 }assert.ok(valid>=5,mode+' seed yield');console.log(mode+': '+valid+'/20 deterministic valid seeds');
}
