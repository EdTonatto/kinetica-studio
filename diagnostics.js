(function(root,factory){const node=typeof module==='object',api=factory(node?require('./mp4-audio.js'):root.KineticaMP4,node?require('./video-export.js'):root.KineticaExport);if(node)module.exports=api;else root.KineticaDiagnostics=api})(globalThis,function(M,E){
'use strict';
const seconds=t=>t.samples.reduce((sum,x)=>sum+x.duration,0)/t.scale;
function inspect(tracks,{duration,width,height,withAudio=true,tolerance=.8,strict=false}={}){
 const v=tracks.find(t=>t.type==='vide'&&t.samples.length),a=tracks.find(t=>t.type==='soun'&&t.samples.length);
 if(!v)throw Error('MP4 sem faixa de vídeo');
 const videoDuration=seconds(v),audioDuration=a?seconds(a):null,compatible=['avc1','avc3'].includes(v.codec)&&(!withAudio||a?.codec==='mp4a');
 if(width&&v.width!==width||height&&v.height!==height)throw Error('Resolução MP4 inesperada');
 if(!Number.isFinite(videoDuration)||duration&&Math.abs(videoDuration-duration)>tolerance)throw Error('Duração do vídeo incorreta');
 if(withAudio&&(!a||!Number.isFinite(audioDuration)||Math.abs(videoDuration-audioDuration)>tolerance))throw Error('Áudio ausente ou duração fora de sincronismo');
 if(strict&&!compatible)throw Error('O navegador não produziu H.264 / AAC. Selecione Automático para formatos alternativos.');
 return {video:v.codec,audio:a?.codec||null,videoDuration,audioDuration,width:v.width,height:v.height,compatible,drift:a?Math.abs(videoDuration-audioDuration):null};
}
function signal(pcm){let peak=0,sum=0;for(const x of pcm){peak=Math.max(peak,Math.abs(x));sum+=x*x}return {peak,rms:Math.sqrt(sum/Math.max(1,pcm.length)),audible:peak>.0003&&sum>1e-8}}
async function decodedSignal(track,context){if(!context)throw Error('Decodificador Web Audio indisponível');const data=await E.bounded(context.decodeAudioData(await M.mux([track]).arrayBuffer()),7000,'Decodificação da trilha');let peak=0,rms=0,audible=false;for(let i=0;i<data.numberOfChannels;i++){const x=signal(data.getChannelData(i));peak=Math.max(peak,x.peak);rms=Math.max(rms,x.rms);audible||=x.audible}return {peak,rms,audible,duration:data.duration}}
async function verify(blob,options,context){const tracks=await M.tracks(blob),info=inspect(tracks,options);if(options.withAudio){const a=tracks.find(t=>t.type==='soun'&&t.samples.length),decoded=await decodedSignal(a,context);if(!decoded.audible)throw Error('O áudio decodificado está silencioso');if(Math.abs(decoded.duration-info.videoDuration)>.8)throw Error('Duração do áudio decodificado incorreta');info.signal=decoded}return info}
function testPCM(duration=2){const src=new Float32Array(Math.ceil(duration*48000));for(let i=0;i<src.length;i++){const t=i/48000,local=t%0.5;if(local<.15)src[i]=Math.sin(t*2*Math.PI*440)*.35*Math.sin(Math.PI*local/.15)}return src}
async function probe({canvas,context,duration=2,fps=30}){
 const g=canvas.getContext('2d'),pcm=testPCM(duration),paint=t=>{g.fillStyle='#091520';g.fillRect(0,0,canvas.width,canvas.height);g.fillStyle='#38eed8';g.beginPath();g.arc(canvas.width/2+Math.sin(t*6)*canvas.width*.25,canvas.height/2,24,0,2*Math.PI);g.fill()};
 const profile=await E.chooseProfile(canvas.width,canvas.height,fps,true,'mp4');
 if(profile){try{const blob=await E.encode({profile,canvas,fps,duration,pcm,volume:1,renderFrame:paint,onProgress:()=>{},isCanceled:()=>false});return {blob,method:'WebCodecs',info:await verify(blob,{duration,width:canvas.width,height:canvas.height,strict:true,withAudio:true,tolerance:.12},context)}}catch{}}
 if(!canvas.captureStream||typeof MediaRecorder==='undefined')throw Error('Gravador MP4 indisponível');
 if(context.state!=='running')await context.resume();const stream=canvas.captureStream(fps),dest=context.createMediaStreamDestination(),source=context.createBufferSource(),buffer=context.createBuffer(1,pcm.length,48000);buffer.copyToChannel(pcm,0);source.buffer=buffer;source.connect(dest);dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));let recorder,timer;
 try{for(const mimeType of ['video/mp4;codecs=avc1,mp4a.40.2','video/mp4;codecs=avc1.42001E,mp4a.40.2','video/mp4']){try{if(MediaRecorder.isTypeSupported(mimeType)){recorder=new MediaRecorder(stream,{mimeType});break}}catch{}}if(!recorder)throw Error('Nenhum gravador MP4 disponível');
 const chunks=[],done=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onerror=e=>reject(e.error||Error('Falha no gravador'));recorder.onstop=()=>resolve(new Blob(chunks,{type:recorder.mimeType||'video/mp4'}))});paint(0);recorder.start();source.start();const started=performance.now();timer=setInterval(()=>paint((performance.now()-started)/1000),1000/fps);await new Promise(r=>setTimeout(r,duration*1000));recorder.stop();const blob=await E.bounded(done,12000,'Diagnóstico MP4');return {blob,method:'MediaRecorder',info:await verify(blob,{duration,width:canvas.width,height:canvas.height,withAudio:true,strict:true,tolerance:.4},context)};
 }finally{clearInterval(timer);if(recorder&&recorder.state!=='inactive')try{recorder.stop()}catch{}try{source.stop()}catch{}source.disconnect();stream.getTracks().forEach(t=>t.stop())}
}
return {inspect,signal,decodedSignal,verify,testPCM,probe};
});
