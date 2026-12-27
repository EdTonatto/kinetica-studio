'use strict';
const assert=require('node:assert/strict'),C=require('../cover.js'),T=require('../themes.js');
assert.equal(C.WIDTH,1080);assert.equal(C.HEIGHT,1920);assert.equal(C.DEFAULT_OPACITY,65);assert.equal(C.DEFAULT_BLUR,4);
for(const theme of [...Object.values(T.presets),{background:'#fafafa',border:'#eeeeee',fill:'#ffffff'},{background:'#000000',border:'#000000',fill:'#121212'}]){
 const p=C.palette(theme);assert.equal(p.backdrop,theme.fill);assert.ok(C.contrast(p.ink,p.backdrop)>=4.5);assert.ok(C.contrast(p.brand,p.background)>=4.5)
}
for(const [mode,title] of Object.entries({thread:'THREAD WARS',territory:'TERRITORY WARS',race:'MARBLE RACE',ring:'RING ESCAPE',tiles:'FALLING TILES'}))assert.equal(C.titleFor(mode),title);
const mem=new Map(),store={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};
assert.equal(C.nextEpisode(store,'thread'),1);assert.equal(C.nextEpisode(store,'tiles'),1);
assert.equal(C.recordExport(store,'thread',1),2);assert.equal(C.recordExport(store,'thread',1),2);
assert.equal(C.recordExport(store,'thread',7),8);assert.equal(C.recordExport(store,'thread',3),8);
assert.equal(C.nextEpisode(store,'tiles'),1);assert.equal(C.recordExport(store,'tiles',1),2);assert.equal(C.nextEpisode(store,'thread'),8);
assert.equal(C.nextEpisode({getItem(){throw Error()}},'ring'),1);assert.equal(C.episode(-4),1);assert.equal(C.episode('4.9'),4);
assert.equal(C.filename('tiles',3,'image/jpeg'),'oddly-seeded-falling-tiles-3.jpg');assert.equal(C.filename('thread',2,'image/png'),'oddly-seeded-thread-wars-2.png');
const solid=new Uint8ClampedArray(9*7*4).fill(91);assert.deepEqual(C.blurPixels(solid,9,7,4),new Uint8ClampedArray(9*7*4).fill(91));
const impulse=new Uint8ClampedArray(9*7*4);impulse[(3*9+4)*4]=255;for(let i=3;i<impulse.length;i+=4)impulse[i]=255;
const copy=impulse.slice();assert.deepEqual(C.blurPixels(copy,9,7,0),impulse);
C.blurPixels(impulse,9,7,1);assert.ok(impulse[(3*9+4)*4]<255&&impulse[(3*9+4)*4]>0);assert.ok(impulse[(3*9+3)*4]>0);assert.equal(impulse[3],255);
console.log('Cover: dimensions, theme contrast, blur, file names and independent episode counters passed.');
