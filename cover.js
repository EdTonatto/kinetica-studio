(function(root,factory){const node=typeof module==='object',api=factory(node?require('./themes.js'):root.KineticaThemes);if(node)module.exports=api;else root.KineticaCover=api})(globalThis,function(T){
'use strict';
const WIDTH=1080,HEIGHT=1920,KEY='kinetica.cover-episodes.v1',DEFAULT_OPACITY=65,DEFAULT_BLUR=4;
const MODE_TITLES={core:'CORE BREAK',thread:'THREAD WARS',territory:'TERRITORY WARS',race:'MARBLE RACE',ring:'RING ESCAPE',tiles:'FALLING TILES',mega:'MEGA RING',poly:'POLYRHYTHM'};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const episode=v=>clamp(Math.floor(Number(v)||1),1,999999);
const titleFor=mode=>MODE_TITLES[mode]||'KINETICA';
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const mix=(a,b,n)=>'#'+rgb(a).map((v,i)=>Math.round(v+(rgb(b)[i]-v)*n).toString(16).padStart(2,'0')).join('');
const luminance=c=>rgb(c).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
function palette(theme){
 const c=T.normalize(theme),backdrop=c.fill,target=contrast('#ffffff',backdrop)>=contrast('#000000',backdrop)?'#ffffff':'#000000';
 let ink=c.border;for(let i=1;contrast(ink,backdrop)<7&&i<=20;i++)ink=mix(c.border,target,i/20);
 const brandTarget=contrast('#ffffff',c.background)>=contrast('#000000',c.background)?'#ffffff':'#000000';
 let brand=c.border;for(let i=1;contrast(brand,c.background)<4.5&&i<=20;i++)brand=mix(c.border,brandTarget,i/20);
 return {...c,backdrop,ink,brand,shadow:target==='#ffffff'?'#000000':'#ffffff'}
}
function readCounters(storage){try{const o=JSON.parse(storage?.getItem(KEY)||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch{return {}}}
function nextEpisode(storage,mode){return episode(readCounters(storage)[mode])}
function recordExport(storage,mode,value){try{const o=readCounters(storage);o[mode]=episode(Math.max(nextEpisode(storage,mode),episode(value)+1));storage?.setItem(KEY,JSON.stringify(o));return o[mode]}catch{return episode(value+1)}}
// Two separable box passes give a soft, approximately Gaussian blur on a small frame.
// No Canvas filter support is required (including browsers that lack it on mobile).
function blurPixels(data,w,h,radius){
 const r=clamp(Math.round(radius)||0,0,15);if(!r)return data;
 const tmp=new Uint8ClampedArray(data.length),span=2*r+1;
 const pass=(src,dst,horizontal)=>{
  const length=horizontal?w:h,lines=horizontal?h:w,stride=horizontal?4:w*4;
  for(let line=0;line<lines;line++){
   const start=horizontal?line*w*4:line*4;
   for(let c=0;c<4;c++){
    let sum=0;
    for(let k=-r;k<=r;k++)sum+=src[start+clamp(k,0,length-1)*stride+c];
    for(let i=0;i<length;i++){
     dst[start+i*stride+c]=Math.round(sum/span);
     sum+=src[start+Math.min(length-1,i+r+1)*stride+c]-src[start+Math.max(0,i-r)*stride+c];
    }
   }
  }
 };
 pass(data,tmp,true);pass(tmp,data,false);pass(data,tmp,true);pass(tmp,data,false);
 return data
}
function blurFrame(source,background,scratch,blur){
 const g=background.getContext('2d');g.setTransform(1,0,0,1,0,0);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 if(!+blur){g.drawImage(source,0,0,WIDTH,HEIGHT);return}
 const w=scratch.width=270,h=scratch.height=480,s=scratch.getContext('2d',{willReadFrequently:true});
 s.drawImage(source,0,0,w,h);const pixels=s.getImageData(0,0,w,h);blurPixels(pixels.data,w,h,blur);s.putImageData(pixels,0,0);
 g.drawImage(scratch,0,0,WIDTH,HEIGHT)
}
function compose(canvas,background,{theme,title,number,opacity=DEFAULT_OPACITY,brand=true}){
 const g=canvas.getContext('2d'),p=palette(theme),cx=WIDTH/2,cy=HEIGHT/2;
 g.setTransform(1,0,0,1,0,0);g.drawImage(background,0,0,WIDTH,HEIGHT);
 const intensity=clamp(Number(opacity)||0,0,100)/100;
 // An elliptical radial gradient: a soft center, fully transparent edges, no panel or stroke.
 g.save();g.translate(cx,cy);g.scale(680,330);
 const grad=g.createRadialGradient(0,0,0,0,0,1);
 const color=rgb(p.backdrop).join(',');
 grad.addColorStop(0,'rgba('+color+','+intensity+')');
 grad.addColorStop(.55,'rgba('+color+','+intensity*.8+')');
 grad.addColorStop(1,'rgba('+color+',0)');
 g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore();
 const label=String(title||'KINETICA').trim().toUpperCase()||'KINETICA';
 g.save();g.textAlign='center';g.textBaseline='middle';g.fillStyle=p.ink;
 g.shadowColor=p.shadow+'99';g.shadowBlur=12;g.shadowOffsetY=3;
 const maxWidth=WIDTH*.87,setFont=size=>{g.font='900 '+size+'px Arial, "DejaVu Sans", sans-serif'};
 let size=108,lines=[label];setFont(size);
 while(g.measureText(label).width>maxWidth&&size>62)setFont(size-=2);
 if(g.measureText(label).width>maxWidth){
  // Long custom titles can use two lines, while ordinary mode names stay on one.
  const words=label.split(/\s+/),mid=Math.ceil(label.length/2);
  if(words.length>1){let split=1;for(let i=1;i<words.length;i++)if(Math.abs(words.slice(0,i).join(' ').length-mid)<Math.abs(words.slice(0,split).join(' ').length-mid))split=i;lines=[words.slice(0,split).join(' '),words.slice(split).join(' ')]}
  else{const chars=Array.from(label),half=Math.ceil(chars.length/2);lines=[chars.slice(0,half).join(''),chars.slice(half).join('')]}
  size=80;setFont(size);while(lines.some(line=>g.measureText(line).width>maxWidth)&&size>16)setFont(size-=2);
 }
 lines.forEach((line,i)=>g.fillText(line,cx,cy-42+(i-(lines.length-1)/2)*size*1.05));
 g.font='700 '+Math.min(76,Math.round(size*.70))+'px Arial, "DejaVu Sans", sans-serif';
 g.fillText('#'+episode(number),cx,cy+87);g.restore();
 if(brand){g.save();g.textAlign='center';g.textBaseline='middle';g.font='600 34px Arial, "DejaVu Sans", sans-serif';g.fillStyle=p.brand;g.globalAlpha=.85;g.fillText('O D D L Y  S E E D E D',cx,HEIGHT*.89);g.restore()}
 return canvas
}
function filename(mode,number,type){return 'oddly-seeded-'+titleFor(mode).toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+episode(number)+'.'+(type==='image/jpeg'?'jpg':'png')}
function mount({document,storage,getSession,renderFrame}){
 const $=id=>document.getElementById(id),dialog=$('coverDialog'),preview=$('coverPreview'),source=document.createElement('canvas'),background=document.createElement('canvas'),scratch=document.createElement('canvas');
 for(const c of [preview,source,background]){c.width=WIDTH;c.height=HEIGHT}
 let session=null,busy=false,lastTime=null,lastBlur=null;
 function update(){
  if(!session)return;
  const t=clamp(+$('coverFrame').value,0,session.result.duration),blur=+$('coverBlur').value;
  $('coverFrameValue').textContent=t.toFixed(1)+' s';$('coverBlurValue').textContent=String(blur);$('coverOpacityValue').textContent=$('coverOpacity').value+'%';
  if(t!==lastTime){renderFrame(source.getContext('2d'),WIDTH,HEIGHT,session.result,t);lastTime=t;lastBlur=null}
  if(blur!==lastBlur){blurFrame(source,background,scratch,blur);lastBlur=blur}
  compose(preview,background,{theme:session.theme,title:$('coverTitle').value||titleFor(session.mode),number:$('coverNumber').value,opacity:$('coverOpacity').value,brand:$('coverBrand').checked});
 }
 function open(){
  if(dialog.open||busy)return;
  session=getSession();if(!session)return;
  lastTime=lastBlur=null;
  $('coverTitle').value=titleFor(session.mode);$('coverNumber').value=nextEpisode(storage,session.mode);
  $('coverFrame').max=session.result.duration;$('coverFrame').value=clamp(session.time||0,0,session.result.duration);
  $('coverBlur').value=DEFAULT_BLUR;$('coverOpacity').value=DEFAULT_OPACITY;$('coverBrand').checked=true;
  $('coverSeed').textContent='Seed '+session.result.seed+' · 1080 × 1920';$('coverStatus').textContent='';
  update();dialog.showModal();
 }
 function setBusy(value){busy=value;for(const el of dialog.querySelectorAll('button,input'))el.disabled=value}
 async function download(type){
  if(!session||busy)return;
  $('coverNumber').value=episode($('coverNumber').value);update();setBusy(true);
  const mode=session.mode,number=episode($('coverNumber').value),name=filename(mode,number,type);
  try{
   const blob=await new Promise((resolve,reject)=>preview.toBlob(b=>b&&b.type===type?resolve(b):reject(Error('Formato não disponível neste navegador.')),type,.95));
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   recordExport(storage,mode,number);$('coverStatus').textContent='Arquivo gerado: '+name;
  }catch(e){$('coverStatus').textContent='Não foi possível gerar a capa: '+e.message}finally{setBusy(false)}
 }
 for(const id of ['coverTitle','coverNumber','coverOpacity','coverBlur','coverBrand'])$(id).addEventListener('input',update);
 $('coverNumber').addEventListener('change',()=>{$('coverNumber').value=episode($('coverNumber').value);update()});
 $('coverFrame').addEventListener('input',()=>{$('coverFrameValue').textContent=(+$('coverFrame').value).toFixed(1)+' s'});
 $('coverFrame').addEventListener('change',update);
 $('coverClose').addEventListener('click',()=>{if(!busy)dialog.close()});
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
 dialog.addEventListener('close',()=>{if(!dialog.open)session=null});
 $('coverPNG').addEventListener('click',()=>download('image/png'));$('coverJPEG').addEventListener('click',()=>download('image/jpeg'));
 return {open}
}
return {WIDTH,HEIGHT,DEFAULT_OPACITY,DEFAULT_BLUR,titleFor,episode,palette,contrast,nextEpisode,recordExport,blurPixels,blurFrame,compose,filename,mount}
});
