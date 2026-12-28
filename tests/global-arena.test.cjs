'use strict';
const assert=require('node:assert/strict'), K=require('../simulations'), G=K.G, A=require('../core/arena');
const shapes=G.SHAPES, preset=shape=>G.make(shape,'arena-test');
for(const shape of shapes){
 const g=preset(shape);assert.deepEqual(g,preset(shape));assert.ok(G.contains(g,0,0,.05),shape);
 // Every preset has a real, accessible interior and elastic walls.
 for(let i=0;i<36;i++){const a=i*Math.PI/18,[x,y]=G.point(g,a),b={x:x*1.01,y:y*1.01,vx:Math.cos(a),vy:Math.sin(a)};G.bound(g,b,K.BALL_R);assert.ok(G.contains(g,b.x,b.y,K.BALL_R-1e-6),shape)}
}
assert.notDeepEqual(G.make('procedural','a'),G.make('procedural','b'));
assert.notDeepEqual(G.make('triangle','a',25),G.make('triangle','a'));
for(const mode of ['thread','territory','tiles','ring','mega','race','poly']){const c=K.options({mode,arenaShape:'triangle',arenaRotation:25}),s=K.create('rotated',c);assert.equal(c.arenaRotation,25);assert.deepEqual(s.geometry,G.make('triangle','rotated',25));for(let i=0;i<240&&!s.done;i++)K.step(s);assert.deepEqual(K.seek('rotated',c,s.time),K.seek('rotated',c,s.time));}
for(const mode of ['thread','territory','tiles','ring','mega','race','poly']){
 assert.deepEqual(K.options({mode}),K.options({mode,arenaShape:G.native(mode)}));
 for(const arenaShape of shapes){
  const c=K.options({mode,arenaShape,megaRings:100}),s=K.create('arena-test',c);
  assert.deepEqual(K.clone(s).geometry,s.geometry);
  for(let i=0;i<360&&!s.done;i++){
   K.step(s);
   for(const b of s.balls){assert.ok(Number.isFinite(b.x)&&Number.isFinite(b.y),mode+'/'+arenaShape);if(!b.alive)continue;
    if(s.geometry&&['thread','territory','tiles'].includes(mode))assert.ok(G.contains(s.geometry,b.x,b.y,K.BALL_R-1e-6),mode+'/'+arenaShape+' left arena');
    if(mode==='tiles')assert.ok(K.registry.tiles.tileAt(s,b.x,b.y),arenaShape+' missing tile');
    if(mode==='ring'&&s.geometry?.edges){
     assert.ok(b.stage>=s.removedCount);
     for(const q of s.rings){if(q.removedAt!==null)continue;const near=G.closestArc(s.geometry,q.r,q.a+s.time*q.omega,q.gap,b.x,b.y);
      assert.ok(near.d>=b.ballRadius-.002,arenaShape+' intersects ring '+near.d)}
    }
    if(mode==='race'&&s.profile){const e=K.registry.race.edgesAt(s,b.y);assert.ok(b.x>=e.left-1e-5&&b.x<=e.right+1e-5,arenaShape+' left track')}
   }
   if(mode==='territory'){assert.equal(s.balls.reduce((n,b)=>n+b.score,0),s.capacity);assert.equal(s.cells.filter(v=>v>=0).length,s.capacity)}
  }
  assert.deepEqual(K.seek('arena-test',c,s.time),K.seek('arena-test',c,s.time));
 }
 // Seed validation and replay still use the real selected geometry.
 const c={mode,arenaShape:'hexagonal'},results=Array.from({length:6},(_,i)=>K.evaluate('K-'+i,c)),valid=results.find(a=>a.valid);
 assert.ok(valid,mode+' no valid seed');assert.deepEqual(valid,K.evaluate(valid.seed,valid.config));
 const replay=K.seek(valid.seed,valid.config,valid.battleTime);assert.equal(replay.done,true);assert.equal(replay.winner,valid.winner);assert.equal(replay.totalCuts,valid.cuts);
}
for(const arenaShape of shapes){const c=K.options({mode:'core',arenaShape}).core;assert.ok(A.build(c).valid,c.shape)}
// Both territory variants keep outside cells immutable.
const f=K.create('F-1',{mode:'territory',arenaShape:'star',frontier:{connected:true}}),mask=Array.from(f.cells,v=>v===-2);
for(let i=0;i<600&&!f.done;i++){K.step(f);assert.ok(f.cells.every((v,j)=>(v===-2)===mask[j]));assert.equal(f.balls.reduce((n,b)=>n+b.score,0),f.capacity)}
console.log('All arena presets, engines, geometry, replay and masked territory checks passed.');
