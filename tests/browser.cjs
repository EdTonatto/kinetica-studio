'use strict';
// Automated browser checks (requires npm install --no-save playwright and browser binaries).
// Desktop runners are virtual machines; Playwright mobile profiles are emulation only.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process'),{chromium,webkit,devices}=require('playwright');
const exportMode=process.env.KINETICA_TEST_MODE||(os.platform()==='linux'&&(process.env.KINETICA_PROFILE||'desktop')==='desktop'?'mega':'tiles'),exportTitle=exportMode==='race'?'Marble Race':exportMode==='mega'?'Mega Ring':'Falling Tiles',exportSeed=exportMode==='mega'?'K-2':'K-0';
const expected=require('../simulations.js').evaluate(exportSeed,{mode:exportMode}).duration;
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.html':'text/html','.css':'text/css'};
const server=http.createServer((req,res)=>{const p=path.resolve(root,'.'+(req.url==='/'?'/index.html':req.url));if(!p.startsWith(root+path.sep)||!fs.existsSync(p)){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res)});
(async()=>{const profile=process.env.KINETICA_PROFILE||'desktop',isIOS=profile==='ios-emulated',isAndroid=profile==='android-emulated',engine=isIOS?webkit:chromium;let browser;
try{await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await engine.launch({headless:true,...(process.env.KINETICA_BROWSER_BINARY&&!isIOS?{executablePath:process.env.KINETICA_BROWSER_BINARY}:{}),...(!isIOS&&process.env.KINETICA_CHANNEL?{channel:process.env.KINETICA_CHANNEL}:{})});const context=await browser.newContext({...isIOS?devices['iPhone 13']:isAndroid?devices['Pixel 7']:{viewport:{width:1440,height:900}},acceptDownloads:true});const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);for(const [mode,title] of [['territory','Territory Wars'],['ring','Ring Escape'],['race','Marble Race'],['thread','Thread Arena'],['mega','Mega Ring'],['tiles','Falling Tiles']]){await page.locator('#simulationMode').selectOption(mode);await page.waitForFunction(t=>document.querySelector('#stageTitle').textContent===t,title);assert.ok(await page.locator('#scoreboard .score-row').count()>=(mode==='mega'?1:2))}
assert.ok(await page.locator('#tilesArenaShape').isVisible());
// Frontier has independent settings and an immutable calibrated replay seed.
await page.locator('#simulationMode').selectOption('territory');
await page.waitForFunction(()=>!document.querySelector('#findSeeds').disabled,{},{timeout:60000});
assert.equal(await page.locator('#territoryMode').inputValue(),'frontier');
const frontier=await page.evaluate(()=>({result:active,seed:portableSeed(active)}));
assert.ok(frontier.result.valid&&frontier.result.config.frontier);
assert.ok(frontier.result.duration>=60&&frontier.result.duration<=90);
await page.locator('#frontierRadius').selectOption('4');
await page.locator('#exportBottom').click();
assert.match(await page.locator('#toast').textContent(),/Valide/);
await page.locator('#seedInput').fill(frontier.seed);
await page.locator('#validateSeed').click();
await page.waitForFunction(()=>!document.querySelector('#validateSeed').disabled);
assert.deepEqual(await page.evaluate(()=>active),frontier.result);
await page.locator('#territoryMode').selectOption('classic');
await page.waitForFunction(()=>!document.querySelector('#findSeeds').disabled);
assert.equal(await page.evaluate(()=>active.config.frontier),undefined);

await page.locator('#simulationMode').selectOption('mega');
await page.waitForFunction(()=>!document.querySelector('#findSeeds').disabled);
await page.locator('#seedInput').fill('K-2~1~96~0.33~0.12~mega~10000~solar~1');
await page.locator('#validateSeed').click();await page.waitForFunction(()=>!document.querySelector('#validateSeed').disabled);
assert.equal(await page.locator('#megaRings').inputValue(),'10000');assert.equal(await page.locator('#megaStyle').inputValue(),'solar');assert.equal(await page.locator('#megaTimer').isChecked(),true);
assert.equal(await page.locator('#count').isVisible(),false);
await page.locator('#seedInput').fill('K-2~1~96~0.33~0.12~mega~1000~rainbow~0');
await page.locator('#validateSeed').click();await page.waitForFunction(()=>!document.querySelector('#validateSeed').disabled);
await page.locator('#simulationMode').selectOption('tiles');await page.waitForFunction(()=>!document.querySelector('#findSeeds').disabled);
const circleFrame=await page.locator('#preview').evaluate(c=>c.toDataURL());
await page.locator('#tilesArenaShape').selectOption('hexagonal');
await page.waitForFunction(()=>!document.querySelector('#validateSeed').disabled);
assert.equal(await page.locator('#tilesArenaShape').inputValue(),'hexagonal');
assert.notEqual(await page.locator('#preview').evaluate(c=>c.toDataURL()),circleFrame);
await page.locator('#seedInput').fill('K-0~6~96~0.33~0.12~tiles');
await page.locator('#validateSeed').click();await page.waitForFunction(()=>!document.querySelector('#validateSeed').disabled);
assert.equal(await page.locator('#tilesArenaShape').inputValue(),'circle');
await page.locator('#seedInput').fill('K-0~6~96~0.33~0.12~tiles~hexagonal');
await page.locator('#validateSeed').click();await page.waitForFunction(()=>!document.querySelector('#validateSeed').disabled);
assert.equal(await page.locator('#tilesArenaShape').inputValue(),'hexagonal');
await page.locator('#simulationMode').selectOption('thread');await page.waitForFunction(()=>document.querySelector('#stageTitle').textContent==='Thread Arena');assert.equal(await page.locator('#tilesArenaShape').isVisible(),true);assert.equal(await page.locator('#tilesArenaShape').inputValue(),'circle');
// Global shape selector, portable geometry seed, and deterministic replay.
await page.locator('#tilesArenaShape').selectOption('hexagonal');
await page.waitForFunction(()=>!document.querySelector('#validateSeed').disabled);
const shaped=await page.evaluate(()=>({result:active,seed:portableSeed(active)}));
assert.equal(shaped.result.config.arenaShape,'hexagonal');assert.ok(shaped.seed.startsWith('AG:'));
await page.locator('#seedInput').fill(shaped.seed);await page.locator('#validateSeed').click();
await page.waitForFunction(()=>!document.querySelector('#validateSeed').disabled);
assert.deepEqual(await page.evaluate(()=>active),shaped.result);
// Cover generation uses the actual current arena and theme; verify all visible modes.
for(const [mode,title] of [['thread','THREAD WARS'],['territory','TERRITORY WARS'],['race','MARBLE RACE'],['ring','RING ESCAPE'],['mega','MEGA RING'],['tiles','FALLING TILES']]){
 await page.locator('#simulationMode').selectOption(mode);
 await page.waitForFunction(()=>!document.querySelector('#findSeeds').disabled);
 await page.locator('#coverOpen').click();assert.equal(await page.locator('#coverTitle').inputValue(),title);
 assert.equal(await page.locator('#coverNumber').inputValue(),'1');assert.equal(await page.locator('#coverOpacity').inputValue(),'65');
 assert.equal(await page.locator('#coverPreview').evaluate(c=>c.width+'x'+c.height),'1080x1920');
 const before=await page.locator('#coverPreview').evaluate(c=>c.toDataURL());
 await page.locator('#coverOpacity').evaluate(e=>{e.value='20';e.dispatchEvent(new Event('input',{bubbles:true}))});assert.notEqual(await page.locator('#coverPreview').evaluate(c=>c.toDataURL()),before);
 await page.locator('#coverClose').click();
}
await page.locator('#coverOpen').click();await page.locator('#coverNumber').fill('3');await page.locator('#coverTitle').fill('FALLING TILES');
for(const [button,ext,mime] of [['coverPNG','png','image/png'],['coverJPEG','jpg','image/jpeg']]){
 const pending=page.waitForEvent('download');await page.locator('#'+button).click();const file=await pending;
 assert.equal(file.suggestedFilename(),'oddly-seeded-falling-tiles-3.'+ext);
 const filePath=path.join(os.tmpdir(),'kinetica-cover-'+process.pid+'.'+ext);await file.saveAs(filePath);
 try{const bytes=fs.readFileSync(filePath).toString('base64');const dimensions=await page.evaluate(async ({bytes,mime})=>{const im=new Image();im.src='data:'+mime+';base64,'+bytes;await im.decode();return [im.naturalWidth,im.naturalHeight]}, {bytes,mime});assert.deepEqual(dimensions,[1080,1920])}finally{fs.rmSync(filePath,{force:true})}
 await page.waitForFunction(()=>!document.querySelector('#coverPNG').disabled);
 assert.equal(await page.locator('#coverNumber').inputValue(),'3');
}
await page.locator('#coverClose').click();await page.locator('#coverOpen').click();assert.equal(await page.locator('#coverNumber').inputValue(),'4');await page.locator('#coverClose').click();
await page.locator('#simulationMode').selectOption('thread');await page.waitForFunction(()=>!document.querySelector('#findSeeds').disabled);
await page.locator('#coverOpen').click();assert.equal(await page.locator('#coverNumber').inputValue(),'1');await page.locator('#coverClose').click();
assert.equal(await page.locator('#simulationMode option[value=poly]').count(),0);await page.locator('#colorPreset').selectOption('polar');assert.equal(await page.locator('#backgroundColor').inputValue(),'#e4eaf0');await page.locator('#backgroundColor').fill('#112233');assert.equal(await page.locator('#colorPreset').inputValue(),'custom');await page.reload();assert.equal(await page.locator('#backgroundColor').inputValue(),'#112233');assert.equal(await page.locator('#arenaBorder').inputValue(),'#557b91');await page.locator('#resetColors').click();assert.equal(await page.locator('#colorPreset').inputValue(),'classic');await page.locator('#simulationMode').selectOption(exportMode);await page.waitForFunction(title=>document.querySelector('#stageTitle').textContent===title,exportTitle);if(exportMode==='mega'){await page.waitForFunction(()=>!document.querySelector('#validateSeed').disabled);await page.locator('#seedInput').fill('K-2~1~96~0.33~0.12~mega~1000~rainbow~0');await page.locator('#validateSeed').click();await page.waitForFunction(()=>!document.querySelector('#validateSeed').disabled);}
await page.locator('#diagnose').click();await page.waitForFunction(()=>!document.querySelector('#diagnose').disabled,{},{timeout:45000});const diagnosis=await page.locator('#diagnosticResult').innerText();console.log(os.platform(),profile,diagnosis);
const strict=diagnosis.startsWith('H.264 + AAC confirmado');await page.locator('#exportMode').selectOption(strict?'mp4':'auto');await page.locator('#resolution').selectOption('720');const useReal=profile==='desktop'&&os.platform()==='linux';
await page.locator('#audioMode').selectOption(useReal?'real':'asmr');
if(useReal){const n=48000*4,wav=Buffer.alloc(44+n*2);wav.write('RIFF',0);wav.writeUInt32LE(36+n*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(48000,24);wav.writeUInt32LE(96000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)wav.writeInt16LE(Math.round(9000*Math.sin(i*2*Math.PI*1200/48000)),44+i*2);
 await page.locator('#realFile').setInputFiles({name:'test-signal.wav',mimeType:'audio/wav',buffer:wav});await page.waitForFunction(()=>document.querySelector('#realFileName').textContent.startsWith('test-signal.wav ·'));await page.locator('#realBehavior').selectOption('filter');await page.locator('#realEvent').selectOption('cut');await page.locator('#realLoop').check();
}
await page.locator('#exportBottom').click();await page.waitForFunction(()=>['Vídeo pronto','Não foi possível finalizar'].includes(document.querySelector('#exportTitle').textContent),{},{timeout:240000});const title=await page.locator('#exportTitle').innerText();assert.equal(title,'Vídeo pronto',await page.locator('#exportStatus').innerText());const downloadPromise=page.waitForEvent('download');await page.locator('#downloadVideo').click();const download=await downloadPromise,filename=path.join(os.tmpdir(),'kinetica-browser-'+process.pid+path.extname(download.suggestedFilename()));await download.saveAs(filename);
try{const probe=spawnSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',filename]);assert.equal(probe.status,0,probe.stderr.toString());const p=JSON.parse(probe.stdout),v=p.streams.find(s=>s.codec_type==='video'),a=p.streams.find(s=>s.codec_type==='audio');assert.ok(v&&a);assert.equal(v.width,720);assert.equal(v.height,1280);assert.ok(Math.abs(+p.format.duration-expected)<.8);if(strict){assert.equal(v.codec_name,'h264');assert.equal(a.codec_name,'aac')}const dec=spawnSync('ffmpeg',['-v','error','-i',filename,'-map','0:a','-f','f32le','-ac','1','-ar','48000','-'],{maxBuffer:24*1024*1024});assert.equal(dec.status,0,dec.stderr.toString());const pcm=new Float32Array(dec.stdout.buffer.slice(dec.stdout.byteOffset,dec.stdout.byteOffset+dec.stdout.byteLength));assert.ok(require('../diagnostics.js').signal(pcm).audible);assert.ok(Math.abs(pcm.length/48000-expected)<.8);const timeline=require('../audio.js').eventTimeline(require('../simulations.js'),require('../simulations.js').evaluate(exportSeed,{mode:exportMode}));const cuts=timeline.events.filter(e=>e.type==='cut');assert.ok(cuts.filter(e=>require('../diagnostics.js').signal(pcm.subarray(Math.floor((e.time-.04)*48000),Math.floor((e.time+.13)*48000))).peak>.001).length/cuts.length>.85);console.log({strict,codec:v.codec_name,audio:a.codec_name,duration:p.format.duration,profile,OS:os.platform()});assert.deepEqual(errors,[])}finally{fs.rmSync(filename,{force:true})}
}finally{await browser?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});


