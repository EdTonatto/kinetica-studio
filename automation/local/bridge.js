// Loaded ONLY by the local worker in its isolated headless browser, not by Pages.
// Reuse the exact app renderer, native engine registry, Core planner and ASMR timeline.
(() => {
 let result,frameCanvas,frameContext,replay;
 window.KineticaHeadless={
  async select(spec,jobId,report){
   const opts={...spec.config,mode:spec.engine};let candidates=[];
   if(opts.frontier)opts.frontier={...(opts.frontier===true?{}:opts.frontier),min:spec.min,max:spec.max};
   if(spec.engine==='core'){
    opts.core={...opts.core,min:Math.ceil(spec.min),max:Math.floor(spec.max),target:spec.target,tries:spec.attempts};
    const config=K.options(opts);
    if(config.core.shape==='Texto')config.core=CoreUI.rasterizeText(config.core);
    // Core planner uses the same physical simulation and calibrated replay as manual UI.
    if(['Imagem','Imagem em Blocos','Livre'].includes(config.core.shape)&&!config.core.mask)
     throw new Error('Core shapes requiring a rasterized mask must be created using the manual editor.');
    const found=await new Promise((resolve,reject)=>{
     const worker=new Worker('core/worker.js');worker.onerror=e=>{worker.terminate();reject(Error(e.message||'Core planner error'))};
     worker.onmessage=({data})=>{if(data.progress){void window.kineticaProgress(Math.floor(20*data.progress/spec.attempts),'selecting');return}worker.terminate();if(data.found?.length)resolve(data.found);else reject(Error(data.error||'No valid Core seed'))};
     worker.postMessage({config,seed:spec.seed||undefined});
    });
    candidates=found;result=found[0];
   }else{
    const config=K.options(opts);
    for(let i=0;i<(spec.seed?1:spec.attempts);i++){
     const seed=spec.seed||'K-'+K.hash(jobId+'/'+i).toString(36).toUpperCase();
     const a=K.evaluate(seed,config);
     if(a.valid&&a.duration>=spec.min&&a.duration<=spec.max)candidates.push(a);
     await window.kineticaProgress(Math.floor(20*(i+1)/(spec.seed?1:spec.attempts)),'selecting');
     if(candidates.length>=5)break;
    }
    if(!candidates.length)throw Error('No finished seed in requested duration range; change settings or attempts');
    candidates.sort((a,b)=>Math.abs(a.duration-spec.target)-Math.abs(b.duration-spec.target)||a.seed.localeCompare(b.seed));
    result=candidates[0];
   }
   if(!result.valid||result.duration<spec.min||result.duration>spec.max)throw Error('Selected result is invalid or outside requested duration');
   active=result;time=0;sim=K.create(result.seed,result.config);
   const theme=T.normalize(spec.theme);backgroundColor=theme.background;arenaBorder=theme.border;arenaFill=theme.fill;videoLanguage=spec.language;
   soundEnabled=spec.audio==='asmr';soundVolume=.65;audioMode='asmr';soundConfig=audioApi.settings();
   frameCanvas=document.createElement('canvas');frameCanvas.width=spec.resolution;frameCanvas.height=spec.resolution/9*16;
   frameContext=frameCanvas.getContext('2d',{alpha:false});replay=K.create(result.seed,result.config);
   return {result,theme,portable:portableSeed(result),candidates:candidates.map(a=>{
    const config={...a.config};delete config.mode;
    if(config.core){config.core={...config.core};delete config.core.mask;delete config.core.imageColors;}
    return {seed:a.seed,duration:a.duration,winner:a.winner,config,cuts:a.cuts,hits:a.hits};
   })};
  },
  frame(first,count,fps){
   const frames=[];
   for(let i=first;i<first+count;i++){
    const t=i/fps;replay=stateAt(t,replay);
    render(frameContext,frameCanvas.width,frameCanvas.height,replay,t,result,videoLanguage);
    frames.push(frameCanvas.toDataURL('image/jpeg',.96).split(',')[1]);
   }
   return frames;
  },
  audio(){
   if(!soundEnabled)return null;
   const pcm=renderAudio(48000);
   if(!pcm.some(x=>Math.abs(x)>1e-5))throw Error('ASMR timeline contains no audible events; disable audio explicitly');
   const b=new ArrayBuffer(44+pcm.length*2),d=new DataView(b),write=(p,s)=>{for(let i=0;i<s.length;i++)d.setUint8(p+i,s.charCodeAt(i))};
   write(0,'RIFF');d.setUint32(4,b.byteLength-8,true);write(8,'WAVE');write(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,48000,true);d.setUint32(28,96000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);write(36,'data');d.setUint32(40,pcm.length*2,true);
   for(let i=0;i<pcm.length;i++)d.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,pcm[i]*soundVolume))*32767),true);
   const bytes=new Uint8Array(b);let out='';for(let i=0;i<bytes.length;i+=32768)out+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(out);
  }
 };
})();
