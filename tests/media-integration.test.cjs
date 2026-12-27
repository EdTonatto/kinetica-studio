'use strict';
/* Full-length real event audio encoded by FFmpeg, then recovered via the app's MP4 muxer.
   This is a container/codec integration test, NOT a browser or device test. */
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const K=require('../simulations.js'),A=require('../audio.js'),M=require('../mp4-audio.js'),D=require('../diagnostics.js');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kinetica-media-')),file=n=>path.join(dir,n);
function command(cmd,args){const r=spawnSync(cmd,args,{maxBuffer:32*1024*1024});assert.equal(r.status,0,r.stderr.toString());return r.stdout}
(async()=>{try{
 const result=K.evaluate('K-0',{mode:'ring'}),timeline=A.eventTimeline(K,result),pcm=A.synthesize(timeline,48000);assert.ok(D.signal(pcm).audible);
 fs.writeFileSync(file('events.pcm'),Buffer.from(pcm.buffer));const duration=result.duration.toFixed(6);
 command('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=size=360x640:rate=30','-t',duration,'-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p','-an',file('v.mp4')]);
 command('ffmpeg',['-v','error','-y','-f','f32le','-ar','48000','-ac','1','-i',file('events.pcm'),'-c:a','aac','-b:a','128k',file('a.m4a')]);
 const repaired=await M.addAudio(new Blob([fs.readFileSync(file('v.mp4'))]),new Blob([fs.readFileSync(file('a.m4a'))]));
 const info=D.inspect(await M.tracks(repaired),{duration:result.duration,width:360,height:640,strict:true,withAudio:true,tolerance:.12});assert.ok(info.drift<.1);
 fs.writeFileSync(file('repaired.mp4'),Buffer.from(await repaired.arrayBuffer()));
 command('ffmpeg',['-v','error','-i',file('repaired.mp4'),'-f','null','-']);
 const p=JSON.parse(command('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file('repaired.mp4')]));
 const v=p.streams.find(x=>x.codec_type==='video'),a=p.streams.find(x=>x.codec_type==='audio');assert.equal(v.codec_name,'h264');assert.equal(a.codec_name,'aac');assert.equal(v.width,360);assert.equal(v.height,640);
 const raw=command('ffmpeg',['-v','error','-i',file('repaired.mp4'),'-map','0:a:0','-f','f32le','-ac','1','-ar','48000','-']);const decoded=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)),metrics=D.signal(decoded);assert.ok(metrics.audible);
 // AAC encoder delay can be up to a few frames; compare event-window energy after decoding.
 let matched=0;const times=timeline.events.filter(e=>e.type==='cut').map(e=>e.time);for(const t of times){const from=Math.max(0,Math.floor((t-.015)*48000)),to=Math.min(decoded.length,Math.floor((t+.09)*48000));if(D.signal(decoded.subarray(from,to)).peak>.003)matched++}assert.ok(matched/times.length>.95);
 console.log(JSON.stringify({test:'full-length H264/AAC recovery using actual Ring Escape PCM',duration:result.duration,videoDuration:info.videoDuration,audioDuration:info.audioDuration,drift:info.drift,peakDb:20*Math.log10(metrics.peak),eventWindowsMatched:matched+'/'+times.length}));
 }finally{fs.rmSync(dir,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
