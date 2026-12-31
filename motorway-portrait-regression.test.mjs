import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./motorway-mayhem.html',import.meta.url),'utf8');
const block=html.slice(html.indexOf('function isMotorwayMobile('),html.indexOf('let motorwayMobile='));
const ctx={window:{navigator:{},matchMedia:()=>({matches:false})}};vm.createContext(ctx);vm.runInContext(block,ctx);
const mobile=(ua,coarse,touch=5)=>ctx.isMotorwayMobile({userAgent:ua,maxTouchPoints:touch},coarse);
test('Android desktop-site mode and iPad are mobile, ordinary desktop remains landscape-compatible',()=>{
 assert.ok(mobile('Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile',true));
 assert.ok(mobile('Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0.0.0',true));
 assert.ok(mobile('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari',false));
 assert.equal(mobile('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome',false,5),false);
 assert.equal(mobile('Mozilla/5.0 (X11; Linux x86_64) Chrome',false,0),false);
});
test('landscape viewport is blocked even when phone sensor reports stale portrait; upright viewport unblocks',()=>{
 const w=(a,b,t,editing=false)=>({innerWidth:a,innerHeight:b,screen:{orientation:{type:t}},document:{activeElement:{matches:()=>editing}}});
 assert.equal(ctx.physicalLandscape(w(844,390,'portrait-primary')),true,'stale screen type cannot allow landscape race');
 assert.equal(ctx.physicalLandscape(w(390,844,'landscape-primary')),false,'stale screen type cannot trap rotated phone');
 assert.equal(ctx.physicalLandscape(w(390,280,'portrait-primary',true)),false,'portrait keyboard does not block editing');
 assert.equal(ctx.physicalLandscape(w(844,390,'landscape-primary',true)),true);
 const child=w(390,844,'portrait-primary');child.location={origin:'https://example.com'};child.parent={...w(844,390,'portrait-primary'),location:child.location};
 assert.equal(ctx.physicalLandscape(child),true,'use the persistent shell viewport when embedded');
 assert.equal(ctx.physicalLandscape({screen:{orientation:{type:'landscape-secondary'}}}),true);
});
test('solo launch rechecks orientation, legacy landscape lock is released and viewport changes are tracked',()=>{
 assert.match(html,/function startRun\(fromOnline=false\)\{syncPortraitGuard\(\);if\(!renderer\|\|online&&!fromOnline\|\|orientationBlocked&&!online\)/);
 const setup=html.slice(html.indexOf('function setupPortraitGuard()'),html.indexOf('function screen(name)'));
 assert.match(setup,/orientation\?\.unlock\?\.\(\)/);assert.match(setup,/visualViewport\?\.addEventListener\('resize',syncPortraitGuard/);
 assert.match(setup,/hancockViewportChanged/);assert.match(setup,/webkitfullscreenchange/);
});
