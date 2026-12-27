(function(root){'use strict';
const TAU=2*Math.PI,C=root.Kinetica.PALETTE;
function megaColor(s,i,border,ink){
 const q=i/Math.max(1,s.total-1),style=s.config.megaStyle;
 if(style==='monochrome')return ink;
 if(style==='cyberpunk')return ['#f340d2','#9c6bff','#38e9f5'][Math.floor(q*12)%3];
 if(style==='solar')return ['#ff6a39','#ffae53','#ffe19a'][Math.floor(q*12)%3];
 return 'hsl('+Math.round(190+q*420)%360+',82%,65%)'
}
function drawMega(g,s,viewport,border,ink,arenaOnly=false,remaining=0){
 const m=root.KineticaModes.registry.mega,b=s.balls[0],{halfWidth,top,bottom}=viewport,scale=halfWidth/s.cameraRadius;
 // The video rectangle is the only clipping boundary; include arcs reaching its corners.
 const farthest=Math.hypot(halfWidth,Math.max(top,bottom))+3;
 g.save();
 const indices=m.visibleIndices(s,190,farthest/scale),next=b.stage;
 for(const i of indices){const q=m.ring(s,i,s.time),rad=q.r*scale;if(rad>farthest)continue;
  g.strokeStyle=megaColor(s,i,border,ink);g.globalAlpha=i===next?1:.72;g.lineWidth=i===next?2.2:Math.max(.65,Math.min(1.3,scale*.72));g.beginPath();g.arc(0,0,rad,q.a+q.gap,q.a+TAU-q.gap);g.stroke()
 }
 g.globalAlpha=1;
 const x=b.x*scale,y=b.y*scale;
 // Short trail and bounded particle count keep the display inexpensive on mobile.
 for(let i=0;i<s.trail.length;i++){const p=s.trail[i],a=(i+1)/s.trail.length;g.globalAlpha=a*.34;g.fillStyle=megaColor(s,Math.max(0,next-1),border,ink);g.beginPath();g.arc(p.x*scale,p.y*scale,1+a*2.5,0,TAU);g.fill()}
 const burst=s.lastBurst;if(burst&&s.time-burst.time<.32){const age=s.time-burst.time,rad=m.ringRadius(burst.index)*scale,c=megaColor(s,burst.index,border,ink),n=Math.min(24,5+burst.count);g.fillStyle=c;g.globalAlpha=(1-age/.32)*.8;for(let i=0;i<n;i++){const a=burst.angle+(i-n/2)*.105,rr=rad+age*(25+i%4*20);g.beginPath();g.arc(Math.cos(a)*rr,Math.sin(a)*rr,1.3+((i%3)*.45),0,TAU);g.fill()}}
 if(s.lastImpact&&s.time-s.lastImpact.time<.17){g.globalAlpha=.75*(1-(s.time-s.lastImpact.time)/.17);g.strokeStyle=ink;g.lineWidth=2;g.beginPath();g.arc(s.lastImpact.x*scale,s.lastImpact.y*scale,6+(s.time-s.lastImpact.time)*36,0,TAU);g.stroke()}
 g.globalAlpha=1;const glow=g.createRadialGradient(x,y,1,x,y,13);glow.addColorStop(0,'#ffffff');glow.addColorStop(.30,megaColor(s,Math.max(0,next-1),border,ink));glow.addColorStop(1,'#ffffff00');g.fillStyle=glow;g.beginPath();g.arc(x,y,13,0,TAU);g.fill();g.fillStyle='#fff5dc';g.beginPath();g.arc(x,y,Math.max(2.8,m.CLEAR*scale),0,TAU);g.fill();
 g.restore();
 if(!arenaOnly){g.save();g.textAlign='center';g.textBaseline='middle';g.fillStyle=ink;g.font='800 48px Arial, sans-serif';g.fillText(String(s.total-next),0,0);g.font='600 14px Arial, sans-serif';g.fillStyle=border;g.fillText('RINGS LEFT',0,38);if(s.config.megaTimer){g.font='700 25px Arial, sans-serif';g.fillStyle=ink;g.fillText(Math.ceil(Math.max(0,remaining))+' s',0,-top+80)}g.font='600 13px Arial, sans-serif';g.fillStyle=ink;g.globalAlpha=.65;g.fillText('@oddly.seeded',0,bottom-80);g.restore()}
}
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
 case 'race':{
   const half=1.23*r,cam=s.cameraY,worldToY=y=>(y-cam)*r,geometry=root.KineticaModes.registry.race.geometry;
   // World coordinates scroll beneath a fixed vertical viewing window.
   g.save();g.strokeStyle=border+'28';g.lineWidth=1;for(let y=Math.max(0,Math.floor(cam-1.23));y<=Math.min(s.length,cam+1.23);y++){const yy=worldToY(y);g.beginPath();g.moveTo(-r,yy);g.lineTo(r,yy);g.stroke();for(const side of [-1,1]){g.fillStyle=border+'8a';g.fillRect(side*(r-9)-2,yy-2,4,4)}}
   for(const o of s.obstacles){if(Math.abs(o.y-cam)>1.23+o.half+.15)continue;const q=geometry(o,s.time);if(o.kind==='peg'){const x=o.x*r,y=worldToY(o.y),pr=o.radius*r;const grad=g.createRadialGradient(x-pr*.3,y-pr*.4,1,x,y,pr);grad.addColorStop(0,border);grad.addColorStop(1,border+'55');g.fillStyle=grad;g.strokeStyle=border+'c0';g.lineWidth=1.4;g.beginPath();g.arc(x,y,pr,0,TAU);g.fill();g.stroke()}else{g.lineCap='round';g.strokeStyle=o.kind==='spinner'?border:border+'bc';g.lineWidth=2*o.radius*r;g.beginPath();g.moveTo(q.ax*r,worldToY(q.ay));g.lineTo(q.bx*r,worldToY(q.by));g.stroke();if(o.kind==='spinner'){g.fillStyle='#f2f8ff';g.beginPath();g.arc(o.x*r,worldToY(o.y),3,0,TAU);g.fill()}}}
   for(const y of [0,s.length]){const yy=worldToY(y);if(Math.abs(yy)>half+20)continue;for(let j=0;j<24;j++)for(let k=0;k<2;k++){g.fillStyle=(j+k)%2?'#18232e':'#f0f5f9';g.fillRect(-r+j*2*r/24,yy-10+k*10,2*r/24+1,10)}}
   // Small edge indicators retain awareness of racers outside the camera.
   const behind=s.balls.filter(b=>worldToY(b.y)<-half);behind.forEach((b,i)=>{const x=(i-(behind.length-1)/2)*25;g.fillStyle=C[b.id].color;g.beginPath();g.moveTo(x,-half+8);g.lineTo(x-7,-half+20);g.lineTo(x+7,-half+20);g.closePath();g.fill()});
   g.restore();break}
 case 'tiles':{
   const hr=s.hexRadius*r;
   for(const t of s.tiles){
    const x=t.x*r,y=t.y*r,age=s.time-t.brokenAt,broken=t.brokenAt>=0;
    if(broken&&age>=.55)continue;
    const damage=t.damage,rad=hr*(broken?Math.max(.03,1-age/.55):1)*.94;
    g.save();g.translate(x,y);g.globalAlpha=broken?1-age/.55:1;
    g.beginPath();for(let j=0;j<6;j++){const a=Math.PI/6+j*Math.PI/3,xx=rad*Math.cos(a),yy=rad*Math.sin(a);if(j===0)g.moveTo(xx,yy);else g.lineTo(xx,yy)}g.closePath();
    g.fillStyle=t.owner<0?border+'2e':C[t.owner].color+(damage>.7?'78':'36');g.fill();g.strokeStyle=border+'90';g.lineWidth=1.3;g.stroke();
    if(damage>0){
     const angle=((t.q*31+t.r*19)%11)*.33;g.strokeStyle=damage>.75?'#f9d4b1':'#e0edf0';g.globalAlpha*=.35+.65*damage;g.lineWidth=1.5+damage*1.6;
     for(let j=0;j<3;j++){const a=angle+j*TAU/3,len=rad*Math.min(.91,.13+damage*.85);g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(a)*len*.46,Math.sin(a)*len*.46);g.lineTo(Math.cos(a+.26)*len,Math.sin(a+.26)*len);g.stroke()}
    }g.restore()
   }break
 }
 case 'poly':for(const b of s.balls){const c=C[b.id],rad=b.radius*r;g.strokeStyle=c.color+'55';g.lineWidth=1.4;g.beginPath();g.arc(0,0,rad,0,TAU);g.stroke();g.strokeStyle=c.color+'c0';g.lineWidth=3;g.beginPath();g.arc(0,0,rad,b.phase-.55,b.phase);g.stroke();for(let j=0;j<4;j++){const a=j*TAU/4;g.fillStyle=s.time-b.lastCut<.12&&j===b.beat%4?c.light:c.color+'88';g.beginPath();g.arc(Math.cos(a)*rad,Math.sin(a)*rad,3.5,0,TAU);g.fill()}}break;
 }
}
root.KineticaRender={draw,drawMega};
})(globalThis);


