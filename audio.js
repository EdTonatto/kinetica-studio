(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.KineticaAudio=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
// Each effect is an original, non-musical synthesized transient.
const PRESETS={
 cut:[['snap','Estalo de fio'],['click','Clique cristalino'],['pluck','Puxão elástico'],['crunch','Corte seco'],['spark','Faísca']],
 wall:[['tap','Toque suave'],['knock','Batida de madeira'],['bounce','Quicada'],['metal','Toque metálico'],['thump','Impacto grave']],
 eliminate:[['dissolve','Dissolver'],['pop','Estouro'],['shatter','Fragmentação'],['drop','Queda grave'],['pulse','Pulso final']]
};
const DEFAULTS={cut:{preset:'snap',volume:.9},wall:{preset:'tap',volume:.65},eliminate:{preset:'dissolve',volume:.85}};
function settings(value={}){const out={};for(const type of Object.keys(PRESETS)){const p=value[type]||{},allowed=['off','random',...PRESETS[type].map(x=>x[0])];out[type]={preset:allowed.includes(p.preset)?p.preset:DEFAULTS[type].preset,volume:Number.isFinite(p.volume)?Math.max(0,Math.min(1,p.volume)):DEFAULTS[type].volume}}return out}
function cutTimeline(engine,result){const t=eventTimeline(engine,result);return {events:t.events.filter(e=>e.type==='cut'),total:t.totals.cut,duration:t.duration}}
function eventTimeline(engine,result){
 const sim=engine.create(result.seed,result.config),events=[],totals={cut:0,wall:0,eliminate:0};
 while(!sim.done&&sim.time<result.battleTime){const previous=sim.totalCuts,actorCuts=sim.balls.map(b=>b.cut);engine.step(sim,true);const time=engine.INTRO+sim.time,count=sim.totalCuts-previous;if(count>0){events.push({time,count,type:'cut',actors:sim.balls.map((b,i)=>({id:b.id,count:b.cut-actorCuts[i]})).filter(b=>b.count>0)});totals.cut+=count}for(const e of sim.events){if(e.type==='wall'||e.type==='eliminate'){events.push({time,count:1,type:e.type,id:e.id});totals[e.type]++}}}
 return {events,totals,duration:result.duration,seed:result.seed,winner:result.winner,count:result.config.count,intro:engine.INTRO,battleEnd:engine.INTRO+result.battleTime,mode:result.config.mode||'thread'};
}
const SHAPES={
 snap:[.037,900,150,.55,.37,0],click:[.024,2200,220,.20,.64,1],pluck:[.065,780,95,.10,.78,2],crunch:[.042,460,135,.80,.15,0],spark:[.045,3200,110,.42,.44,3],
 tap:[.065,440,72,.16,.62,1],knock:[.080,270,65,.36,.55,0],bounce:[.13,260,30,.05,.85,2],metal:[.115,1250,44,.17,.66,3],thump:[.115,105,43,.12,.85,2],
 dissolve:[.28,520,15,.55,.36,3],pop:[.095,260,45,.36,.58,2],shatter:[.21,2200,20,.81,.15,3],drop:[.29,220,15,.09,.82,2],pulse:[.22,580,21,.16,.75,1]
};
function synthesize(timeline,sampleRate=44100,config=DEFAULTS){
 const opt=settings(config),pcm=new Float32Array(Math.ceil(timeline.duration*sampleRate));let z=0x3a893ab1;const rnd=()=>{z=(Math.imul(z,1664525)+1013904223)>>>0;return z/4294967296};const cache=new Map();
 function shape(preset,variation){const key=preset+':'+variation;if(cache.has(key))return cache.get(key);const [dur,freq,decay,noiseMix,toneMix,style]=SHAPES[preset],size=Math.max(1,Math.round(sampleRate*dur)),buf=new Float32Array(size);let low=0;const f=freq*(.87+variation*.055);
  for(let n=0;n<size;n++){const t=n/sampleRate,progress=t/dur,attack=Math.min(1,n/Math.max(1,sampleRate*.0012)),env=Math.exp(-t*decay)*Math.min(1,(size-n)/Math.max(1,sampleRate*.006)),noise=rnd()*2-1;low=low*.68+noise*.32;const crisp=style===0?noise-low*.7:style===2?low:noise-low*.85;const sweep=style===2?f*t-0.40*f*t*t/dur:f*t-(style===3?.24:.1)*f*t*t/dur;const fundamental=Math.sin(2*Math.PI*sweep),partial=Math.sin(2*Math.PI*(sweep*(style===3?2.71:1.67)));const flutter=style===3?.75+.25*Math.cos(progress*39):1;buf[n]=attack*env*flutter*(noiseMix*crisp+toneMix*(fundamental*.79+partial*.21))}
  cache.set(key,buf);return buf
 }
 for(const e of timeline.events){const type=e.type||'cut',o=opt[type];if(!o||o.preset==='off'||!o.volume)continue;const choices=PRESETS[type],count=e.count||1,peak=(type==='cut'?.68:type==='wall'?.56:.72)*o.volume/Math.sqrt(count),start=Math.round(e.time*sampleRate);
  for(let j=0;j<count;j++){const variant=e.id==null?Math.floor(rnd()*6):(e.id+j)%6,preset=o.preset==='random'?choices[Math.floor(rnd()*choices.length)][0]:o.preset,buf=shape(preset,variant),offset=type==='cut'?Math.round(rnd()*Math.min(.010,count*.0013)*sampleRate):0,at=start+offset;for(let n=0;n<buf.length&&at+n<pcm.length;n++)pcm[at+n]+=buf[n]*peak}
 }
 for(let n=0;n<pcm.length;n++)if(pcm[n]!==0)pcm[n]=Math.tanh(pcm[n]*1.35)*.79;
 return pcm;
}
return {cutTimeline,eventTimeline,synthesize,PRESETS,DEFAULTS,settings};
});

