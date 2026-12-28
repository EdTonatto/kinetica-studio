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
 if(s.config.frontier)return null;
 if(s.done)return null;const remaining=s.eliminationTicks[s.round]-s.tick;
 return remaining>0&&remaining<=WARNING?{seconds:Math.ceil(remaining/HZ),fraction:remaining/WARNING,id:s.collapse?.id??null}:null;
}
function create(seed,c){
 const {s,rng}=base(seed,c,id);s.size=24+Math.round(c.threads/12);s.cells=new Int8Array(s.size*s.size);s.capacity=s.cells.length;s.collisions=0;s.collapse=null;s.eliminationTicks=schedule(seed,c.count);s.round=0;rng(); // Preserve the original initial-velocity random stream.
 for(const b of s.balls){b.x=.56*Math.cos(b.angle);b.y=.56*Math.sin(b.angle);const a=b.angle+Math.PI/2+rng()*1.8;b.vx=Math.cos(a)*c.speed*(.95+rng()*.3);b.vy=Math.sin(a)*c.speed*(.95+rng()*.3);b.tie=rng();b.speed=Math.hypot(b.vx,b.vy);if(s.geometry)[b.x,b.y]=K.G.spawn(s.geometry,b.angle,.56,R)}
 // Every color owns a contiguous region from the first frame.
 for(let k=0;k<s.cells.length;k++){const x=(k%s.size+.5)*2/s.size-1,y=(Math.floor(k/s.size)+.5)*2/s.size-1;if(s.geometry&&K.G.signed(s.geometry,x,y)>Math.SQRT2/s.size){s.cells[k]=-2;s.capacity--;continue}const b=nearest(s,x,y);s.cells[k]=b.id;b.score++}
 if(c.frontier){s.frontierRng=K.hash(id+":"+seed);s.eliminationTicks=[];}
 return s
}
function nearest(s,x,y,exclude=-1){let best=null,d=Infinity;for(const b of s.balls){if(!b.alive||b.id===exclude||b.collapsing)continue;const q=(b.x-x)**2+(b.y-y)**2;if(q<d){d=q;best=b}}return best}
function claim(s,k,b,sonic=true){const old=s.cells[k];if(old===b.id||old===-2)return;if(old>=0){const owner=s.balls[old];if(owner.score===1&&!(owner.collapsing&&s.tick>=s.eliminationTicks[s.round]))return;owner.score--;}s.cells[k]=b.id;b.score++;if(sonic)cut(s,b)}
function paint(s,b){if(b.collapsing)return;const n=s.size,x=Math.floor((b.x+1)*n/2),y=Math.floor((b.y+1)*n/2),radius=s.config.spread>.15?2:1;for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){if(i*i+j*j>radius*radius||x+i<0||x+i>=n||y+j<0||y+j>=n)continue;claim(s,(y+j)*n+x+i,b)}}
function legal(s,x,y){return s.geometry?K.G.contains(s.geometry,x,y,R):Math.abs(x)<=LIMIT&&Math.abs(y)<=LIMIT}
function bounds(s,b,keep){if(s.geometry){if(K.G.bound(s.geometry,b,R)){b.impactAt=s.time;wall(s,b,keep)}return}let hit=false;for(const [p,v] of [['x','vx'],['y','vy']]){if(b[p]>LIMIT){b[p]=LIMIT;if(b[v]>0){b[v]=-b[v];hit=true}}else if(b[p]<-LIMIT){b[p]=-LIMIT;if(b[v]<0){b[v]=-b[v];hit=true}}}if(hit){b.impactAt=s.time;wall(s,b,keep)}}
function collide(s,a,b,keep){let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>=2*R)return;if(d<1e-8){dx=1;dy=0;d=1e-8}const nx=dx/d,ny=dy/d,over=(2*R-d)/2+.00001;a.x-=nx*over;a.y-=ny*over;b.x+=nx*over;b.y+=ny*over;const rel=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;if(rel>0){a.vx-=rel*nx;a.vy-=rel*ny;b.vx+=rel*nx;b.vy+=rel*ny;a.impactAt=b.impactAt=s.time;s.collisions++;wall(s,a,keep)}}
function eliminate(s,b,keep){b.alive=false;b.collapsing=false;b.eliminatedAt=s.time;if(keep)s.events.push({type:'eliminate',id:b.id,x:b.x,y:b.y});if(s.collapse?.id===b.id)s.collapse=null}
function startCollapse(s,b){b.collapsing=true;const cells=[];for(let k=0;k<s.cells.length;k++)if(s.cells[k]===b.id)cells.push(k);cells.sort((a,z)=>{const d=k=>((k%s.size+.5)*2/s.size-1-b.x)**2+((Math.floor(k/s.size)+.5)*2/s.size-1-b.y)**2;return d(z)-d(a)||a-z});s.collapse={id:b.id,cells,cursor:0,start:s.tick}}
function classicStep(s,keep){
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
// Frontier is a separate ruleset: never execute the classic scheduled collapse.
function options(o){
 if(!o.frontier)return {};
 const f=o.frontier===true?{}:o.frontier;
 const num=(v,d,lo,hi)=>Number.isFinite(+v)&&v!==null&&v!==''?clamp(+v,lo,hi):d;
 const min=num(f.min,60,30,90),max=num(f.max,90,min,90);
 return {frontier:{shape:['circle','square','directional'].includes(f.shape)?f.shape:'directional',
  radius:Math.round(num(f.radius,3,1,5)),elasticity:num(f.elasticity,1,.7,1),
  adaptive:f.adaptive!==false,sudden:f.sudden!==false,connected:f.connected!==false,min,max,
  ...(Number.isFinite(f.pace)?{pace:num(f.pace,1,.18,5)}:{})}};
}
function overlaps(s,b,x=b.x,y=b.y){
 const n=s.size,w=2/n,found=[];
 for(let j=Math.max(0,Math.floor((y-R+1)/w));j<=Math.min(n-1,Math.floor((y+R+1)/w));j++)
 for(let i=Math.max(0,Math.floor((x-R+1)/w));i<=Math.min(n-1,Math.floor((x+R+1)/w));i++){
  const k=j*n+i;if(s.cells[k]===b.id||s.cells[k]===-2)continue;
  const qx=clamp(x,i*w-1,(i+1)*w-1),qy=clamp(y,j*w-1,(j+1)*w-1);
  const dx=x-qx,dy=y-qy;
  if(dx*dx+dy*dy<R*R-1e-12)found.push({k,dx,dy});
 }
 return found;
}
function neighbors(k,n){const x=k%n,y=Math.floor(k/n);return [x>0?k-1:-1,x<n-1?k+1:-1,y>0?k-n:-1,y<n-1?k+n:-1].filter(k=>k>=0)}
function random(s){s.frontierRng=(Math.imul(s.frontierRng,1664525)+1013904223)>>>0;return s.frontierRng/4294967296}
// An impact has a bounded brush, anchored to the actual intersected cells.
// Connected mode grows only along four-neighbor paths from the contact.
function brush(s,b,hits,nx,ny,radius){
 const n=s.size,f=s.config.frontier,allowed=new Set(),roots=hits.map(h=>h.k);
 for(const root of roots){
  const x=root%n,y=Math.floor(root/n);
  for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
   if(x+i<0||x+i>=n||y+j<0||y+j>=n)continue;
   const forward=-i*nx-j*ny,side=Math.abs(i*ny-j*nx);
   if(f.shape==='circle'&&i*i+j*j>radius*radius)continue;
   if(f.shape==='directional'&&(forward<-.5||forward>radius||side>Math.max(1,radius-forward)))continue;
   const k=(y+j)*n+x+i;if(s.cells[k]!==b.id&&s.cells[k]!==-2)allowed.add(k);
  }
 }
 if(!f.connected)return allowed;
 const queue=roots.filter(k=>allowed.has(k)),seen=new Set(queue);
 for(let p=0;p<queue.length;p++)for(const k of neighbors(queue[p],n))if(allowed.has(k)&&!seen.has(k)){seen.add(k);queue.push(k)}
 return seen;
}
function advance(s,b,dt,radius,keep,claims){
 const ox=b.x,oy=b.y,f=s.config.frontier;
 b.x+=b.vx*dt;b.y+=b.vy*dt;bounds(s,b,keep);
 const hits=overlaps(s,b);if(!hits.length)return;
 // Bisect first contact between the last safe position and the attempted one.
 let lo=0,hi=1;const tx=b.x,ty=b.y;
 for(let i=0;i<12;i++){const m=(lo+hi)/2;if(overlaps(s,b,ox+(tx-ox)*m,oy+(ty-oy)*m).length)hi=m;else lo=m}
 b.x=ox+(tx-ox)*lo;b.y=oy+(ty-oy)*lo;
 const contacts=overlaps(s,b,ox+(tx-ox)*hi,oy+(ty-oy)*hi);
 let nx=0,ny=0;
 for(const h of contacts){const d=Math.hypot(h.dx,h.dy);if(d){nx+=h.dx/d;ny+=h.dy/d}}
 const d=Math.hypot(nx,ny),v=Math.hypot(b.vx,b.vy);
 if(d>1e-7){nx/=d;ny/=d}else{nx=-b.vx/v;ny=-b.vy/v}
 let dot=b.vx*nx+b.vy*ny;
 if(dot>=0){nx=-b.vx/v;ny=-b.vy/v;dot=-v}
 b.vx-=(1+f.elasticity)*dot*nx;b.vy-=(1+f.elasticity)*dot*ny;
 // Seeded tiny angular variation to avoid periodic trajectories.
 const a=(random(s)-.5)*.035,vx=b.vx,vy=b.vy;
 b.vx=vx*Math.cos(a)-vy*Math.sin(a);b.vy=vx*Math.sin(a)+vy*Math.cos(a);
 b.impactAt=s.time;wall(s,b,keep);
 for(const k of brush(s,b,contacts,nx,ny,radius)){
  // Simultaneous conflicting claims cancel rather than favoring iteration order.
  if(!claims.has(k))claims.set(k,b.id);else if(claims.get(k)!==b.id)claims.set(k,-1);
 }
}
function applyClaims(s,claims,keep){
 const changed=new Map();
 // Remove proposals disconnected by simultaneous conflicts. Every new region
 // must touch existing land of its claimant, not jump across another color.
 if(s.config.frontier.connected){
  // Reject disconnected gains and splits of surviving territories. Iterate
  // because cancelling one proposal may invalidate a neighboring proposal.
  for(let changed=true;changed;){
   changed=false;
   const groups=new Map(),losers=new Set();
   for(const [k,id] of claims)if(id>=0){if(!groups.has(id))groups.set(id,new Set());groups.get(id).add(k);losers.add(s.cells[k])}
   const finalOwner=k=>claims.get(k)>=0?claims.get(k):s.cells[k];
   for(const [id,group] of groups){
    const queue=[...group].filter(k=>neighbors(k,s.size).some(q=>s.cells[q]===id&&finalOwner(q)===id)),seen=new Set(queue);
    for(let i=0;i<queue.length;i++)for(const q of neighbors(queue[i],s.size))if(group.has(q)&&!seen.has(q)){seen.add(q);queue.push(q)}
    for(const k of group)if(!seen.has(k)){claims.delete(k);changed=true}
   }
   for(const id of losers){
    if(!s.balls[id].alive)continue;
    let first=-1,total=0;
    for(let k=0;k<s.cells.length;k++)if(finalOwner(k)===id){first=k;total++}
    if(total<2)continue;
    const queue=[first],seen=new Set(queue);
    for(let i=0;i<queue.length;i++)for(const q of neighbors(queue[i],s.size))if(finalOwner(q)===id&&!seen.has(q)){seen.add(q);queue.push(q)}
    if(seen.size!==total)for(const [k,to] of claims)if(to>=0&&s.cells[k]===id){claims.delete(k);changed=true}
   }
  }
 }
 for(const [k,id] of claims){if(id<0||s.cells[k]===id)continue;const b=s.balls[id],old=s.cells[k];s.balls[old].score--;s.cells[k]=id;b.score++;changed.set(id,(changed.get(id)||0)+1)}
 for(const [id,n] of changed){const b=s.balls[id];cut(s,b,n);if(keep)s.events.push({type:'cut',id,x:b.x,y:b.y})}
}
// If the border contracts under a ball, push it to a nearby legal position.
// A ball that has lost its supporting footprint and has no local escape is out.
function recover(s,b){
 if(!overlaps(s,b).length)return true;
 const ox=b.x,oy=b.y,w=2/s.size;
 for(let r=w/8;r<=2*R+w;r+=w/8)for(let i=0;i<24;i++){
  const a=i*Math.PI/12+b.angle,x=ox+r*Math.cos(a),y=oy+r*Math.sin(a);
  if(!legal(s,x,y)||overlaps(s,b,x,y).length)continue;
  if(s.balls.some(q=>q!==b&&q.alive&&Math.hypot(q.x-x,q.y-y)<2*R))continue;
  b.x=x;b.y=y;return true;
 }
 return false;
}
function frontierStep(s,keep){
 const f=s.config.frontier,pace=f.pace??1,progress=clamp(s.time/Math.max(1,(f.min+f.max)/2-K.INTRO-K.OUTRO),0,1);
 const intensity=f.adaptive?1+.75*progress*progress:1;
 const sudden=f.sudden?1+1.2*Math.max(0,(progress-.7)/.3):1;
 const radius= Math.min(7,f.radius+Math.floor((f.adaptive?progress*1.5:0)+(f.sudden?Math.max(0,(progress-.75)*8):0)));
 const alive=s.balls.filter(b=>b.alive);
 // Gentle symmetric motor restores energy lost with inelastic settings.
 for(const b of alive){const v=Math.hypot(b.vx,b.vy);if(v>1e-8&&v<b.speed*.6){const factor=Math.min(b.speed*.6/v,1+K.DT);b.vx*=factor;b.vy*=factor}}
 // Substeps bound travel to less than a quarter of the smallest cell/radius.
 const dt=K.DT*pace*intensity*sudden,steps=Math.max(1,Math.ceil(dt*Math.max(...alive.map(b=>Math.hypot(b.vx,b.vy)))/Math.min(R/4,.5/s.size)));
 for(let j=0;j<steps&&!s.done;j++){
  const live=s.balls.filter(b=>b.alive),claims=new Map();
  for(const b of live)advance(s,b,dt/steps,radius,keep,claims);
  for(let i=0;i<live.length;i++)for(let k=i+1;k<live.length;k++){
   const a=live[i],b=live[k],ax=a.x,ay=a.y,bx=b.x,by=b.y;
   collide(s,a,b,keep);if(!legal(s,a.x,a.y)||overlaps(s,a).length){a.x=ax;a.y=ay}
   if(!legal(s,b.x,b.y)||overlaps(s,b).length){b.x=bx;b.y=by}
  }
  applyClaims(s,claims,keep);
  for(const b of live)if(!recover(s,b))eliminate(s,b,keep);
  const remaining=s.balls.filter(b=>b.alive);
  if(remaining.length<=1)finish(s,remaining[0],keep);
 }
}
function step(s,keep){return s.config.frontier?frontierStep(s,keep):classicStep(s,keep)}
return {id,title:'Territory Wars',metric:'Território',complexity:'Densidade da malha',variation:'Largura da pintura',rule:'Roube células; a cor mais fraca é eliminada após a contagem de 5 s',goal:'Last color standing',create,step,countdown,options,overlaps,score:(s,b)=>Math.round(100*b.score/s.capacity),label:(s,b)=>Math.round(100*b.score/s.capacity)+'%',max:()=>100};
});
