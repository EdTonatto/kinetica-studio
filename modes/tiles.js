(function(root,factory){const v=factory(typeof module==='object'?require('./common.js'):root.KineticaCommon);if(typeof module==='object')module.exports=v;else root.KineticaTiles=v})(globalThis,function({K,base,cut,wall,finish,clamp}){
const id='tiles',R=K.BALL_R,EDGE=1-R,SQ=Math.sqrt(3),HEX_APOTHEM=SQ/2;
const normals=Array.from({length:6},(_,i)=>[Math.cos(i*Math.PI/3),Math.sin(i*Math.PI/3)]);
const hexagonal=c=>c.arenaShape==='hexagonal'&&!c.arenaRotation;
const hexDistance=(x,y)=>Math.max(...normals.map(([nx,ny])=>x*nx+y*ny));
function arenaVertices(radius=1){return normals.map((_,i)=>[radius*Math.cos(Math.PI/6+i*Math.PI/3),radius*Math.sin(Math.PI/6+i*Math.PI/3)])}
// Pointy-top axial hex coordinates. The cube rounding gives an exact tile under the center.
function tileAt(s,x,y){
 const q=(SQ/3*x-y/3)/s.hexRadius,r=2*y/(3*s.hexRadius),z=-q-r;
 let a=Math.round(q),b=Math.round(r),c=Math.round(z);
 if(Math.abs(a-q)>Math.abs(b-r)&&Math.abs(a-q)>Math.abs(c-z))a=-b-c;
 else if(Math.abs(b-r)>Math.abs(c-z))b=-a-c;
 return s.tiles[s.tileIndex[a+','+b]];
}
function density(c){return 5+Math.round(c.threads/36)}
function create(seed,c){
 const {s,rng}=base(seed,c,id);s.hexRadius=1/(density(c)*1.19);s.tiles=[];s.tileIndex={};s.collisions=0;s.broken=0;
 const n=Math.ceil(2/s.hexRadius);
 for(let q=-n;q<=n;q++)for(let r=-n;r<=n;r++){
  const x=s.hexRadius*SQ*(q+r/2),y=1.5*s.hexRadius*r;
  if(hexagonal(c)?hexDistance(x,y)>HEX_APOTHEM*(1+s.hexRadius)+1e-9:s.geometry?K.G.signed(s.geometry,x,y)>s.hexRadius+1e-9:Math.hypot(x,y)>1+s.hexRadius)continue;
  s.tileIndex[q+','+r]=s.tiles.length;s.tiles.push({q,r,x,y,damage:0,wear:.013+rng()*.006,crackedAt:-1,brokenAt:-1,owner:-1});
 }
 for(const b of s.balls){
  b.x=.45*Math.cos(b.angle);b.y=.45*Math.sin(b.angle);if(s.geometry&&!hexagonal(c))[b.x,b.y]=K.G.spawn(s.geometry,b.angle,.45,R);const a=b.angle+1.2+rng()*1.8;
  b.speed=c.speed*(.87+rng()*.26);b.vx=Math.cos(a)*b.speed;b.vy=Math.sin(a)*b.speed;
  b.phase=rng()*Math.PI*2;b.unsupported=0;b.impactAt=-10;b.lastImpactTick=-100;
 }
 return s
}
function impact(s,b,keep){b.impactAt=s.time;if(s.tick-b.lastImpactTick>=5){b.lastImpactTick=s.tick;wall(s,b,keep)}}
function bound(s,b,keep){
 if(hexagonal(s.config)){
  const limit=HEX_APOTHEM-R;
  for(const [nx,ny] of normals){
   const excess=b.x*nx+b.y*ny-limit;
   if(excess<=0)continue;
   b.x-=excess*nx;b.y-=excess*ny;
   const v=b.vx*nx+b.vy*ny;
   if(v>0){b.vx-=2*v*nx;b.vy-=2*v*ny;impact(s,b,keep)}
  }
  return
 }
 if(s.geometry){if(K.G.bound(s.geometry,b,R))impact(s,b,keep);return}
 const d=Math.hypot(b.x,b.y);if(d>EDGE){
 const nx=b.x/d,ny=b.y/d,v=b.vx*nx+b.vy*ny;b.x=nx*EDGE;b.y=ny*EDGE;
 if(v>0){b.vx-=2*v*nx;b.vy-=2*v*ny;impact(s,b,keep)}
}}
function pair(s,a,b,keep){const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>=2*R)return;
 const nx=d>1e-9?dx/d:1,ny=d>1e-9?dy/d:0,p=(2*R-d)/2+.00001;
 a.x-=p*nx;a.y-=p*ny;b.x+=p*nx;b.y+=p*ny;
 const v=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
 if(v>0){a.vx-=v*nx;a.vy-=v*ny;b.vx+=v*nx;b.vy+=v*ny;s.collisions++;impact(s,a,keep);b.impactAt=s.time}
}
function step(s,keep){
 const live=s.balls.filter(b=>b.alive),dt=K.DT/3;
 for(let sub=0;sub<3;sub++){
  for(const b of live){const t=s.time-K.DT+(sub+1)*dt,turn=Math.sin(t*.8+b.phase)*.45*dt;
   const vx=b.vx*Math.cos(turn)-b.vy*Math.sin(turn),vy=b.vx*Math.sin(turn)+b.vy*Math.cos(turn);
   const speed=Math.hypot(vx,vy),scale=clamp(b.speed/(speed||1),.96,1.04);
   b.vx=vx*scale;b.vy=vy*scale;b.x+=b.vx*dt;b.y+=b.vy*dt;bound(s,b,keep);
  }
  for(let pass=0;pass<3;pass++){for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++)pair(s,live[i],live[j],keep);for(const b of live)bound(s,b,keep)}
 }
 // Cracks begin only on contact. Their damage then spreads; pressure from repeated visits accelerates failure.
 for(const b of live){
  const tile=tileAt(s,b.x,b.y);
  if(tile&&tile.brokenAt<0){if(tile.crackedAt<0){tile.crackedAt=s.time;tile.damage=.06;tile.owner=b.id;cut(s,b)}
   tile.damage+=K.DT*(.065+s.config.spread*.20);
  }
 }
 for(const tile of s.tiles){if(tile.crackedAt<0||tile.brokenAt>=0)continue;tile.damage=Math.min(1,tile.damage+tile.wear*K.DT);
  if(tile.damage>=1){tile.brokenAt=s.time;s.broken++;const owner=s.balls[tile.owner];owner.score++;cut(s,owner)}
 }
 // A sphere falls only after being unsupported by the platform for consecutive frames.
 for(const b of live){const tile=tileAt(s,b.x,b.y);b.unsupported=tile&&tile.brokenAt<0?0:b.unsupported+K.DT;
  if(b.unsupported>=.18){b.alive=false;b.eliminatedAt=s.time;if(keep)s.events.push({type:'eliminate',id:b.id,x:b.x,y:b.y})}
 }
 const survivors=s.balls.filter(b=>b.alive);if(survivors.length<=1)finish(s,survivors[0],keep)
}
return {id,title:'Falling Tiles',metric:'Hexágonos rompidos',complexity:'Densidade de hexágonos',variation:'Fragilidade ao contato',rule:'Pise nos hexágonos, desvie dos buracos e seja a última esfera',goal:'Last sphere standing',create,step,tileAt,density,arenaVertices,score:(s,b)=>b.score,label:(s,b)=>String(b.score),max:s=>Math.max(1,s.tiles.length)};
});
