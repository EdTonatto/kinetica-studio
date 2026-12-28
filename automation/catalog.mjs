// Metadata contract, shared by the control plane and the local worker. No binary media.
export const engines = [
  ['thread','Thread Arena'], ['territory','Territory Wars'], ['ring','Ring Escape'],
  ['race','Marble Race'], ['tiles','Falling Tiles'], ['mega','Mega Ring'],
  ['core','Core Break'], ['poly','Polyrhythm']
].map(([id,title])=>({id,title,hidden:id==='poly',min:30,max:id==='core'?100:90}));
export const modes = engines.map(x=>x.id);
export const shapes = ['circle','square','rectangle','triangle','pentagon','hexagonal','octagon','diamond','star','cross','irregular','fullscreen','procedural','random'];
export const jobSchema = {type:'object',additionalProperties:false,required:['engine'],properties:{
  engine:{type:'string',enum:modes}, action:{type:'string',enum:['render','select']}, seed:{type:'string',maxLength:128}, attempts:{type:'integer',minimum:1,maximum:200},
  min:{type:'number',minimum:30,maximum:100},max:{type:'number',minimum:30,maximum:100},target:{type:'number',minimum:30,maximum:100},
  config:{type:'object',description:'Native engine options (count, threads, speed, spread, arenaShape, arenaRotation, frontier, megaRings, megaStyle, megaTimer, core). Core remote supports procedural geometry, not image assets.'},
  theme:{type:'object',additionalProperties:false,properties:{background:{type:'string'},border:{type:'string'},fill:{type:'string'}}},
  resolution:{type:'integer',enum:[720,1080]},fps:{type:'integer',enum:[30,60]},format:{type:'string',enum:['mp4','webm','auto']},
  audio:{type:'string',enum:['asmr','none']},language:{type:'string',enum:['none','en']},
  title:{type:'string',maxLength:120},description:{type:'string',maxLength:1000},tags:{type:'array',maxItems:15,items:{type:'string',maxLength:60}}
}};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
export function assert(ok,msg='Invalid arguments'){if(!ok)throw new Error(msg)}
export function keys(o,allow){assert(plain(o)&&Object.keys(o).every(k=>allow.includes(k)), 'Unknown or invalid fields')}
const str=(v,n)=>typeof v==='string'&&v.length<=n&&!/[\u0000-\u001f]/.test(v);
const inRange=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const coreFields='shape text font weight angle spacing scale goal hp color palette walls wallStyle thickness branches layout width material entries depth master initial limit collide activation drops auto precision tries min max target rate hud trails particles zoom respawn entryChallenge entryType entryDifficulty entryWidth entryMin entryMax entryAssist entryGate entryRing entryBarriers entryStatic frames output locks objects'.split(' ');
function scalarTree(v,depth=0){
 assert(depth<=5,'Config too complex');
 if(Array.isArray(v)){assert(v.length<=200,'Array too large');v.forEach(x=>scalarTree(x,depth+1))}
 else if(plain(v)){assert(Object.keys(v).length<=75,'Too many fields');for(const [k,x] of Object.entries(v)){assert(/^[a-zA-Z0-9_-]{1,40}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k),'Invalid key');scalarTree(x,depth+1)}}
 else assert(v===null||typeof v==='boolean'||inRange(v,-1000000,1000000)||str(v,128),'Invalid config value');
}
export function normalizeJob(x){
 keys(x,Object.keys(jobSchema.properties));assert(modes.includes(x.engine),'Unknown engine');
 const hi=x.engine==='core'?100:90,min=x.min??(x.engine==='territory'&&x.config?.frontier?60:30),max=x.max??hi,target=x.target??(min+max)/2;
 assert(inRange(min,30,hi)&&inRange(max,min,hi)&&inRange(target,min,max),'Invalid duration range');
 const config=x.config??{};keys(config,['count','threads','speed','spread','arenaShape','arenaRotation','frontier','megaRings','megaStyle','megaTimer','core']);
 scalarTree(config);
 if(own(config,'arenaShape'))assert(shapes.includes(config.arenaShape),'Invalid arena shape');
 if(own(config,'frontier')){assert(x.engine==='territory','Frontier requires territory');if(plain(config.frontier))keys(config.frontier,['shape','radius','elasticity','adaptive','sudden','connected','min','max','pace']);else assert(typeof config.frontier==='boolean','Invalid frontier')}
 if(own(config,'core')){assert(x.engine==='core','Core config requires core');keys(config.core,coreFields)}
 for(const [k,l,h] of [['count',['mega','core'].includes(x.engine)?1:2,8],['threads',24,180],['speed',.16,.65],['spread',.04,.25],['arenaRotation',-360,360],['megaRings',100,10000]])if(own(config,k))assert(inRange(config[k],l,h),'Invalid '+k);
 const theme=x.theme??{};keys(theme,['background','border','fill']);for(const c of Object.values(theme))assert(typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c),'Invalid color');
 const attempts=x.attempts??(x.engine==='core'?50:30);assert(Number.isInteger(attempts)&&inRange(attempts,1,200),'Invalid attempts');
 assert(x.seed==null||(str(x.seed,128)&&x.seed.trim().length>0),'Invalid seed');
 for(const [k,values] of [['resolution',[720,1080]],['fps',[30,60]],['format',['mp4','webm','auto']],['audio',['asmr','none']],['language',['none','en']]])assert(x[k]===undefined||values.includes(x[k]),'Invalid '+k);
 assert(x.title===undefined||str(x.title,120),'Invalid title');assert(x.description===undefined||str(x.description,1000),'Invalid description');
 assert(x.tags===undefined||Array.isArray(x.tags)&&x.tags.length<=15&&x.tags.every(t=>str(t,60)),'Invalid tags');
 assert(JSON.stringify(config).length<=16000,'Config too large');
 assert(x.action===undefined||['render','select'].includes(x.action),'Invalid action');
 return {engine:x.engine,action:x.action??'render',seed:x.seed??null,min,max,target,attempts,config,theme,resolution:x.resolution??1080,fps:x.fps??30,format:x.format??'mp4',audio:x.audio??'asmr',language:x.language??'none',title:x.title??'',description:x.description??'',tags:x.tags??[]};
}
export function validateMetadata(m){
 keys(m,['id','engine','seed','duration','size','format','width','height','fps','audio','title','description','tags','createdAt','config','theme','source']);
 assert(typeof m.id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(m.id),'Invalid asset ID');
 assert(['manual','automated'].includes(m.source),'Invalid source');
 assert(m.engine===null||modes.includes(m.engine),'Invalid engine');
 assert(m.seed===null||str(m.seed,128),'Invalid seed');
 assert(inRange(m.duration,0,1000)&&Number.isSafeInteger(m.size)&&m.size>0&&['mp4','webm'].includes(m.format),'Invalid media metadata');
 assert(Number.isInteger(m.width)&&m.width>0&&m.width<=8192&&Number.isInteger(m.height)&&m.height>0&&m.height<=8192&&inRange(m.fps,1,120)&&typeof m.audio==='boolean','Invalid video properties');
 assert(str(m.title,120)&&str(m.description,1000)&&Array.isArray(m.tags)&&m.tags.length<=15&&m.tags.every(t=>str(t,60))&&Number.isSafeInteger(m.createdAt),'Invalid metadata');
 scalarTree(m.config??{}); assert(JSON.stringify(m.config??{}).length<=16000,'Config too large');
 keys(m.theme??{},['background','border','fill']);for(const c of Object.values(m.theme??{}))assert(/^#[0-9a-f]{6}$/i.test(c),'Invalid theme');
 return m;
}

export function validateSelection(result){
 keys(result,['candidates']);assert(Array.isArray(result.candidates)&&result.candidates.length>=1&&result.candidates.length<=5,'Invalid candidates');
 for(const c of result.candidates){keys(c,['seed','duration','winner','config','cuts','hits']);assert(str(c.seed,128)&&inRange(c.duration,30,100)&&(c.winner===null||Number.isInteger(c.winner)),'Invalid candidate');scalarTree(c.config);assert(JSON.stringify(c.config).length<=16000,'Config too large')}
 return result;
}
