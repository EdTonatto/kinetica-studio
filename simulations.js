(function(root,factory){const node=typeof module==='object',v=factory(node?require('./engine.js'):root.Kinetica,node?[require('./modes/territory.js'),require('./modes/ring.js'),require('./modes/race.js'),require('./modes/poly.js'),require('./modes/tiles.js'),require('./modes/mega.js'),require('./core/game.js')]:[root.KineticaTerritory,root.KineticaRing,root.KineticaRace,root.KineticaPoly,root.KineticaTiles,root.KineticaMega,root.KineticaCore]);if(node)module.exports=v;else root.KineticaModes=v})(globalThis,function(K,modules){
'use strict';
const thread={id:'thread',title:'Thread Arena',metric:'Fios',complexity:'Fios iniciais por esfera',variation:'Abertura do leque',rule:'+3 fios por impacto',goal:'Which color will win?',score:(s,b)=>b.threads.length,label:(s,b)=>String(b.threads.length),max:s=>s.config.threads};
const registry=Object.fromEntries([thread,...modules].map(m=>[m.id,m]));
const modeOf=c=>registry[c?.mode]?c.mode:'thread',moduleFor=c=>registry[modeOf(c)];
function options(o={}){const mode=modeOf(o),c=K.options({...o,mode});if(mode==='territory')return {...c,mode,...registry.territory.options(o)};if(mode==='core'){delete c.arenaShape;delete c.arenaRotation;const shape={circle:'Círculo',square:'Quadrado',rectangle:'Retângulo',triangle:'Triângulo',pentagon:'Pentágono',hexagonal:'Hexágono',octagon:'Octógono',diamond:'Losango',star:'Estrela',cross:'Cruz',irregular:'Irregular',fullscreen:'Vertical (9:16)',procedural:'Procedural',random:'Aleatório'}[o.arenaShape];return {...c,mode,count:1,core:(typeof module==='object'?require('./core/arena'):globalThis.CoreArena).options(shape?{...o.core,shape}:o.core)}};return mode==='mega'?{...c,mode,count:1,...registry.mega.options(o)}:mode==='thread'?c:{...c,mode}}
function create(seed,o){const c=options(o),m=moduleFor(c);return m===thread?K.create(seed,c):m.create(seed,c)}
function step(s,keep=false){const m=moduleFor(s.config);if(m===thread)return K.step(s,keep);if(s.done)return s;s.tick++;s.time=s.tick*K.DT;s.events.length=0;m.step(s,keep);return s}
function evaluateOnce(seed,o,max=K.MAX_VIDEO-K.INTRO-K.OUTRO){const c=options(o);if(modeOf(c)==='thread')return K.evaluate(seed,c,max);if(c.mode==='core')max=96.5;if(c.frontier)max=Math.min(max,c.frontier.max-K.INTRO-K.OUTRO);const s=create(seed,c);while(!s.done&&s.tick<Math.floor(max/K.DT))step(s);const duration=K.INTRO+s.time+K.OUTRO;return {seed:String(seed),config:c,duration,battleTime:s.time,winner:s.winner,valid:s.done&&(s.winner!==null||c.mode==='poly')&&duration>=(c.frontier?.min??K.MIN_VIDEO)&&duration<=(c.frontier?.max??(c.mode==='core'?100:K.MAX_VIDEO))&&(!(c.mode==="core"&&c.core.entryChallenge)||(s.firstEntryTick!==null&&K.INTRO+s.firstEntryTick*K.DT>=c.core.entryMin&&K.INTRO+s.firstEntryTick*K.DT<=c.core.entryMax)),finished:s.done,eliminations:s.balls.filter(b=>!b.alive).map(b=>({id:b.id,time:b.eliminatedAt})).sort((a,b)=>a.time-b.time),cuts:s.totalCuts,hits:s.totalHits,...(c.mode==="core"&&c.core.entryChallenge?{firstEntryTime:s.firstEntryTick===null?null:K.INTRO+s.firstEntryTick*K.DT}:{})}}
// Calibrate only a global, color-independent pace. Never change winner or
// accept an unfinished/out-of-range battle. Persist the chosen pace for replay.
function evaluate(seed,o,max=K.MAX_VIDEO-K.INTRO-K.OUTRO){
 const c=options(o);
 if(!c.frontier||c.frontier.pace!==undefined)return evaluateOnce(seed,c,max);
 const f=c.frontier,paceList=f.adaptive?[1,1.5,.7,2.2,.45,3.2,.3,4.5,.18,1.2,2.7,3.8,5]:[1];
 let best=null;const target=(f.min+f.max)/2;
 for(const pace of paceList){
  const a=evaluateOnce(seed,{...c,frontier:{...f,pace}},max);
  if(a.valid)return a;
  if(!best||a.finished&&(!best.finished||Math.abs(a.duration-target)<Math.abs(best.duration-target)))best=a;
 }
 return best;
}
function seek(seed,c,t){const s=create(seed,c);while(!s.done&&s.tick<Math.floor(t/K.DT+1e-6))step(s);return s}
function clone(s){return modeOf(s.config)==='thread'?K.clone(s):structuredClone(s)}
return {...K,registry,modeOf,moduleFor,options,create,step,evaluate,seek,clone};
});


