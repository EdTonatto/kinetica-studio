'use strict';
const assert=require('node:assert/strict'), path=require('node:path'),fs=require('node:fs');
const root=fs.existsSync(path.join(__dirname,'../dist/engine.js'))?'../dist/':'../';
const K=require(root+'engine.js'),A=require(root+'audio.js');
const options={count:6,threads:96,speed:.33,spread:.12};
const result=K.evaluate('K-152',options);
assert.equal(result.valid,true);
assert.deepEqual(K.evaluate('K-152',options),result);
assert.ok(result.duration>=30&&result.duration<=90);
const t=A.cutTimeline(K,result);
assert.equal(t.total,result.cuts);
assert.equal(t.events.reduce((sum,e)=>sum+e.count,0),result.cuts);
assert.ok(t.events.every(e=>e.time>=K.INTRO&&e.time<=K.INTRO+result.battleTime&&e.count>=1));
const pcm=A.synthesize(t,8000),pcm2=A.synthesize(t,8000);
assert.equal(pcm.length,Math.ceil(result.duration*8000));
assert.deepEqual(pcm,pcm2);
let peak=0,energy=0;
for(const x of pcm){assert.ok(Number.isFinite(x));peak=Math.max(peak,Math.abs(x));energy+=x*x}
assert.ok(peak>0&&peak<.8&&energy>0);
assert.ok(pcm.subarray(0,Math.floor(t.events[0].time*8000)).every(x=>x===0));
const s=K.create('K-152',options);while(!s.done)K.step(s);
assert.equal(s.balls.filter(b=>b.alive).length,1);
assert.equal(s.winner,result.winner);
console.log(JSON.stringify({seed:result.seed,duration:result.duration,cuts:result.cuts,cutBursts:t.events.length,peak,energy,passed:true},null,2));
const events=A.eventTimeline(K,result);
assert.equal(events.totals.cut,result.cuts);
assert.equal(events.totals.wall,result.hits);
assert.equal(events.totals.eliminate,result.eliminations.length);
for(const type of Object.keys(A.PRESETS)){
 const one=A.settings({cut:{preset:'off'},wall:{preset:'off'},eliminate:{preset:'off'},[type]:{preset:'random',volume:1}});
 const all=A.synthesize({duration:.6,events:[{type,time:.02,count:1,id:2}]},8000,one);
 assert.ok(all.some(x=>x!==0),type+' selected must produce sound');
 for(const [preset] of A.PRESETS[type]){one[type].preset=preset;const out=A.synthesize({duration:.6,events:[{type,time:.02,count:1,id:2}]},8000,one);assert.ok(out.some(x=>x!==0),preset)}
 one[type].preset='off';assert.ok(A.synthesize({duration:.6,events:[{type,time:.02,count:1}]},8000,one).every(x=>x===0),type+' disabled must be silent');
}
console.log('All sound categories:',events.totals);
