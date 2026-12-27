(function(root,factory){const v=factory(typeof module==='object'?require('./common.js'):root.KineticaCommon);if(typeof module==='object')module.exports=v;else root.KineticaRing=v})(globalThis,function({K,angleDiff,base,cut,wall,finish,clamp}){
const id='ring',PAD=.006;
function create(seed,c){
 const {s,rng}=base(seed,c,id),n=5+Math.round(c.threads/45),spacing=.73/(n-1);
 s.ballRadius=Math.min(K.BALL_R,spacing*.27);s.rings=Array.from({length:n},(_,i)=>({r:.18+spacing*i,a:rng()*Math.PI*2,omega:(i%2?1:-1)*(.10+rng()*.10),gap:.35+c.spread*1.8}));
 for(const b of s.balls){b.r=.06;b.omega=(b.id%2?1:-1)*(.39+rng()*.20)*(c.speed/.33)**.35;b.speed=(.15+c.speed*.15)*(.85+rng()*.3);b.vr=b.speed;b.stage=0;b.ballRadius=s.ballRadius;b.x=Math.cos(b.angle)*b.r;b.y=Math.sin(b.angle)*b.r;b.impactAt=-1;b.crossedAt=-1;b.furthest=0}
 return s
}
function open(ring,b,time){return Math.abs(angleDiff(b.angle,ring.a+time*ring.omega))<=ring.gap-Math.asin((b.ballRadius+PAD)/ring.r)-.008}
function hit(s,b,ring,keep){b.impactAt=s.time;b.impactRing=ring;b.impactAngle=b.angle;wall(s,b,keep)}
function step(s,keep){
 const clearance=s.ballRadius+PAD,sub=3,dt=K.DT/sub;
 for(const b of s.balls){for(let k=0;k<sub;k++){
  const t=s.time-K.DT+(k+1)*dt;b.angle+=b.omega*dt;
  b.vr=clamp(b.vr+.55*dt,-b.speed,b.speed);let r=b.r+b.vr*dt;
  const outer=s.rings[b.stage],inner=s.rings[b.stage-1];
  if(outer&&r>outer.r-clearance){
   if(!open(outer,b,t)){r=outer.r-clearance;if(b.vr>0){b.vr=-Math.max(b.speed*.48,b.vr*.82);hit(s,b,b.stage,keep)}}
   else if(r>=outer.r+clearance){b.stage++;b.score=b.stage;b.crossedAt=s.time;if(b.stage>b.furthest){b.furthest=b.stage;cut(s,b)}if(b.stage===s.rings.length){b.r=r;b.x=Math.cos(b.angle)*r;b.y=Math.sin(b.angle)*r;finish(s,b,keep);return}}
  }
  if(inner&&r<inner.r+clearance){
   if(!open(inner,b,t)){r=inner.r+clearance;if(b.vr<0){b.vr=Math.max(b.speed*.48,-b.vr*.82);hit(s,b,b.stage-1,keep)}}
   else if(r<=inner.r-clearance){b.stage--;b.score=b.stage;b.crossedAt=s.time}
  }
  if(r<clearance){r=clearance;if(b.vr<0)b.vr=-b.vr}
  b.r=r;b.x=Math.cos(b.angle)*r;b.y=Math.sin(b.angle)*r;
 }}
}
return {id,title:'Ring Escape',metric:'Anéis',complexity:'Quantidade de anéis',variation:'Abertura dos anéis',rule:'Rebata nos anéis; atravesse apenas as aberturas',goal:'Escape the rings first',create,step,score:(s,b)=>b.score,label:(s,b)=>b.score+'/'+s.rings.length,max:s=>s.rings.length,open};
});
