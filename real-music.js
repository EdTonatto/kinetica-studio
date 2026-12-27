(function(root,factory){const v=factory();if(typeof module==='object')module.exports=v;else root.KineticaRealMusic=v})(globalThis,function(){
'use strict';
const BEHAVIORS=['continuous','trigger','advance','filter','unlock'],EVENTS=['auto','all','wall','cut','eliminate'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const num=(x,d,a,b)=>Number.isFinite(+x)&&x!==null?clamp(+x,a,b):d;
function config(o={}){return {behavior:BEHAVIORS.includes(o.behavior)?o.behavior:'filter',event:EVENTS.includes(o.event)?o.event:'auto',start:num(o.start,0,0,600),window:num(o.window,.35,.08,2),musicVolume:num(o.musicVolume,.8,0,1),effectsVolume:num(o.effectsVolume,.25,0,1),loop:o.loop===true}}
function downmix(buffer){
 if(!buffer||!buffer.length||buffer.duration>600)throw Error('Escolha uma faixa de até 10 minutos.');
 const data=new Float32Array(buffer.length),n=buffer.numberOfChannels;
 for(let c=0;c<n;c++){const ch=buffer.getChannelData(c);for(let i=0;i<data.length;i++)data[i]+=ch[i]/n}
 if(!data.some(v=>Math.abs(v)>1e-5))throw Error('O arquivo de áudio está silencioso.');
 return {data,rate:buffer.sampleRate,duration:buffer.duration}
}
// The same deterministic PCM is used by the preview, WebCodecs and MediaRecorder.
// Processing is linear in samples and events; the original file is never sent to a server.
function synthesize(timeline,rate,source,opts,effects){
 const c=config(opts),n=Math.ceil(timeline.duration*rate),out=new Float32Array(n);
 const data=source?.data,srcRate=source?.rate||rate,len=data?.length||0,start=Math.min(Math.round(c.start*srcRate),Math.max(0,len-1)),available=len-start;
 const event=c.event==='auto'?(timeline.mode==='mega'?'cut':'all'):c.event;
 const events=timeline.events.filter(e=>event==='all'||e.type===event).slice().sort((a,b)=>a.time-b.time);
 const progressEvents=timeline.events.filter(e=>e.type==='cut'||(!timeline.totals?.cut&&e.type==='wall')).slice().sort((a,b)=>a.time-b.time);
 const total=progressEvents.reduce((sum,e)=>sum+(e.count||1),0)||1;
 const battleEnd=timeline.battleEnd??Math.max(0,timeline.duration-2.5);
 const gated=c.behavior==='trigger'||c.behavior==='advance',filtered=c.behavior==='filter'||c.behavior==='unlock';
 const hold=Math.round(c.window*rate),attack=1-Math.exp(-1/(rate*.012)),release=1-Math.exp(-1/(rate*.055));
 const step=srcRate/rate,filterA=1-Math.exp(-2*Math.PI*350/rate);
 let ei=0,pi=0,progress=0,gateUntil=-1,env=0,low=0,phase=0,openness=0;
 for(let i=0;i<n;i++){
  const t=i/rate;
  while(ei<events.length&&events[ei].time<=t+1e-9){gateUntil=Math.max(gateUntil,i+hold);ei++}
  while(pi<progressEvents.length&&progressEvents[pi].time<=t+1e-9){progress+=(progressEvents[pi++].count||1)}
  const final=t>=battleEnd,open=final||i<gateUntil;
  const target=gated?(open?1:0):1;
  env+=(target-env)*(target>env?attack:release);
  const pos=c.behavior==='advance'?phase:i*step;
  let sample=0;
  if(available>1&&(pos<available||c.loop)){
   const p=c.loop?pos%available:pos,j=Math.floor(p),f=p-j,k=Math.min(available-1,j+1);
   sample=data[start+j]*(1-f)+data[start+k]*f;
   // A tiny edge fade avoids clicks at file boundaries and loop seams.
   const edge=Math.min(1,p/(srcRate*.008),(available-p)/(srcRate*.008));sample*=Math.max(0,edge)
  }
  if(c.behavior==='advance'&&open)phase+=step;
  low+=filterA*(sample-low);
  const p=clamp(progress/total,0,1);
  const wanted=final?1:c.behavior==='unlock'?Math.max(p,open?.72:0):open?1:0;
  openness+=(wanted-openness)*(wanted>openness?attack:release);
  const music=filtered?(low+(sample-low)*openness)*(.38+.62*openness):sample*env;
  const x=music*c.musicVolume+(effects?.[i]||0)*c.effectsVolume;
  out[i]=clamp(x,-1,1);
 }
 return out
}
return {BEHAVIORS,EVENTS,config,downmix,synthesize};
});
