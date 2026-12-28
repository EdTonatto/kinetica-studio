import {Queue} from './queue.mjs';
import {engines,jobSchema,assert,keys} from '../catalog.mjs';
import {oauth,authorized,bearer,equal,challenge,boundedJSON,origin} from './oauth.mjs';
const obj=(properties={},required=[])=>({type:'object',additionalProperties:false,properties,required});
const id={type:'string',maxLength:100}, count={type:'integer',minimum:1,maximum:100};
const tools=[
 ['list_engines','List native simulation engines, including hidden engine and supported parameters.',obj(),true],
 ['get_engine_schema','Get native generation parameter schema.',obj({engine:{type:'string',enum:engines.map(e=>e.id)}},['engine']),true],
 ['select_seeds','Run real local pre-simulations and return up to five valid candidates without creating a video.',obj({requestKey:id,spec:jobSchema},['requestKey','spec']),false],
 ['generate_video','Queue one actual local simulation and video. Returns job ID, not a video upload.',obj({requestKey:id,spec:jobSchema},['requestKey','spec']),false],
 ['generate_batch','Queue up to 20 independent videos. Use the same requestKey only for identical retries.',obj({requestKey:id,specs:{type:'array',minItems:1,maxItems:20,items:jobSchema}},['requestKey','specs']),false],
 ['list_jobs','List recent jobs or a batch, with state and progress.',obj({limit:count,batchId:id}),true],
 ['get_job','Get job state, selected seed and resulting metadata.',obj({id},['id']),true],
 ['cancel_job','Cancel an unfinished job; does not delete a local file.',obj({id},['id']),false],
 ['retry_job','Requeue failed or cancelled job.',obj({id},['id']),false],
 ['regenerate_video','Queue another video from existing job settings, with a new key and optional explicit seed.',obj({id,requestKey:id,seed:{type:'string',maxLength:128}},['id','requestKey']),false],
 ['list_library','List synchronized metadata; video files remain on worker PC.',obj({limit:count}),true],
 ['worker_status','List local workers and last heartbeat.',obj(),true],
].map(([name,description,inputSchema,readOnlyHint])=>({name,description,inputSchema,annotations:{readOnlyHint,destructiveHint:false,idempotentHint:true,openWorldHint:false},securitySchemes:[{type:'oauth2',scopes:['kinetica']}]}));
async function call(q,name,a={}){
 const t=tools.find(x=>x.name===name);assert(t,'Unknown tool');keys(a,Object.keys(t.inputSchema.properties));assert(t.inputSchema.required.every(k=>a[k]!==undefined),'Missing required argument');
 switch(name){
 case 'list_engines':return engines;
 case 'get_engine_schema':{const e=engines.find(e=>e.id===a.engine);assert(e,'Unknown engine');return {engine:e,schema:jobSchema}}
 case 'select_seeds':return (await q.enqueue([{...a.spec,action:'select'}],a.requestKey))[0];
 case 'generate_video':return (await q.enqueue([{...a.spec,action:'render'}],a.requestKey))[0];
 case 'generate_batch':return q.enqueue(a.specs,a.requestKey);
 case 'list_jobs':return q.list(a.limit,a.batchId);
 case 'get_job':return q.get(a.id);
 case 'cancel_job':return q.cancel(a.id);
 case 'retry_job':return q.retry(a.id);
 case 'regenerate_video':{const j=await q.get(a.id);assert(j,'Job not found');const spec={...j.spec,action:'render'};if(a.seed!==undefined)spec.seed=a.seed;else if(j.result?.seed){spec.seed=j.result.seed;const cfg={...j.result.config};delete cfg.mode;spec.config=cfg;}return (await q.enqueue([spec],a.requestKey))[0]}
 case 'list_library':return q.library(a.limit);
 case 'worker_status':return q.workers();
 }
}
const json=(v,status=200,headers={})=>Response.json(v,{status,headers:{'Cache-Control':'no-store',...headers}});
function rpcError(id,code,message){return {jsonrpc:'2.0',id:id??null,error:{code,message}}}
async function mcp(req,env,q){
 if(!await authorized(req,env))return json({error:'Unauthorized'},401,{'WWW-Authenticate':challenge(env)});
 if(req.method!=='POST')return new Response(null,{status:405,headers:{Allow:'POST'}});
 const m=await boundedJSON(req);if(Array.isArray(m)||m?.jsonrpc!=='2.0'||typeof m.method!=='string')return json(rpcError(null,-32600,'Invalid request'),400);
 if(!Object.hasOwn(m,'id'))return new Response(null,{status:202});
 const r=result=>json({jsonrpc:'2.0',id:m.id,result});
 switch(m.method){
 case 'initialize':return r({protocolVersion:['2024-11-05','2025-03-26','2025-06-18','2025-11-25'].includes(m.params?.protocolVersion)?m.params.protocolVersion:'2025-11-25',capabilities:{tools:{}},serverInfo:{name:'kinetica-studio',version:'1.0.0'},instructions:'Personal Kinetica: generate_video and generate_batch create local jobs, never upload media. Poll get_job. Use a unique requestKey for new work.'});
 case 'ping':return r({});
 case 'tools/list':return r({tools});
 case 'tools/call':try{const out=await call(q,m.params?.name,m.params?.arguments);return r({content:[{type:'text',text:JSON.stringify(out)}]})}catch(e){return r({isError:true,content:[{type:'text',text:e.message}]})}
 default:return json(rpcError(m.id,-32601,'Method not found'));
 }
}
export default {async fetch(req,env){
 const path=new URL(req.url).pathname;
 try{
  const secrets=[env.ADMIN_TOKEN,env.WORKER_TOKEN,env.OWNER_CODE];
  if(!env.DB||secrets.some(s=>typeof s!=='string'||s.length<32||s.length>512)||new Set(secrets).size!==3)return json({error:'Configure DB and three separate secrets'},503);
  const requestOrigin=req.headers.get('origin');
  const allowed=['https://edtonatto.github.io','https://chatgpt.com',origin(env)];
  if(requestOrigin&&!allowed.includes(requestOrigin))return json({error:'Origin denied'},403);
  const cors=requestOrigin?{'Access-Control-Allow-Origin':requestOrigin,'Access-Control-Allow-Headers':'Authorization, Content-Type, MCP-Protocol-Version','Access-Control-Allow-Methods':'POST, GET, OPTIONS','Vary':'Origin'}:{};
  const q=new Queue(env.DB);
  let res;
  if(req.method==='OPTIONS')res=new Response(null,{status:204});
  else if(path==='/health'&&req.method==='GET')res=json({ok:true,storage:'metadata-only',version:1});
  else if(path==='/mcp')res=await mcp(req,env,q);
  else if(path.startsWith('/worker/')){
   if(!await equal(bearer(req),env.WORKER_TOKEN))res=json({error:'Unauthorized'},401);
   else if(req.method!=='POST')res=json({error:'Method not allowed'},405);
   else{const a=await boundedJSON(req);assert(typeof a.workerId==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(a.workerId),'Invalid worker');
    switch(path){
     case '/worker/heartbeat':await q.heartbeat(a.workerId,a.version);res=json({ok:true});break;
     case '/worker/claim':res=json(await q.claim(a.workerId,a.version));break;
     case '/worker/progress':res=json({ok:await q.touch(a.id,a.workerId,a.lease,a.progress,a.phase)});break;
     case '/worker/finish':res=json({ok:await q.finish(a.id,a.workerId,a.lease,a.result,a.error)});break;
     case '/worker/sync':res=json(await q.sync(a.workerId,a.asset));break;
     default:res=json({error:'Not found'},404)
    }
   }
  }else if(path==='/api'&&req.method==='POST'){
   if(!await authorized(req,env))res=json({error:'Unauthorized'},401);
   else{const a=await boundedJSON(req);res=json(await call(q,a.tool,a.args))}
  }else res=(await oauth(req,env,path))||json({error:'Not found'},404);
  const out=new Response(res.body,res);for(const [k,v] of Object.entries(cors))out.headers.set(k,v);return out;
 }catch(e){return json({error:String(e.message||'Request failed').slice(0,300)},400)}
}};
