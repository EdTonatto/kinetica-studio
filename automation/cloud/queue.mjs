import {assert,normalizeJob,validateMetadata,validateSelection} from '../catalog.mjs';
const time=()=>Date.now(), uuid=()=>crypto.randomUUID();
const leaseMs=180000;
const rowView=r=>r&&({id:r.id,batchId:r.batch_id,status:r.status,progress:r.progress,phase:r.phase,attempts:r.attempts,createdAt:r.created_at,updatedAt:r.updated_at,workerId:r.worker_id,error:r.error,result:r.result?JSON.parse(r.result):null,spec:JSON.parse(r.spec)});
const limitCount=n=>Math.min(100,Math.max(1,Number.isInteger(n)?n:30));
const keyCheck=k=>assert(typeof k==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(k),'requestKey required (1–100 safe characters)');
export class Queue {
 constructor(db){this.db=db}
 q(sql,...args){return this.db.prepare(sql).bind(...args)}
 async enqueue(specs,key){
  keyCheck(key);assert(Array.isArray(specs)&&specs.length>=1&&specs.length<=20,'Batch size 1–20');
  const jobs=specs.map(normalizeJob), batch=key,now=time();
  const existing=(await this.q('SELECT * FROM jobs WHERE batch_id=? ORDER BY request_key',batch).all()).results;
  if(existing.length){assert(existing.length===jobs.length&&existing.every((r,i)=>r.spec===JSON.stringify(jobs[i])),'Idempotency key reused with different payload');return existing.map(rowView)}
  const count=await this.q("SELECT COUNT(*) n FROM jobs WHERE status IN ('queued','running')").first();
  assert(count.n+jobs.length<=1000,'Queue full');
  // D1 batch is atomic. Unique keys prevent duplicate work even on concurrent retry.
  await this.db.batch(jobs.map((s,i)=>this.q("INSERT INTO jobs(id,request_key,batch_id,spec,status,created_at,updated_at) VALUES(?,?,?,?, 'queued',?,?) ON CONFLICT(request_key) DO NOTHING",uuid(),key+'-'+String(i).padStart(2,'0'),batch,JSON.stringify(s),now,now)));
  const saved=(await this.q('SELECT * FROM jobs WHERE batch_id=? ORDER BY request_key',batch).all()).results;
  assert(saved.length===jobs.length&&saved.every((r,i)=>r.spec===JSON.stringify(jobs[i])),'Idempotency key conflict');
  return saved.map(rowView);
 }
 async list(n,batch){if(batch)keyCheck(batch);return (await (batch?this.q('SELECT * FROM jobs WHERE batch_id=? ORDER BY created_at DESC LIMIT ?',batch,limitCount(n)):this.q('SELECT * FROM jobs ORDER BY created_at DESC LIMIT ?',limitCount(n))).all()).results.map(rowView)}
 async get(id){return rowView(await this.q('SELECT * FROM jobs WHERE id=?',id).first())}
 async cancel(id){await this.q("UPDATE jobs SET status='cancelled',phase='cancelled',lease=NULL,lease_until=NULL,updated_at=? WHERE id=? AND status IN ('queued','running')",time(),id).run();return this.get(id)}
 async retry(id){await this.q("UPDATE jobs SET status='queued',phase='queued',error=NULL,progress=0,attempts=0,worker_id=NULL,lease=NULL,lease_until=NULL,updated_at=? WHERE id=? AND status IN ('failed','cancelled')",time(),id).run();return this.get(id)}
 async heartbeat(id,version){assert(typeof id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(id),'Invalid worker');assert(typeof version==='string'&&version.length<=80,'Invalid version');await this.q('INSERT INTO workers VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET seen_at=excluded.seen_at,version=excluded.version',id,time(),version).run()}
 async claim(worker,version){
  // Heartbeat is separate from the hot idle-poll path (one D1 write/minute).
  assert(typeof worker==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(worker),'Invalid worker');
  const now=time(),lease=uuid();
  await this.q("UPDATE jobs SET status='failed',phase='failed',error='Worker lease expired; retry manually',updated_at=? WHERE status='running' AND lease_until<? AND attempts>=3",now,now).run();
  // A single atomic UPDATE protects against two workers claiming the same job. Reclaim only on same PC to avoid duplicate local outputs.
  const r=await this.q(`UPDATE jobs SET status='running',phase='claimed',worker_id=?,lease=?,lease_until=?,attempts=attempts+1,updated_at=?,progress=0 WHERE id=(
    SELECT id FROM jobs WHERE status='queued' OR (status='running' AND lease_until<? AND attempts<3 AND worker_id=?) ORDER BY created_at,request_key LIMIT 1) RETURNING *`,worker,lease,now+leaseMs,now,now,worker).first();
  return r?{...rowView(r),lease}:null;
 }
 async touch(id,worker,lease,p,phase){
  assert(Number.isInteger(p)&&p>=0&&p<=99,'Invalid progress');assert(['claimed','selecting','rendering','encoding','saving','syncing'].includes(phase),'Invalid phase');
  const now=time(),r=await this.q("UPDATE jobs SET progress=MAX(progress,?),phase=?,lease_until=?,updated_at=? WHERE id=? AND worker_id=? AND lease=? AND status='running' AND lease_until>=? RETURNING id",p,phase,now+leaseMs,now,id,worker,lease,now).first();
  return !!r;
 }
 async finish(id,worker,lease,result,error){
  const now=time();
  const selection=!!result?.candidates;
  if(result){if(selection)validateSelection(result);else{validateMetadata(result);assert(result.id===id&&result.source==='automated','Asset must match job')}}
  if(result){const job=await this.get(id);assert(job&&(selection?(job.spec.action==='select'):(job.spec.action!=='select')),'Result type does not match job')}
  assert(!error||typeof error==='string'&&error.length<=1000,'Invalid error');
  const status=result?'completed':'failed';
  // Fenced both completion and asset upsert in one D1 transaction; stale or cancelled leases never publish metadata.
  const stmts=[];
  if(result&&!selection)stmts.push(this.q("INSERT INTO assets(id,worker_id,metadata,updated_at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM jobs WHERE id=? AND worker_id=? AND lease=? AND status='running' AND lease_until>=?) ON CONFLICT(id) DO UPDATE SET metadata=excluded.metadata,updated_at=excluded.updated_at",id,worker,JSON.stringify(result),now,id,worker,lease,now));
  stmts.push(this.q("UPDATE jobs SET status=?,phase=?,progress=?,result=?,error=?,lease=NULL,lease_until=NULL,updated_at=? WHERE id=? AND worker_id=? AND lease=? AND status='running' AND lease_until>=?",status,status,result?100:0,result?JSON.stringify(result):null,error??null,now,id,worker,lease,now));
  const out=await this.db.batch(stmts);return out.at(-1).meta.changes===1;
 }
 async sync(worker,asset){validateMetadata(asset);assert(asset.source==='manual','Only manual imports may sync separately');await this.q('INSERT INTO assets VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET metadata=excluded.metadata,updated_at=excluded.updated_at WHERE assets.worker_id=excluded.worker_id',asset.id,worker,JSON.stringify(asset),time()).run();return {ok:true}}
 async library(n){return (await this.q('SELECT * FROM assets ORDER BY updated_at DESC LIMIT ?',limitCount(n)).all()).results.map(r=>({...JSON.parse(r.metadata),workerId:r.worker_id}))}
 async workers(){return (await this.q('SELECT * FROM workers ORDER BY seen_at DESC LIMIT 20').all()).results.map(r=>({id:r.id,version:r.version,lastSeen:r.seen_at,online:time()-r.seen_at<180000}))}
}
