'use strict';
const K=window.Kinetica,$=id=>document.getElementById(id),C=K.PALETTE;
const canvas=$('preview'),ctx=canvas.getContext('2d',{alpha:false});
let active=K.evaluate('K-152',{count:6,threads:96,speed:.33,spread:.12}),sim=K.create(active.seed,active.config),time=0,playing=false,rate=1,lastFrame=0,videoLanguage='none',soundEnabled=true,soundVolume=.65,results=[active],searchToken=0,searching=false,exporting=false,toastTimer=0,recSession=null;
let saved=[];try{saved=JSON.parse(localStorage.getItem('kinetica.saved.v1')||'[]');if(!Array.isArray(saved))saved=[]}catch{}
const f1=v=>v.toFixed(1),formatTime=t=>Math.floor(t/60).toString().padStart(2,'0')+':'+(t%60).toFixed(1).padStart(4,'0'),pause=ms=>new Promise(r=>setTimeout(r,ms));
function toast(m){$('toast').textContent=m;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2700)}
function msg(text,type=''){const e=$('seedMessage');e.textContent=text;e.className='message '+type}
function portableSeed(a){let c=a.config;return [a.seed,c.count,c.threads,c.speed,c.spread].join('~')}
function parseSeed(value){const parts=value.split('~');if(parts.length===5&&parts.slice(1).every(v=>v.trim()!==''&&Number.isFinite(+v))&&parts[0])return {seed:parts[0],config:K.options({count:+parts[1],threads:+parts[2],speed:+parts[3],spread:+parts[4]})};return {seed:value,config:currentConfig()}}
function currentConfig(){return K.options({count:$('count').value,threads:$('threads').value,speed:$('speed').value,spread:$('spread').value})}
function limits(){let min=+$('minTime').value,max=+$('maxTime').value;return {min,max}}
function accepted(a){const {min,max}=limits();return a.valid&&a.duration>=min&&a.duration<=max}
function syncOptions(config){$('count').value=config.count;$('threads').value=config.threads;$('speed').value=config.speed;$('spread').value=config.spread;updateOptions()}
function updateOptions(){let c=currentConfig();$('countValue').textContent=c.count;$('threadValue').textContent=c.threads;$('speedValue').textContent=(c.speed/.33).toFixed(2)+'×';$('spreadValue').textContent=Math.round(c.spread*180/Math.PI)+'°';$('palette').replaceChildren(...C.slice(0,c.count).map(p=>{let s=document.createElement('span');s.style.background=p.color;s.title=p.name;return s}))}
function onOptionChange(){updateOptions();msg('Configuração alterada. Valide ou encontre uma nova seed para aplicá-la.')}
for(const id of ['count','threads','speed','spread'])$(id).addEventListener('input',onOptionChange);
for(const id of ['minTime','maxTime'])$(id).addEventListener('change',()=>{let {min,max}=limits();if(min>max){if(id==='minTime')$('maxTime').value=90;else $('minTime').value=30}msg('Faixa alterada. Busque novas seeds.')});
function drawText(g,txt,x,y,size,color='#d5e5ef',weight=600,align='center'){g.font=weight+' '+size+'px system-ui, sans-serif';g.fillStyle=color;g.textAlign=align;g.fillText(txt,x,y)}
function render(g,szWidth,szHeight,state,t,result,language){
 const scale=szWidth/720;g.setTransform(scale,0,0,scale,0,0);const w=720,h=szHeight/scale,cx=w/2,cy=h*.493,ar=319;
 const bg=g.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#101b2a');bg.addColorStop(.48,'#08111b');bg.addColorStop(1,'#101722');g.fillStyle=bg;g.fillRect(0,0,w,h);
 // restrained, original studio graphic: square grid and orbital quarter marks
 g.save();g.strokeStyle='#8ba9c80a';g.lineWidth=1;g.beginPath();for(let i=0;i<w;i+=48){g.moveTo(i,0);g.lineTo(i,h)}for(let i=0;i<h;i+=48){g.moveTo(0,i);g.lineTo(w,i)}g.stroke();g.restore();
 const halo=g.createRadialGradient(cx,cy,ar*.78,cx,cy,ar*1.17);halo.addColorStop(0,'#0d243500');halo.addColorStop(.54,'#247b7c24');halo.addColorStop(1,'#247b7c00');g.fillStyle=halo;g.fillRect(cx-ar*1.2,cy-ar*1.2,ar*2.4,ar*2.4);
 g.save();g.translate(cx,cy);
 g.beginPath();g.arc(0,0,ar,0,Math.PI*2);g.fillStyle='#0a1420';g.fill();
 g.save();g.clip();
 const inside=g.createRadialGradient(0,0,0,0,0,ar);inside.addColorStop(0,'#102430');inside.addColorStop(1,'#07101a');g.fillStyle=inside;g.fillRect(-ar,-ar,2*ar,2*ar);
 // Threads are anchored to the wall and always follow their owner.
 for(const p of state.balls){if(!p.alive)continue;const c=C[p.id];g.beginPath();for(const a of p.threads){g.moveTo(p.x*ar,p.y*ar);g.lineTo(a.x*ar,a.y*ar)}g.strokeStyle=c.color;g.globalAlpha=.72;g.lineWidth=1.35;g.stroke();g.globalAlpha=1}
 // Embedded, centered watermark remains in both language modes.
 g.save();g.font='650 22px system-ui, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#d1e7ed59';g.strokeStyle='#09121f55';g.lineWidth=2;g.strokeText('@oddly.seeded',0,0);g.fillText('@oddly.seeded',0,0);g.restore();
 for(const p of state.balls){
  const c=C[p.id],x=p.x*ar,y=p.y*ar;
  if(!p.alive){const e=state.time-p.eliminatedAt;if(e>=0&&e<.8){g.globalAlpha=1-e/.8;g.strokeStyle=c.color;g.lineWidth=2.5;for(let j=0;j<2;j++){g.beginPath();g.arc(x,y,12+e*46+j*7,0,Math.PI*2);g.stroke()}for(let j=0;j<12;j++){const a=j*Math.PI/6+p.id;const r=14+e*(35+(j%4)*11);g.fillStyle=c.color;g.beginPath();g.arc(x+Math.cos(a)*r,y+Math.sin(a)*r,2.6*(1-e),0,Math.PI*2);g.fill()}g.globalAlpha=1}continue}
  if(p.lastHit&&state.time-p.lastHit.time<.42){const d=state.time-p.lastHit.time;g.globalAlpha=1-d/.42;g.strokeStyle=c.color;g.lineWidth=3;g.beginPath();g.arc(0,0,ar-2,p.lastHit.angle-.10-d*.4,p.lastHit.angle+.10+d*.4);g.stroke();g.globalAlpha=1}
  let r=K.BALL_R*ar;const glow=g.createRadialGradient(x,y,r*.5,x,y,r*2.5);glow.addColorStop(0,c.color+'80');glow.addColorStop(1,c.color+'00');g.fillStyle=glow;g.beginPath();g.arc(x,y,r*2.5,0,Math.PI*2);g.fill();
  const ball=g.createRadialGradient(x-r*.35,y-r*.42,r*.10,x,y,r);ball.addColorStop(0,c.light);ball.addColorStop(.40,c.color);ball.addColorStop(1,c.color+'88');g.fillStyle=ball;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.lineWidth=1.3;g.strokeStyle=c.light+'9e';g.stroke();
  if(state.time-(p.lastCut??-10)<.17){g.globalAlpha=.25;g.strokeStyle=c.light;g.lineWidth=2;g.beginPath();g.arc(x,y,r+5+(state.time-p.lastCut)*30,0,Math.PI*2);g.stroke();g.globalAlpha=1}
 }
 g.restore();
 // Precision ring and subtle ticks differentiate the visual language.
 g.strokeStyle=state.done&&state.winner!==null?C[state.winner].color:'#52bcb1';g.lineWidth=state.done?3.4:2.2;g.beginPath();g.arc(0,0,ar,0,Math.PI*2);g.stroke();g.strokeStyle='#9cc7d02e';g.lineWidth=1;g.beginPath();g.arc(0,0,ar+7,0,Math.PI*2);g.stroke();
 for(let j=0;j<48;j++){const a=j*Math.PI/24,r=ar+10;g.strokeStyle=j%6===0?'#7cb6b4a0':'#42656d65';g.lineWidth=j%6===0?1.8:1;g.beginPath();g.moveTo(Math.cos(a)*r,Math.sin(a)*r);g.lineTo(Math.cos(a)*(r+(j%6===0?8:3)),Math.sin(a)*(r+(j%6===0?8:3)));g.stroke()}
 g.restore();
 if(state.done&&state.winner!==null){
  const victory=Math.max(0,t-K.INTRO-result.battleTime),col=C[state.winner].color;g.save();g.strokeStyle=col;g.globalAlpha=.18+.15*Math.sin(victory*5);g.lineWidth=3;g.beginPath();g.arc(cx,cy,ar+13+Math.sin(victory*4)*4,0,Math.PI*2);g.stroke();g.restore()
 }
 if(language==='en'){
  drawText(g,'O D D L Y  S E E D E D',w/2,82,18,'#82d9cd',800);
  drawText(g,'THREAD BATTLE',w/2,145,39,'#eef7fc',850);
  drawText(g,state.done?'The last sphere standing':'Which color will win?',w/2,185,21,'#a5baca',500);
  const alive=state.balls.filter(b=>b.alive);const boxY=cy+ar+79;
  let xx=w/2-(state.balls.length-1)*43;
  for(const p of state.balls){const c=C[p.id],x=xx+p.id*86;g.globalAlpha=p.alive?1:.22;g.fillStyle=c.color;g.beginPath();g.arc(x,boxY,9,0,Math.PI*2);g.fill();drawText(g,p.threads.length.toString(),x,boxY+36,21,'#e5eff7',750);g.globalAlpha=1}
  if(!state.done){drawText(g,alive.length+' / '+state.balls.length+' spheres • '+Math.floor(Math.max(0,t-K.INTRO))+'s',w/2,boxY+86,18,'#9db3c3',550)}else if(state.winner!==null){const c=C[state.winner];g.fillStyle='#122b2d';g.strokeStyle=c.color;g.lineWidth=1.8;g.beginPath();g.roundRect(109,boxY+62,502,70,14);g.fill();g.stroke();drawText(g,['ION','SOLAR','FLUX','PULSE','ARCTIC','LIME','CORAL','PEARL'][state.winner]+' WINS!',w/2,boxY+105,27,c.color,850)}
  g.fillStyle='#ffffff10';g.fillRect(50,h-72,w-100,3);g.fillStyle='#5ce2cd';g.fillRect(50,h-72,(w-100)*Math.min(t/result.duration,1),3);
  drawText(g,'THREAD ARENA',50,h-39,13,'#688697',700,'left');drawText(g,'SEED '+result.seed.slice(0,22),w-50,h-39,13,'#688697',600,'right');
 }
}
function stateAt(target,base=sim){const battleTime=Math.max(0,Math.min(active.battleTime,target-K.INTRO));const ticks=Math.floor(battleTime/K.DT+1e-6);if(ticks<base.tick)base=K.create(active.seed,active.config);while(!base.done&&base.tick<ticks)K.step(base);return base}
function updateScore(){const container=$('scoreboard');if(container.children.length!==sim.balls.length){container.replaceChildren(...sim.balls.map(p=>{const r=document.createElement('div');r.className='score-row';r.innerHTML='<span class="score-dot"></span><span class="score-name"></span><div class="score-track"><i></i></div><strong class="score-num"></strong>';return r}))}
 sim.balls.forEach((b,i)=>{const r=container.children[i],c=C[b.id];r.classList.toggle('dead',!b.alive);r.querySelector('.score-dot').style.background=c.color;r.querySelector('.score-name').textContent=c.name;r.querySelector('i').style.background=c.color;r.querySelector('i').style.width=Math.min(100,b.threads.length/active.config.threads*100)+'%';r.querySelector('.score-num').textContent=b.threads.length})
 $('survivorStat').innerHTML=sim.balls.filter(b=>b.alive).length+'<small>/ '+sim.balls.length+'</small>';
}
function draw(){render(ctx,canvas.width,canvas.height,sim,time,active,videoLanguage);$('currentTime').textContent=formatTime(time);$('seek').value=time;updateScore();$('previewState').textContent=time>=active.duration?'FINAL':playing?'REPRODUZINDO':'PRÉVIA';$('centerPlay').hidden=playing||time>0||exporting;$('play').textContent=playing?'Ⅱ':'▶';$('play').setAttribute('aria-label',playing?'Pausar':'Reproduzir')}
function scrub(t){time=Math.max(0,Math.min(active.duration,t));sim=stateAt(time);draw()}
function stopPlayback(){playing=false;lastFrame=0;stopPreviewAudio()}
function togglePlay(){if(exporting)return;if(playing){stopPlayback();draw();return}if(time>=active.duration-.01){scrub(0)}playing=true;lastFrame=0;draw();startPreviewAudio()}
function animate(now){if(playing&&!exporting){if(lastFrame){time=Math.min(active.duration,time+Math.max(0,now-lastFrame)/1000*rate);sim=stateAt(time);if(time>=active.duration)stopPlayback();draw()}lastFrame=now}requestAnimationFrame(animate)}
function refreshTimeline(){const ticks=$('timelineTicks');ticks.replaceChildren();for(let i=0;i<=4;i++){const span=document.createElement('span');const t=active.duration*i/4;span.textContent=Math.floor(t/60)+':'+Math.floor(t%60).toString().padStart(2,'0');ticks.append(span)}
 $('eliminationMarkers').replaceChildren(...active.eliminations.map(e=>{let i=document.createElement('i');i.className='elim-marker';i.style.left=((e.time+K.INTRO)/active.duration*100)+'%';i.style.background=C[e.id].color;i.title=C[e.id].name+' eliminada em '+f1(e.time+K.INTRO)+'s';return i}))
}
function load(a,replaceInputs=true){stopPlayback();audioCache=null;active=a;sim=K.create(a.seed,a.config);time=0;$('seedInput').value=a.seed;if(replaceInputs)syncOptions(a.config);$('activeSeedLabel').textContent='Seed '+a.seed;$('durationStat').innerHTML=f1(a.duration)+'<small>s</small>';$('totalTime').textContent=formatTime(a.duration);$('seek').max=a.duration;$('winnerName').textContent=C[a.winner].name;$('winnerDot').style.background=C[a.winner].color;$('winnerDot').style.boxShadow='0 0 14px '+C[a.winner].color+'70';refreshTimeline();draw();renderResults()}
function showSeedCard(a,onClick,isActive=false){const el=document.createElement('button');el.className='seed-card'+(isActive?' active':'');el.innerHTML='<span class="seed-icon">⊚</span><div><strong></strong><small></small></div><span class="duration"></span>';el.querySelector('strong').textContent=a.seed;el.querySelector('small').textContent=C[a.winner].name+' • '+a.config.count+' esferas';el.querySelector('.duration').textContent=f1(a.duration)+' s';el.addEventListener('click',onClick);return el}
const same=(a,b)=>a.seed===b.seed&&JSON.stringify(a.config)===JSON.stringify(b.config);
function renderResults(){$('resultCount').textContent=results.length;$('seedResults').replaceChildren(...results.map(a=>showSeedCard(a,()=>{if(!exporting){load(a);msg('Seed carregada.','good')}},same(a,active))))}
function setSearching(on){searching=on;$('searchProgress').hidden=!on;$('findSeeds').disabled=on||exporting;$('validateSeed').disabled=on||exporting;for(const id of ['count','threads','speed','spread','minTime','maxTime'])$(id).disabled=on||exporting}
function seedId(){const a=new Uint32Array(2);crypto.getRandomValues(a);return 'K-'+a[0].toString(36).toUpperCase()+'-'+(a[1]%46656).toString(36).toUpperCase().padStart(3,'0')}
async function findSeeds(){if(searching||exporting)return;const token=++searchToken,config=currentConfig(),{min,max}=limits();setSearching(true);msg('');const found=[];let tries=0;for(;tries<450&&found.length<5&&token===searchToken;tries++){const a=K.evaluate(seedId(),config);if(a.valid&&a.duration>=min&&a.duration<=max)found.push(a);if(tries%4===0||found.length===5){$('searchText').textContent=(tries+1)+' testadas • '+found.length+' válidas';await pause(0)}}if(token!==searchToken)return;setSearching(false);if(found.length){results=found;load(found[0]);msg(found.length+' seeds válidas entre '+min+' e '+max+' segundos.','good')}else{msg('Nenhuma seed válida em '+tries+' tentativas. Experimente reduzir a velocidade ou ampliar a faixa.','bad')}}
async function validate(){if(searching||exporting)return;let seed=$('seedInput').value.trim();if(!seed){msg('Digite uma seed.','bad');return}const token=++searchToken,parsed=parseSeed(seed);setSearching(true);$('searchText').textContent='Validando seed…';await pause(15);if(token!==searchToken)return;const a=K.evaluate(parsed.seed,parsed.config);if(token!==searchToken)return;setSearching(false);if(accepted(a)){if(!results.some(r=>same(r,a)))results.unshift(a);load(a);msg('Seed válida: '+f1(a.duration)+' s.','good')}else msg(a.finished?(a.winner===null?'A simulação terminou sem vencedor.':'Duração prevista: '+f1(a.duration)+' s — fora da faixa selecionada.'):'A batalha não terminou dentro de 90 s.','bad')}
function persist(){try{localStorage.setItem('kinetica.saved.v1',JSON.stringify(saved));$('savedBadge').textContent=saved.length;return true}catch{toast('Não foi possível salvar neste navegador.');return false}}
function showLibrary(){const e=$('libraryList');e.replaceChildren();if(!saved.length){const p=document.createElement('p');p.textContent='Nenhuma seed salva ainda. Salve uma partida para reproduzi-la depois.';p.style.color='#98aabf';e.append(p)}
 saved.forEach((a,i)=>{const row=document.createElement('div');row.className='saved-row';const card=showSeedCard(a,()=>{if(exporting)return;const actual=K.evaluate(a.seed,a.config);if(!actual.valid){toast('Seed indisponível nesta versão.');return}results=[actual,...results.filter(r=>!same(r,actual))];load(actual);$('libraryDialog').close();toast('Seed carregada')});const del=document.createElement('button');del.className='button icon';del.textContent='×';del.title='Remover seed';del.addEventListener('click',()=>{saved.splice(i,1);persist();showLibrary()});row.append(card,del);e.append(row)})}
$('studioNav').addEventListener('click',()=>{if($('libraryDialog').open)$('libraryDialog').close();$('stageSpace').scrollIntoView({block:'nearest',behavior:'smooth'})});
$('openLibrary').addEventListener('click',()=>{showLibrary();$('libraryDialog').showModal()});$('closeLibrary').addEventListener('click',()=>$('libraryDialog').close());$('saveSeed').addEventListener('click',()=>{if(saved.some(a=>same(a,active))){toast('Essa seed já está salva.');return}saved.push(active);if(persist())toast('Seed salva neste navegador.')});
$('copySeed').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(portableSeed(active));toast('Seed e configuração copiadas')}catch{$('seedInput').value=portableSeed(active);$('seedInput').select();toast('Selecione e copie a seed com configuração.')}});
$('findSeeds').addEventListener('click',findSeeds);$('validateSeed').addEventListener('click',validate);$('seedInput').addEventListener('keydown',e=>{if(e.key==='Enter')validate()});
$('cancelSearch').addEventListener('click',()=>{searchToken++;setSearching(false);msg('Busca cancelada.')});
$('play').addEventListener('click',togglePlay);$('bigPlay').addEventListener('click',togglePlay);$('reset').addEventListener('click',()=>{if(!exporting){stopPlayback();scrub(0)}});$('seek').addEventListener('input',e=>{if(!exporting){stopPlayback();scrub(+e.target.value)}});$('playbackRate').addEventListener('change',e=>{rate=+e.target.value;if(playing)startPreviewAudio()});
$('videoLanguage').addEventListener('change',()=>{if(exporting)return;videoLanguage=$('videoLanguage').value;rememberSettings();draw()});
$('soundToggle').addEventListener('click',()=>{if(exporting)return;soundEnabled=!soundEnabled;syncSoundControls();rememberSettings();if(playing)startPreviewAudio();else stopPreviewAudio()});
$('soundVolume').addEventListener('input',()=>{soundVolume=+$('soundVolume').value/100;$('soundValue').textContent=Math.round(soundVolume*100)+'%';if(previewAudio?.gain)previewAudio.gain.gain.setTargetAtTime(soundVolume,audioContext.currentTime,.015);rememberSettings()});
$('soundTest').addEventListener('click',async()=>{try{const a=await readyAudio();const sample=window.KineticaAudio.synthesize({duration:.37,events:[{time:.02,count:1},{time:.14,count:2},{time:.26,count:4}]},a.sampleRate);const b=a.createBuffer(1,sample.length,a.sampleRate);b.copyToChannel(sample,0);const src=a.createBufferSource(),gain=a.createGain();src.buffer=b;gain.gain.value=soundVolume;src.connect(gain).connect(a.destination);src.start()}catch{toast('O navegador não conseguiu tocar o efeito.')}});
$('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('stageSpace').requestFullscreen()}catch{toast('Tela cheia não disponível neste navegador.')}});
let audioContext=null,audioCache=null,previewAudio=null,previewAudioToken=0;
function rememberSettings(){try{localStorage.setItem('kinetica.video-settings.v2',JSON.stringify({videoLanguage,soundEnabled,soundVolume}))}catch{}}
function restoreSettings(){try{const a=JSON.parse(localStorage.getItem('kinetica.video-settings.v2')||'null');if(a){videoLanguage=a.videoLanguage==='en'?'en':'none';soundEnabled=a.soundEnabled!==false;if(Number.isFinite(a.soundVolume))soundVolume=Math.max(0,Math.min(1,a.soundVolume))}}catch{}$('videoLanguage').value=videoLanguage;$('soundVolume').value=Math.round(soundVolume*100);$('soundValue').textContent=Math.round(soundVolume*100)+'%'}
async function readyAudio(){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw Error('Web Audio não disponível');if(!audioContext||audioContext.state==='closed')audioContext=new Audio();if(audioContext.state!=='running')await audioContext.resume();if(audioContext.state!=='running')throw Error('Áudio bloqueado');return audioContext}
function getAudioBuffer(a){const key=portableSeed(active)+'@'+a.sampleRate;if(audioCache?.key===key)return audioCache.buffer;const timeline=window.KineticaAudio.cutTimeline(K,active),pcm=window.KineticaAudio.synthesize(timeline,a.sampleRate),buffer=a.createBuffer(1,pcm.length,a.sampleRate);buffer.copyToChannel(pcm,0);audioCache={key,buffer};return buffer}
function stopPreviewAudio(){previewAudioToken++;if(previewAudio){try{previewAudio.source.stop()}catch{}previewAudio.source.disconnect();previewAudio.gain.disconnect();previewAudio=null}}
async function startPreviewAudio(){stopPreviewAudio();const token=previewAudioToken;if(!soundEnabled||!playing||exporting)return;try{const a=await readyAudio();if(token!==previewAudioToken||!playing||exporting)return;const source=a.createBufferSource(),gain=a.createGain();source.buffer=getAudioBuffer(a);source.playbackRate.value=rate;gain.gain.value=soundVolume;source.connect(gain).connect(a.destination);previewAudio={source,gain};source.start(0,Math.min(time,Math.max(0,source.buffer.duration-.001)));lastFrame=performance.now()}catch{if(token===previewAudioToken)toast('Áudio indisponível. Toque em “Testar efeito” para habilitá-lo.')}}
function recordingFormats(withAudio){if(!window.MediaRecorder||!canvas.captureStream)return [];const mimes=withAudio?['video/mp4;codecs=avc1.42001E,mp4a.40.2','video/mp4;codecs=avc1.640028,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']:['video/mp4;codecs=avc1.42001E','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];return mimes.filter(m=>MediaRecorder.isTypeSupported(m)).map(mime=>({mime,ext:mime.includes('mp4')?'mp4':'webm'}))}
function syncSoundControls(){const b=$('soundToggle');b.classList.toggle('on',soundEnabled);b.setAttribute('aria-checked',String(soundEnabled));$('soundVolume').disabled=!soundEnabled||exporting;$('soundTest').disabled=!soundEnabled||exporting;$('exportHint').textContent=soundEnabled?'Exportação local, sem interface, com sons de corte.':'Exportação local, sem interface nem áudio.'}
restoreSettings();syncSoundControls();
function updateExport(p,t,precise=false){const pct=Math.min(100,Math.round(p*100));$('exportPercent').textContent=pct+'%';$('exportBar').style.width=pct+'%';$('exportStatus').textContent=(precise?'Renderizando quadro a quadro: ':'Renderizando ')+formatTime(Math.min(t,active.duration))+' / '+formatTime(active.duration)+' — mantenha esta aba visível.'}
function endExport(session,canceled=false){if(recSession!==session)return;exporting=false;recSession=null;if(session.audioSource){try{session.audioSource.stop()}catch{}session.audioSource.disconnect();session.audioGain?.disconnect()}session.stream?.getTracks().forEach(t=>t.stop());$('exportDialog').close();setSearching(false);$('exportTop').disabled=false;$('exportBottom').disabled=false;syncSoundControls();canvas.width=720;canvas.height=1280;time=session.previousTime;sim=K.seek(active.seed,active.config,Math.max(0,time-K.INTRO));draw();if(canceled)toast('Renderização cancelada.')}
function deliverVideo(blob,ext,session){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Kinetica-'+active.seed.replace(/[^a-zA-Z0-9_-]/g,'_')+'.'+ext;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);endExport(session);toast('Vídeo pronto. Download iniciado.')}
async function exportVideo(){if(exporting||searching)return;const preferred=$('exportMode').value,formats=recordingFormats(soundEnabled).filter(f=>preferred==='auto'||preferred===f.ext);if(!formats.length&&!window.VideoEncoder){toast('Este navegador não suporta gravação de Canvas. Use Chrome ou Edge no computador.');return}
 const res=+$('resolution').value,fps=+$('fps').value,height=Math.round(res*16/9),previousTime=time,withAudio=soundEnabled,volume=soundVolume;
 stopPlayback();exporting=true;syncSoundControls();setSearching(false);$('exportTop').disabled=true;$('exportBottom').disabled=true;canvas.width=res;canvas.height=height;time=0;sim=K.create(active.seed,active.config);draw();const session={previousTime,chunks:[],cancelled:false,stream:null,recorder:null,raf:null,audioSource:null,audioGain:null};recSession=session;
 $('exportDetail').textContent='9:16 • '+res+' × '+height+' • '+fps+' fps • '+(formats[0]?.ext.toUpperCase()||'automático')+(withAudio?' • com áudio':' • sem áudio');$('exportDialog').showModal();updateExport(0,0);
 try{
  const precise=await window.KineticaExport.chooseProfile(res,height,fps,withAudio,preferred);
  if(session.cancelled||recSession!==session)return;
  if(precise){
   $('exportDetail').textContent='9:16 • '+res+' × '+height+' • '+fps+' fps fixos • '+precise.ext.toUpperCase()+(withAudio?' • com áudio':' • sem áudio');
   const pcm=withAudio?window.KineticaAudio.synthesize(window.KineticaAudio.cutTimeline(K,active),48000):null;
   try{const blob=await window.KineticaExport.encode({profile:precise,canvas,fps,duration:active.duration,pcm,volume,renderFrame:t=>{time=t;sim=stateAt(t);render(ctx,canvas.width,canvas.height,sim,time,active,videoLanguage)},onProgress:(p,t)=>updateExport(p,t,true),isCanceled:()=>session.cancelled||recSession!==session});
    if(session.cancelled||recSession!==session)return;updateExport(1,active.duration,true);deliverVideo(blob,precise.ext,session);return
   }catch(e){if(session.cancelled||recSession!==session)return;if(!formats.length)throw e;console.warn('Exportação quadro a quadro indisponível:',e.message);time=0;sim=K.create(active.seed,active.config);draw();updateExport(0,0);$('exportStatus').textContent='Usando exportação de compatibilidade em tempo real.'}
  }
  if(!formats.length)throw Error('Formato escolhido não disponível');
  session.stream=canvas.captureStream(fps);
  if(withAudio){const a=await readyAudio();if(session.cancelled||recSession!==session)return;const dest=a.createMediaStreamDestination(),source=a.createBufferSource(),gain=a.createGain();source.buffer=getAudioBuffer(a);gain.gain.value=volume;source.connect(gain).connect(dest);session.audioSource=source;session.audioGain=gain;session.audioDestination=dest;for(const track of dest.stream.getAudioTracks())session.stream.addTrack(track)}
  if(session.cancelled||recSession!==session)return;
  let chosen=null,lastError=null;for(const fmt of formats){try{session.recorder=new MediaRecorder(session.stream,{mimeType:fmt.mime,videoBitsPerSecond:res===1080?14000000:8500000,...(withAudio?{audioBitsPerSecond:128000}:{} )});chosen=fmt;break}catch(e){lastError=e}}if(!chosen)throw lastError||Error('Formato não suportado');
  $('exportDetail').textContent='9:16 • '+res+' × '+height+' • '+fps+' fps • '+chosen.ext.toUpperCase()+(withAudio?' • com áudio':' • sem áudio');
  session.recorder.ondataavailable=e=>{if(e.data.size)session.chunks.push(e.data)};
  session.recorder.onerror=()=>{session.cancelled=true;cancelAnimationFrame(session.raf);endExport(session,true);toast('O navegador não conseguiu gravar nesta resolução.')};
  session.recorder.onstop=()=>{if(session.cancelled){endExport(session,true);return}if(!session.chunks.length){endExport(session);toast('Nenhum vídeo foi produzido.');return}const mime=session.recorder.mimeType||chosen.mime;const ext=mime.includes('mp4')?'mp4':'webm',blob=new Blob(session.chunks,{type:mime});deliverVideo(blob,ext,session)};
  session.recorder.start(1000);if(session.audioSource)session.audioSource.start();const start=performance.now();let lastDraw=-1;
  function tick(now){if(session.cancelled)return;const elapsed=(now-start)/1000;time=Math.min(active.duration,elapsed);let frame=Math.floor(time*fps);if(frame!==lastDraw||time>=active.duration){lastDraw=frame;sim=stateAt(time);render(ctx,canvas.width,canvas.height,sim,time,active,videoLanguage);updateExport(time/active.duration,time)}
   if(elapsed>=active.duration){if(session.recorder.state!=='inactive')session.recorder.stop();return}session.raf=requestAnimationFrame(tick)}
  session.raf=requestAnimationFrame(tick)
 }catch(e){endExport(session);toast(preferred!=='auto'?'Formato não disponível neste navegador. Tente Automático.':withAudio?'Falha ao iniciar a gravação com áudio. Tente Chrome/Edge ou desative os efeitos.':'Falha ao iniciar a gravação. Experimente outra resolução ou navegador.')}
}
$('exportTop').addEventListener('click',exportVideo);$('exportBottom').addEventListener('click',exportVideo);
$('cancelExport').addEventListener('click',()=>{if(!recSession)return;let s=recSession;s.cancelled=true;cancelAnimationFrame(s.raf);if(s.recorder&&s.recorder.state!=='inactive')s.recorder.stop();else endExport(s,true)});
$('exportDialog').addEventListener('cancel',e=>{e.preventDefault();$('cancelExport').click()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&exporting&&recSession?.recorder){$('cancelExport').click();toast('Exportação interrompida porque a aba foi ocultada.')}});
$('savedBadge').textContent=saved.length;load(active);requestAnimationFrame(animate);
