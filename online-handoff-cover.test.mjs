import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const shell=readFileSync('play.html','utf8'),main=readFileSync('index.html','utf8'),garage=readFileSync('garage-client.js','utf8'),football=readFileSync('car-football.js','utf8'),motorway=readFileSync('motorway-mayhem.html','utf8');
function harness(){
 let now=0,id=0,focus=0;const timers=new Map(),rafs=[];const cover={hidden:true},frame={inert:false,contentWindow:{focus(){focus++}}},title={},status={};
 const ctx={document:{getElementById:key=>({game:frame,onlineHandoffCover:cover,handoffTitle:title,handoffStatus:status}[key])},performance:{now:()=>now},setTimeout:(f,ms)=>{timers.set(++id,{f,at:now+ms});return id},clearTimeout:id=>timers.delete(id),requestAnimationFrame:f=>rafs.push(f)};
 vm.createContext(ctx);vm.runInContext(shell.slice(shell.indexOf("const frame=document.getElementById('game');"),shell.indexOf("try{if(new URLSearchParams(location.search)"))+';this.test={showOnlineHandoff,completeOnlineHandoff,clearOnlineHandoff,get token(){return handoffGeneration},get active(){return handoffActive}};',ctx);
 function advance(ms){now+=ms;for(const [key,t] of [...timers])if(t.at<=now){timers.delete(key);t.f()} }
 function paint(){const batch=rafs.splice(0);batch.forEach(f=>f())}
 return {ctx,cover,frame,title,status,advance,paint,get focus(){return focus}};
}
test('ongoing handoff opaque until verified readiness and two frames have painted',()=>{
 const h=harness(),t=h.ctx.test.showOnlineHandoff('LOADING METRO GRAND PRIX');assert.equal(h.cover.hidden,false);assert.ok(h.frame.inert);assert.equal(h.title.textContent,'LOADING METRO GRAND PRIX');
 h.advance(10000);assert.match(h.status.textContent,/Still loading/);assert.ok(!h.cover.hidden);
 assert.equal(h.ctx.test.completeOnlineHandoff(t),true);h.advance(0);assert.ok(!h.cover.hidden);h.paint();assert.ok(!h.cover.hidden);h.paint();assert.equal(h.cover.hidden,true);assert.equal(h.frame.inert,false);assert.equal(h.focus,1);
});
test('a second handoff never reveals the old document from a stale completion',()=>{
 const h=harness(),first=h.ctx.test.showOnlineHandoff();h.ctx.test.completeOnlineHandoff(first);h.advance(250);h.paint();
 const second=h.ctx.test.showOnlineHandoff('ENTERING CAR FOOTBALL');assert.notEqual(first,second);h.paint();assert.equal(h.cover.hidden,false);assert.equal(h.ctx.test.completeOnlineHandoff(first),false);
 h.advance(250);h.ctx.test.completeOnlineHandoff(second);h.advance(0);h.paint();h.paint();assert.equal(h.cover.hidden,true);
});
test('circuit-to-circuit, special events and same-track returns preserve room flow',()=>{
 assert.match(main,/pending\?\.data&&\['rematch','host','join'\]\.includes\(pending.action\)/);
 assert.match(main,/html\.motorway-lobby-restoring #menu\{visibility:hidden!important/);
 assert.match(garage,/shared\.suspend\('LOADING '\+trackName\(r.track\)\)/);
 assert.match(garage,/reloadForLAN\('rematch',\{track:r.track,laps:r.laps,code:r.code,you:r.you\}\)/);
 assert.match(garage,/if\(\(expected.code&&room.code!==expected.code\)\|\|\(expected.you&&room.you!==expected.you\)\)/);
 assert.match(garage,/finally\{if\(!state.switching\)shared.completeHandoff\?\.\(handoff\)\}/);
 assert.match(garage,/game.home\(true\);showLobby\(r\)/);assert.match(main,/\$\('menu'\).style.display=onlineLobby\?'none':'flex'/);
 assert.match(football,/if\(!transitioning\)pending.shared.completeHandoff\?\.\(handoff\)/);
 assert.match(motorway,/if\(!onlineLeaving\)onlineTransport.completeHandoff\?\.\(handoff\)/);
 assert.match(shell,/if\(handoffActive\)\{e.preventDefault\(\);return\}/);
});
