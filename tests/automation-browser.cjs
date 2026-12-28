'use strict';
// Runs with real Chromium and FFmpeg (not a mocked renderer).
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
(async()=>{
 const {renderJob,inspect}=await import('../automation/local/render.mjs'),{normalizeJob,validateMetadata,validateSelection}=await import('../automation/catalog.mjs');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'kinetica-automation-'));let replay;
 try{
  const spec=normalizeJob({engine:'race',seed:'K-0',resolution:720,fps:30,format:'mp4',audio:'asmr',theme:{border:'#ff9900'}});
  const selected=await renderJob({...spec,action:'select'},'select-test',path.join(dir,'unused.partial'),{browserBinary:process.env.KINETICA_BROWSER_BINARY});validateSelection(selected);assert.equal(selected.candidates[0].seed,'K-0');assert.equal((await fs.readdir(dir)).length,0);
  const output=path.join(dir,'render.partial'),m=await renderJob(spec,'render-test',output,{browserBinary:process.env.KINETICA_BROWSER_BINARY,onReplay:x=>{replay=x}});validateMetadata(m);
  assert.equal(m.seed,'K-0');assert.ok(replay.includes('K-0'));assert.equal(m.audio,true);assert.equal(m.width,720);assert.equal(m.height,1280);assert.equal(m.fps,30);assert.ok(Math.abs(m.duration-selected.candidates[0].duration)<.35);
  const info=await inspect(output);assert.equal(info.videoCodec,'h264');assert.equal(info.audioCodec,'aac');
  console.log('Real headless simulation, candidate search, 720p/30 H264/AAC render, replay and media verification passed',m.duration);
 }finally{await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
