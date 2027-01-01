import test from 'node:test';
import assert from 'node:assert/strict';
import {createPartyCache,disposePartyCar,watchPartyContext} from './party-render-cache.js';
test('four player cars reuse buffers throughout many alternating shots; LRU disposes only evictions',()=>{
 const disposed=[],c=createPartyCache(4,v=>disposed.push(v)),built=[];
 const build=key=>{const o={key};built.push(o);return o};
 for(let i=0;i<120;i++){const key='car'+(i%4);assert.equal(c.use(key,()=>build(key)),built[i%4])}
 assert.equal(built.length,4);assert.equal(c.size(),4);assert.deepEqual(disposed,[]);
 c.get('car0');c.use('extra',()=>build('extra'));assert.deepEqual(disposed,[built[1]]);assert.equal(c.size(),4);
 c.clear();assert.equal(c.size(),0);assert.equal(disposed.length,5);
});
test('disposed owned car geometry and material are released exactly once',()=>{
 const values=[];const mesh={removeFromParent:()=>values.push('removed'),traverse:f=>f({geometry:{dispose:()=>values.push('geometry')},material:{dispose:()=>values.push('material')}})};
 disposePartyCar(mesh);assert.deepEqual(values,['removed','geometry','material']);
});
test('WebGL loss is recoverable instead of letting default browser behavior destroy state',()=>{
 const listeners=new Map(),canvas={addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:(k)=>listeners.delete(k)},events=[];
 const off=watchPartyContext(canvas,{lost:()=>events.push('lost'),restored:()=>events.push('restored')});
 listeners.get('webglcontextlost')({preventDefault:()=>events.push('prevented')});
 listeners.get('webglcontextrestored')();
 assert.deepEqual(events,['prevented','lost','restored']);off();assert.equal(listeners.size,0);
});
