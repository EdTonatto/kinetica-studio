'use strict';
const assert=require('node:assert/strict'),K=require('../simulations.js'),mode=K.registry.tiles;
const normals=Array.from({length:6},(_,i)=>[Math.cos(i*Math.PI/3),Math.sin(i*Math.PI/3)]);
const apothem=Math.sqrt(3)/2,extent=(x,y)=>Math.max(...normals.map(([nx,ny])=>x*nx+y*ny));
assert.deepEqual(K.options({mode:'tiles',arenaShape:'circle'}),K.options({mode:'tiles'}));
assert.deepEqual(K.options({mode:'race',arenaShape:'hexagonal'}),K.options({mode:'race'}));
assert.equal(K.options({mode:'tiles',arenaShape:'hexagonal'}).arenaShape,'hexagonal');
const vertices=mode.arenaVertices();
assert.equal(vertices.length,6);
for(const [x,y] of vertices)assert.ok(Math.abs(extent(x,y)-apothem)<1e-9);
let valid=0,collisions=0,hits=0;
for(let count=2;count<=8;count++){
 let countValid=0;
 for(let i=0;i<12;i++){
  const config={mode:'tiles',arenaShape:'hexagonal',count,threads:[24,96,180][i%3],speed:[.16,.33,.65][i%3],spread:[.04,.12,.25][i%3]},seed='T-'+i;
  const result=K.evaluate(seed,config),s=K.create(seed,config),circle=K.create(seed,{...config,arenaShape:'circle'});
  assert.deepEqual(result,K.evaluate(seed,config));
  assert.ok(s.tiles.length<circle.tiles.length);
  assert.ok(s.tiles.every(t=>extent(t.x,t.y)<=apothem*(1+s.hexRadius)+1e-8));
  // Dense sampling ensures no gaps along any playable wall or corner.
  if(i===0)for(let x=-1;x<=1;x+=.025)for(let y=-1;y<=1;y+=.025)if(extent(x,y)<=apothem-K.BALL_R)assert.ok(mode.tileAt(s,x,y));
  while(!s.done&&s.time<86.5){
   K.step(s,true);
   for(const b of s.balls){assert.ok(extent(b.x,b.y)<=apothem-K.BALL_R+1e-8);assert.ok(mode.tileAt(s,b.x,b.y));if(!b.alive)assert.ok(b.unsupported>=.18)}
  }
  if(result.valid){assert.equal(s.balls.filter(b=>b.alive).length,1);assert.equal(s.winner,result.winner);assert.equal(K.seek(seed,config,result.battleTime).winner,result.winner);assert.deepEqual(K.clone(s).tiles,s.tiles);countValid++;valid++}
  collisions+=s.collisions;hits+=s.totalHits;
 }
 assert.ok(countValid>=10,'seed yield for '+count+' competitors');
}
assert.ok(collisions>0&&hits>0);
console.log({valid,total:84,collisions,hits});
