import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './three.module.js';
import {speedBlurStrength,createBlurGovernor,createCircuitMotionBlur,BLUR_FRAGMENT} from './circuit-motion-blur.js';
test('motion blur is subtle, grows smoothly with forward speed and never activates while stationary',()=>{
 assert.equal(speedBlurStrength(0,true),0);assert.equal(speedBlurStrength(-40),0);assert.equal(speedBlurStrength(24),0);
 let old=0;for(let s=25;s<100;s++){const next=speedBlurStrength(s);assert.ok(next>=old&&next<=.018);old=next}
 assert.ok(speedBlurStrength(60,true)>speedBlurStrength(60));assert.ok(speedBlurStrength(60,true,1)<speedBlurStrength(60,true)*.5);assert.ok(speedBlurStrength(100,true)<=.022);
});
test('performance governor starts only after stable 60fps and sheds effect upon frame pressure',()=>{
 let g=createBlurGovernor(),now=100;for(let i=0;i<90;i++){assert.equal(g.update(now,true),false);now+=1000/60}
 assert.equal(g.update(now,true),true);
 assert.equal(g.update(now+=34,true),false);
 for(let i=0;i<200;i++){now+=1000/60;assert.equal(g.update(now,true),false)}
 for(let i=0;i<300;i++)g.update(now+=1000/60,true);
 assert.equal(g.update(now+=1000/60,true),true);
 assert.equal(g.update(now+16,false),false);
 g.reset();for(let i=0;i<360;i++)assert.equal(g.update(now+=20,true),false);
});
test('one framebuffer copy and edge-only draw, restores renderer flags and bypasses excessive resolution or inactive blur',()=>{
 let draws=0,copies=0,w=844,h=390,renderTarget=null;
 const renderer={autoClear:true,info:{autoReset:true},getDrawingBufferSize:v=>v.set(w,h),getRenderTarget:()=>renderTarget,getContext:()=>({isContextLost:()=>false}),copyFramebufferToTexture:(offset,tex)=>{copies++;assert.equal(tex.image.width,w)},render:(scene,camera)=>{draws++;assert.equal(scene.children[0].geometry.attributes.position.count,12);assert.equal(renderer.autoClear,false);assert.equal(renderer.info.autoReset,false)}};
 const blur=createCircuitMotionBlur(THREE,renderer);
 assert.equal(blur.render(0),false);assert.equal(blur.render(.03),true);
 assert.equal(draws,1);assert.equal(copies,1);assert.equal(renderer.autoClear,true);assert.equal(renderer.info.autoReset,true);
 w=3840;h=2160;assert.equal(blur.render(.03),false);assert.equal(draws,1);
 w=844;h=390;renderTarget={};assert.equal(blur.render(.03),false);assert.equal(draws,1);blur.dispose();
 assert.match(BLUR_FRAGMENT,/discard/);
});
