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


// The actual codec and track lengths matter, not the recorder MIME string.
const D=require(root+'diagnostics.js'),track=(type,codec,scale,duration)=>({type,codec,scale,width:720,height:1280,samples:[{duration}]});
const v=track('vide','avc1',90000,2700000),a=track('soun','mp4a',48000,1440000);
assert.equal(D.inspect([v,a],{duration:30,width:720,height:1280,strict:true}).compatible,true);
assert.throws(()=>D.inspect([v],{duration:30,strict:true}),/Áudio ausente/);
assert.throws(()=>D.inspect([v,{...a,codec:'Opus'}],{duration:30,strict:true}),/H.264/);
assert.throws(()=>D.inspect([v,track('soun','mp4a',48000,960000)],{duration:30}),/sincronismo/);
assert.equal(D.signal(new Float32Array(4800)).audible,false);
assert.ok(D.signal(D.testPCM()).audible);
