'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),https=require('node:https'),{execFileSync}=require('node:child_process'),{DatabaseSync}=require('node:sqlite');
let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('../automation/local/node_modules/playwright'))}
(async()=>{
 const {default:worker}=await import('../automation/cloud/index.mjs'),{hash}=await import('../automation/cloud/oauth.mjs');
 const sql=new DatabaseSync(':memory:');sql.exec(fs.readFileSync(require.resolve('../automation/cloud/migrations/0001.sql'),'utf8'));
 const wrap=(statement,args)=>({bind:(...a)=>wrap(statement,a),first:async()=>statement.get(...args)||null,all:async()=>({results:statement.all(...args)}),run:async()=>({meta:statement.run(...args)})});
 const db={prepare:s=>wrap(sql.prepare(s),[]),batch:async ss=>{sql.exec('BEGIN');try{const r=[];for(const s of ss)r.push(await s.run());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kinetica-oauth-')),key=path.join(dir,'key.pem'),cert=path.join(dir,'cert.pem');
 let server,callbackServer,browser,postOrigin,callbackReferer;
 try{
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','1','-subj','/CN=localhost'],{stdio:'ignore'});
  const tls={key:fs.readFileSync(key),cert:fs.readFileSync(cert)};
  callbackServer=https.createServer(tls,(req,res)=>{if(req.url.startsWith('/oauth-callback?'))callbackReferer=req.headers.referer;res.writeHead(200,{'Content-Type':'text/plain','Referrer-Policy':'no-referrer'});res.end('OAuth callback received')});
  await new Promise(resolve=>callbackServer.listen(0,'127.0.0.1',resolve));
  const env={DB:db,ADMIN_TOKEN:'a'.repeat(43),WORKER_TOKEN:'w'.repeat(43),OWNER_CODE:'o'.repeat(43),OAUTH_REDIRECT:'https://127.0.0.1:'+callbackServer.address().port+'/oauth-callback'};
  server=https.createServer(tls,async(req,res)=>{
   try{
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    if(req.method==='POST'&&req.url.startsWith('/authorize'))postOrigin=req.headers.origin;
    const request=new Request(env.PUBLIC_URL+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})});
    const response=await worker.fetch(request,env);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
   }catch(e){res.writeHead(500);res.end(String(e))}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));env.PUBLIC_URL='https://127.0.0.1:'+server.address().port;
  const verifier='v'.repeat(64),params=new URLSearchParams({response_type:'code',client_id:'kinetica-chatgpt',redirect_uri:env.OAUTH_REDIRECT,code_challenge_method:'S256',code_challenge:await hash(verifier),state:'browser-test',scope:'kinetica offline_access',resource:env.PUBLIC_URL+'/mcp'});
  browser=await chromium.launch({headless:true,...(process.env.KINETICA_CHROMIUM_PATH?{executablePath:process.env.KINETICA_CHROMIUM_PATH}:{})});
  const page=await browser.newPage({ignoreHTTPSErrors:true});
  await page.goto(env.PUBLIC_URL+'/authorize?'+params);
  await page.getByLabel('Código privado do proprietário').fill(env.OWNER_CODE);
  const [post]=await Promise.all([page.waitForResponse(r=>r.url().startsWith(env.PUBLIC_URL+'/authorize')&&r.request().method()==='POST'),page.getByRole('button',{name:'Autorizar acesso'}).click()]);
  assert.equal(post.status(),303,'Browser form POST must redirect; Origin='+postOrigin);
  assert.equal(postOrigin,env.PUBLIC_URL);
  await page.waitForURL(url=>url.origin===new URL(env.OAUTH_REDIRECT).origin&&url.pathname==='/oauth-callback',{timeout:10000});
  assert.equal(callbackReferer,undefined,'Do not disclose the authorization URL to the callback');
  const callback=new URL(page.url());assert.equal(callback.searchParams.get('state'),'browser-test');assert.equal(callback.searchParams.get('iss'),env.PUBLIC_URL);
  const code=callback.searchParams.get('code');assert.ok(code);
  const grant=new URLSearchParams({grant_type:'authorization_code',client_id:'kinetica-chatgpt',code,redirect_uri:env.OAUTH_REDIRECT,code_verifier:verifier});
  const tok=await worker.fetch(new Request(env.PUBLIC_URL+'/token',{method:'POST',body:grant}),env);assert.equal(tok.status,200);
  const tokens=await tok.json();assert.ok(tokens.access_token);
  const rpc=await worker.fetch(new Request(env.PUBLIC_URL+'/mcp',{method:'POST',headers:{Authorization:'Bearer '+tokens.access_token,'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list'})}),env);assert.equal(rpc.status,200);assert.ok((await rpc.json()).result.tools.length);
  console.log('Browser OAuth: real HTTPS form, Origin, redirect, state, PKCE token and MCP discovery passed');
 }finally{if(browser)await browser.close();if(server)await new Promise(resolve=>server.close(resolve));if(callbackServer)await new Promise(resolve=>callbackServer.close(resolve));sql.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
