(function(root,factory){const v=factory(typeof module==='object'?require('./common.js'):root.KineticaCommon);if(typeof module==='object')module.exports=v;else root.KineticaPoly=v})(globalThis,function({K,TAU,base,cut,wall,finish}){
const id='poly';
function create(seed,c){const {s,rng}=base(seed,c,id);s.limit=32+rng()*48;const basePeriod=(5.2-c.speed*3)*(1+c.spread);for(const b of s.balls){b.radius=.17+.72*(b.id+1)/c.count;b.period=basePeriod/(1+b.id*(.18+c.threads/600));b.phase=b.angle;b.x=Math.cos(b.phase)*b.radius;b.y=Math.sin(b.phase)*b.radius;b.beat=Math.floor(b.phase/TAU*4)}return s}
function step(s,keep){for(const b of s.balls){b.phase+=TAU*K.DT/b.period;b.x=Math.cos(b.phase)*b.radius;b.y=Math.sin(b.phase)*b.radius;const beat=Math.floor(b.phase/TAU*4);if(beat>b.beat){b.beat=beat;b.score++;cut(s,b);if(beat%4===0)wall(s,b,keep)}}if(s.time>=s.limit)finish(s,null,keep)}
return {id,title:'Polyrhythm',metric:'Pulsos',complexity:'Relação dos ritmos',variation:'Período orbital',rule:'Órbitas com ritmos independentes',goal:'Watch the rhythms align',create,step,score:(s,b)=>b.score,label:(s,b)=>String(b.score),max:s=>Math.max(1,...s.balls.map(b=>b.score))};
});
