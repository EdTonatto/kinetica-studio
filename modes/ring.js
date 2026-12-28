(function(root,factory){const v=factory(typeof module==='object'?require('./common.js'):root.KineticaCommon);if(typeof module==='object')module.exports=v;else root.KineticaRing=v})(globalThis,function({K,TAU,angleDiff,base,cut,wall,finish,clamp}){
const id='ring',PAD=.004,SUB=8,FADE=.45;
function create(seed,c){
 const {s,rng}=base(seed,c,id),n=5+Math.round(c.threads/45),spacing=.48;
 s.ballRadius=.042;s.rings=Array.from({length:n},(_,i)=>({r:.46+spacing*i,a:rng()*TAU,omega:(i%2?1:-1)*(.10+rng()*.10),gap:.8+c.spread*2.0,removedAt:null}));
 const initial=s.geometry?Math.min(.19,s.geometry.min*.46-s.ballRadius-.01):.19;
 for(const b of s.balls){const a=b.angle;b.x=Math.cos(a)*initial;b.y=Math.sin(a)*initial;b.r=initial;const dir=a+(rng()-.5)*1.8;b.speed=(1.25+c.speed*1.0)*(.88+rng()*.24);b.vx=Math.cos(dir)*b.speed;b.vy=Math.sin(dir)*b.speed;b.stage=0;b.score=0;b.ballRadius=s.ballRadius;b.impactAt=-1;b.crossedAt=-1;b.furthest=0}
 s.cameraRadius=.66;s.removedCount=0;s.ballCollisions=0;return s
}
function open(ring,b,time){return Math.abs(angleDiff(b.angle,ring.a+time*ring.omega))<=ring.gap-Math.asin(Math.min(1,(b.ballRadius+PAD)/ring.r))-.008}
// Closest point on a rotating solid arc, including both ends of the opening.
function closest(ring,x,y,time){const a=ring.a+time*ring.omega,angle=Math.atan2(y,x),rel=angleDiff(angle,a),target=Math.abs(rel)>=ring.gap?angle:a+(rel<0?-ring.gap:ring.gap);return {x:ring.r*Math.cos(target),y:ring.r*Math.sin(target)}}
function wallResolve(s,b,ring,index,time,keep,previousX,previousY){
 const q=s.geometry?.edges?K.G.closestArc(s.geometry,ring.r,ring.a+time*ring.omega,ring.gap,b.x,b.y):closest(ring,b.x,b.y,time),dx=b.x-q.x,dy=b.y-q.y,d=Math.hypot(dx,dy),clear=b.ballRadius+PAD;if(d>=clear)return;
 let nx,ny;if(d>1e-10){nx=dx/d;ny=dy/d}else{const pr=distance(s,ring,previousX,previousY),sgn=pr<0?-1:1;nx=sgn*q.x/ring.r;ny=sgn*q.y/ring.r}
 b.x=q.x+nx*clear;b.y=q.y+ny*clear;
 // Elastic reflection at the normal of the arc or its endpoint.
 const dot=b.vx*nx+b.vy*ny;
 if(dot<0){b.vx-=2*dot*nx;b.vy-=2*dot*ny;b.impactAt=s.time;b.impactRing=index;b.impactAngle=Math.atan2(q.y,q.x);wall(s,b,keep)}
}
function collideBalls(s,a,b,keep){let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),target=a.ballRadius+b.ballRadius;if(d>=target)return;
 if(d<1e-9){const angle=(a.id*11+b.id*7)*.618;dx=Math.cos(angle);dy=Math.sin(angle);d=0}else{dx/=d;dy/=d}
 const overlap=(target-d)*.5;if(overlap>0){a.x-=dx*overlap;a.y-=dy*overlap;b.x+=dx*overlap;b.y+=dy*overlap}
 const rel=(a.vx-b.vx)*dx+(a.vy-b.vy)*dy;if(rel>0){a.vx-=rel*dx;a.vy-=rel*dy;b.vx+=rel*dx;b.vy+=rel*dy;s.ballCollisions++;a.impactAt=b.impactAt=s.time;wall(s,a,keep)}
}
function distance(s,ring,x,y){return s.geometry?K.G.signed(s.geometry,x,y,ring.r):Math.hypot(x,y)-ring.r}
function step(s,keep){const dt=K.DT/SUB,clear=s.ballRadius+PAD;
 for(let k=0;k<SUB&&!s.done;k++){
  const time=s.time-K.DT+(k+1)*dt;
  for(const b of s.balls){const px=b.x,py=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;
   for(let i=s.removedCount;i<s.rings.length;i++){const ring=s.rings[i];if(Math.abs(distance(s,ring,b.x,b.y))<clear*1.2)wallResolve(s,b,ring,i,time,keep,px,py)}
  }
  for(let i=0;i<s.balls.length;i++)for(let j=i+1;j<s.balls.length;j++)collideBalls(s,s.balls[i],s.balls[j],keep);
  for(const b of s.balls){
   // A push from another ball may overlap an arc: resolve before scoring.
   for(let i=s.removedCount;i<s.rings.length;i++){const ring=s.rings[i];if(Math.abs(distance(s,ring,b.x,b.y))<clear*1.2)wallResolve(s,b,ring,i,time,keep,b.x,b.y)}
   b.r=Math.hypot(b.x,b.y);b.angle=Math.atan2(b.y,b.x);
   const next=s.rings[b.stage],prev=s.rings[b.stage-1];
   if(next&&distance(s,next,b.x,b.y)>=clear){b.stage++;b.score=b.stage;b.crossedAt=s.time;if(b.stage>b.furthest){b.furthest=b.stage;cut(s,b)}if(b.stage===s.rings.length){finish(s,b,keep);break}}
   else if(prev&&prev.removedAt===null&&distance(s,prev,b.x,b.y)<=-clear){b.stage--;b.score=b.stage;b.crossedAt=s.time}
  }
  while(s.removedCount<s.rings.length){const i=s.removedCount,ring=s.rings[i];if(!s.balls.every(b=>b.stage>i&&distance(s,ring,b.x,b.y)>=clear))break;ring.removedAt=s.time;s.removedCount++}
 }
 const farthest=Math.max(...s.balls.map(b=>Math.hypot(b.x,b.y)+b.ballRadius)),front=s.rings[Math.min(s.removedCount,s.rings.length-1) ].r*1.15*(s.geometry?.max??1),target=Math.max(.66,front,farthest*1.13);
 s.cameraRadius=Math.max(s.cameraRadius,s.cameraRadius+(target-s.cameraRadius)*.035,farthest*1.05);
}
return {id,title:'Ring Escape',metric:'Anéis',complexity:'Quantidade de anéis',variation:'Abertura dos anéis',rule:'Rebata nos anéis; atravesse apenas as aberturas',goal:'Escape the rings first',create,step,score:(s,b)=>b.score,label:(s,b)=>b.score+'/'+s.rings.length,max:s=>s.rings.length,open,closest,FADE};
});
