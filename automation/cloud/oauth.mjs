import {assert} from '../catalog.mjs';
const enc=new TextEncoder(), scope='kinetica',client='kinetica-chatgpt';
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export const hash=async s=>b64(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))));
const secret=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
export async function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||!b||a.length>512)return false;const x=await hash(a),y=await hash(b);let n=0;for(let i=0;i<x.length;i++)n|=x.charCodeAt(i)^y.charCodeAt(i);return n===0}
export const bearer=req=>/^Bearer (\S+)$/i.exec(req.headers.get('authorization')||'')?.[1];
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store','Pragma':'no-cache'}});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function origin(env){const u=new URL(env.PUBLIC_URL);assert(u.protocol==='https:'&&u.pathname==='/'&&!u.search&&!u.hash,'Set PUBLIC_URL to worker HTTPS origin');return u.origin}
export async function authorized(req,env){
 const token=bearer(req);if(await equal(token,env.ADMIN_TOKEN))return true;
 if(!token||!/^[A-Za-z0-9_-]{43}$/.test(token))return false;
 return !!await env.DB.prepare("SELECT hash FROM oauth_tokens WHERE hash=? AND kind='access' AND expires>?").bind(await hash(token),Date.now()).first();
}
export function challenge(env){return 'Bearer resource_metadata="'+origin(env)+'/.well-known/oauth-protected-resource/mcp", scope="kinetica"'}
export async function boundedJSON(req,limit=64000){
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw Error('JSON required');
 return JSON.parse(await boundedText(req,limit));
}
async function boundedText(req,limit=16000){
 if(Number(req.headers.get('content-length'))>limit)throw Error('Body too large');
 const reader=req.body?.getReader();assert(reader,'Body required');let n=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;assert(n<=limit,'Body too large');chunks.push(value)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 const bytes=new Uint8Array(n);let pos=0;for(const c of chunks){bytes.set(c,pos);pos+=c.length}return new TextDecoder().decode(bytes)
}
function redirectAllowed(redirect,env){try{const u=new URL(redirect);return u.protocol==='https:'&&!u.hash&&!u.username&&!u.password&&redirect===env.OAUTH_REDIRECT}catch{return false}}
function validAuth(p,env){
 assert(p.get('response_type')==='code'&&p.get('client_id')===client&&redirectAllowed(p.get('redirect_uri'),env),'Invalid OAuth client or redirect');
 assert(p.get('code_challenge_method')==='S256'&&/^[A-Za-z0-9_-]{43}$/.test(p.get('code_challenge')||''),'PKCE S256 required');
 assert(!p.get('resource')||p.get('resource')===origin(env)+'/mcp','Invalid resource');
 assert((p.get('scope')||scope).split(' ').every(s=>[scope,'offline_access'].includes(s)),'Invalid scope');
 assert((p.get('state')||'').length<=1000,'Invalid state');
}
async function issue(env){
 const access=secret(),refresh=secret(),now=Date.now();
 await env.DB.batch([env.DB.prepare('INSERT INTO oauth_tokens VALUES(?,?,?)').bind(await hash(access),'access',now+3600000),env.DB.prepare('INSERT INTO oauth_tokens VALUES(?,?,?)').bind(await hash(refresh),'refresh',now+30*86400000)]);
 return json({access_token:access,token_type:'Bearer',expires_in:3600,refresh_token:refresh,scope:'kinetica offline_access'});
}
export async function oauth(req,env,path){
 const url=new URL(req.url),base=origin(env);
 if(path==='/.well-known/oauth-protected-resource'||path==='/.well-known/oauth-protected-resource/mcp')return json({resource:base+'/mcp',authorization_servers:[base],scopes_supported:[scope],bearer_methods_supported:['header']});
 if(path==='/.well-known/oauth-authorization-server')return json({issuer:base,authorization_endpoint:base+'/authorize',token_endpoint:base+'/token',registration_endpoint:base+'/register',revocation_endpoint:base+'/revoke',response_types_supported:['code'],grant_types_supported:['authorization_code','refresh_token'],code_challenge_methods_supported:['S256'],token_endpoint_auth_methods_supported:['none'],scopes_supported:[scope,'offline_access'],authorization_response_iss_parameter_supported:true});
 if(path==='/register'&&req.method==='POST'){
  const data=await boundedJSON(req,8192);assert(Array.isArray(data.redirect_uris)&&data.redirect_uris.length===1&&redirectAllowed(data.redirect_uris[0],env),'Redirect must match OAUTH_REDIRECT configured by owner');
  assert(!data.token_endpoint_auth_method||data.token_endpoint_auth_method==='none','Public PKCE client only');
  return json({client_id:client,redirect_uris:data.redirect_uris,token_endpoint_auth_method:'none',grant_types:['authorization_code','refresh_token'],response_types:['code']},201);
 }
 if(path==='/authorize'){
  if(!env.OWNER_CODE||env.OWNER_CODE.length<32)return json({error:'Owner code not configured'},503);
  const p=req.method==='POST'?new URLSearchParams(await boundedText(req)):url.searchParams;validAuth(p,env);
  if(req.method==='GET'){
   const hidden=['response_type','client_id','redirect_uri','code_challenge_method','code_challenge','state','scope','resource'].map(k=>'<input type="hidden" name="'+k+'" value="'+esc(p.get(k))+'">').join('');
   return new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Kinetica MCP – autorizar</title><meta name="viewport" content="width=device-width"><body style="font:16px system-ui;max-width:560px;margin:50px auto;padding:24px"><h1>Conectar Kinetica Studio</h1><p>Autorize o ChatGPT a consultar sua biblioteca e criar, cancelar ou reexecutar renderizações no seu PC. Nenhum vídeo será armazenado na nuvem.</p><form method="post" action="/authorize">'+hidden+'<label>Código privado do proprietário <input name="owner_code" type="password" required autocomplete="current-password"></label><p><button>Autorizar acesso</button></p></form></body></html>',{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self' "+new URL(p.get('redirect_uri')).origin+"; frame-ancestors 'none'",'Referrer-Policy':'same-origin'}});
  }
  assert(req.method==='POST'&&req.headers.get('origin')===base,'Invalid authorization origin');
  if(!await equal(p.get('owner_code'),env.OWNER_CODE))return json({error:'Invalid owner code'},403);
  const code=secret(),now=Date.now();
  await env.DB.batch([env.DB.prepare('DELETE FROM oauth_codes WHERE expires<?').bind(now),env.DB.prepare('DELETE FROM oauth_tokens WHERE expires<?').bind(now),env.DB.prepare('INSERT INTO oauth_codes VALUES(?,?,?,?)').bind(await hash(code),p.get('code_challenge'),p.get('redirect_uri'),now+120000)]);
  const dest=new URL(p.get('redirect_uri'));dest.searchParams.set('code',code);dest.searchParams.set('iss',base);if(p.has('state'))dest.searchParams.set('state',p.get('state'));return new Response(null,{status:303,headers:{Location:dest.toString(),'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
 }
 if(path==='/token'&&req.method==='POST'){
  const p=new URLSearchParams(await boundedText(req));assert(p.get('client_id')===client,'Invalid client');
  const now=Date.now();let row;
  if(p.get('grant_type')==='authorization_code'){
   assert(redirectAllowed(p.get('redirect_uri'),env)&&/^[A-Za-z0-9._~-]{43,128}$/.test(p.get('code_verifier')||''),'Invalid grant');
   row=await env.DB.prepare('DELETE FROM oauth_codes WHERE hash=? AND challenge=? AND redirect_uri=? AND expires>? RETURNING hash').bind(await hash(p.get('code')||''),await hash(p.get('code_verifier')),p.get('redirect_uri'),now).first();
  }else if(p.get('grant_type')==='refresh_token'){
   row=await env.DB.prepare("DELETE FROM oauth_tokens WHERE hash=? AND kind='refresh' AND expires>? RETURNING hash").bind(await hash(p.get('refresh_token')||''),now).first();
  }
  return row?issue(env):json({error:'invalid_grant'},400);
 }
 if(path==='/revoke'&&req.method==='POST'){const p=new URLSearchParams(await boundedText(req));await env.DB.prepare('DELETE FROM oauth_tokens WHERE hash=?').bind(await hash(p.get('token')||'')).run();return json({})}
 return null;
}
