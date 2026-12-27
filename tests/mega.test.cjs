'use strict';
const assert=require('node:assert/strict'),K=require('../simulations.js'),A=require('../audio.js'),M=K.registry.mega;
let maxBurst=0,validTotal=0,maxArcs=0,maxHits=0;
function fixture(gapAngle,x,y,vx,vy){
 const s=K.create('bounce-fixture',{mode:'mega',megaRings:100,speed:.33}),b=s.balls[0];Object.assign(b,{x,y,r:Math.hypot(x,y),angle:Math.atan2(y,x),vx,vy,pace:1});
 Object.assign(s.groups[0],{angle:gapAngle,omega:0,phase:0,spread:0});return s;
}
const entry=M.ringRadius(0)-M.CLEAR;
// No curved or orbiting motion inside the circle.
const free=fixture(Math.PI,3,4,3,4),f=free.balls[0];K.step(free,true);assert.ok(Math.abs((f.x-3)*4-(f.y-4)*3)<1e-9);assert.equal(free.totalHits,0);
// A head-on hit at a closed arc reverses direction and subsequently travels across the arena.
const closed=fixture(Math.PI,entry-.15,0,65,0),b0=closed.balls[0];K.step(closed,true);assert.equal(closed.totalHits,1);assert.equal(b0.stage,0);assert.ok(b0.vx<0&&Math.abs(b0.vy)<1e-9);assert.ok(b0.x<entry-.15);assert.ok(Math.abs(Math.hypot(b0.vx,b0.vy)-65)<1e-8);
let crossedCenter=false;for(let i=0;i<60;i++){K.step(closed,true);if(b0.x<0)crossedCenter=true;}assert.ok(crossedCenter);
// Opening at the identical contact permits removal and forward travel, not a bounce.
const open=fixture(0,entry-.15,0,65,0),b1=open.balls[0];K.step(open,true);assert.equal(open.totalHits,0);assert.ok(b1.stage>=1&&b1.vx>0);
// Oblique collision: normal component reverses, tangent component and speed are conserved.
const oblique=fixture(Math.PI,entry-.12,0,52,39),b2=oblique.balls[0];K.step(oblique,true);assert.equal(oblique.totalHits,1);const n=oblique.lastImpact.angle,nx=Math.cos(n),ny=Math.sin(n);
assert.ok(Math.abs(b2.vx*nx+b2.vy*ny+52*nx+39*ny)<1e-7);
assert.ok(Math.abs(-b2.vx*ny+b2.vy*nx-(-52*ny+39*nx))<1e-7);

for(const megaRings of [100,1000,5000,10000])for(const speed of [.16,.33,.60]){
 let valid=0;
 for(let j=0;j<20;j++){
  const c={mode:'mega',megaRings,speed,megaStyle:'solar',megaTimer:true},seed='K-'+j,a=K.evaluate(seed,c);
  assert.deepEqual(a,K.evaluate(seed,c));if(!a.valid)continue;valid++;validTotal++;
  const s=K.create(seed,c),b=s.balls[0];let last=0,burst=0,previousCut=-10;
  while(!s.done){
   K.step(s,true);assert.ok(b.stage>=last&&b.stage<=megaRings);assert.equal(b.stage,b.score);assert.equal(b.stage,s.totalCuts);assert.ok(Number.isFinite(b.r)&&b.r>=0);assert.ok(s.cameraRadius>=b.r*1.18-1e-8);assert.ok(s.trail.length<=22);
   const arcs=M.visibleIndices(s,190);assert.ok(arcs.length<=190);maxArcs=Math.max(maxArcs,arcs.length);assert.ok(arcs.every(i=>i>=b.stage&&i<megaRings));
   if(b.stage<megaRings){const next=M.ringRadius(b.stage);assert.ok(b.r<next+M.CLEAR+1e-6);if(b.r>next-M.CLEAR+1e-6)assert.ok(M.isOpen(s,b.stage,b.angle,s.time));}
   if(b.stage>last){burst=(s.time-previousCut<.101?burst:0)+(b.stage-last);maxBurst=Math.max(maxBurst,burst);previousCut=s.time}
   last=b.stage;
  }
  assert.equal(b.stage,megaRings);assert.equal(s.winner,0);assert.equal(a.cuts,megaRings);assert.equal(a.hits,s.totalHits);maxHits=Math.max(maxHits,s.totalHits);
  const timeline=A.eventTimeline(K,a);assert.equal(timeline.totals.cut,megaRings);assert.equal(timeline.totals.wall,a.hits);assert.equal(timeline.totals.eliminate,1);assert.equal(timeline.mode,'mega');assert.deepEqual(K.seek(seed,c,a.battleTime),K.seek(seed,c,a.battleTime));
 }
 assert.ok(valid>=5);console.log(megaRings,speed,valid+'/20 valid seeds');
}
assert.ok(maxBurst>100);assert.equal(K.options({mode:'mega',megaRings:99999}).megaRings,10000);assert.equal(K.options({mode:'mega',megaRings:2}).megaRings,100);
assert.ok(maxHits>10);console.log({validTotal,maxBurst,maxArcs,maxHits});
