import test from 'node:test';
import assert from 'node:assert/strict';
let choose:any;try{({chooseParkViewport:choose}=await import('../public/sea/park-viewport.js'));}catch{}
const pixels=(r:any,w:number,h:number)=>({left:(r.left+1)*w/2,right:(r.right+1)*w/2,top:(1-r.top)*h/2,bottom:(1-r.bottom)*h/2});
test('overview uses the largest clear rectangle between real-sized portrait and short-landscape controls',()=>{
 assert.equal(typeof choose,'function');
 for(const [width,height,obstacles]of[
  [390,844,[{left:14,top:8,right:104,bottom:52},{left:192,top:8,right:376,bottom:52},{left:14,top:60,right:265,bottom:104},{left:14,top:663,right:142,bottom:830},{left:230,top:732,right:376,bottom:830}]],
  [568,320,[{left:12,top:6,right:104,bottom:50},{left:369,top:6,right:556,bottom:50},{left:12,top:58,right:263,bottom:102},{left:12,top:224,right:150,bottom:310},{left:404,top:266,right:556,bottom:310}]],
  [1440,900,[{left:24,top:20,right:164,bottom:76},{left:24,top:88,right:344,bottom:360},{left:1016,top:20,right:1416,bottom:176},{left:24,top:800,right:520,bottom:876},{left:1096,top:726,right:1416,bottom:876}]],
 ]as const){const r=pixels(choose({width,height,obstacles}),width,height);assert.ok(r.right-r.left>=200&&r.bottom-r.top>=100);assert.ok(r.left>=0&&r.top>=0&&r.right<=width&&r.bottom<=height);for(const o of obstacles)assert.ok(r.right<=o.left||r.left>=o.right||r.bottom<=o.top||r.top>=o.bottom,'overview never covered by HUD');}
});
test('nonoverlapping edge HUD does not exclude whole rows and input rectangles stay immutable',()=>{
 assert.equal(typeof choose,'function');const obstacles=[{left:0,top:0,right:100,bottom:100},{left:400,top:200,right:500,bottom:300}],original=structuredClone(obstacles);
 const r=pixels(choose({width:500,height:300,obstacles,gutter:0}),500,300);assert.ok((r.right-r.left)*(r.bottom-r.top)>=85000);assert.deepEqual(obstacles,original);
});
test('missing, hidden-sized and malformed rectangles cannot produce a nonfinite or inverted viewport',()=>{
 assert.equal(typeof choose,'function');for(const options of [{},{width:0,height:0},{width:320,height:568,obstacles:[null,{left:NaN,top:0,right:8,bottom:8},{left:0,top:0,right:0,bottom:0}]}]){const r=choose(options);assert.ok(Object.values(r).every(Number.isFinite));assert.ok(r.left<r.right&&r.bottom<r.top);}
});
