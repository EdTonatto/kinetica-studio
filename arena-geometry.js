// Shared, deterministic arena geometry. Coordinates are normalized world units.
// Polygons are counter-clockwise and star-shaped around the origin.
(function(root,factory){const v=factory();if(typeof module==='object')module.exports=v;else root.ArenaGeometry=v})(globalThis,function(){
'use strict';
const TAU=Math.PI*2,EPS=1e-8;
const SHAPES=['circle','square','rectangle','triangle','pentagon','hexagonal','octagon','diamond','star','cross','irregular','fullscreen','procedural','random'];
const LABELS={circle:'Circular',square:'Quadrada',rectangle:'Retangular',triangle:'Triangular',pentagon:'Pentagonal',hexagonal:'Hexagonal',octagon:'Octogonal',diamond:'Losango',star:'Estrela',cross:'Cruz',irregular:'Irregular',fullscreen:'Vertical (9:16)',procedural:'Procedural',random:'Aleatória'};
function native(mode){return mode==='territory'?'square':mode==='race'?'rectangle':'circle'}
function options(o={},mode=o.mode){const shape=o.arenaShape;const rotation=Number.isFinite(+o.arenaRotation)?((Math.round(+o.arenaRotation)%360)+360)%360:0;if(!SHAPES.includes(shape)||shape===native(mode)&&(!rotation||shape==='circle'))return {};return {arenaShape:shape,...(rotation&&shape!=='circle'?{arenaRotation:rotation}:{})}}
function random(seed){let h=2166136261;for(const c of String(seed)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return ()=>{h=(Math.imul(h,1664525)+1013904223)>>>0;return h/4294967296}}
function chosen(shape,seed){if(shape!=='random')return shape;const choices=SHAPES.filter(v=>!['random','procedural'].includes(v));return choices[Math.floor(random('arena:'+seed)()*choices.length)]}
function regular(n,start=-Math.PI/2){return Array.from({length:n},(_,i)=>[Math.cos(start+TAU*i/n),Math.sin(start+TAU*i/n)])}
function points(shape,seed=''){
 switch(chosen(shape,seed)){
 case 'square':return [[-.82,-.82],[.82,-.82],[.82,.82],[-.82,.82]];
 case 'rectangle':return [[-1,-.66],[1,-.66],[1,.66],[-1,.66]];
 case 'fullscreen':return [[-.5625,-1],[.5625,-1],[.5625,1],[-.5625,1]];
 case 'triangle':return regular(3);
 case 'pentagon':return regular(5);
 case 'hexagonal':return regular(6,Math.PI/6);
 case 'octagon':return regular(8,Math.PI/8);
 case 'diamond':return regular(4);
 case 'star':return Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,r=i%2?.61:1;return [r*Math.cos(a),r*Math.sin(a)]});
 case 'cross':return [[-.42,-1],[.42,-1],[.42,-.42],[1,-.42],[1,.42],[.42,.42],[.42,1],[-.42,1],[-.42,.42],[-1,.42],[-1,-.42],[-.42,-.42]];
 case 'irregular':return [[-.25,-.94],[.48,-.78],[.95,-.22],[.73,.63],[.12,1],[-.62,.70],[-.97,.05],[-.70,-.68]];
 case 'procedural':{const rng=random('arena:'+seed),n=7+Math.floor(rng()*5);return Array.from({length:n},(_,i)=>{const a=TAU*i/n+(.5-rng())*.2,r=.62+rng()*.38;return [r*Math.cos(a),r*Math.sin(a)]})}
 default:return null;
 }
}
function make(shape,seed,rotation=0){shape=chosen(shape,seed);let vertices=points(shape,seed);if(vertices&&rotation){const a=rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a);vertices=vertices.map(([x,y])=>[x*c-y*s,x*s+y*c]);const fit=Math.max(1,...vertices.flat().map(Math.abs));vertices=vertices.map(([x,y])=>[x/fit,y/fit])}if(!vertices)return {shape:'circle',vertices:null,edges:null,max:1,min:1};
 const edges=vertices.map(([x,y],i)=>{const [bx,by]=vertices[(i+1)%vertices.length],dx=bx-x,dy=by-y,len=Math.hypot(dx,dy);return {x,y,bx,by,dx,dy,len,nx:dy/len,ny:-dx/len}});
 // All edges have the origin on their inner side (including concave presets).
 return {shape,vertices,edges,max:Math.max(...vertices.map(p=>Math.hypot(...p))),min:Math.min(...edges.map(e=>e.x*e.nx+e.y*e.ny))};
}
function geometry(config,seed){return config.arenaShape?make(config.arenaShape,seed,config.arenaRotation):null}
function closestSegment(x,y,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy,u=l?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/l)):0;const qx=ax+u*dx,qy=ay+u*dy;return {x:qx,y:qy,d:Math.hypot(x-qx,y-qy)}}
function radius(g,a){if(!g?.edges)return 1;const ux=Math.cos(a),uy=Math.sin(a);let r=Infinity;for(const e of g.edges){const den=ux*e.nx+uy*e.ny;if(den<=EPS)continue;const d=(e.x*e.nx+e.y*e.ny)/den,x=ux*d,y=uy*d;const u=((x-e.x)*e.dx+(y-e.y)*e.dy)/(e.len*e.len);if(u>=-EPS&&u<=1+EPS)r=Math.min(r,d)}return Number.isFinite(r)?r:1}
function point(g,a,r=1){const d=r*radius(g,a);return [Math.cos(a)*d,Math.sin(a)*d]}
function signed(g,x,y,r=1){if(!g?.edges)return Math.hypot(x,y)-r;let d=Infinity;for(const e of g.edges){const q=closestSegment(x,y,e.x*r,e.y*r,e.bx*r,e.by*r);if(q.d<d)d=q.d}return Math.hypot(x,y)>r*radius(g,Math.atan2(y,x))+EPS?d:-d}
function contains(g,x,y,clear=0){return signed(g,x,y)<=-clear+EPS}
function spawn(g,a,r,clear){if(!g)return point(null,a,r);let p=point(g,a,r);while(!contains(g,p[0],p[1],clear)&&r>.02){r*=.85;p=point(g,a,r)}return p}
function bound(g,b,clear,elasticity=1){if(!g?.edges){const d=Math.hypot(b.x,b.y),limit=1-clear;if(d<=limit)return null;const nx=b.x/d,ny=b.y/d;b.x=nx*(limit-EPS);b.y=ny*(limit-EPS);const v=b.vx*nx+b.vy*ny;if(v<=0)return null;b.vx-=(1+elasticity)*v*nx;b.vy-=(1+elasticity)*v*ny;return {angle:Math.atan2(ny,nx),x:nx,y:ny}}
 let hit=null;
 for(let j=0;j<10;j++){let best=null;for(const e of g.edges){const q=closestSegment(b.x,b.y,e.x,e.y,e.bx,e.by);if(!best||q.d<best.d)best={...q,e}}
  const outside=Math.hypot(b.x,b.y)>radius(g,Math.atan2(b.y,b.x))+EPS;if(!outside&&best.d>=clear-EPS)break;
  let nx,ny;if(!outside&&best.d>EPS){nx=(best.x-b.x)/best.d;ny=(best.y-b.y)/best.d}else{nx=best.e.nx;ny=best.e.ny}
  b.x=best.x-nx*(clear+EPS);b.y=best.y-ny*(clear+EPS);const v=b.vx*nx+b.vy*ny;
  if(v>0){b.vx-=(1+elasticity)*v*nx;b.vy-=(1+elasticity)*v*ny;hit={angle:Math.atan2(best.y,best.x),x:best.x,y:best.y}}
 }
 // Rare sharp corner / pair-overlap recovery: move toward the guaranteed interior.
 for(let i=0;i<32&&!contains(g,b.x,b.y,clear);i++){b.x*=.97;b.y*=.97}return hit
}
// Angular interval on a polygon: endpoints plus all corners strictly between.
function arcPoints(g,r,start,end){const out=[{a:start,p:point(g,start,r)}];for(const [x,y] of g.vertices){let a=Math.atan2(y,x);a+=TAU*Math.ceil((start-a)/TAU);if(a>start+EPS&&a<end-EPS)out.push({a,p:[x*r,y*r]})}out.push({a:end,p:point(g,end,r)});return out.sort((a,b)=>a.a-b.a).map(v=>v.p)}
function arc(g,ctx,r,start,end){if(!g?.vertices){ctx.arc(0,0,r,start,end);return}arcPoints(g,r,start,end).forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))}
function path(g,ctx,r,x=0,y=0){if(!g?.vertices){ctx.arc(x,y,r,0,TAU);return}g.vertices.forEach(([vx,vy],i)=>i?ctx.lineTo(x+vx*r,y+vy*r):ctx.moveTo(x+vx*r,y+vy*r));ctx.closePath()}
function closestArc(g,r,a,gap,x,y){const p=arcPoints(g,r,a+gap,a+TAU-gap);let best=null;for(let i=1;i<p.length;i++){const q=closestSegment(x,y,...p[i-1],...p[i]);if(!best||q.d<best.d)best=q}return best}
// Exact outward ray/polygon boundary crossing, including concave edges.
function outward(g,x,y,vx,vy,r){let best={t:Infinity,nx:0,ny:0};for(const e of g.edges){const v=vx*e.nx+vy*e.ny;if(v<=EPS)continue;const t=(r*(e.x*e.nx+e.y*e.ny)-x*e.nx-y*e.ny)/v;if(t<-EPS||t>=best.t)continue;const qx=x+vx*t-e.x*r,qy=y+vy*t-e.y*r,u=(qx*e.dx+qy*e.dy)/(e.len*e.len*r);if(u>=-EPS&&u<=1+EPS)best={t:Math.max(0,t),nx:e.nx,ny:e.ny}}return best}
return {SHAPES,LABELS,native,options,make,geometry,point,radius,signed,contains,spawn,bound,path,arc,arcPoints,closestArc,closestSegment,outward};
});
