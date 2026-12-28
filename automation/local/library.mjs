import {mkdir,readdir,readFile,writeFile,rename,stat,unlink} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {Transform} from 'node:stream';
import {randomUUID,timingSafeEqual} from 'node:crypto';
import {createServer} from 'node:http';
import path from 'node:path';
import {validateMetadata} from '../catalog.mjs';
import {inspect} from './render.mjs';
const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(id);
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export class Library{
 constructor(dir){this.dir=path.resolve(dir)}
 async init(){await mkdir(this.dir,{recursive:true})}
 file(id,ext){if(!valid(id)||!['mp4','webm','json','partial'].includes(ext))throw Error('Invalid asset path');return path.join(this.dir,id+'.'+ext)}
 async get(id){try{const doc=JSON.parse(await readFile(this.file(id,'json'),'utf8'));validateMetadata(doc.metadata);if((await stat(this.file(id,doc.metadata.format))).size!==doc.metadata.size)return null;return doc}catch{return null}}
 async list(){const list=[];for(const name of await readdir(this.dir)){if(!name.endsWith('.json'))continue;const doc=await this.get(name.slice(0,-5));if(doc)list.push(doc)}return list.sort((a,b)=>b.metadata.createdAt-a.metadata.createdAt)}
 async save(meta,partial,replay=null){validateMetadata(meta);const dst=this.file(meta.id,meta.format);
  await rename(partial,dst);
  const tmp=this.file(meta.id,'json')+'.'+randomUUID()+'.tmp';await writeFile(tmp,JSON.stringify({metadata:meta,synced:false,replay},null,2),{flag:'wx'});await rename(tmp,this.file(meta.id,'json'));return meta;
 }
 async synced(id){const doc=await this.get(id);if(!doc)return;const tmp=this.file(id,'json')+'.'+randomUUID()+'.tmp';await writeFile(tmp,JSON.stringify({...doc,synced:true}));await rename(tmp,this.file(id,'json'))}
 async import(stream,name,engine,seed,ffprobe){
  const ext=path.extname(name).slice(1).toLowerCase();if(!['mp4','webm'].includes(ext))throw Error('Select MP4 or WebM');
  const id='manual-'+randomUUID(),tmp=this.file(id,'partial');let size=0;
  try{await pipeline(stream,new Transform({transform(chunk,_,cb){size+=chunk.length;if(size>1024**3)return cb(Error('File exceeds 1 GB'));cb(null,chunk)}}),createWriteStream(tmp,{flags:'wx'}));
   const v=await inspect(tmp,ffprobe);if(v.duration>1000)throw Error('Video too long');if(ext==='mp4'&&!v.container.split(',').includes('mp4')||ext==='webm'&&!v.container.split(',').includes('webm'))throw Error('Container does not match extension');
   const metadata={id,source:'manual',engine:engine||null,seed:seed||null,title:path.basename(name,path.extname(name)).slice(0,120),description:'',tags:[],createdAt:Date.now(),config:{},theme:{},size,format:ext,duration:v.duration,width:v.width,height:v.height,fps:v.fps,audio:v.audio};
   return await this.save(metadata,tmp);
  }finally{await unlink(tmp).catch(()=>{})}
 }
}
const json=(res,status,x)=>{res.writeHead(status,{'Content-Type':'application/json;charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(x))};
// No filesystem browsing, arbitrary paths or remote render commands on this server.
export async function serveLibrary(library,config){
 const html=await readFile(new URL('./dashboard.html',import.meta.url),'utf8');
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://127.0.0.1'),p=url.pathname;
   // A tunnel may forward a different Host. Never allow cross-origin browser fetch or cookie auth.
   if(req.headers['sec-fetch-site']==='cross-site')return json(res,403,{error:'Cross-site request denied'});
   if(p==='/'&&req.method==='GET'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';connect-src 'self';media-src blob:;frame-ancestors 'none';base-uri 'none'"});return res.end(html)}
   if(!same(req.headers.authorization,'Bearer '+config.libraryToken))return json(res,401,{error:'Unauthorized'});
   if(p==='/api/library'&&req.method==='GET')return json(res,200,(await library.list()).map(x=>({...x.metadata,synced:x.synced,replay:x.replay??null})));
   if(p==='/api/import'&&req.method==='POST'){
    if(Number(req.headers['content-length'])>1024**3)return json(res,413,{error:'File too large'});
    const meta=await library.import(req,url.searchParams.get('name')||'',url.searchParams.get('engine'),url.searchParams.get('seed'),config.ffprobe);return json(res,201,meta)
   }
   const match=/^\/api\/file\/([a-zA-Z0-9_-]{1,80})$/.exec(p);
   if(match&&req.method==='GET'){
    const doc=await library.get(match[1]);if(!doc)return json(res,404,{error:'Not found'});
    const m=doc.metadata;res.writeHead(200,{'Content-Type':m.format==='mp4'?'video/mp4':'video/webm','Content-Length':m.size,'Content-Disposition':'attachment; filename="'+m.id+'.'+m.format+'"','Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff'});
    const stream=createReadStream(library.file(m.id,m.format));res.on('close',()=>stream.destroy());stream.pipe(res);return;
   }
   return json(res,404,{error:'Not found'})
  }catch(e){if(!res.headersSent)json(res,400,{error:e.message.slice(0,300)});else res.destroy()}
 });
 server.requestTimeout=900000;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(config.libraryPort??8765,'127.0.0.1',resolve)});
 return server;
}
