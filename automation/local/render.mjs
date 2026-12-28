import {createServer} from 'node:http';
import {readFile,writeFile,stat,unlink} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const root=fileURLToPath(new URL('../../',import.meta.url));
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css'};
const allowed=/^(index\.html|style\.css|[a-z-]+\.js|(?:modes|core)\/[a-z-]+\.js)$/;
export async function studio(){
 const server=createServer(async(req,res)=>{
  const rel=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  if(!allowed.test(rel)){res.writeHead(404);return res.end()}
  try{const p=path.join(root,rel);await stat(p);res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream','Cache-Control':'no-store'});createReadStream(p).pipe(res)}catch{res.writeHead(404);res.end()}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 return {url:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(r=>server.close(r))};
}
export async function command(bin,args){
 return new Promise((resolve,reject)=>{const p=spawn(bin,args,{windowsHide:true}),chunks=[],err=[];p.stdout.on('data',x=>chunks.push(x));p.stderr.on('data',x=>err.push(x));p.on('error',reject);p.on('close',code=>code===0?resolve(Buffer.concat(chunks).toString()):reject(Error(bin+' failed: '+Buffer.concat(err).toString().slice(-800))))});
}
export async function inspect(file,ffprobe='ffprobe'){
 const info=JSON.parse(await command(ffprobe,['-v','error','-show_format','-show_streams','-of','json',file]));
 const v=info.streams.find(s=>s.codec_type==='video'),a=info.streams.find(s=>s.codec_type==='audio');
 if(!v||!Number.isFinite(+info.format.duration))throw Error('Invalid media file');
 const ratio=String(v.avg_frame_rate).split('/').map(Number),fps=ratio[0]/(ratio[1]||1);
 return {duration:+info.format.duration,width:v.width,height:v.height,fps,audio:!!a,videoCodec:v.codec_name,audioCodec:a?.codec_name,container:info.format.format_name,videoDuration:Number(v.duration??info.format.duration),audioDuration:a?Number(a.duration??info.format.duration):null};
}
async function verifyAudio(file,ffmpeg){
 return new Promise((resolve,reject)=>{
  const p=spawn(ffmpeg,['-v','error','-i',file,'-map','0:a:0','-ac','1','-ar','8000','-f','s16le','pipe:1'],{windowsHide:true});
  let audible=false,bytes=0;p.stdout.on('data',buf=>{bytes+=buf.length;for(let i=0;i+1<buf.length;i+=2)if(Math.abs(buf.readInt16LE(i))>32){audible=true;break}});p.stderr.resume();p.once('error',reject);p.once('close',code=>code===0&&audible&&bytes>0?resolve():reject(Error('Encoded audio failed decode or is silent')));
 });
}
export async function renderJob(spec,id,out,options={}){
 const {report=async()=>{},signal,ffmpeg='ffmpeg',ffprobe='ffprobe'}=options;
 const check=()=>{if(signal?.aborted)throw Error('Cancelled or lease lost')};
 let browser,proc,served;const wav=out+'.wav',ext=spec.format==='webm'?'webm':'mp4';
 const abort=()=>{proc?.kill();void browser?.close().catch(()=>{})};
 signal?.addEventListener('abort',abort,{once:true});
 try{
  check();const {chromium}=require('playwright');served=await studio();browser=await chromium.launch({headless:true, ...(options.browserBinary?{executablePath:options.browserBinary}:{}),args:['--autoplay-policy=no-user-gesture-required']});
  const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();
  // No third-party browser network access; all assets are served from the checked-out repository.
  await page.route('**/*',route=>route.request().url().startsWith(served.url+'/')?route.continue():route.abort());
  await page.exposeFunction('kineticaProgress',report);
  await page.goto(served.url);await page.addScriptTag({path:path.join(root,'automation/local/bridge.js')});
  const picked=await page.evaluate(async ({spec,id})=>window.KineticaHeadless.select(spec,id),{spec,id});check();
  if(spec.action==='select')return {candidates:picked.candidates};
  options.onReplay?.(picked.portable);
  const {result,theme}=picked,frames=Math.ceil(result.duration*spec.fps);
  await report(21,'rendering');
  if(spec.audio!=='none'){const audio=await page.evaluate(()=>window.KineticaHeadless.audio());await writeFile(wav,Buffer.from(audio,'base64'))}
  const args=['-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate',String(spec.fps),'-i','pipe:0',...(spec.audio==='none'?[]:['-i',wav]),'-map','0:v:0',...(spec.audio==='none'?['-an']:['-map','1:a:0']),'-pix_fmt','yuv420p','-threads','4'];
  if(ext==='mp4')args.push('-c:v','libx264','-preset','veryfast','-crf','18',...(spec.audio==='none'?[]:['-c:a','aac','-b:a','160k']),'-movflags','+faststart','-f','mp4');
  else args.push('-c:v','libvpx-vp9','-deadline','good','-cpu-used','4','-crf','25','-b:v','0',...(spec.audio==='none'?[]:['-c:a','libopus','-b:a','128k']),'-f','webm');
  args.push(out);proc=spawn(ffmpeg,args,{windowsHide:true,stdio:['pipe','ignore','pipe']});let err='';proc.stderr.on('data',x=>{err=(err+x).slice(-1000)});proc.stdin.on('error',()=>{});
  const done=new Promise((res,rej)=>{proc.once('error',rej);proc.once('close',c=>c===0?res():rej(Error('FFmpeg: '+err+' ('+c+')')))});done.catch(()=>{});
  for(let i=0;i<frames;i+=4){check();if(proc.exitCode!==null)await done;const batch=await page.evaluate(({i,n,fps})=>window.KineticaHeadless.frame(i,n,fps),{i,n:Math.min(4,frames-i),fps:spec.fps});for(const image of batch){if(!proc.stdin.write(Buffer.from(image,'base64')))await Promise.race([once(proc.stdin,'drain'),done]);}await report(Math.min(95,22+Math.floor(74*(i+batch.length)/frames)),'rendering')}
  proc.stdin.end();await report(96,'encoding');await done;check();
  const media=await inspect(out,ffprobe);
  if(media.width!==spec.resolution||media.height!==spec.resolution/9*16||Math.abs(media.duration-result.duration)>.35||Math.abs(media.fps-spec.fps)>.01||media.audio!==(spec.audio!=='none')||(ext==='mp4'&&(media.videoCodec!=='h264'||media.audio&&media.audioCodec!=='aac')))throw Error('Rendered output failed codec, duration, audio or dimensions verification');
  if(media.audio){if(Math.abs(media.audioDuration-media.videoDuration)>.35)throw Error('Audio/video drift exceeds 350ms');await verifyAudio(out,ffmpeg)}
  const cfg={...result.config};delete cfg.mode;if(cfg.core){cfg.core={...cfg.core};delete cfg.core.mask;delete cfg.core.imageColors;}
  return {id,engine:spec.engine,seed:result.seed,config:cfg,theme,duration:media.duration,width:media.width,height:media.height,fps:media.fps,audio:media.audio,format:ext,size:(await stat(out)).size,title:spec.title,description:spec.description,tags:spec.tags,source:'automated',createdAt:Date.now()};
 }finally{signal?.removeEventListener('abort',abort);if(proc&&proc.exitCode===null)proc.kill();await browser?.close().catch(()=>{});await served?.close();await unlink(wav).catch(()=>{})}
}
