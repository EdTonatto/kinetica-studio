(function(root,factory){const v=factory(typeof module==='object'?require('./arena-geometry.js'):root.ArenaGeometry);if(typeof module==='object')module.exports=v;else root.Kinetica=v})(typeof globalThis!=='undefined'?globalThis:this,function(G){
'use strict';
const TAU=Math.PI*2,DT=1/60, R=1, BALL_R=.043, INTRO=1, OUTRO=2.5, MAX_VIDEO=90, MIN_VIDEO=30;
const PALETTE=[
 {name:'Íon',color:'#38eed8',light:'#c9fff3'},{name:'Solar',color:'#ffb54c',light:'#fff2ca'},{name:'Flux',color:'#ac85ff',light:'#f2ddff'},{name:'Pulso',color:'#ff668e',light:'#ffe0ea'},{name:'Ártico',color:'#62b9ff',light:'#d7f2ff'},{name:'Lima',color:'#b4f274',light:'#efffd3'},{name:'Coral',color:'#fc8760',light:'#ffe3cd'},{name:'Pérola',color:'#c5d1e6',light:'#ffffff'}
];
function hash(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function random(seed){let a=hash(seed);return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function options(o={}){return {count:clamp(Math.round(+o.count||6),2,8),threads:clamp(Math.round(+o.threads||96),24,180),speed:clamp(+o.speed||.33,.16,.65),spread:clamp(+o.spread||.12,.04,.25),...G.options(o)}}
function anchor(a,g){const [x,y]=G.point(g,a);return {x,y,a}}
function create(seed,opts){
 const config=options(opts),rng=random(seed),offset=rng()*TAU,balls=[],geometry=G.geometry(config,seed);
 for(let i=0;i<config.count;i++){
  const a=offset+i*TAU/config.count,rad=.39+rng()*.10,angle=a+Math.PI+(rng()-.5)*1.8,speed=config.speed*(.83+rng()*.34);
  const b={id:i,x:Math.cos(a)*rad,y:Math.sin(a)*rad,px:0,py:0,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,speed,alive:true,threads:[],hits:0,cut:0,eliminatedAt:null};
  if(geometry)[b.x,b.y]=G.spawn(geometry,a,rad,BALL_R);
  const width=TAU/config.count*.86;
  for(let j=0;j<config.threads;j++) b.threads.push(anchor(a-width/2+width*j/(config.threads-1),geometry));
  balls.push(b)
 }
 return {seed:String(seed),config,geometry,balls,tick:0,time:0,done:false,winner:null,events:[],totalCuts:0,totalHits:0};
}
function distanceToSegmentSq(x,y,x0,y0,x1,y1){const dx=x1-x0,dy=y1-y0;const d2=dx*dx+dy*dy;let t=d2?((x-x0)*dx+(y-y0)*dy)/d2:0;t=t<0?0:t>1?1:t;const ax=x-(x0+t*dx),ay=y-(y0+t*dy);return ax*ax+ay*ay}
function step(s,keepEvents=false){
 if(s.done)return s;
 s.tick++;s.time=s.tick*DT;s.events.length=0;
 const b=s.balls;
 for(const p of b){if(!p.alive)continue;
  p.px=p.x;p.py=p.y;p.x+=p.vx*DT;p.y+=p.vy*DT;
  if(s.geometry){const hit=G.bound(s.geometry,p,BALL_R);if(hit){const a=hit.angle;for(let k=-1;k<=1;k++)p.threads.push(anchor(a+k*s.config.spread,s.geometry));p.hits++;p.lastHit={time:s.time,angle:a};s.totalHits++;if(keepEvents)s.events.push({type:'wall',x:hit.x,y:hit.y,id:p.id})}continue}
  const d=Math.hypot(p.x,p.y),limit=R-BALL_R;
  if(d>=limit){const nx=p.x/d,ny=p.y/d;p.x=nx*(limit-.00001);p.y=ny*(limit-.00001);const dot=p.vx*nx+p.vy*ny;if(dot>0){p.vx-=2*dot*nx;p.vy-=2*dot*ny;const a=Math.atan2(ny,nx);for(let k=-1;k<=1;k++)p.threads.push(anchor(a+k*s.config.spread));p.hits++;p.lastHit={time:s.time,angle:a};s.totalHits++;if(keepEvents)s.events.push({type:'wall',x:nx,y:ny,id:p.id})}}
 }
 // equal-mass elastic collision; preserve speed envelope.
 for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++){const p=b[i],q=b[j];if(!p.alive||!q.alive)continue;let dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);if(d>0&&d<2*BALL_R){const nx=dx/d,ny=dy/d,ov=(2*BALL_R-d)/2;p.x-=nx*ov;p.y-=ny*ov;q.x+=nx*ov;q.y+=ny*ov;const rel=(p.vx-q.vx)*nx+(p.vy-q.vy)*ny;if(rel>0){p.vx-=rel*nx;p.vy-=rel*ny;q.vx+=rel*nx;q.vy+=rel*ny;for(const a of [p,q]){const v=Math.hypot(a.vx,a.vy);if(v>.0001){const t=clamp(v,s.config.speed*.62,s.config.speed*1.4)/v;a.vx*=t;a.vy*=t}}}}}
 if(s.geometry)for(const p of b)if(p.alive)G.bound(s.geometry,p,BALL_R);
 const cutDistance=BALL_R*.92,cutSq=cutDistance*cutDistance;
 for(const own of b){if(!own.alive)continue;let w=0;for(const th of own.threads){
  let cutter=null;
  for(const p of b){if(p===own||!p.alive)continue;
   // sample the moving line and ball at current and previous positions.
   if(distanceToSegmentSq(p.x,p.y,own.x,own.y,th.x,th.y)<=cutSq||distanceToSegmentSq(p.px,p.py,own.px,own.py,th.x,th.y)<=cutSq){cutter=p;break}
  }
  if(cutter){cutter.cut++;cutter.lastCut=s.time;s.totalCuts++;if(keepEvents&&s.events.length<30)s.events.push({type:'cut',x:cutter.x,y:cutter.y,id:own.id})}else own.threads[w++]=th
 }own.threads.length=w}
 for(const p of b){if(p.alive&&p.threads.length===0){p.alive=false;p.eliminatedAt=s.time;if(keepEvents)s.events.push({type:'eliminate',x:p.x,y:p.y,id:p.id})}}
 const survivors=b.filter(p=>p.alive);if(survivors.length<=1){s.done=true;s.winner=survivors[0]?.id??null}return s;
}
function evaluate(seed,config,max=MAX_VIDEO-INTRO-OUTRO){
 let s=create(seed,config),limit=Math.floor(max/DT);
 while(!s.done&&s.tick<limit)step(s);
 const duration=INTRO+s.time+OUTRO;
 return {seed:String(seed),config:s.config,duration,battleTime:s.time,winner:s.winner,valid:s.done&&s.winner!==null&&duration>=MIN_VIDEO&&duration<=MAX_VIDEO,finished:s.done,eliminations:s.balls.filter(p=>!p.alive).map(p=>({id:p.id,time:p.eliminatedAt})).sort((a,b)=>a.time-b.time),cuts:s.totalCuts,hits:s.totalHits};
}
function clone(s){return {...s,config:{...s.config},balls:s.balls.map(b=>({...b,threads:b.threads.map(a=>({...a}))})),events:[]}}
function seek(seed,config,battleTime){const s=create(seed,config);while(!s.done&&s.tick<Math.floor(battleTime/DT))step(s);return s}
return {G,DT,INTRO,OUTRO,MIN_VIDEO,MAX_VIDEO,R,BALL_R,PALETTE,options,create,step,evaluate,clone,seek,hash,random};
});
