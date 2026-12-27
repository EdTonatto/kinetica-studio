(function(root,factory){const v=factory(typeof module==='object'?require('./common.js'):root.KineticaCommon);if(typeof module==='object')module.exports=v;else root.KineticaMega=v})(globalThis,function({K,TAU,angleDiff,base,cut,wall,finish,clamp}){
const id='mega',FIRST=30,RADIUS=.20,PAD=.035,CLEAR=RADIUS+PAD;
const STYLES=['rainbow','monochrome','cyberpunk','solar'];
function options(o){return {megaRings:clamp(Math.round(+o.megaRings||1000),100,10000),megaStyle:STYLES.includes(o.megaStyle)?o.megaStyle:'rainbow',megaTimer:o.megaTimer===true||o.megaTimer==='1'}}
function create(seed,c){
 const {s,rng}=base(seed,c,id);s.total=c.megaRings;s.groups=[];s.groupCount=12+Math.floor(rng()*6);s.phase=rng()*TAU;
 // Cohorts share a rotating gap, with small seeded offsets per ring. Their boundaries
 // create real blocked sections and aligned runs instead of scheduled destruction.
 for(let j=0;j<s.groupCount;j++)s.groups.push({angle:rng()*TAU,omega:(j%2?1:-1)*(.12+rng()*.28),phase:rng()*TAU,spread:.025+rng()*.04});
 const b=s.balls[0];b.r=FIRST-1.5;b.angle=s.phase;b.omega=(1.1+rng()*.45)*(c.speed/.33)**.18;b.speed=s.total/(4.5+3*rng())*(c.speed/.33)**.42;b.vr=b.speed*.35;b.stage=0;b.score=0;b.ballRadius=RADIUS;b.x=Math.cos(b.angle)*b.r;b.y=Math.sin(b.angle)*b.r;b.impactAt=-100;b.crossedAt=-100;
 s.cameraRadius=160;s.trail=[];s.lastBurst=null;s.lastImpact=null;
 return s
}
function ringRadius(i){return FIRST+i}
function ring(s,i,time){
 const j=Math.min(s.groupCount-1,Math.floor(i*s.groupCount/s.total)),g=s.groups[j],a=g.angle+g.omega*time+.12*Math.sin(time*.46+g.phase)+g.spread*Math.sin(i*.39+g.phase+time*.11);
 return {r:ringRadius(i),a,gap:.48+s.config.spread*2.6,group:j}
}
function isOpen(s,i,angle,time){const q=ring(s,i,time);return Math.abs(angleDiff(angle,q.a))<=q.gap-Math.asin(CLEAR/q.r)-.008}
function step(s,keep){
 const b=s.balls[0],dt=K.DT,oldAngle=b.angle,t0=s.time-dt;
 // Swept radial collision tests on every boundary crossed during the frame.
 // Inner rings have been destroyed, so only the next intact ring can block.
 b.angle+=b.omega*dt;const previous=b.r;
 b.vr=Math.min(b.speed,b.vr+Math.max(16,b.speed*2.8)*dt);
 let next=Math.max(2,b.r+b.vr*dt),removed=0;
 if(next>previous){
  let i=b.stage;
  while(i<s.total){
   const r=ringRadius(i),entry=r-CLEAR,exit=r+CLEAR;
   if(next<entry)break;
   const f0=clamp((entry-previous)/(next-previous),0,1),f1=clamp((Math.min(next,exit)-previous)/(next-previous),0,1);
   if(!isOpen(s,i,oldAngle+(b.angle-oldAngle)*f0,t0+dt*f0)||!isOpen(s,i,oldAngle+(b.angle-oldAngle)*f1,t0+dt*f1)){
    next=entry;b.vr=-Math.min(Math.max(2,b.speed*.18),18);
    b.impactAt=s.time;s.lastImpact={time:s.time,index:i,angle:b.angle};wall(s,b,keep);break
   }
   if(next<exit)break;
   i++;removed++;b.stage=i;b.score=i;b.crossedAt=s.time;
  }
 }
 b.r=next;b.x=Math.cos(b.angle)*b.r;b.y=Math.sin(b.angle)*b.r;
 if(removed){cut(s,b,removed);s.lastBurst={time:s.time,count:removed,index:b.stage-1,angle:b.angle}}
 if(s.tick%2===0){s.trail.push({x:b.x,y:b.y});if(s.trail.length>22)s.trail.shift()}
 const target=Math.max(160,b.r*1.50);s.cameraRadius=Math.max(b.r*1.18,s.cameraRadius+(target-s.cameraRadius)*.065);
 if(b.stage===s.total){finish(s,b,keep)}
}
function visibleIndices(s,max=200,viewRadius=s.cameraRadius){
 const start=s.balls[0].stage,end=Math.min(s.total,Math.floor(viewRadius-FIRST)+1),out=[];
 if(start>=end)return out;
 const exact=Math.min(end,start+12);for(let i=start;i<exact;i++)out.push(i);
 const stride=Math.max(1,Math.ceil((end-exact)/Math.max(1,max-out.length)));
 for(let i=exact;i<end;i+=stride)out.push(i);
 return out
}
return {id,title:'Mega Ring',metric:'Anéis restantes',complexity:'Quantidade de anéis',variation:'Abertura dos anéis',rule:'Atravesse as aberturas, destrua as barreiras e escape',goal:'Break every ring',options,create,step,ring,ringRadius,isOpen,visibleIndices,STYLES,CLEAR,score:(s,b)=>b.stage,label:(s,b)=>String(s.total-b.stage),max:s=>s.total};
});
