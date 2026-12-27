'use strict';
const assert=require('node:assert/strict'),K=require('../simulations.js'),A=require('../audio.js'),T=require('../themes.js'),M=require('../music.js');
assert.equal(Object.keys(T.presets).length,4);assert.deepEqual(T.normalize({}),{background:'#08111b',border:'#52bcb1',fill:'#0a1420'});
for(const [key,preset] of Object.entries(T.presets))assert.equal(T.selected(preset),key);
assert.equal(T.selected({...T.presets.classic,background:'#112233'}),'custom');
assert.equal(T.normalize({background:'#ABCDEF',border:'invalid'}).background,'#abcdef');assert.equal(T.normalize({border:'invalid'}).border,T.presets.classic.border);
assert.ok(K.registry.poly,'hidden engine stays implemented');
const layouts=new Set(),pegCounts=new Set(),rampAngles=new Set(),spinnerPositions=new Set();
let collisions=0,minDuration=Infinity,maxDuration=0;
for(let i=0;i<20;i++){const seed='K-'+i,c={mode:'race'},res=K.evaluate(seed,c);assert.ok(res.valid);assert.deepEqual(res,K.evaluate(seed,c));const s=K.create(seed,c),m=K.registry.race;layouts.add(JSON.stringify(s.obstacles));pegCounts.add(s.obstacles.filter(o=>o.kind==='peg').length);for(const o of s.obstacles){if(o.kind==='ramp')rampAngles.add(o.angle.toFixed(2));if(o.kind==='spinner')spinnerPositions.add(o.x.toFixed(2));assert.ok(Math.abs(o.x)+o.half+o.radius<1)}assert.ok(['peg','ramp','spinner'].every(t=>s.obstacles.some(o=>o.kind===t)));while(!s.done){K.step(s,true);for(const b of s.balls){assert.ok(Number.isFinite(b.x)&&Number.isFinite(b.y));assert.ok(Math.abs(b.x)<=1-K.BALL_R+1e-7);for(const o of s.obstacles){if(Math.abs(o.y-b.y)>.5)continue;const {ax,ay,bx,by}=m.geometry(o,s.time),dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy,u=l?Math.max(0,Math.min(1,((b.x-ax)*dx+(b.y-ay)*dy)/l)):0;assert.ok(Math.hypot(b.x-ax-dx*u,b.y-ay-dy*u)>=K.BALL_R+o.radius-.003)}}}
assert.equal(s.winner,res.winner);assert.equal(s.balls[s.winner].score,100);assert.ok(s.cameraY>20);assert.ok(s.totalHits>0);collisions+=s.collisions;minDuration=Math.min(minDuration,res.duration);maxDuration=Math.max(maxDuration,res.duration);
if(!i){const timeline=A.eventTimeline(K,res);assert.ok(timeline.events.some(e=>e.type==='wall'));assert.equal(timeline.totals.wall,res.hits);assert.ok(timeline.events.every(e=>e.time<=res.duration));const pcm=A.synthesize(timeline,8000),music=M.synthesize(timeline,8000);assert.ok(pcm.some(v=>Math.abs(v)>.002));assert.ok(music.some(v=>Math.abs(v)>.002))}
}
assert.ok(collisions>0);assert.equal(layouts.size,20);assert.ok(pegCounts.size>5&&rampAngles.size>10&&spinnerPositions.size>10);console.log({raceSeeds:20,collisions,minDuration,maxDuration,presets:Object.keys(T.presets),polyEngineRetained:true});
