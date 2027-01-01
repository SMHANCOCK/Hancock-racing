import test from 'node:test';
import assert from 'node:assert/strict';
import {cockpitWheelAngle,cockpitActive} from './circuit-cockpit.js';
import {readPad,createGameInput} from './game-input.js';
import {readFileSync} from 'node:fs';
test('wheel smoothly follows signed actual input and returns to centre, with the hands and wheel rotating as one photograph',()=>{
 let a=0;for(let i=0;i<60;i++)a=cockpitWheelAngle(a,1,1/60);assert.ok(a>74&&a<=75);
 for(let i=0;i<60;i++)a=cockpitWheelAngle(a,0,1/60);assert.ok(Math.abs(a)<.01);
 for(let i=0;i<60;i++)a=cockpitWheelAngle(a,-1,1/60);assert.ok(a<-74);
});
test('cockpit is optional and never overrides pause, finish cinematic or falling camera',()=>{
 const driving={running:true,paused:false,finished:false,falling:false,celebrating:false};
 assert.equal(cockpitActive('chase',driving),false);assert.equal(cockpitActive('cockpit',driving),true);
 for(const k of ['paused','finished','falling','celebrating'])assert.equal(cockpitActive('cockpit',{...driving,[k]:true}),false);
 assert.equal(cockpitActive('cockpit',{...driving,running:false}),false);
});
test('Y/Triangle is available without changing steering, throttle or braking',()=>{
 const buttons=Array.from({length:16},()=>({pressed:false,value:0}));buttons[3]={pressed:true,value:1};buttons[7]={pressed:true,value:1};
 const p=readPad({buttons,axes:[-.6,0]});assert.equal(p.camera,true);assert.equal(p.gas,true);assert.equal(p.brake,false);assert.ok(p.steer<0);
});
test('circuit integration leaves default chase, uses same input and single render, includes shell-key forwarding',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8'),shell=readFileSync(new URL('./play.html',import.meta.url),'utf8'),input=readFileSync(new URL('./game-input.js',import.meta.url),'utf8');
 assert.ok(html.includes("let circuitCameraMode='chase'"));assert.ok(html.includes("cockpitOverlay.update(cabin,-(p.wheelSteer||0),dt)"));
 assert.ok(html.includes("if(cabin)cockpitBonnet.draw(p.group,testSelection.id,p.exhaust,()=>renderer.render(scene,camera),camera);else renderer.render(scene,camera)"));
 assert.ok(html.includes("onCamera:toggleCircuitCamera"));assert.ok(input.includes("code==='KeyC'&&onCamera"));assert.ok(shell.includes("'KeyC'].includes(e.code)"));
});

test('photographic overlay uses two lightweight alpha assets and transforms only the wheel',()=>{
 const src=readFileSync(new URL('./circuit-cockpit.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('./circuit-cockpit.css',import.meta.url),'utf8');
 for(const name of ['driver-cabin','wheel']){
  const buf=readFileSync(new URL('./menu-assets/cockpit/'+name+'.webp',import.meta.url));
  assert.equal(buf.toString('ascii',8,12),'WEBP');assert.equal(buf.toString('ascii',12,16),'VP8X');
  assert.ok(buf[20]&0x10,'real alpha channel');
  assert.ok(buf.length<180000,'bounded menu download');
 }
 assert.ok(src.includes("wheel.style.transform='translate(-50%,-50%) rotate("));
 assert.ok(src.includes('function prepare(){if(prepared)return;'));
 assert.ok(css.includes('transform-origin:50% 50%'));
 assert.ok(!src.includes('<svg'));
});

test('cockpit race notices use a compact left dashboard location and do not alter chase notices',()=>{
 const css=readFileSync(new URL('./circuit-cockpit.css',import.meta.url),'utf8');
 const rule=css.match(/body\.hrc-cockpit-active #flash\s*\{([^}]+)\}/)?.[1];
 assert.ok(rule);assert.match(rule,/top:auto/);assert.match(rule,/bottom:max/);assert.match(rule,/left:clamp/);
 assert.match(rule,/font-size:clamp\(11px,3.5vh,21px\)/);assert.match(rule,/max-width:min\(32vw,300px\)/);
 assert.match(rule,/white-space:normal/);
});

test('camera control is icon-only and exposes accessible view names',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');const button=html.match(/<button id="circuitCameraToggle"[^>]*>(.*?)<\/button>/s);
 assert.ok(button);assert.match(button[0],/aria-label=/);assert.match(button[1],/<svg/);assert.doesNotMatch(button[1],/<span>/);assert.match(html,/Cockpit camera. Switch to chase view/);
});
