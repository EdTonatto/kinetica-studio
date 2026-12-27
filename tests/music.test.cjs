const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=fs.existsSync(path.join(__dirname,'../dist/engine.js'))?'../dist/':'../';
const K=require(root+'engine.js'),A=require(root+'audio.js'),M=require(root+'music.js');
const result=K.evaluate('K-152',{count:6,threads:96,speed:.33,spread:.12}),timeline=A.eventTimeline(K,result);
for(const style of Object.keys(M.STYLES)){
 const opts={style,timing:'groove',seed:'test',backing:true},notes=M.plan(timeline,opts);
 assert.equal(notes.filter(e=>e.category==='cut').length,result.cuts);
 assert.equal(notes.filter(e=>e.category==='wall').length,result.hits);
 assert.equal(notes.filter(e=>e.category==='eliminate').length,result.eliminations.length);
 assert.ok(notes.filter(e=>e.category==='cut').every(e=>Math.abs(e.time-e.originalTime)<.16));
 assert.deepEqual(notes,M.plan(timeline,opts));
 const pcm=M.synthesize(timeline,8000,opts);
 assert.equal(pcm.length,Math.ceil(result.duration*8000));
 assert.ok(pcm.some(x=>x!==0)&&pcm.every(x=>Number.isFinite(x)&&Math.abs(x)<.86));
 assert.deepEqual(pcm,M.synthesize(timeline,8000,opts));
 console.log(style,notes.length,'notes,',pcm.length,'samples');
}
const off={backing:false,volume:{cut:0,wall:0,eliminate:0}};
assert.ok(M.synthesize(timeline,8000,off).every(x=>x===0));
const sample={cut:{data:Float32Array.from([1,.5,0,-.5,0]),rate:8000}};
assert.notDeepEqual(M.synthesize(timeline,8000,{backing:false},sample),M.synthesize(timeline,8000,{backing:false}));
assert.notDeepEqual(M.plan(timeline,{seed:'A'}),M.plan(timeline,{seed:'B'}));
console.log('Music tests passed.');
