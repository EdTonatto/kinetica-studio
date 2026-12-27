(function(root,factory){const v=factory(typeof module==='object'?require('./common.js'):root.KineticaCommon);if(typeof module==='object')module.exports=v;else root.KineticaTerritory=v})(globalThis,function({K,base,cut,wall,finish,clamp}){
const id='territory', R=K.BALL_R, LIMIT=1-R;
const HZ=Math.round(1/K.DT), WARNING=5*HZ, COLLAPSE=Math.round(2.4*HZ);
function schedule(seed,count){
 const rng=K.random(id+':rounds:'+seed),total=count-1,limit=Math.floor((K.MAX_VIDEO-K.OUTRO)*HZ);
 const minGaps=Array.from({length:total-1},(_,i)=>(i===total-2?15:7)*HZ);
 const minFirst=Math.max(20*HZ,total===1?Math.ceil((K.MIN_VIDEO-K.OUTRO)*HZ):0);
 const maxFirst=Math.min(39*HZ,limit-minGaps.reduce((a,b)=>a+b,0));
 const randomBetween=(lo,hi)=>lo+Math.floor(rng()*(hi-lo+1));
 const times=[randomBetween(minFirst,maxFirst)];
 for(let i=0;i<minGaps.length;i++){
  const remaining=minGaps.slice(i+1).reduce((a,b)=>a+b,0);
  const maxGap=Math.min(minGaps[i]+(i===minGaps.length-1?6:4)*HZ,limit-times.at(-1)-remaining);
  times.push(times.at(-1)+randomBetween(minGaps[i],maxGap));
 }
 return times.map(t=>t-Math.round(K.INTRO*HZ));
}
function countdown(s){
 if(s.done)return null;const remaining=s.eliminationTicks[s.round]-s.tick;
 return remaining>0&&remaining<=WARNING?{seconds:Math.ceil(remaining/HZ),fraction:remaining/WARNING,id:s.collapse?.id??null}:null;
}
function create(seed,c){
 const {s,rng}=base(seed,c,id);s.size=24+Math.round(c.threads/12);s.cells=new Int8Array(s.size*s.size);s.capacity=s.cells.length;s.collisions=0;s.collapse=null;s.eliminationTicks=schedule(seed,c.count);s.round=0;rng(); // Preserve the original initial-velocity random stream.
 for(const b of s.balls){b.x=.56*Math.cos(b.angle);b.y=.56*Math.sin(b.angle);const a=b.angle+Math.PI/2+rng()*1.8;b.vx=Math.cos(a)*c.speed*(.95+rng()*.3);b.vy=Math.sin(a)*c.speed*(.95+rng()*.3);b.tie=rng();b.speed=Math.hypot(b.vx,b.vy)}
 // Every color owns a contiguous region from the first frame.
 for(let k=0;k<s.capacity;k++){const x=(k%s.size+.5)*2/s.size-1,y=(Math.floor(k/s.size)+.5)*2/s.size-1;const b=nearest(s,x,y);s.cells[k]=b.id;b.score++}
 return s
}
function nearest(s,x,y,exclude=-1){let best=null,d=Infinity;for(const b of s.balls){if(!b.alive||b.id===exclude||b.collapsing)continue;const q=(b.x-x)**2+(b.y-y)**2;if(q<d){d=q;best=b}}return best}
function claim(s,k,b,sonic=true){const old=s.cells[k];if(old===b.id)return;if(old>=0){const owner=s.balls[old];if(owner.score===1&&!(owner.collapsing&&s.tick>=s.eliminationTicks[s.round]))return;owner.score--;}s.cells[k]=b.id;b.score++;if(sonic)cut(s,b)}
function paint(s,b){if(b.collapsing)return;const n=s.size,x=Math.floor((b.x+1)*n/2),y=Math.floor((b.y+1)*n/2),radius=s.config.spread>.15?2:1;for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){if(i*i+j*j>radius*radius||x+i<0||x+i>=n||y+j<0||y+j>=n)continue;claim(s,(y+j)*n+x+i,b)}}
function bounds(s,b,keep){let hit=false;for(const [p,v] of [['x','vx'],['y','vy']]){if(b[p]>LIMIT){b[p]=LIMIT;if(b[v]>0){b[v]=-b[v];hit=true}}else if(b[p]<-LIMIT){b[p]=-LIMIT;if(b[v]<0){b[v]=-b[v];hit=true}}}if(hit){b.impactAt=s.time;wall(s,b,keep)}}
function collide(s,a,b,keep){let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>=2*R)return;if(d<1e-8){dx=1;dy=0;d=1e-8}const nx=dx/d,ny=dy/d,over=(2*R-d)/2+.00001;a.x-=nx*over;a.y-=ny*over;b.x+=nx*over;b.y+=ny*over;const rel=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;if(rel>0){a.vx-=rel*nx;a.vy-=rel*ny;b.vx+=rel*nx;b.vy+=rel*ny;a.impactAt=b.impactAt=s.time;s.collisions++;wall(s,a,keep)}}
function eliminate(s,b,keep){b.alive=false;b.collapsing=false;b.eliminatedAt=s.time;if(keep)s.events.push({type:'eliminate',id:b.id,x:b.x,y:b.y});if(s.collapse?.id===b.id)s.collapse=null}
function startCollapse(s,b){b.collapsing=true;const cells=[];for(let k=0;k<s.capacity;k++)if(s.cells[k]===b.id)cells.push(k);cells.sort((a,z)=>{const d=k=>((k%s.size+.5)*2/s.size-1-b.x)**2+((Math.floor(k/s.size)+.5)*2/s.size-1-b.y)**2;return d(z)-d(a)||a-z});s.collapse={id:b.id,cells,cursor:0,start:s.tick}}
function step(s,keep){
 const alive=s.balls.filter(b=>b.alive);for(const b of alive){b.x+=b.vx*K.DT;b.y+=b.vy*K.DT;bounds(s,b,keep)}
 for(let k=0;k<4;k++){for(let i=0;i<alive.length;i++)for(let j=i+1;j<alive.length;j++)collide(s,alive[i],alive[j],keep);for(const b of alive)bounds(s,b,keep)}
 for(const b of alive)paint(s,b);
 // The warning starts five seconds before the scheduled knockout. Keep one
 // cell per active color until its round ends; territory remains contested.
 const deadline=s.eliminationTicks[s.round];
 if(!s.collapse&&alive.length>1&&s.tick>=deadline-COLLAPSE){const weakest=alive.reduce((a,b)=>b.score<a.score||b.score===a.score&&b.tie<a.tie?b:a);startCollapse(s,weakest)}
 if(s.collapse){
  const q=s.collapse,loser=s.balls[q.id],upto=Math.min(q.cells.length,Math.floor(q.cells.length*(s.tick-q.start)/COLLAPSE));
  const transfer=k=>{if(s.cells[k]!==loser.id)return;const x=(k%s.size+.5)*2/s.size-1,y=(Math.floor(k/s.size)+.5)*2/s.size-1;const winner=nearest(s,x,y,loser.id);if(winner)claim(s,k,winner)};
  while(q.cursor<upto)transfer(q.cells[q.cursor++]);
  if(s.tick>=deadline){for(const k of q.cells)transfer(k);eliminate(s,loser,keep);s.round++}
 }
 const survivors=s.balls.filter(b=>b.alive);if(survivors.length===1){const b=survivors[0];finish(s,b,keep)}
}
return {id,title:'Territory Wars',metric:'Território',complexity:'Densidade da malha',variation:'Largura da pintura',rule:'Roube células; a cor mais fraca é eliminada após a contagem de 5 s',goal:'Last color standing',create,step,countdown,score:(s,b)=>Math.round(100*b.score/s.capacity),label:(s,b)=>Math.round(100*b.score/s.capacity)+'%',max:()=>100};
});
