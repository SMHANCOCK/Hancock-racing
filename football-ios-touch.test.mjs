import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {installCircuitTouch} from './circuit-touch.js';
const src=readFileSync('car-football.js','utf8'),css=readFileSync('car-football.css','utf8');
const code=src.slice(src.indexOf('// iOS Safari loupe/selection protection'),src.indexOf('function control('));
function target(k,parents=[]){const listeners=new Map(),active=new Set();const obj={nodeType:1,dataset:{drive:k},listeners,classes:active,closest:s=>s.split(',').some(x=>parents.includes(x)||x==='[data-drive]'&&parents.includes('#driveControls'))?obj:null,addEventListener:(type,fn,opts)=>listeners.set(type,{fn,opts}),setPointerCapture(){},getBoundingClientRect:()=>({left:k==='left'?10:100,right:k==='left'?70:170,top:200,bottom:270,width:60,height:70}),classList:{toggle:(cl,v)=>v?active.add(cl):active.delete(cl)}};return obj}
const gas=target('gas',['#hud','#driveControls','button']),left=target('left',['#hud','#driveControls','button']),camera=target(null,['#hud','button']),time=target(null,['#hud']),arena=target(null,['#arena']),entry=target(null,['input']),menu=target(null,['button']);
const listeners=new Map(),selection={rangeCount:1,anchorNode:{nodeType:3,parentElement:time},removeAllRanges(){this.rangeCount=0}},document={activeElement:menu,querySelectorAll:()=>[gas,left],addEventListener:(t,fn,opts)=>listeners.set(t,{fn,opts})};
const root={querySelectorAll:()=>[gas,left],setPointerCapture(){},hasPointerCapture(){return false}};
const ctx={document,window:{getSelection:()=>selection,addEventListener(){}},$:()=>root,installCircuitTouch,screen:'match',rotationBlocked:false,exitOpen:false,replaying:false};
vm.createContext(ctx);vm.runInContext(code,ctx);
const sample=()=>vm.runInContext('footballTouch.sample()',ctx);
function dispatch(target,type,id=1,pointerType='touch',button=0){let prevented=false;const event={target,button,pointerType,pointerId:id,cancelable:true,preventDefault(){prevented=true}};target.listeners.get(type)?.fn(event);listeners.get(type)?.fn(event);return prevented}
for(const type of ['touchstart','touchmove','touchend','gesturestart','gesturechange','selectstart','contextmenu','dragstart']){assert.ok(listeners.get(type).opts.capture);assert.equal(listeners.get(type).opts.passive,false);for(const node of [gas,arena,time])assert.equal(dispatch(node,type),true,type);for(const node of [entry,menu])assert.equal(dispatch(node,type),false,type)}
for(const type of ['touchstart','touchmove','touchend','gesturestart','gesturechange'])assert.equal(dispatch(camera,type),false);
assert.equal(dispatch(camera,'contextmenu'),true);
listeners.get('selectionchange').fn();assert.equal(selection.rangeCount,0);
selection.rangeCount=1;document.activeElement=entry;listeners.get('selectionchange').fn();assert.equal(selection.rangeCount,1);document.activeElement=menu;
dispatch(gas,'pointerdown',1);dispatch(left,'pointerdown',2);dispatch(gas,'pointerdown',3);
assert.ok(vm.runInContext('footballHeld.gas&&footballHeld.left',ctx));assert.ok(sample().gas&&sample().left);assert.ok(gas.classes.has('active')&&left.classes.has('active'));
dispatch(arena,'pointerup',1);assert.ok(gas.classes.has('active'));
dispatch(left,'pointercancel',2);assert.ok(!left.classes.has('active')&&gas.classes.has('active'));
dispatch(gas,'lostpointercapture',3);assert.ok(!sample().gas&&!sample().left);assert.ok(!vm.runInContext('footballHeld.gas||footballHeld.left',ctx));assert.ok(!gas.classes.has('active'));
dispatch(gas,'pointerdown',4);dispatch(left,'pointerdown',5);dispatch(gas,'touchcancel');assert.ok(!sample().gas&&!sample().left);assert.ok(!gas.classes.has('active')&&!left.classes.has('active'));
dispatch(gas,'pointerdown',4,'mouse',2);assert.ok(!sample().gas&&!sample().left);
for(const flag of ['rotationBlocked','exitOpen','replaying']){ctx[flag]=true;dispatch(gas,'pointerdown',7);assert.ok(!sample().gas&&!sample().left);ctx[flag]=false}
ctx.screen='lobby';assert.equal(dispatch(gas,'touchstart'),false);dispatch(gas,'pointerdown',6);assert.ok(!sample().gas&&!sample().left);
assert.match(css,/body\.football-playing #hud \*\{\s*-webkit-user-select:none!important;user-select:none!important;\s*-webkit-touch-callout:none!important/);
assert.match(css,/#driveControls \*\{touch-action:none!important\}/);assert.match(css,/-webkit-user-select:text!important;user-select:text!important;-webkit-touch-callout:default!important/);
assert.match(src,/window.addEventListener\('pagehide',clearInput\)/);
assert.match(src,/footballTouch=installCircuitTouch\(\$\('driveControls'\)/);
assert.match(src,/controlOf:b=>b.dataset.drive==='reverse'\?'brake':b.dataset.drive/);
assert.match(css,/--drive-width:clamp\(58px,9vw,84px\);--drive-gap:clamp\(18px,2.7vw,29px\)/);
console.log('PASS active-game-only selection/gesture suppression, native menu actions, multi-pointer hold/release/cancel, right-click/modal guards and WebKit CSS.');
