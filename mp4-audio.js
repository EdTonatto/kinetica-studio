/* Local ISO BMFF sample extraction and lossless remux. No external services. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.KineticaMP4=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const str=s=>Uint8Array.from(s,c=>c.charCodeAt(0)),zero=n=>new Uint8Array(n);
const cat=(...a)=>{let b=new Uint8Array(a.reduce((n,x)=>n+x.length,0)),p=0;for(const x of a){b.set(x,p);p+=x.length}return b};
const num=(n,len=4)=>{const b=new Uint8Array(len);for(let i=len-1;i>=0;i--){b[i]=n&255;n=Math.floor(n/256)}return b};
const box=(type,...a)=>{const b=cat(...a);return cat(num(b.length+8),str(type),b)};
const full=(type,v,flags,...a)=>box(type,num(v,1),num(flags,3),...a);
const matrix=cat(num(65536),num(0),num(0),num(0),num(65536),num(0),num(0),num(0),num(0x40000000));
function parse(data){const bytes=data instanceof Uint8Array?data:new Uint8Array(data),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const u=p=>d.getUint32(p),i=p=>d.getInt32(p),u64=p=>u(p)*4294967296+u(p+4),txt=p=>String.fromCharCode(...bytes.subarray(p,p+4));
 function boxes(start=0,end=bytes.length){let a=[];for(let p=start;p+8<=end;){let n=u(p),h=8;const type=txt(p+4);if(n===1){n=u64(p+8);h=16}else if(n===0)n=end-p;if(n<h||p+n>end)throw Error('MP4 inválido: '+type);a.push({type,start:p,end:p+n,p:p+h});p+=n}return a}
 const kids=b=>b?boxes(b.p,b.end):[],get=(b,t)=>kids(b).find(x=>x.type===t),top=boxes(),moov=top.find(x=>x.type==='moov');if(!moov)throw Error('MP4 sem metadados');
 const tracks=[];for(const trak of kids(moov).filter(x=>x.type==='trak')){const tk=get(trak,'tkhd'),md=get(trak,'mdia'),hd=get(md,'hdlr'),mh=get(md,'mdhd'),st=get(get(md,'minf'),'stbl');if(!tk||!hd||!mh||!st)continue;const id=u(tk.p+(bytes[tk.p]===1?20:12)),type=txt(hd.p+8),scale=u(mh.p+(bytes[mh.p]===1?20:12)),stsd=get(st,'stsd');if(!stsd||!scale)continue;
 const track={id,type,scale,stsd:bytes.slice(stsd.start,stsd.end),codec:txt(stsd.p+12),width:u(tk.end-8)/65536,height:u(tk.end-4)/65536,samples:[]};tracks.push(track);
 const sz=get(st,'stsz'),co=get(st,'stco')||get(st,'co64'),sc=get(st,'stsc'),ts=get(st,'stts'),ct=get(st,'ctts'),ss=get(st,'stss');if(!sz||!co||!sc||!ts)continue;const count=u(sz.p+8);if(!count)continue;if(count>200000)throw Error('Faixa MP4 muito longa');const sizes=Array.from({length:count},(_,j)=>u(sz.p+4)||u(sz.p+12+j*4));
 const runs=(b,signed=false)=>{const out=[];if(!b)return out;const n=u(b.p+4);for(let j=0;j<n;j++){const k=u(b.p+8+j*8),v=(signed?i:u)(b.p+12+j*8);if(out.length+k>count)throw Error('Tabela MP4 inválida');for(let l=0;l<k;l++)out.push(v)}return out};
 const dur=runs(ts),cts=runs(ct,ct&&bytes[ct.p]===1),keys=ss?new Set(Array.from({length:u(ss.p+4)},(_,j)=>u(ss.p+8+j*4))):null;const chunks=u(co.p+4),entries=Array.from({length:u(sc.p+4)},(_,j)=>[u(sc.p+8+j*12),u(sc.p+12+j*12)]);let k=0,idx=0;
 for(let c=1;c<=chunks;c++){while(k+1<entries.length&&entries[k+1][0]<=c)k++;let off=(co.type==='co64'?u64:u)(co.p+8+(c-1)*(co.type==='co64'?8:4));for(let j=0;j<(entries[k]?.[1]||0)&&idx<count;j++,idx++){const end=off+sizes[idx];if(end>bytes.length||!dur[idx])throw Error('Amostra MP4 inválida');track.samples.push({data:bytes.subarray(off,end),duration:dur[idx],cts:cts[idx]||0,key:!keys||keys.has(idx+1)});off=end}}
 if(idx!==count)throw Error('Tabela de amostras incompleta')
 }
 const mvex=get(moov,'mvex'),defs=new Map(kids(mvex).filter(b=>b.type==='trex').map(b=>[u(b.p+4),{dur:u(b.p+12),size:u(b.p+16),flags:u(b.p+20)}]));
 for(const moof of top.filter(b=>b.type==='moof')){let implicit=moof.start;for(const traf of kids(moof).filter(b=>b.type==='traf')){const h=get(traf,'tfhd');if(!h)continue;const flags=u(h.p)&0xffffff,id=u(h.p+4),track=tracks.find(t=>t.id===id),defaults=defs.get(id)||{},q={p:h.p+8};const read=()=>{const n=u(q.p);q.p+=4;return n};let base=flags&1?u64(q.p):flags&0x20000?moof.start:implicit;if(flags&1)q.p+=8;if(flags&2)read();const duration=flags&8?read():defaults.dur,size=flags&16?read():defaults.size,flag=flags&32?read():defaults.flags;let off=base;
 for(const run of kids(traf).filter(b=>b.type==='trun')){const f=u(run.p)&0xffffff,version=bytes[run.p],count=u(run.p+4);let p=run.p+8;if(f&1){off=base+i(p);p+=4}let first=flag;if(f&4){first=u(p);p+=4}for(let j=0;j<count;j++){const dur=f&0x100?u(p):duration;if(f&0x100)p+=4;const sz=f&0x200?u(p):size;if(f&0x200)p+=4;const fl=f&0x400?u(p):j===0?first:flag;if(f&0x400)p+=4;const cts=f&0x800?(version===1?i(p):u(p)):0;if(f&0x800)p+=4;if(!dur||!sz||off<0||off+sz>bytes.length)throw Error('Fragmento MP4 inválido');if(track)track.samples.push({data:bytes.subarray(off,off+sz),duration:dur,cts,key:!(fl&0x10000)});off+=sz}}
 implicit=off}}
 return tracks
}
function packRuns(samples,key,signed=false){const arr=[];for(const s of samples){let v=s[key]||0,last=arr.at(-1);if(last&&last.v===v)last.n++;else arr.push({n:1,v})}return full(key==='cts'?'ctts':'stts',signed?1:0,0,num(arr.length),...arr.map(x=>cat(num(x.n),num(x.v))))}
function mux(tracks){const ftyp=box('ftyp',str('isom'),num(512),str('isomiso2avc1mp41')),sizes=tracks.map(t=>t.samples.reduce((n,x)=>n+x.data.length,0));let offset=ftyp.length+8,mdats=[],traks=[];const durations=tracks.map(t=>t.samples.reduce((n,s)=>n+s.duration,0)/t.scale),movieMs=Math.round(Math.max(...durations)*1000);
 for(let j=0;j<tracks.length;j++){const t=tracks[j],v=t.type==='vide',s=t.samples,id=j+1,dt=s.reduce((n,x)=>n+x.duration,0);if(!s.length)throw Error('Faixa vazia');let keys=s.map((x,k)=>x.key?k+1:0).filter(Boolean);
 const stbl=box('stbl',t.stsd,packRuns(s,'duration'),...(s.some(x=>x.cts)?[packRuns(s,'cts',s.some(x=>x.cts<0))]:[]),full('stsc',0,0,num(1),num(1),num(s.length),num(1)),full('stsz',0,0,num(0),num(s.length),...s.map(x=>num(x.data.length))),full('stco',0,0,num(1),num(offset)),...(v?[full('stss',0,0,num(keys.length),...keys.map(x=>num(x)))]:[]));
 const mdhd=full('mdhd',0,0,num(0),num(0),num(t.scale),num(dt),num(0x55c4,2),num(0,2)),hdlr=full('hdlr',0,0,num(0),str(t.type),zero(12),str(v?'VideoHandler\0':'SoundHandler\0')),dinf=box('dinf',full('dref',0,0,num(1),full('url ',0,1))),minf=box('minf',v?full('vmhd',0,1,zero(8)):full('smhd',0,0,zero(4)),dinf,stbl),tkhd=full('tkhd',0,7,num(0),num(0),num(id),num(0),num(Math.round(durations[j]*1000)),zero(8),num(0,2),num(0,2),num(v?0:256,2),num(0,2),matrix,num(v?t.width*65536:0),num(v?t.height*65536:0));traks.push(box('trak',tkhd,box('mdia',mdhd,hdlr,minf)));mdats.push(...s.map(x=>x.data));offset+=sizes[j]}
 const mvhd=full('mvhd',0,0,num(0),num(0),num(1000),num(movieMs),num(65536),num(256,2),zero(10),matrix,zero(24),num(tracks.length+1));return new Blob([ftyp,cat(num(8+sizes.reduce((a,b)=>a+b,0)),str('mdat')),...mdats,box('moov',mvhd,...traks)],{type:'video/mp4'})
}
async function tracks(blob){return parse(await blob.arrayBuffer())}
async function hasAudio(blob){return (await tracks(blob)).some(t=>t.type==='soun'&&t.samples.length>0)}
async function addAudio(video,audio){const v=(await tracks(video)).find(t=>t.type==='vide'&&t.samples.length),a=(await tracks(audio)).find(t=>t.type==='soun'&&t.samples.length);if(!v||!a)throw Error('Não há vídeo e áudio válidos para combinar');return mux([v,a])}
return {parse,tracks,mux,hasAudio,addAudio};
});
