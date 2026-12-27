'use strict';
// Integration test uses FFmpeg if available; fixtures are generated locally.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=fs.existsSync(path.join(__dirname,'../dist/mp4-audio.js'))?'../dist/':'../',M=require(root+'mp4-audio.js'),EX=require(root+'video-export.js');
if(spawnSync('ffmpeg',['-version']).status!==0){console.log('FFmpeg unavailable, skipped media test');process.exit(0)}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kinetica-remux-'));
function ff(args){const r=spawnSync('ffmpeg',['-v','error','-y',...args]);assert.equal(r.status,0,r.stderr.toString())}
function file(n){return path.join(dir,n)}
function read(n){return new Blob([fs.readFileSync(file(n))])}
(async()=>{try{
ff(['-f','lavfi','-i','testsrc2=size=160x284:rate=30:duration=2','-c:v','libx264','-an',file('video.mp4')]);
ff(['-f','lavfi','-i','sine=frequency=440:sample_rate=48000:duration=2','-c:a','aac',file('audio.m4a')]);
ff(['-i',file('audio.m4a'),'-c','copy','-movflags','frag_keyframe+empty_moov+default_base_moof',file('frag.mp4')]);
ff(['-i',file('video.mp4'),'-c','copy','-movflags','frag_keyframe+empty_moov+default_base_moof',file('vfrag.mp4')]);
ff(['-i',file('video.mp4'),'-i',file('audio.m4a'),'-c:v','libvpx','-c:a','libopus',file('av.webm')]);
ff(['-i',file('video.mp4'),'-c:v','libvpx','-an',file('silent.webm')]);
assert.equal(EX.webmHasAudio(fs.readFileSync(file('av.webm'))),true);assert.equal(EX.webmHasAudio(fs.readFileSync(file('silent.webm'))),false);
assert.equal(await M.hasAudio(read('video.mp4')),false);
for(const video of ['video.mp4','vfrag.mp4'])for(const audio of ['audio.m4a','frag.mp4']){const out=await M.addAudio(read(video),read(audio));assert.ok(await M.hasAudio(out));const tracks=await M.tracks(out);assert.equal(tracks[0].samples.length,60);assert.ok(tracks[1].samples.length>80);fs.writeFileSync(file('fixed.mp4'),Buffer.from(await out.arrayBuffer()));ff(['-i',file('fixed.mp4'),'-f','null','-']);const probe=spawnSync('ffmpeg',['-hide_banner','-i',file('fixed.mp4'),'-map','0:a','-af','volumedetect','-f','null','-']);assert.match(probe.stderr.toString(),/max_volume: -[0-9.]+ dB/);}
console.log('MP4 recovery passed: flat and fragmented inputs; WebM audio presence checked.');}finally{fs.rmSync(dir,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
