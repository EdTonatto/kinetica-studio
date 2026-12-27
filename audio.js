(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.KineticaAudio=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
// Original, non-musical transient: a short fiber snap with a soft air tail.
function cutTimeline(engine,result){
 const sim=engine.create(result.seed,result.config),events=[];
 while(!sim.done&&sim.time<result.battleTime){const previous=sim.totalCuts;engine.step(sim);const count=sim.totalCuts-previous;if(count>0)events.push({time:engine.INTRO+sim.time,count})}
 return {events,total:sim.totalCuts,duration:result.duration};
}
function synthesize(timeline,sampleRate=44100){
 const length=Math.ceil(timeline.duration*sampleRate),pcm=new Float32Array(length);
 // A small set of deterministic variations prevents repeated digital clicks.
 let z=0x3a893ab1;const rnd=()=>{z=(Math.imul(z,1664525)+1013904223)>>>0;return z/4294967296};
 const samples=Array.from({length:10},(_,i)=>{
  const size=Math.max(1,Math.round(sampleRate*(.024+i*.0018))),buf=new Float32Array(size);
  let low=0;const freq=620+i*79;
  for(let n=0;n<size;n++){const t=n/sampleRate,attack=Math.min(1,n/Math.max(1,sampleRate*.0008)),decay=Math.exp(-t*165);const noise=rnd()*2-1;low=low*.67+noise*.33;const crisp=noise-low*.8;const ring=Math.sin(2*Math.PI*(freq*t-2200*t*t));buf[n]=attack*decay*(.52*crisp+.34*ring+.14*Math.sin(2*Math.PI*258*t))*Math.min(1,(size-n)/Math.max(1,sampleRate*.005))}
  return buf
 });
 for(const event of timeline.events){
  // Every cut contributes a waveform, even when many happen in the same tick.
  // Spread simultaneous cuts across a few milliseconds and normalize the burst.
  const count=event.count,peak=.68/Math.sqrt(count),start=Math.round(event.time*sampleRate);
  for(let j=0;j<count;j++){const offset=Math.round(rnd()*Math.min(.010,count*.0013)*sampleRate),shape=samples[(j+Math.floor(rnd()*samples.length))%samples.length],at=start+offset;for(let n=0;n<shape.length&&at+n<length;n++)pcm[at+n]+=shape[n]*peak}
 }
 // Soft limiter preserves individual impacts without clipping or exaggerated bursts.
 for(let n=0;n<length;n++)if(pcm[n]!==0)pcm[n]=Math.tanh(pcm[n]*1.35)*.79;
 return pcm;
}
return {cutTimeline,synthesize};
});
