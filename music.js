(function(root,factory){const m=factory();if(typeof module==='object')module.exports=m;else root.KineticaMusic=m})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const STYLES={lofi:{label:'Lo-fi · suave',bpm:86,root:48,scale:[0,2,3,5,7,9,10],voice:'keys',step:4},techno:{label:'Techno · pulsante',bpm:128,root:43,scale:[0,3,5,7,10],voice:'synth',step:4},ambient:{label:'Ambient · cristalino',bpm:76,root:53,scale:[0,2,4,7,9],voice:'bell',step:4},arcade:{label:'Chiptune · arcade',bpm:112,root:48,scale:[0,2,4,5,7,9,11],voice:'chip',step:4},drums:{label:'Percussivo · bateria',bpm:100,root:48,scale:[0,3,5,7,10],voice:'drum',step:4}};
const TYPES=['cut','wall','eliminate'];
function config(v={}){const style=Object.hasOwn(STYLES,v.style)?v.style:'lofi',s=STYLES[style];return {style,bpm:Number.isFinite(+v.bpm)&&v.bpm!==''?Math.min(180,Math.max(60,+v.bpm)):s.bpm,timing:v.timing==='raw'?'raw':'groove',backing:v.backing!==false,seed:String(v.seed||'').slice(0,80),volume:Object.fromEntries(TYPES.map(t=>[t,Number.isFinite(v.volume?.[t])?Math.max(0,Math.min(1,v.volume[t])):({cut:.75,wall:.85,eliminate:.85})[t]]))}}
function hash(s){let h=2166136261;for(const x of String(s)){h^=x.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function rng(seed){let h=hash(seed);return()=>{h=(Math.imul(h,1664525)+1013904223)>>>0;return h/4294967296}}
function plan(timeline,settings={}){
 const o=config(settings),style=STYLES[o.style],r=rng((timeline.seed||'')+'|'+o.seed+'|'+o.style),beat=60/o.bpm,grid=beat/style.step,notes=[],base=Number.isFinite(timeline.intro)?timeline.intro:1;let seq=0;
 const snap=t=>o.timing==='raw'?t:Math.max(base,t+Math.max(-.055,Math.min(.055,base+Math.round((t-base)/grid)*grid-t)));
 const note=(degree,octave=0)=>{const n=style.scale.length;return style.root+style.scale[((degree%n)+n)%n]+12*(Math.floor(degree/n)+octave)};
 const add=(time,kind,pitch,gain,category,extra={})=>{if(time>=0&&time<timeline.duration&&gain>0)notes.push({time,kind,pitch,gain,category,...extra})};
 // Original, seed-derived motif; instruments disappear from future cuts when their sphere is out.
 const motif=[0,2,4,1,3,2,0,4].map((x,i)=>i%2?x+Math.floor(r()*3)-1:x);
 for(const e of timeline.events){const t=snap(e.time),bar=Math.max(0,Math.floor((e.time-base)/(beat*4))),root=[0,3,4,2][bar%4],volume=o.volume[e.type];if(e.type==='cut'){const actors=e.actors?.length?e.actors:[{id:0,count:e.count||1}];let count=e.count||1,idx=0;
  for(const a of actors){for(let j=0;j<a.count;j++){const id=a.id||0,degree=root+motif[(seq++ +id*2)%motif.length],at=t+idx++*(o.timing==='raw'?0:Math.min(.018,.09/Math.max(1,count-1))),gain=volume*(.38+.15*r())/Math.pow(count,.38);const kind=style.voice==='drum'?['hat','rim','snare','hat'][id%4]:style.voice;add(at,kind,note(degree,id%3===0?1:0),gain,'cut',{actor:id,originalTime:e.time});}}
 }else if(e.type==='wall'){add(t,'kick',note(root,-1),volume*.64,'wall',{actor:e.id,originalTime:e.time});if(style.voice!=='drum')add(t,'bass',note(root,-1),volume*.24,'wall-harmony',{actor:e.id})}
 else if(e.type==='eliminate'){add(e.time,'crash',note(root),volume*.5,'eliminate',{actor:e.id,originalTime:e.time});if(style.voice!=='drum'){for(let j=0;j<3;j++)add(e.time+j*.075,style.voice,note(root+4-j*2,0),volume*.27,'eliminate-harmony',{actor:e.id})}}}
 if(o.backing&&timeline.events.length){let last=timeline.events.at(-1).time,deathEvents=timeline.events.filter(e=>e.type==='eliminate'),d=0,alive=timeline.count||6;
 for(let i=0,t=base;t<=last+.01;i++,t=base+i*beat/2){while(d<deathEvents.length&&deathEvents[d].time<=t){alive--;d++}const density=.45+.55*Math.max(1,alive)/(timeline.count||6);if(i%4===0)add(t,'kick',36,.25*density,'backing');if(i%4===2)add(t,'snare',38,.16*density,'backing');if(i%2===1)add(t,'hat',42,.09*density,'backing');if(style.voice!=='drum'&&i%4===0)add(t,'bass',note([0,3,4,2][Math.floor(i/8)%4],-1),.13*density,'backing')}
 if(timeline.winner!=null&&style.voice!=='drum')for(let j=0;j<3;j++)add(last+.15+j*.10,style.voice,note(j*2,1),.21,'final');
 }
 return notes.sort((a,b)=>a.time-b.time)
}
function synthesize(timeline,sampleRate=48000,settings={},samples={}){
 const notes=plan(timeline,settings),pcm=new Float32Array(Math.ceil(timeline.duration*sampleRate)),cache=new Map(),random=rng('kinetica-instruments-v1');
 function wave(kind,pitch){const key=kind+':'+pitch;if(cache.has(key))return cache.get(key);const duration={keys:.33,bell:.55,synth:.19,chip:.14,bass:.23,kick:.22,hat:.055,rim:.085,snare:.14,crash:.55}[kind]||.14,n=Math.ceil(sampleRate*duration),a=new Float32Array(n),f=440*2**((pitch-69)/12);let phase=0,low=0;
 for(let i=0;i<n;i++){const t=i/sampleRate,noise=random()*2-1;low=.86*low+.14*noise;const p=2*Math.PI*f*t;let x=0;
 if(kind==='kick'){phase+=2*Math.PI*(48+115*Math.exp(-t*37))/sampleRate;x=(Math.sin(phase)*.9+noise*.14*Math.exp(-t*160))*Math.exp(-t*18)}
 else if(kind==='snare')x=(.73*(noise-low)+.27*Math.sin(2*Math.PI*175*t))*Math.exp(-t*30);
 else if(kind==='hat')x=(noise-low)*Math.exp(-t*76)*.75;
 else if(kind==='rim')x=(Math.sin(2*Math.PI*850*t)*.58+Math.sin(2*Math.PI*1230*t)*.2+noise*.22)*Math.exp(-t*57);
 else if(kind==='crash')x=(noise-low)*Math.exp(-t*10)*(.72+.22*Math.cos(t*100));
 else if(kind==='keys')x=(Math.sin(p)*.67+Math.sin(p*2.001)*.19+Math.sin(p*3)*.09)*Math.exp(-t*11)+noise*.035*Math.exp(-t*90);
 else if(kind==='bell')x=(Math.sin(p)*.64+Math.sin(p*2.01)*.18*Math.exp(-t*8)+Math.sin(p*3.997)*.1)*Math.exp(-t*8);
 else if(kind==='synth')x=(Math.sin(p)*.65+Math.sin(p*2)*.22+Math.sin(p*3)*.1+Math.sin(p*4)*.04)*Math.exp(-t*17);
 else if(kind==='chip')x=(Math.sin(p)+Math.sin(p*3)/3+Math.sin(p*5)/5)*.68*Math.exp(-t*16);
 else x=(Math.sin(p)*.79+Math.sin(p*2)*.17)*Math.exp(-t*12);
 a[i]=x*Math.min(1,i/Math.max(1,sampleRate*.002),(n-i)/Math.max(1,sampleRate*.009))}
 cache.set(key,a);return a}
 for(const e of notes){const custom=samples[e.category],at=Math.round(e.time*sampleRate);if(custom?.data?.length&&custom.rate>0){const ratio=custom.rate/sampleRate,n=Math.min(Math.floor(custom.data.length/ratio),Math.floor(sampleRate*2));for(let i=0;i<n&&at+i<pcm.length;i++){const pos=i*ratio,j=Math.floor(pos),frac=pos-j,x=custom.data[j]*(1-frac)+(custom.data[Math.min(j+1,custom.data.length-1)]||0)*frac;pcm[at+i]+=x*e.gain*Math.min(1,(n-i)/(sampleRate*.008))}}
 else{if(e.category.endsWith('-harmony')&&samples[e.category.split('-')[0]])continue;const a=wave(e.kind,e.pitch);for(let i=0;i<a.length&&at+i<pcm.length;i++)pcm[at+i]+=e.gain*a[i]}
 }
 for(let i=0;i<pcm.length;i++)pcm[i]=Math.tanh(pcm[i]*1.5)*.85*Math.min(1,(pcm.length-i)/(sampleRate*.02));return pcm
}
return {STYLES,TYPES,config,plan,synthesize};
});
