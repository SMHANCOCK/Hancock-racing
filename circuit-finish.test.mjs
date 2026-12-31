import test from 'node:test';import assert from 'node:assert/strict';import {createFinishCelebration} from './circuit-finish.js';
import {Room} from './online-relay/room-state.js';
test('celebration remains active indefinitely, one deliberate advance, no runaway confetti',()=>{
 let time=0,completed=0,click,classes=new Set();const pieces=[];
 const doc={body:{classList:{add:v=>classes.add(v),remove:v=>classes.delete(v)}},createDocumentFragment:()=>({children:[],append(x){this.children.push(x)}}),createElement:()=>({style:{setProperty(){}}})};
 const confetti={replaceChildren(){pieces.length=0},append(f){pieces.push(...f.children)}};
 const button={disabled:false,addEventListener(_,f){click=f}};const position={textContent:''};
 const root={hidden:true,ownerDocument:doc,querySelector:s=>s==='button'?button:s==='.finish-confetti'?confetti:position};
 const c=createFinishCelebration(root,{now:()=>time,random:()=>.5});
 c.show({onContinue:()=>completed++,label:'1ST PLACE',pose:{t:0}});assert.equal(pieces.length,42);assert.ok(!root.hidden);click();assert.equal(completed,0);
 time=100000;c.tick(100);assert.ok(c.active);assert.ok(!button.disabled);assert.equal(pieces.length,42);assert.equal(position.textContent,'1ST PLACE');
 c.setLabel('2ND PLACE');click();click();assert.equal(completed,1);assert.ok(root.hidden);assert.equal(pieces.length,0);assert.ok(!classes.size);
 c.show({onContinue:()=>completed++});c.hide();assert.equal(completed,1);
});
function createRoom(track='sunset',newClients=true){
 let now=0;const room=new Room('ABCDEFGH',()=>now,{track,laps:1,mode:'online',maxPlayers:4});const keys=['a','b','c','d'];
 for(const k of keys)room.register(k,{name:k,car:'mini',color:'#ffffff',motorwayProtocol:2,circuitFinishView:newClients?1:0},k==='a');
 for(const k of keys)room.act(k,'ready',{ready:true,track,laps:1});
 room.act('a','start');now=room.startAt+10000;
 const finish=k=>room.act(k,'poll',{round:room.round,state:{x:1,y:0,z:1,yaw:0,roll:0,progress:1,bestLap:7000,finished:true}});
 return {room,keys,finish,advance:t=>now+=t};
}
test('four compatible circuit finishers can celebrate indefinitely, results frozen until every driver continues',()=>{
 const {room,keys,finish,advance}=createRoom();for(const k of keys)finish(k);
 assert.equal(room.returnAt,Number.MAX_SAFE_INTEGER);const frozen=room.snapshot('a').players.map(p=>p.finish);
 advance(180000);let r=room.act('a','poll',{round:room.round,resultsViewed:true,state:{x:999,y:0,z:999,yaw:0,roll:0,progress:30,finished:true}});
 assert.equal(r.phase,'race');assert.ok(r.manualCircuitResults);assert.deepEqual(r.players.map(p=>p.finish),frozen);assert.equal(r.players[0].resultsViewed,true);
 for(const k of keys.slice(0,3))room.act(k,'continue');assert.equal(room.phase,'race');room.act('d','continue');assert.equal(room.phase,'lobby');
});
test('legacy circuit deadline and motorway protocol unchanged',()=>{
 const {room,keys,finish,advance}=createRoom('sunset',false);for(const k of keys)finish(k);assert.ok(room.returnAt<Number.MAX_SAFE_INTEGER);advance(13000);room.act('a','poll');assert.equal(room.phase,'lobby');
 const other=createRoom('motorway').room;assert.equal(other.manualCircuitResults(),false);
});
