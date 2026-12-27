'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=fs.existsSync(path.join(__dirname,'../dist/video-export.js'))?'../dist/':'../';
const E=require(root+'video-export.js');
(async()=>{
 let calls=[],r={state:'recording',requestData(){calls.push('requestData')},stop(){calls.push('stop');this.state='inactive'}};
 const clear=E.finishRecorder(r,{stopTracks:()=>calls.push('tracks'),onTimeout:()=>calls.push('timeout'),onError:e=>{throw e},forceAfter:5,timeout:20});
 await new Promise(r=>setTimeout(r,35));assert.deepEqual(calls,['requestData','stop','tracks','timeout']);clear();
 calls=[];r.state='recording';const clear2=E.finishRecorder(r,{stopTracks:()=>calls.push('tracks'),onTimeout:()=>calls.push('timeout'),onError:()=>{},forceAfter:5,timeout:20});clear2();await new Promise(r=>setTimeout(r,30));assert.deepEqual(calls,['requestData','stop']);
 await assert.rejects(E.bounded(new Promise(()=>{}),10,'Teste'),/tempo limite/);assert.equal(await E.bounded(Promise.resolve(42),100),42);
 // Simulate codecs which claim support but fail an actual probe; only successful candidate is returned.
 global.VideoEncoder={isConfigSupported:async()=>({supported:true})};global.VideoFrame=function(){};global.AudioEncoder={isConfigSupported:async()=>({supported:true})};global.AudioData=function(){};
 let probes=0;const profile=await E.chooseProfile(720,1280,30,true,'mp4',async()=>{if(++probes===1)throw Error('unsupported at runtime')});assert.equal(probes,2);assert.equal(profile.ext,'mp4');
 assert.equal(await E.chooseProfile(720,1280,30,true,'mp4',async()=>{throw Error('no codec')}),null);
 console.log('Export regression tests passed: timeouts, recorder cleanup, real-codec probe fallback.');
})().catch(e=>{console.error(e);process.exitCode=1});
