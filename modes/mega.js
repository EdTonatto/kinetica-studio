(function(root,factory){const v=factory(typeof module==='object'?require('./common.js'):root.KineticaCommon);if(typeof module==='object')module.exports=v;else root.KineticaMega=v})(globalThis,function({K,TAU,angleDiff,base,cut,wall,finish,clamp}){
const id='mega',FIRST=30,RADIUS=.20,PAD=.035,CLEAR=RADIUS+PAD;
const STYLES=['rainbow','monochrome','cyberpunk','solar'];
function options(o){return {megaRings:clamp(Math.round(+o.megaRings||1000),100,10000),megaStyle:STYLES.includes(o.megaStyle)?o.megaStyle:'rainbow',megaTimer:o.megaTimer===true||o.megaTimer==='1'}}
function create(seed,c){
 const {s,rng}=base(seed,c,id);s.total=c.megaRings;s.groups=[];s.groupCount=12+Math.floor(rng()*6);s.phase=rng()*TAU;
 // Cohorts share a rotating gap, with small seeded offsets per ring. Their boundaries
 // create real blocked sections and aligned runs instead of scheduled destruction.
 for(let j=0;j<s.groupCount;j++)s.groups.push({angle:rng()*TAU,omega:(j%2?1:-1)*(.12+rng()*.28),phase:rng()*TAU,spread:.025+rng()*.04});
 const b=s.balls[0];b.stage=0;b.score=0;b.ballRadius=RADIUS;b.r=FIRST*(.20+rng()*.45);b.angle=s.phase;[b.x,b.y]=K.G.point(s.geometry,b.angle,b.r);b.r=Math.hypot(b.x,b.y);
 const direction=b.angle+(rng()-.5)*TAU;b.pace=(.85+rng()*.30)*(c.speed/.33)**.55;b.speed=travelSpeed(b,s);b.vx=Math.cos(direction)*b.speed;b.vy=Math.sin(direction)*b.speed;b.impactAt=-100;b.crossedAt=-100;
 s.cameraRadius=90;s.trail=[];s.lastBurst=null;s.lastImpact=null;
 return s
}
function spacing(s){return s?.geometry?.edges?1/s.geometry.min:1}
function ringRadius(i,s){return FIRST+i*spacing(s)}
function ring(s,i,time){
 const j=Math.min(s.groupCount-1,Math.floor(i*s.groupCount/s.total)),g=s.groups[j],a=g.angle+g.omega*time+.12*Math.sin(time*.46+g.phase)+g.spread*Math.sin(i*.39+g.phase+time*.11);
 return {r:ringRadius(i,s),a,gap:.48+s.config.spread*2.6,group:j}
}
function isOpen(s,i,angle,time){const q=ring(s,i,time);return Math.abs(angleDiff(angle,q.a))<=q.gap-Math.asin(Math.min(1,CLEAR/(q.r*(s.geometry?.min??1))))-.008}
// Motion is Cartesian: a free straight trajectory between actual contacts.
// Speed follows ring scale (not radial direction), keeping travel visible as the view zooms.
function travelSpeed(b,s){return Math.max(65,ringRadius(b.stage,s)*1.55)*b.pace}
function outwardTime(x,y,vx,vy,r){
 const vv=vx*vx+vy*vy,p=x*vx+y*vy,disc=p*p+vv*(r*r-x*x-y*y);
 return disc>=0?Math.max(0,(-p+Math.sqrt(disc))/vv):Infinity
}
function step(s,keep){
 const b=s.balls[0],dt=K.DT,t0=s.time-dt;let elapsed=0,removed=0,contacts=0,burstAngle=0;
 const speed=travelSpeed(b,s),ratio=speed/Math.hypot(b.vx,b.vy);b.vx*=ratio;b.vy*=ratio;b.speed=speed;
 const move=t=>{b.x+=b.vx*t;b.y+=b.vy*t;elapsed+=t};
 const openingAt=(i,t)=>isOpen(s,i,Math.atan2(b.y+b.vy*t,b.x+b.vx*t),t0+elapsed+t);
 // Find exact outward ray/circle intersections; process multiple rings in one tick.
 while(elapsed<dt-1e-10&&b.stage<s.total&&contacts<24){
  const i=b.stage,r=ringRadius(i,s),g=s.geometry?.edges?s.geometry:null,margin=CLEAR/(g?.min??1),entry=r-margin,exit=r+margin,left=dt-elapsed;
  const dist=g?Math.hypot(b.x,b.y)/K.G.radius(g,Math.atan2(b.y,b.x)):Math.hypot(b.x,b.y),cross=g?K.G.outward(g,b.x,b.y,b.vx,b.vy,entry):null,enter=dist>=entry?0:g?cross.t:outwardTime(b.x,b.y,b.vx,b.vy,entry);
  if(enter>left){move(left);break}
  const leave=g?K.G.outward(g,b.x,b.y,b.vx,b.vy,exit).t:outwardTime(b.x,b.y,b.vx,b.vy,exit),end=Math.min(left,leave);
  if(!openingAt(i,enter)||!openingAt(i,(enter+end)*.5)||!openingAt(i,end)){
   move(enter);const angle=Math.atan2(b.y,b.x);let nx=Math.cos(angle),ny=Math.sin(angle);if(g){let best=null;for(const e of g.edges){const q=K.G.closestSegment(b.x,b.y,e.x*entry,e.y*entry,e.bx*entry,e.by*entry);if(!best||q.d<best.d)best={...q,e}}nx=best.e.nx;ny=best.e.ny;b.x=best.x-nx*1e-5;b.y=best.y-ny*1e-5}else{b.x=nx*(entry-1e-5);b.y=ny*(entry-1e-5)}const dot=b.vx*nx+b.vy*ny;
   if(dot>0){b.vx-=2*dot*nx;b.vy-=2*dot*ny}
   b.impactAt=t0+elapsed;s.lastImpact={time:b.impactAt,index:i,angle,x:b.x,y:b.y};wall(s,b,keep);contacts++;
   // The remaining fraction of the tick continues along the reflected chord.
   continue
  }
  if(leave>left){move(left);break}
  move(leave);b.stage++;b.score=b.stage;b.crossedAt=t0+elapsed;burstAngle=Math.atan2(b.y,b.x);removed++;
 }
 b.r=Math.hypot(b.x,b.y);b.angle=Math.atan2(b.y,b.x);
 if(removed){cut(s,b,removed);s.lastBurst={time:s.time,count:removed,index:b.stage-1,angle:burstAngle}}
 if(s.tick%2===0){s.trail.push({x:b.x,y:b.y});if(s.trail.length>22)s.trail.shift()}
 const target=Math.max(90,ringRadius(Math.min(b.stage,s.total-1),s)*1.42*(s.geometry?.max??1));s.cameraRadius=Math.max(b.r*1.18,s.cameraRadius+(target-s.cameraRadius)*.065);
 if(b.stage===s.total){finish(s,b,keep)}
}
function visibleIndices(s,max=200,viewRadius=s.cameraRadius){
 const start=s.balls[0].stage,end=Math.min(s.total,Math.floor((viewRadius/(s.geometry?.min??1)-FIRST)/spacing(s))+1),out=[];
 if(start>=end)return out;
 const exact=Math.min(end,start+12);for(let i=start;i<exact;i++)out.push(i);
 const stride=Math.max(1,Math.ceil((end-exact)/Math.max(1,max-out.length)));
 for(let i=exact;i<end;i+=stride)out.push(i);
 return out
}
return {id,title:'Mega Ring',metric:'Anéis restantes',complexity:'Quantidade de anéis',variation:'Abertura dos anéis',rule:'Quicadas nas paredes; atravesse apenas as aberturas para destruir os anéis',goal:'Break every ring',options,create,step,ring,ringRadius,isOpen,visibleIndices,STYLES,CLEAR,score:(s,b)=>b.stage,label:(s,b)=>String(s.total-b.stage),max:s=>s.total};
});
