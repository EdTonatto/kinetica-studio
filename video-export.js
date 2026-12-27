/* Frame-accurate browser export. No external dependencies or network access. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.KineticaExport=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const str=s=>Uint8Array.from(s.split('').map(c=>c.charCodeAt(0))),zeros=n=>new Uint8Array(n);
function concat(...parts){const n=parts.reduce((a,b)=>a+b.length,0),out=new Uint8Array(n);let p=0;for(const b of parts){out.set(b,p);p+=b.length}return out}
function u(n,bytes=4){const b=new Uint8Array(bytes);for(let i=bytes-1;i>=0;i--){b[i]=n%256;n=Math.floor(n/256)}return b}
function f64(n){const b=new Uint8Array(8);new DataView(b.buffer).setFloat64(0,n);return b}
const box=(type,...parts)=>{const p=concat(...parts);return concat(u(p.length+8),str(type),p)};
const full=(type,v,flags,...parts)=>box(type,u(v,1),u(flags,3),...parts);
const matrix=concat(u(0x10000),u(0),u(0),u(0),u(0x10000),u(0),u(0),u(0),u(0x40000000));
function desc(tag,...parts){const p=concat(...parts),size=[p.length&127];for(let n=p.length>>>7;n;n>>>=7)size.unshift((n&127)|128);return concat(u(tag,1),Uint8Array.from(size),p)}
function stsdVideo(w,h,config){const entry=box('avc1',zeros(6),u(1,2),zeros(16),u(w,2),u(h,2),u(0x480000),u(0x480000),u(0),u(1,2),zeros(32),u(24,2),u(65535,2),box('avcC',config));return full('stsd',0,0,u(1),entry)}
function stsdAudio(asc,rate){const descriptor=desc(3,u(1,2),u(0,1),desc(4,u(0x40,1),u(0x15,1),u(0,3),u(128000),u(128000),desc(5,asc)),desc(6,u(2,1)));const entry=box('mp4a',zeros(6),u(1,2),zeros(8),u(1,2),u(16,2),zeros(4),u(rate*65536),full('esds',0,0,descriptor));return full('stsd',0,0,u(1),entry)}
function mp4Track({id,type,samples,timescale,offset,width,height,description,targetDuration}){const video=type==='video',dt=samples.map(x=>x.ticks),duration=dt.reduce((a,b)=>a+b,0),ms=Math.round(duration/timescale*1000);
 const runs=[];for(const n of dt){const last=runs[runs.length-1];if(last&&last.value===n)last.count++;else runs.push({count:1,value:n})}
 const stts=full('stts',0,0,u(runs.length),concat(...runs.map(x=>concat(u(x.count),u(x.value)))));
 const stsc=full('stsc',0,0,u(1),u(1),u(samples.length),u(1)),stsz=full('stsz',0,0,u(0),u(samples.length),concat(...samples.map(x=>u(x.data.length)))),stco=full('stco',0,0,u(1),u(offset));
 const keys=video?samples.map((x,i)=>x.key?i+1:0).filter(Boolean):[];
 const stbl=box('stbl',video?stsdVideo(width,height,description):stsdAudio(description,timescale),stts,stsc,stsz,stco,...(video?[full('stss',0,0,u(keys.length),concat(...keys.map(k=>u(k))))]:[]));
 const dinf=box('dinf',full('dref',0,0,u(1),full('url ',0,1)));
 const minf=box('minf',video?full('vmhd',0,1,zeros(8)):full('smhd',0,0,zeros(4)),dinf,stbl);
 const mdhd=full('mdhd',0,0,u(0),u(0),u(timescale),u(duration),u(0x55c4,2),u(0,2));
 const hdlr=full('hdlr',0,0,u(0),str(video?'vide':'soun'),zeros(12),str(video?'VideoHandler\0':'SoundHandler\0'));
 const tkhd=full('tkhd',0,7,u(0),u(0),u(id),u(0),u(Math.min(ms,Math.round(targetDuration*1000))),zeros(8),u(0,2),u(0,2),u(video?0:0x100,2),u(0,2),matrix,u(video?width*65536:0),u(video?height*65536:0));
 return box('trak',tkhd,box('mdia',mdhd,hdlr,minf))
}
function muxMp4({video,audio,width,height,fps,duration,videoDescription,audioDescription}){
 if(!videoDescription?.length)throw Error('Configuração AVC ausente');
 // Realtime H.264 is encoded without reordering. Reject a reordered stream.
 if(video.some((x,i)=>i>0&&x.timestamp<video[i-1].timestamp))throw Error('Quadros AVC reordenados');
 const ftyp=box('ftyp',str('isom'),u(512),str('isomiso2avc1mp41')),vSize=video.reduce((n,x)=>n+x.data.length,0),aSize=audio.reduce((n,x)=>n+x.data.length,0),offset=ftyp.length+8;
 const v=video.map((x,i)=>({...x,ticks:Math.max(1,Math.round((i===video.length-1?Math.min(1/fps,duration-i/fps):1/fps)*90000))}));
 const a=audio.map(x=>({...x,ticks:Math.max(1,Math.round((x.duration||21333)*48000/1e6))}));
 const mvhd=full('mvhd',0,0,u(0),u(0),u(1000),u(Math.round(duration*1000)),u(0x10000),u(0x100,2),zeros(10),matrix,zeros(24),u(audio.length?3:2));
 const moov=box('moov',mvhd,mp4Track({id:1,type:'video',samples:v,timescale:90000,offset,width,height,description:videoDescription,targetDuration:duration}),...(a.length?[mp4Track({id:2,type:'audio',samples:a,timescale:48000,offset:offset+vSize,width:0,height:0,description:audioDescription?.length?audioDescription:Uint8Array.of(0x11,0x88),targetDuration:duration})]:[]));
 return new Blob([ftyp,concat(u(8+vSize+aSize),str('mdat')),...video.map(x=>x.data),...audio.map(x=>x.data),moov],{type:'video/mp4'})
}
// EBML/WebM: explicit timecodes, duration, fixed video frame times and Opus.
function uint(n){let bytes=1;while(n>=Math.pow(256,bytes))bytes++;return u(n,bytes)}
function idBytes(id){return uint(id)}
function vint(n){for(let bytes=1;bytes<=7;bytes++){if(n<Math.pow(2,7*bytes)-1){const out=u(n,bytes);out[0]|=1<<(8-bytes);return out}}throw Error('EBML too large')}
function el(id,data){return concat(idBytes(id),vint(data.length),data)}
const E=(id,n)=>el(id,uint(n)),S=(id,s)=>el(id,str(s)),F=(id,n)=>el(id,f64(n)),M=(id,...p)=>el(id,concat(...p));
function opusHead(){return concat(str('OpusHead'),Uint8Array.of(1,1,0x38,0x01,0x80,0xbb,0,0,0,0,0))}
function simpleBlock(track,relative,key,data){return el(0xA3,concat(Uint8Array.of(0x80|track,(relative>>8)&255,relative&255,key?0x80:0),data))}
function muxWebm({video,audio,width,height,fps,duration,codec,audioDescription}){
 const header=M(0x1A45DFA3,E(0x4286,1),E(0x42F7,1),E(0x42F2,4),E(0x42F3,8),S(0x4282,'webm'),E(0x4287,4),E(0x4285,2));
 const info=M(0x1549A966,E(0x2AD7B1,1000000),S(0x4D80,'Kinetica Studio'),S(0x5741,'Kinetica Studio'),F(0x4489,duration*1000));
 const vTrack=M(0xAE,E(0xD7,1),E(0x73C5,1),E(0x83,1),S(0x86,codec==='vp8'?'V_VP8':'V_VP9'),E(0x23E383,Math.round(1e9/fps)),M(0xE0,E(0xB0,width),E(0xBA,height)));
 const aTrack=audio.length?M(0xAE,E(0xD7,2),E(0x73C5,2),E(0x83,2),S(0x86,'A_OPUS'),el(0x63A2,audioDescription?.length>=19?audioDescription:opusHead()),E(0x56AA,6500000),E(0x56BB,80000000),M(0xE1,F(0xB5,48000),E(0x9F,1))):null;
 const tracks=M(0x1654AE6B,vTrack,...(aTrack?[aTrack]:[]));
 const packets=[...video.map(x=>({...x,track:1})),...audio.map(x=>({...x,track:2,key:true}))].sort((a,b)=>a.timestamp-b.timestamp||a.track-b.track);
 const clusters=[];let blocks=[],start=null;for(const pkt of packets){const ts=Math.max(0,Math.round(pkt.timestamp/1000));if(start===null||ts-start>=2000){if(start!==null)clusters.push(M(0x1F43B675,E(0xE7,start),...blocks));start=ts;blocks=[]}blocks.push(simpleBlock(pkt.track,ts-start,pkt.key,pkt.data))}if(start!==null)clusters.push(M(0x1F43B675,E(0xE7,start),...blocks));
 const size=info.length+tracks.length+clusters.reduce((n,c)=>n+c.length,0);return new Blob([header,idBytes(0x18538067),vint(size),info,tracks,...clusters],{type:'video/webm'})
}
async function chooseProfile(width,height,fps,withAudio,preferred="auto",probe=null){
 if(typeof VideoEncoder==='undefined'||typeof VideoFrame==='undefined'||(withAudio&&(typeof AudioEncoder==='undefined'||typeof AudioData==='undefined')))return null;
 const videoBase={width,height,framerate:fps,bitrate:width>=1080?10000000:6500000,latencyMode:'realtime'};
 const options=[
  {ext:'mp4',video:{...videoBase,codec:'avc1.420033',avc:{format:'avc'}},audio:{codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:1,bitrate:128000}},
  {ext:'mp4',video:{...videoBase,codec:'avc1.4d002a',avc:{format:'avc'}},audio:{codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:1,bitrate:128000}},
  {ext:'webm',video:{...videoBase,codec:'vp09.00.41.08'},audio:{codec:'opus',sampleRate:48000,numberOfChannels:1,bitrate:96000}},
  {ext:'webm',video:{...videoBase,codec:'vp8'},audio:{codec:'opus',sampleRate:48000,numberOfChannels:1,bitrate:96000}}
 ];
 for(const p of options){if(preferred!=="auto"&&p.ext!==preferred)continue;try{if(!(await bounded(VideoEncoder.isConfigSupported(p.video),4000,'Consulta de vídeo')).supported)continue;if(withAudio&&!(await bounded(AudioEncoder.isConfigSupported(p.audio),4000,'Consulta de áudio')).supported)continue;const candidate={...p,audio:withAudio?p.audio:null};if(probe)await probe(candidate);return candidate}catch{}}
 return null;
}
function copyChunk(chunk){const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);return {data,timestamp:chunk.timestamp,duration:chunk.duration,key:chunk.type==='key'}}
function copyDesc(m){const d=m?.decoderConfig?.description;return d?new Uint8Array(d instanceof ArrayBuffer?d.slice(0):d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength)):null}
const yieldUI=()=>new Promise(r=>setTimeout(r,0));
function bounded(p,ms,label='Operação'){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' excedeu o tempo limite')),ms)})]).finally(()=>clearTimeout(timer))}
async function drain(encoder,limit,isCanceled,getError){const start=Date.now();while(encoder.encodeQueueSize>limit){if(isCanceled())throw Error('Cancelado');if(getError())throw getError();if(Date.now()-start>12000)throw Error('O codificador parou de responder');await new Promise(r=>setTimeout(r,8))}}
function finishRecorder(recorder,{stopTracks,onTimeout,onError,forceAfter=2500,timeout=18000}){
 let ended=false,forceTimer,deadline;const clear=()=>{ended=true;clearTimeout(forceTimer);clearTimeout(deadline)};
 forceTimer=setTimeout(()=>{if(!ended)try{stopTracks()}catch{}},forceAfter);
 deadline=setTimeout(()=>{if(!ended){clear();onTimeout()}},timeout);
 try{if(recorder.state!=='inactive'){try{recorder.requestData()}catch{}recorder.stop()}}catch(e){clear();onError(e)}
 return clear
}

async function encode({profile,canvas,fps,duration,renderFrame,pcm,volume,onProgress,isCanceled}){
 const video=[],audio=[];let videoDescription=null,audioDescription=null,error=null;
 const venc=new VideoEncoder({output:(chunk,meta)=>{video.push(copyChunk(chunk));videoDescription=copyDesc(meta)||videoDescription},error:e=>error=e});
 const aenc=profile.audio?new AudioEncoder({output:(chunk,meta)=>{audio.push(copyChunk(chunk));audioDescription=copyDesc(meta)||audioDescription},error:e=>error=e}):null;
 try{
  venc.configure(profile.video);if(aenc)aenc.configure(profile.audio);
  const count=Math.ceil(duration*fps),frameUs=1e6/fps;
  for(let i=0;i<count;i++){
   if(isCanceled())throw Error('Cancelado');if(error)throw error;
   const t=i/fps;renderFrame(t);const frame=new VideoFrame(canvas,{timestamp:Math.round(i*frameUs),duration:Math.max(1,Math.round(Math.min(1/fps,duration-t)*1e6))});
   venc.encode(frame,{keyFrame:i%Math.round(fps*2)===0});frame.close();
   if(venc.encodeQueueSize>8)await drain(venc,4,isCanceled,()=>error);if(i%5===0){onProgress((i+1)/count*(aenc ? .88 : .90),t);await yieldUI()}
  }
  onProgress(.90,duration,'video-flush');await bounded(venc.flush(),20000,'Finalização do vídeo');if(error)throw error;if(video.length!==count)throw Error('O codificador não devolveu todos os quadros');
  if(aenc){
   for(let i=0;i<pcm.length;i+=profile.audio.codec==='mp4a.40.2'?1024:960){if(isCanceled())throw Error('Cancelado');if(error)throw error;const len=profile.audio.codec==='mp4a.40.2'?1024:960,data=new Float32Array(len);for(let j=0;j<Math.min(len,pcm.length-i);j++)data[j]=pcm[i+j]*volume;
    const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:len,numberOfChannels:1,timestamp:Math.round(i*1e6/48000),data});aenc.encode(ad);ad.close();
    if(aenc.encodeQueueSize>24)await drain(aenc,12,isCanceled,()=>error);if(i%48000===0){onProgress(.90+.07*i/pcm.length,duration,'audio');await yieldUI()}
   }await bounded(aenc.flush(),20000,'Finalização do áudio');if(error)throw error;if(!audio.length)throw Error('A faixa de áudio está vazia')
  }
  onProgress(.98,duration,'mux');await yieldUI();if(isCanceled())throw Error('Cancelado');const args={video,audio,width:canvas.width,height:canvas.height,fps,duration,videoDescription,audioDescription,codec:profile.video.codec};
  return profile.ext==='mp4'?muxMp4(args):muxWebm(args)
 }finally{try{venc.close()}catch{}if(aenc)try{aenc.close()}catch{}}
}
async function encodeAudioTrack(pcm,volume,isCanceled=()=>false){
 if(typeof AudioEncoder==='undefined'||typeof AudioData==='undefined')throw Error('Codificador AAC indisponível');
 const config={codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:1,bitrate:128000};if(!(await bounded(AudioEncoder.isConfigSupported(config),4000,'Consulta AAC')).supported)throw Error('AAC indisponível');
 let desc=null,error=null;const samples=[],enc=new AudioEncoder({output:(chunk,meta)=>{samples.push(copyChunk(chunk));desc=copyDesc(meta)||desc},error:e=>error=e});
 try{enc.configure(config);for(let i=0;i<pcm.length;i+=1024){if(isCanceled())throw Error('Cancelado');if(error)throw error;const data=new Float32Array(1024);for(let j=0;j<Math.min(1024,pcm.length-i);j++)data[j]=pcm[i+j]*volume;const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:1024,numberOfChannels:1,timestamp:Math.round(i*1e6/48000),data});try{enc.encode(ad)}finally{ad.close()}if(enc.encodeQueueSize>24)await drain(enc,12,isCanceled,()=>error)}
 await bounded(enc.flush(),20000,'Finalização AAC');if(error)throw error;if(!samples.length)throw Error('AAC vazio');return {type:'soun',scale:48000,width:0,height:0,stsd:stsdAudio(desc?.length?desc:Uint8Array.of(0x11,0x88),48000),samples:samples.map(x=>({data:x.data,duration:Math.max(1,Math.round((x.duration||21333)*48000/1e6)),cts:0,key:true}))}
 }finally{try{enc.close()}catch{}}
}
function webmHasAudio(bytes){const a=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);function vint(p,id=false){let n=1,mask=128;while(n<=8&&!(a[p]&mask)){n++;mask>>=1}if(n>8||p+n>a.length)throw Error('EBML inválido');let v=id?a[p]:a[p]&~mask;for(let i=1;i<n;i++)v=v*256+a[p+i];return {v,n,unknown:!id&&v===2**(7*n)-1}}const audio=new Set(),blocks=new Set();function walk(p,end,depth=0){if(depth>7)return;let num,typ;while(p<end){const id=vint(p,true);p+=id.n;const sz=vint(p);p+=sz.n;const stop=sz.unknown?end:Math.min(end,p+sz.v);if(stop<p)break;switch(id.v){case 0x18538067:case 0x1654ae6b:case 0x1f43b675:case 0xa0:walk(p,stop,depth+1);break;case 0xae:{let q=p,n,t;while(q<stop){const k=vint(q,true);q+=k.n;const l=vint(q);q+=l.n;let value=0;if(k.v===0xd7||k.v===0x83){for(let j=0;j<l.v;j++)value=value*256+a[q+j];if(k.v===0xd7)n=value;else t=value}q+=l.v}if(t===2&&n!=null)audio.add(n);break}case 0xa3:case 0xa1:blocks.add(vint(p).v);break}if(stop===p&&sz.unknown)break;p=stop}}walk(0,a.length);return [...audio].some(t=>blocks.has(t))}
return {chooseProfile,encode,muxMp4,muxWebm,bounded,finishRecorder,encodeAudioTrack,webmHasAudio};
});
