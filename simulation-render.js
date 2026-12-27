(function(root){'use strict';
const TAU=2*Math.PI,C=root.Kinetica.PALETTE;
function draw(g,s,r,border){
 switch(s.config.mode){
 case 'territory': {const n=s.size,d=2*r/n;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const id=s.cells[y*n+x];if(id===-2)continue;g.fillStyle=id<0?'#ffffff09':C[id].color+'88';g.fillRect(-r+x*d+.6,-r+y*d+.6,d-1.2,d-1.2)}break}
 case 'ring':{
   // Alternating annular lanes and solid, rounded arc endpoints make the physical wall explicit.
   for(let i=s.rings.length-1;i>=0;i--){g.fillStyle=i%2?'#ffffff08':'#0000000c';g.beginPath();g.arc(0,0,s.rings[i].r*r,0,TAU);g.fill()}
   for(const ring of s.rings){const a=ring.a+s.time*ring.omega;g.strokeStyle=border+'c8';g.lineCap='round';g.lineWidth=3.5;g.beginPath();g.arc(0,0,ring.r*r,a+ring.gap,a+TAU-ring.gap);g.stroke();for(const sign of [-1,1]){g.fillStyle=border;g.beginPath();g.arc(Math.cos(a+sign*ring.gap)*ring.r*r,Math.sin(a+sign*ring.gap)*ring.r*r,3,0,TAU);g.fill()}}
   for(const b of s.balls){const ring=s.rings[b.stage],color=C[b.id].color;if(ring){const a=ring.a+s.time*ring.omega,rel=((b.angle-a)%TAU+TAU)%TAU,lo=ring.gap,hi=TAU-ring.gap;let target=rel;if(rel<lo||rel>hi)target=rel<Math.PI?lo:hi;const start=Math.max(lo,target-.12),end=Math.min(hi,target+.12);g.strokeStyle=color;g.lineWidth=5;g.beginPath();g.arc(0,0,ring.r*r,a+start,a+end);g.stroke()}
     if(s.time-b.impactAt<.22){const hit=s.rings[b.impactRing];if(hit){const age=s.time-b.impactAt;g.globalAlpha=1-age/.22;g.strokeStyle=color;g.lineWidth=2.5;g.beginPath();g.arc(Math.cos(b.impactAngle)*hit.r*r,Math.sin(b.impactAngle)*hit.r*r,4+age*45,0,TAU);g.stroke();g.globalAlpha=1}}
   }g.lineCap='butt';break}
 case 'race': {const width=1.5*r,top=-.65*r,bottom=.65*r;g.fillStyle='#ffffff0a';g.fillRect(-width/2,top,width,bottom-top);for(const b of s.balls){const x=(b.lane*1.5-.75)*r,lw=width/s.balls.length;g.strokeStyle=C[b.id].color+'66';g.lineWidth=1;g.strokeRect(x-lw/2,top,lw,bottom-top);g.fillStyle=C[b.id].color+'28';g.fillRect(x-lw/2+3,b.y*r,lw-6,bottom-b.y*r);for(const gate of b.gates){const y=bottom-gate.at/s.length*(bottom-top);g.fillStyle=Math.sin(s.time*2+gate.phase)>0?C[b.id].color+'bb':'#ffffff19';g.fillRect(x-lw*.33,y-1.5,lw*.66,3)}}for(let i=0;i<24;i++){g.fillStyle=i%2?'#101b2a':'#e6f2f5';g.fillRect(-width/2+i*width/24,top-6,width/24,6)}break}
 case 'poly':for(const b of s.balls){const c=C[b.id],rad=b.radius*r;g.strokeStyle=c.color+'55';g.lineWidth=1.4;g.beginPath();g.arc(0,0,rad,0,TAU);g.stroke();g.strokeStyle=c.color+'c0';g.lineWidth=3;g.beginPath();g.arc(0,0,rad,b.phase-.55,b.phase);g.stroke();for(let j=0;j<4;j++){const a=j*TAU/4;g.fillStyle=s.time-b.lastCut<.12&&j===b.beat%4?c.light:c.color+'88';g.beginPath();g.arc(Math.cos(a)*rad,Math.sin(a)*rad,3.5,0,TAU);g.fill()}}break;
 }
}
root.KineticaRender={draw};
})(globalThis);

