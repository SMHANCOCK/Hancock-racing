import test from 'node:test';
import assert from 'node:assert/strict';
import {installPartyFullscreen} from './party-fullscreen.js';
function fixture({mobile=true,portrait=false,reject=false,supported=true,standalone=false,setup=false}={}){
 const eventTarget=()=>{const handlers={};return {addEventListener(k,cb){(handlers[k]??=[]).push(cb)},fire(k){for(const cb of handlers[k]||[])cb()}}};
 const doc=eventTarget(),parentDoc=eventTarget(),notice={},button=eventTarget(),hint={},stats={calls:0,locks:0,changes:[]};
 const root={ownerDocument:parentDoc};parentDoc.documentElement=root;doc.documentElement={ownerDocument:doc,style:{setProperty(k,v){stats[k]=v}}};
 if(supported)root.requestFullscreen=async()=>{stats.calls++;if(reject)throw Error('Denied');parentDoc.fullscreenElement=root;parentDoc.fire('fullscreenchange')};
 const win={...eventTarget(),innerWidth:portrait?390:844,innerHeight:portrait?844:390,parent:{document:parentDoc},navigator:{maxTouchPoints:mobile?5:0,standalone},matchMedia:q=>({matches:q.includes('pointer')&&mobile}),screen:{orientation:{lock:async()=>{stats.locks++;if(portrait)throw Error('Unsupported')}}}};
 const api=installPartyFullscreen({win,doc,notice,button,hint,setupOpen:()=>setup,onChange:state=>stats.changes.push(state)});
 return {api,stats,win,notice,button,hint,parentDoc,doc,setup:v=>setup=v};
}
test('mobile fullscreen requires a pre-drive gesture and requests persistent parent exactly once',async()=>{
 const f=fixture({setup:true});assert.equal(f.api.blocked(),true);assert.equal(f.notice.hidden,true);assert.equal(f.stats.calls,0);
 f.setup(false);await f.api.request();assert.equal(f.stats.calls,1);assert.equal(f.stats.locks,1);assert.equal(f.notice.hidden,true);assert.equal(f.api.blocked(),false);
 f.api.sync();f.win.fire('resize');assert.equal(f.stats.calls,1);
 f.parentDoc.fullscreenElement=null;f.parentDoc.fire('fullscreenchange');assert.equal(f.notice.hidden,false);assert.equal(f.api.blocked(),true);
});
test('portrait rotation blocks driving even if browser supports fullscreen; unsupported iPhone falls back safely',async()=>{
 const f=fixture({portrait:true,supported:false});assert.equal(f.api.blocked(),true);assert.equal(f.notice.hidden,false);assert.equal(f.button.hidden,true);
 f.win.innerWidth=844;f.win.innerHeight=390;f.win.fire('resize');assert.equal(f.api.blocked(),false);
 const denied=fixture({reject:true});await denied.api.request();assert.equal(denied.api.blocked(),true);assert.equal(denied.notice.hidden,false);await denied.api.request();assert.equal(denied.api.blocked(),false);assert.equal(denied.notice.hidden,true);assert.equal(denied.stats.calls,2);
 const pwa=fixture({standalone:true});assert.equal(pwa.api.blocked(),true);assert.equal(pwa.stats.calls,0);await pwa.api.request();assert.equal(pwa.stats.calls,1);assert.equal(pwa.api.blocked(),false);
});
test('desktop is never forcibly fullscreened',async()=>{
 const f=fixture({mobile:false});await f.api.request();assert.equal(f.stats.calls,0);assert.equal(f.api.blocked(),false);
});

test('visual viewport changes keep buttons above system bars',()=>{
 const f=fixture();f.win.visualViewport={height:330};f.api.sync();assert.equal(f.stats['--party-height'],'330px');
 f.win.visualViewport.height=390;f.api.sync();assert.equal(f.stats['--party-height'],'390px');
});
