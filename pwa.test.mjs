import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const origin='https://smhancock.github.io/Hancock-racing/';
test('install identity, launch URL and icons are permanent and separate from release versions',()=>{
 const m=JSON.parse(read('./hancock.webmanifest'));
 assert.equal(new URL(m.id,origin).href,origin);
 assert.equal(new URL(m.start_url,origin).href,origin+'play.html');
 assert.equal(new URL(m.scope,origin).href,origin);
 assert.equal(m.display,'standalone');assert.equal(m.orientation,'any');assert.equal(m.prefer_related_applications,false);
 for(const i of m.icons){
  const bytes=readFileSync(new URL(i.src,import.meta.url)),n=Number(i.sizes.split('x')[0]);
  assert.equal(bytes.readUInt32BE(16),n);assert.equal(bytes.readUInt32BE(20),n);
 }
 assert.ok(m.icons.some(i=>i.sizes==='192x192'&&i.purpose==='any'));
 assert.ok(m.icons.some(i=>i.sizes==='512x512'&&i.purpose==='any'));
 assert.ok(m.icons.some(i=>i.sizes==='512x512'&&i.purpose==='maskable'));
 for(const p of ['play.html','index.html','motorway-mayhem.html','car-football.html']){
  const html=read('./'+p);assert.match(html,/<link rel="manifest" href="hancock.webmanifest">/);assert.match(html,/<script defer src="pwa-register.js"><\/script>/);
 }
});
test('app registration is restricted to the secure top-level shell or game pages',async()=>{
 const code=read('./pwa-register.js'),calls=[];
 const window={isSecureContext:true};window.top=window;
 const navigator={serviceWorker:{register:async(...a)=>calls.push(a)}};
 const ctx={window,navigator,location:{href:origin+'play.html?v=19242'},URL,console};runInNewContext(code,ctx);
 assert.equal(calls.length,1);assert.equal(calls[0][0].href,origin+'pwa-sw.js');assert.equal(calls[0][1].scope,'./');
 window.top={};runInNewContext(code,ctx);assert.equal(calls.length,1);
});
test('service worker revalidates newest entry, never caches game/account content, and fails gracefully offline',async()=>{
 const handlers={},cacheAdds=[],deleted=[],fetches=[];let failed=false,status=200,claimed=false,skipped=false,wait;
 const fallback=new Response('Retry after reconnecting');
 const self={registration:{scope:origin},addEventListener:(k,f)=>handlers[k]=f,skipWaiting:async()=>{skipped=true},clients:{claim:async()=>{claimed=true}}};
 const caches={open:async()=>({add:async request=>cacheAdds.push(request.url)}),keys:async()=>['hrc-pwa-offline-old','other-app','hrc-pwa-offline-v1'],delete:async k=>deleted.push(k),match:async url=>url===origin+'pwa-offline.html'?fallback:undefined};
 const fetch=async (r,o)=>{fetches.push([r.url,o.cache]);if(failed)throw Error('offline');return new Response('network result',{status})};
 runInNewContext(read('./pwa-sw.js'),{self,caches,fetch,URL,Request,Response});
 handlers.install({waitUntil:p=>wait=p});await wait;assert.deepEqual(cacheAdds,[origin+'pwa-offline.html']);assert.ok(skipped);
 handlers.activate({waitUntil:p=>wait=p});await wait;assert.ok(claimed);assert.deepEqual(deleted,['hrc-pwa-offline-old']);
 function dispatch(url,method='GET',mode='navigate'){let promise;handlers.fetch({request:{url,method,mode},respondWith:p=>promise=p});return promise}
 let response=await dispatch(origin+'play.html');assert.equal(await response.text(),'network result');assert.deepEqual(fetches.at(-1),[origin+'play.html','no-cache']);
 for(const p of ['index.html?embedded=1&v=19242','motorway-mayhem.html?v=43-19242','car-football.html?v=163'])assert.ok(await dispatch(origin+p));
 assert.equal(dispatch(origin+'vehicle-roster.js','GET','cors'),undefined);assert.equal(dispatch(origin+'carvell-auto-repairs-v15%20(1).html'),undefined);assert.equal(dispatch('https://hancock-racing-relay.stevemhanco.workers.dev/v1/accounts/profile','POST','cors'),undefined);
 failed=true;response=await dispatch(origin+'play.html');assert.equal(response,fallback);failed=false;status=503;response=await dispatch(origin+'play.html');assert.equal(response,fallback);
});
