(function(root,factory){const v=factory();if(typeof module==='object')module.exports=v;else root.KineticaThemes=v})(globalThis,function(){
'use strict';
const presets=Object.freeze({
 classic:Object.freeze({label:'Original',background:'#08111b',border:'#52bcb1',fill:'#0a1420'}),
 ultraviolet:Object.freeze({label:'Ultravioleta',background:'#211533',border:'#c6a2ff',fill:'#150c29'}),
 sunset:Object.freeze({label:'Pôr do sol',background:'#38201f',border:'#ffba72',fill:'#25151c'}),
 polar:Object.freeze({label:'Polar',background:'#e4eaf0',border:'#557b91',fill:'#172b3d'})
});
const isHex=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x);
function normalize(o={}){const d=presets.classic;return {background:isHex(o.background)?o.background.toLowerCase():d.background,border:isHex(o.border)?o.border.toLowerCase():d.border,fill:isHex(o.fill)?o.fill.toLowerCase():d.fill}}
function selected(o){const c=normalize(o);return Object.keys(presets).find(k=>['background','border','fill'].every(f=>presets[k][f]===c[f]))||'custom'}
function luminance(hex){return [.2126,.7152,.0722].reduce((n,w,i)=>n+w*parseInt(hex.slice(1+i*2,3+i*2),16),0)}
return {presets,normalize,selected,luminance};
});
