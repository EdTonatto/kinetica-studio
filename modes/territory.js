(function(root,factory){const v=factory(typeof module==='object'?require('./common.js'):root.KineticaCommon);if(typeof module==='object')module.exports=v;else root.KineticaTerritory=v})(globalThis,function({K,base,cut,wall,finish,clamp}){
const id='territory', R=K.BALL_R, LIMIT=1-R;
function create(seed,c){
 const {s,rng}=base(seed,c,id);s.size=24+Math.round(c.threads/12);s.cells=new Int8Array(s.size*s.size);s.capacity=s.cells.length;s.collisions=0;s.collapse=null;s.roundInterval=(35+rng()*18)/(c.count-1);s.nextCollapse=9+s.roundInterval;
 for(const b of s.balls){b.x=.56*Math.cos(b.angle);b.y=.56*Math.sin(b.angle);const a=b.angle+Math.PI/2+rng()*1.8;b.vx=Math.cos(a)*c.speed*(.95+rng()*.3);b.vy=Math.sin(a)*c.speed*(.95+rng()*.3);b.tie=rng();b.speed=Math.hypot(b.vx,b.vy)}
 // Every color owns a contiguous region from the first frame.
 for(let k=0;k<s.capacity;k++){const x=(k%s.size+.5)*2/s.size-1,y=(Math.floor(k/s.size)+.5)*2/s.size-1;const b=nearest(s,x,y);s.cells[k]=b.id;b.score++}
 return s
}
function nearest(s,x,y,exclude=-1){let best=null,d=Infinity;for(const b of s.balls){if(!b.alive||b.id===exclude||b.collapsing)continue;const q=(b.x-x)**2+(b.y-y)**2;if(q<d){d=q;best=b}}return best}
function claim(s,k,b,sonic=true){const old=s.cells[k];if(old===b.id)return;if(old>=0)s.balls[old].score--;s.cells[k]=b.id;b.score++;if(sonic)cut(s,b)}
function paint(s,b){if(b.collapsing)return;const n=s.size,x=Math.floor((b.x+1)*n/2),y=Math.floor((b.y+1)*n/2),radius=s.config.spread>.15?2:1;for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){if(i*i+j*j>radius*radius||x+i<0||x+i>=n||y+j<0||y+j>=n)continue;claim(s,(y+j)*n+x+i,b)}}
function bounds(s,b,keep){let hit=false;for(const [p,v] of [['x','vx'],['y','vy']]){if(b[p]>LIMIT){b[p]=LIMIT;if(b[v]>0){b[v]=-b[v];hit=true}}else if(b[p]<-LIMIT){b[p]=-LIMIT;if(b[v]<0){b[v]=-b[v];hit=true}}}if(hit){b.impactAt=s.time;wall(s,b,keep)}}
function collide(s,a,b,keep){let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>=2*R)return;if(d<1e-8){dx=1;dy=0;d=1e-8}const nx=dx/d,ny=dy/d,over=(2*R-d)/2+.00001;a.x-=nx*over;a.y-=ny*over;b.x+=nx*over;b.y+=ny*over;const rel=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;if(rel>0){a.vx-=rel*nx;a.vy-=rel*ny;b.vx+=rel*nx;b.vy+=rel*ny;a.impactAt=b.impactAt=s.time;s.collisions++;wall(s,a,keep)}}
function eliminate(s,b,keep){b.alive=false;b.collapsing=false;b.eliminatedAt=s.time;if(keep)s.events.push({type:'eliminate',id:b.id,x:b.x,y:b.y});if(s.collapse?.id===b.id)s.collapse=null}
function startCollapse(s,b){b.collapsing=true;const cells=[];for(let k=0;k<s.capacity;k++)if(s.cells[k]===b.id)cells.push(k);cells.sort((a,z)=>{const d=k=>((k%s.size+.5)*2/s.size-1-b.x)**2+((Math.floor(k/s.size)+.5)*2/s.size-1-b.y)**2;return d(z)-d(a)||a-z});s.collapse={id:b.id,cells,cursor:0,start:s.time};s.nextCollapse=s.time+s.roundInterval}
function step(s,keep){
 const alive=s.balls.filter(b=>b.alive);for(const b of alive){b.x+=b.vx*K.DT;b.y+=b.vy*K.DT;bounds(s,b,keep)}
 for(let k=0;k<4;k++){for(let i=0;i<alive.length;i++)for(let j=i+1;j<alive.length;j++)collide(s,alive[i],alive[j],keep);for(const b of alive)bounds(s,b,keep)}
 for(const b of alive)paint(s,b);
 // A territory drought removes the weakest color over 2.4 seconds; no timer or artificial instant win.
 // Early extinction is possible naturally; later rounds guarantee gradual knockouts instead of endless stalemates.
 if(!s.collapse&&alive.length>1&&s.time>=s.nextCollapse){const weakest=alive.reduce((a,b)=>b.score<a.score||b.score===a.score&&b.tie<a.tie?b:a);startCollapse(s,weakest)}
 if(s.collapse){const q=s.collapse,loser=s.balls[q.id],upto=Math.min(q.cells.length,Math.floor(q.cells.length*(s.time-q.start)/2.4));while(q.cursor<upto){const k=q.cells[q.cursor++];if(s.cells[k]!==loser.id)continue;const x=(k%s.size+.5)*2/s.size-1,y=(Math.floor(k/s.size)+.5)*2/s.size-1;const winner=nearest(s,x,y,loser.id);if(winner)claim(s,k,winner)}}
 for(const b of alive)if(b.score===0&&s.balls.filter(x=>x.alive).length>1)eliminate(s,b,keep);
 const survivors=s.balls.filter(b=>b.alive);if(survivors.length===1){const b=survivors[0];finish(s,b,keep)}
}
return {id,title:'Territory Wars',metric:'Território',complexity:'Densidade da malha',variation:'Largura da pintura',rule:'Roube células; a cor mais fraca perde território a cada rodada',goal:'Last color standing',create,step,score:(s,b)=>Math.round(100*b.score/s.capacity),label:(s,b)=>Math.round(100*b.score/s.capacity)+'%',max:()=>100};
});
