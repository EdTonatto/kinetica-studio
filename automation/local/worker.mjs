import {readFile,unlink,mkdir,open} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Library,serveLibrary} from './library.mjs';
import {renderJob} from './render.mjs';
import {normalizeJob,validateMetadata,validateSelection} from '../catalog.mjs';
const base=fileURLToPath(new URL('.',import.meta.url));
export async function run(config){
 const {workerId,workerToken,libraryToken}=config;
 if(!/^[A-Za-z0-9_-]{1,80}$/.test(workerId)||typeof workerToken!=='string'||workerToken.length<32||typeof libraryToken!=='string'||libraryToken.length<32||workerToken===libraryToken)throw Error('Invalid worker configuration or secrets');
 const cloud=new URL(config.cloudUrl);if(cloud.protocol!=='https:'||cloud.pathname!=='/'||cloud.username||cloud.password||cloud.search||cloud.hash)throw Error('Use the HTTPS Worker origin only');
 const version='1.0.0',library=new Library(config.libraryPath);await library.init();
 // Exclusively one active worker per library directory. Stale lock after a crash is recoverable by operator.
 const lockPath=path.join(library.dir,'.worker.lock');let lock;
 try{lock=await open(lockPath,'wx')}catch(e){
  if(e.code!=='EEXIST')throw e;
  const pid=Number(await readFile(lockPath,'utf8'));let alive=true;
  if(Number.isInteger(pid)&&pid>0){try{process.kill(pid,0)}catch(e){if(e.code==='ESRCH')alive=false}}
  if(alive)throw Error('Library locked by another worker. Only remove .worker.lock if the previous process definitely stopped');
  await unlink(lockPath);lock=await open(lockPath,'wx');
 }
 await lock.writeFile(String(process.pid));
 let server,stop=false,current;
 const stopping=()=>{stop=true;current?.abort()};
 process.once('SIGINT',stopping);process.once('SIGTERM',stopping);
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const request=async(endpoint,body)=>{const r=await fetch(new URL('/worker/'+endpoint,cloud),{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+workerToken},body:JSON.stringify({workerId,version,...body}),signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Cloud '+endpoint+' HTTP '+r.status);return r.json()};
 let lastBeat=0,lastSync=0;
 async function sync(){
  if(Date.now()-lastSync<60000)return;lastSync=Date.now();
  for(const d of (await library.list()).filter(x=>!x.synced&&x.metadata.source==='manual').slice(0,20)){
   const result=await request('sync',{asset:d.metadata});if(result.ok)await library.synced(d.metadata.id)
  }
 }
 async function beat(){if(Date.now()-lastBeat>=60000){await request('heartbeat',{});lastBeat=Date.now()}}
 try{
  server=await serveLibrary(library,config);console.log('Local library: http://127.0.0.1:'+server.address().port+' (token required)');
  while(!stop){
   try{
    await beat();await sync();const job=await request('claim',{});
    if(!job){await sleep(15000);continue}
    const abort=new AbortController();current=abort;let progress=0,phase='claimed',lastRenew=0,busy=false;
    const renew=async()=>{if(busy||abort.signal.aborted)return;busy=true;try{const r=await request('progress',{id:job.id,lease:job.lease,progress,phase});if(!r.ok)abort.abort();else lastRenew=Date.now();await beat()}catch{if(Date.now()-lastRenew>120000)abort.abort()}finally{busy=false}};
    lastRenew=Date.now();const timer=setInterval(()=>void renew(),15000);
    const report=async(p,s)=>{progress=Math.max(progress,Math.min(99,p));phase=s;if(Date.now()-lastRenew>15000)await renew();if(abort.signal.aborted)throw Error('Lease lost or cancelled')};
    const partial=library.file(job.id,'partial');
    try{
     // A crash between local save and cloud acknowledgement reuses the verified local file.
     let local=await library.get(job.id),meta=local?.metadata,replay=null;
     if(!meta){await unlink(partial).catch(()=>{});meta=await renderJob(normalizeJob(job.spec),job.id,partial,{...config,signal:abort.signal,report,onReplay:v=>{replay=v}});if(job.spec.action==='select'){validateSelection(meta)}else{validateMetadata(meta);await report(98,'saving');await renew();if(abort.signal.aborted)throw Error('Lease lost before saving');await library.save(meta,partial,replay)}}
     await report(99,'syncing');
     if(!abort.signal.aborted){const r=await request('finish',{id:job.id,lease:job.lease,result:meta});if(r.ok){if(job.spec.action!=='select')await library.synced(job.id);console.log('Completed',job.id,meta.seed??'seed selection')}else console.warn('Local video retained; completion lease was lost',job.id)}
    }catch(e){console.error('Job',job.id,e.message);if(!stop&&!abort.signal.aborted&&!await library.get(job.id))await request('finish',{id:job.id,lease:job.lease,error:String(e.message).slice(0,1000)}).catch(()=>{});}
    finally{clearInterval(timer);current=null;await unlink(partial).catch(()=>{})}
   }catch(e){console.error('Worker offline or request failed',e.message);await sleep(30000)}
  }
 }finally{process.removeListener('SIGINT',stopping);process.removeListener('SIGTERM',stopping);server?.close();await lock.close();await unlink(lockPath).catch(()=>{})}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const p=process.argv[2]||path.join(base,'config.json');const config=JSON.parse(await readFile(p,'utf8'));await run(config)
}
