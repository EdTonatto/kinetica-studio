'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{createReadStream}=require('node:fs');
(async()=>{
 const {Library,serveLibrary}=await import('../automation/local/library.mjs'),{command}=await import('../automation/local/render.mjs');const dir=await fs.mkdtemp(path.join(os.tmpdir(),'kinetica-lib-'));let server;
 try{
  const lib=new Library(path.join(dir,'library'));await lib.init();const file=path.join(dir,'manual.mp4');
  await command('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=blue:s=160x288:r=30','-t','1','-c:v','libx264','-pix_fmt','yuv420p',file]);
  const m=await lib.import(createReadStream(file),'manual.mp4','ring','K-0','ffprobe');assert.equal(m.source,'manual');assert.equal(m.engine,'ring');assert.equal(m.audio,false);assert.equal((await lib.list()).length,1);
  await lib.synced(m.id);assert.equal((await lib.get(m.id)).synced,true);assert.throws(()=>lib.file('../escape','mp4'));
  server=await serveLibrary(lib,{libraryPort:0,libraryToken:'x'.repeat(43),ffprobe:'ffprobe'});const url='http://127.0.0.1:'+server.address().port;
  assert.equal((await fetch(url+'/api/library')).status,401);
  const headers={Authorization:'Bearer '+'x'.repeat(43)};
  assert.equal((await (await fetch(url+'/api/library',{headers})).json()).length,1);
  const resp=await fetch(url+'/api/file/'+m.id,{headers});assert.equal(resp.status,200);assert.match(resp.headers.get('cache-control'),/no-store/);assert.equal((await resp.arrayBuffer()).byteLength,m.size);
  assert.equal((await fetch(url+'/api/file/invalid',{headers})).status,404);
  console.log('Local library: import, metadata, sync marker, authenticated download, no-cache passed');
 }finally{server?.close();await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
