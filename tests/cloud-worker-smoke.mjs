// Exercises actual Wrangler local Workers runtime and D1 migrations. Never remote.
import assert from 'node:assert/strict';
const base='http://127.0.0.1:8798';
const admin='local_test_admin_12345678901234567890', worker='local_test_worker_1234567890123456789';
async function request(path,body,token){
 const headers={'Content-Type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 const r=await fetch(base+path,{method:'POST',headers,body:JSON.stringify(body)});
 const j=await r.json();return {status:r.status,body:j};
}
assert.equal((await (await fetch(base+'/health')).json()).storage,'metadata-only');
const init={jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25'}};
assert.equal((await request('/mcp',init)).status,401);
assert.equal((await request('/mcp',init,admin)).body.result.serverInfo.name,'kinetica-studio');
const list=await request('/mcp',{jsonrpc:'2.0',id:2,method:'tools/list'},admin);
assert.equal(list.body.result.tools.length,12);
async function tool(name,args){const r=await request('/mcp',{jsonrpc:'2.0',id:3,method:'tools/call',params:{name,arguments:args}},admin);assert.notEqual(r.body.result.isError,true,JSON.stringify(r.body));return JSON.parse(r.body.result.content[0].text)}
const job=await tool('generate_video',{requestKey:'cloud-local-smoke-job',spec:{engine:'ring',min:30,max:40}});
assert.ok(job.id);
assert.equal((await tool('get_job',{id:job.id})).status,'queued');
const heartbeat=await request('/worker/heartbeat',{workerId:'cloud-smoke-worker',version:'test'},worker);assert.equal(heartbeat.body.ok,true);
const claim=await request('/worker/claim',{workerId:'cloud-smoke-worker'},worker);
assert.equal(claim.body.id,job.id);assert.equal(claim.body.status,'running');
const progress=await request('/worker/progress',{workerId:'cloud-smoke-worker',id:job.id,lease:claim.body.lease,progress:40,phase:'rendering'},worker);assert.equal(progress.body.ok,true);
assert.equal((await tool('get_job',{id:job.id})).progress,40);
await tool('cancel_job',{id:job.id});
assert.equal((await tool('get_job',{id:job.id})).status,'cancelled');
assert.deepEqual(await tool('list_library',{}),[]);
console.log('Actual local Workers+D1 smoke passed; no cloud resources touched.');
