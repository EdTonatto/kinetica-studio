(function(root,factory){const v=factory(typeof module==='object'?require('./common.js'):root.KineticaCommon);if(typeof module==='object')module.exports=v;else root.KineticaRace=v})(globalThis,function({K,base,cut,wall,finish,clamp}){
const id='race',R=K.BALL_R,EDGE=1-R,HALF_VIEW=1.23;
// Long tracks use an elongated silhouette with open start/finish and a safe minimum width.
function profile(g){if(!g)return null;const pts=g.vertices,ys=pts?pts.map(p=>p[1]):[-1,1],lo=Math.min(...ys),hi=Math.max(...ys),rows=[];
 for(let j=0;j<=64;j++){const t=j/64,y=lo+(hi-lo)*t;let xs=[];if(!pts){const w=Math.sqrt(Math.max(0,1-y*y));xs=[-w,w]}else for(const e of g.edges){if(y<Math.min(e.y,e.by)-1e-8||y>Math.max(e.y,e.by)+1e-8)continue;if(Math.abs(e.dy)<1e-8)xs.push(e.x,e.bx);else xs.push(e.x+(y-e.y)*e.dx/e.dy)}
  const left=Math.min(...xs),right=Math.max(...xs),mid=(left+right)/2,w=Math.min(1,Math.max(0,(right-left)/2));rows.push({left:Math.max(-1,mid*.19-(.65+.35*w)),right:Math.min(1,mid*.19+(.65+.35*w))})}
 return rows}
function edgesAt(s,y){if(!s.profile)return {left:-1,right:1,dl:0,dr:0};const n=s.profile.length-1,t=clamp(y/s.length*n,0,n),i=Math.min(n-1,Math.floor(t)),u=t-i,a=s.profile[i],b=s.profile[i+1];return {left:a.left+(b.left-a.left)*u,right:a.right+(b.right-a.right)*u,dl:(b.left-a.left)*n/s.length,dr:(b.right-a.right)*n/s.length}}
function create(seed,c){
 const {s,rng}=base(seed,c,id);s.length=19+Math.round(c.threads/12);s.obstacles=[];s.cameraY=HALF_VIEW;s.gravity=.85;s.terminal=.72+c.speed*.37;s.collisions=0;s.profile=profile(s.geometry);
 // Seeded obstacle layouts, with clear gaps and a mix of open and dense rows.
 const layout=K.random(id+':layout-v2:'+seed),between=(a,b)=>a+(b-a)*layout();
 for(let y=1.05,row=0;y<s.length-.8;y+=between(.72,1.02),row++){
  const type=row%5;
  if(type===0||type===1||type===3){
   const count=3+Math.floor(layout()*3),span=between(1.25,1.62),offset=between(-.08,.08);
   for(let i=0;i<count;i++){const x=offset-span/2+i*span/(count-1)+between(-.035,.035);s.obstacles.push({kind:'peg',x,y:y+between(-.09,.09),radius:between(.043,.067),half:0,angle:0,omega:0})}
  }else if(type===2){
   const side=layout()>.5?1:-1,angle=-side*between(.24,.62);
   s.obstacles.push({kind:'ramp',x:side*between(.42,.58),y,radius:.025,half:between(.25,.36),angle,omega:0});
   s.obstacles.push({kind:'peg',x:-side*between(.24,.66),y:y+between(.08,.19),radius:between(.045,.068),half:0,angle:0,omega:0});
  }else{
   const sideShift=between(-.055,.055);
   for(const side of [-1,1])s.obstacles.push({kind:'spinner',x:side*between(.36,.53)+sideShift,y:y+between(-.065,.065),radius:.029,half:between(.16,.25),angle:layout()*Math.PI,omega:side*between(.85,1.45)});
  }
 }
 if(s.profile)for(const o of s.obstacles){const e=edgesAt(s,o.y),mid=(e.left+e.right)/2,w=(e.right-e.left)/2;o.x=mid+o.x*w*.88;o.half*=w*.85}
 for(const b of s.balls){b.x=-.82+b.id*1.64/(c.count-1);b.y=.15+(rng()-.5)*.025;b.vx=(rng()-.5)*.12;b.vy=.15+rng()*.045;b.ballRadius=R;b.progress=0;b.checkpoint=0;b.phase=rng()*Math.PI*2;b.impactAt=-10;b.lastImpactTick=-100;if(s.profile){const e=edgesAt(s,b.y);b.x=(e.left+e.right)/2+b.x*(e.right-e.left)/2}}
 return s
}
function geometry(o,t){const a=o.angle+o.omega*t,dx=Math.cos(a)*o.half,dy=Math.sin(a)*o.half;return {ax:o.x-dx,ay:o.y-dy,bx:o.x+dx,by:o.y+dy}}
function impact(s,b,keep){b.impactAt=s.time;if(s.tick-b.lastImpactTick>=4){b.lastImpactTick=s.tick;wall(s,b,keep)}}
function bounds(s,b,keep){if(s.profile){const e=edgesAt(s,b.y);for(const side of [-1,1]){const edge=side===-1?e.left:e.right,slope=side===-1?e.dl:e.dr,scale=Math.hypot(1,slope),nx=side/scale,ny=-side*slope/scale,excess=(b.x-edge)*nx+R;if(excess>0){b.x-=excess*nx;b.y-=excess*ny;const v=b.vx*nx+b.vy*ny;if(v>0){b.vx-=1.76*v*nx;b.vy-=1.76*v*ny;impact(s,b,keep)}}}if(b.y<R){b.y=R;if(b.vy<0)b.vy=-b.vy*.5}return}if(b.x<-EDGE){b.x=-EDGE;if(b.vx<0){b.vx=-b.vx*.76;impact(s,b,keep)}}else if(b.x>EDGE){b.x=EDGE;if(b.vx>0){b.vx=-b.vx*.76;impact(s,b,keep)}}if(b.y<R){b.y=R;if(b.vy<0)b.vy=-b.vy*.5}}
function contact(s,b,o,t,keep){
 const {ax,ay,bx,by}=geometry(o,t),dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy,u=l2?clamp(((b.x-ax)*dx+(b.y-ay)*dy)/l2,0,1):0;
 const qx=ax+dx*u,qy=ay+dy*u;let nx=b.x-qx,ny=b.y-qy,d=Math.hypot(nx,ny),min=R+o.radius;if(d>=min)return;
 if(d<1e-8){nx=Math.cos(b.phase);ny=-Math.abs(Math.sin(b.phase));d=1}else{nx/=d;ny/=d}const push=min-Math.hypot(b.x-qx,b.y-qy)+.00002;b.x+=nx*push;b.y+=ny*push;
 const ovx=-o.omega*(qy-o.y),ovy=o.omega*(qx-o.x),vn=(b.vx-ovx)*nx+(b.vy-ovy)*ny;
 if(vn<0){const bounce=1.34+s.config.spread*.65;b.vx-=vn*bounce*nx;b.vy-=vn*bounce*ny;if(vn<-.045)impact(s,b,keep)}
}
function pair(s,a,b,keep){let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>=2*R)return;if(d<1e-8){dx=1;dy=0;d=1e-8}const nx=dx/d,ny=dy/d,push=(2*R-d)/2+.00001;a.x-=nx*push;a.y-=ny*push;b.x+=nx*push;b.y+=ny*push;const v=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;if(v>0){const impulse=v*.84;a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;s.collisions++;impact(s,a,keep);b.impactAt=s.time}}
function step(s,keep){
 const sub=3,dt=K.DT/sub;
 for(let k=0;k<sub;k++){const t=s.time-K.DT+(k+1)*dt,prev=s.balls.map(b=>b.y);
  for(const b of s.balls){b.vx=clamp((b.vx+Math.sin(t*1.55+b.phase)*.16*dt)*(1-.22*dt),-.7,.7);b.vy=clamp(b.vy+s.gravity*dt,-.6,s.terminal);b.x+=b.vx*dt;b.y+=b.vy*dt}
  for(let pass=0;pass<3;pass++){for(const b of s.balls){for(const o of s.obstacles)if(Math.abs(b.y-o.y)<o.half+o.radius+R+.12)contact(s,b,o,t,keep);bounds(s,b,keep)}for(let i=0;i<s.balls.length;i++)for(let j=i+1;j<s.balls.length;j++)pair(s,s.balls[i],s.balls[j],keep)}
  for(const b of s.balls){bounds(s,b,keep);b.progress=Math.max(0,b.y-.15);b.score=clamp(Math.floor(100*b.progress/(s.length-.15)),0,100);const cp=Math.floor(b.progress/1.4);if(cp>b.checkpoint){cut(s,b,cp-b.checkpoint);b.checkpoint=cp}}
  const crossed=s.balls.filter(b=>b.y>=s.length).sort((a,b)=>{const f=p=>(s.length-prev[p.id])/Math.max(1e-8,p.y-prev[p.id]);return f(a)-f(b)||a.id-b.id});
  if(crossed.length){const winner=crossed[0];winner.y=s.length;winner.progress=s.length-.15;winner.score=100;s.cameraY=clamp(s.length-.3,HALF_VIEW,s.length);finish(s,winner,keep);return}
 }
 const lead=Math.max(...s.balls.map(b=>b.y)),target=clamp(lead+.34,HALF_VIEW,s.length-.3);s.cameraY+=(target-s.cameraY)*Math.min(1,4*K.DT)
}
return {id,title:'Marble Race',metric:'Percurso',complexity:'Comprimento da pista',variation:'Elasticidade dos impactos',rule:'Desça pela gravidade, desvie dos obstáculos e chegue primeiro',goal:'Reach the finish first',create,step,score:(s,b)=>b.score,label:(s,b)=>b.score+'%',max:()=>100,geometry,edgesAt};
});
