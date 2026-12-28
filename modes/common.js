(function(root,factory){const v=factory(typeof module==='object'?require('../engine.js'):root.Kinetica);if(typeof module==='object')module.exports=v;else root.KineticaCommon=v})(globalThis,function(K){
'use strict';
const TAU=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
function base(seed,config,mode){const rng=K.random(mode+':'+seed),s={seed:String(seed),mode,config,geometry:K.G.geometry(config,seed),balls:[],tick:0,time:0,done:false,winner:null,events:[],totalCuts:0,totalHits:0};for(let i=0;i<config.count;i++){const angle=i*TAU/config.count+rng()*.25;s.balls.push({id:i,alive:true,x:0,y:0,angle,cut:0,hits:0,score:0,lastCut:-100})}return {s,rng}}
function cut(s,b,n=1){b.cut+=n;b.lastCut=s.time;s.totalCuts+=n}
function wall(s,b,keep){b.hits++;s.totalHits++;if(keep)s.events.push({type:'wall',id:b.id,x:b.x,y:b.y})}
function finish(s,b,keep){s.done=true;s.winner=b?.id??null;if(b&&keep)s.events.push({type:'eliminate',id:b.id,x:b.x,y:b.y})}
return {K,TAU,clamp,angleDiff,base,cut,wall,finish};
});
