'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const K=require('../simulations.js'),T=require('../themes.js'),M=K.registry.mega;
const config={mode:'mega',megaRings:10000,megaTimer:true},result=K.evaluate('K-2',config),state=K.create(result.seed,result.config);
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const sandbox={K,C:K.PALETTE,T,Kinetica:K,KineticaModes:K,backgroundColor:'#08111b',arenaFill:'#0a1420',arenaBorder:'#52bcb1'};sandbox.window=sandbox;vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../simulation-render.js'),'utf8')+'\n'+src.slice(src.indexOf('function drawText('),src.indexOf('function stateAt(')),sandbox);
for(const [w,h] of [[720,1280],[1080,1920]]){
 for(const arenaOnly of [false,true]){
  const arcs=[],labels=[],fills=[];let lastArc,clips=0;
  const g=new Proxy({}, {get(obj,key){if(key==='arc')return (...a)=>{lastArc=a};if(key==='beginPath')return ()=>{lastArc=null};if(key==='stroke')return ()=>{if(lastArc)arcs.push(lastArc)};if(key==='fill')return ()=>{if(lastArc)fills.push(lastArc)};if(key==='clip')return ()=>{clips++};if(key==='fillText')return (...a)=>labels.push(a);if(key==='createLinearGradient'||key==='createRadialGradient')return ()=>({addColorStop(){}});return obj[key]||(()=>{})}});
  sandbox.render(g,w,h,state,0,result,'none',arenaOnly);
  assert.equal(clips,0,'no circular arena clipping');
  assert.ok(arcs.length<=190&&arcs.length>0);
  assert.ok(arcs.some(a=>a[2]>640),'rings reach the top and bottom beyond the old arena');
  assert.ok(arcs.every(a=>a[2]<=Math.hypot(360,1280*.507)+3));
  assert.ok(fills.every(a=>a[2]<30),'no filled arena disk');
  if(arenaOnly)assert.equal(labels.length,0);else{assert.ok(labels.some(a=>a[0]==='10000'));assert.ok(labels.some(a=>a[0]==='@oddly.seeded'))}
 }
}
assert.ok(M.visibleIndices(state,190,state.cameraRadius*2).at(-1)>M.visibleIndices(state,190).at(-1));
console.log('Mega Ring full-frame: 720/1080, viewport corner culling, no circular mask, 190 arc cap and cover rendering passed.');
