import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {driverInitials,standingsCarKey,createLiveStandings} from './live-standings.js';
test('compact initials and car key respect paint and livery',()=>{
 assert.equal(driverInitials('Steve Hancock'),'SH');assert.equal(driverInitials('RILEY · AI'),'RIL');assert.equal(driverInitials('Jo'),'JO');assert.equal(driverInitials(''),'RAC');
 assert.notEqual(standingsCarKey({car:'fiesta',color:'red'}),standingsCarKey({car:'fiesta',color:'blue'}));
 assert.notEqual(standingsCarKey({car:'fiesta',color:'blue',roofColor:'red'}),standingsCarKey({car:'fiesta',color:'blue',roofColor:'green'}));
});
test('persistent keyed rows move only by rank, render one car per frame, hide resets, reduced motion respected',()=>{
 let root,animations=0,carDraws=[],frames=[];
 function node(){
  const classes=new Set();const n={classList:{add:x=>classes.add(x),toggle:(x,b)=>b?classes.add(x):classes.delete(x)},dataset:{},children:[],hidden:false,textContent:'',title:'',attrs:{},
    setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]},append(row){row.parent=this;this.children.push(row)},insertBefore(row,target){row.remove();row.parent=this;let index=target?this.children.indexOf(target):this.children.length;this.children.splice(index<0?this.children.length:index,0,row)},replaceChildren(){for(const r of this.children)r.parent=null;this.children=[]},remove(){if(this.parent){this.parent.children.splice(this.parent.children.indexOf(this),1);this.parent=null}},
    getBoundingClientRect(){return {top:30*(this.parent?.children.indexOf(this)??0)}},getAnimations(){return []},animate(){animations++}
  };Object.defineProperty(n,'innerHTML',{set:()=>{n.children=[node(),node(),node(),node()]}});return n;
 }
 globalThis.document={createElement:()=>node()};root=node();root.hidden=true;
 globalThis.requestAnimationFrame=fn=>{frames.push(fn);return frames.length};globalThis.cancelAnimationFrame=()=>{};
 globalThis.matchMedia=()=>({matches:false});
 const board=createLiveStandings(root,{renderCar:(c,r)=>{carDraws.push(r.id);return true}});
 const a={id:'a',name:'Steve Hancock',car:'fiesta',color:'red',points:7},b={id:'b',name:'Riley',car:'mx5',color:'blue',points:4};
 board.update([a,b],{you:'a'});assert.equal(root.hidden,false);assert.equal(root.children[0].children[1].textContent,'SH');assert.equal(carDraws.length,0);
 frames.shift()();assert.deepEqual(carDraws,['a']);frames.shift()();assert.deepEqual(carDraws,['a','b']);
 const aRow=root.children[0];board.update([a,{...b,points:5}],{you:'a'});assert.equal(root.children[0],aRow);assert.equal(frames.length,0);
 board.update([{...b,points:10},a],{you:'a'});assert.equal(root.children[1],aRow);assert.equal(root.children[0].children[0].textContent,'1');assert.equal(animations,2);
 globalThis.matchMedia=()=>({matches:true});board.update([a,b],{you:'a'});assert.equal(animations,2);
 board.update([a],{you:'a'});assert.equal(root.hidden,true);assert.equal(root.children.length,0);
 delete globalThis.document;delete globalThis.requestAnimationFrame;delete globalThis.cancelAnimationFrame;delete globalThis.matchMedia;
});
test('motorway integration uses existing AI and online order, solo reset, and compact absolute overlay',()=>{
 const html=readFileSync(new URL('./motorway-mayhem.html',import.meta.url),'utf8'),css=readFileSync(new URL('./live-standings.css',import.meta.url),'utf8');
 assert.match(html,/function resetSimulation\(active\)\{[^\n]*impactUntil=0;raceStandings.hide\(\)/);
 assert.match(html,/const rows=botRows\(\).map/);
 assert.match(html,/raceStandings.update\(rows.map\(p=>\(\{\.\.\.p,points:distanceRace\?milesText\(p.id===r.you&&!onlineFinished\?distance:p.state\?\.distance\?\?0\):p.id===r.you\?shownScore\(\):p.state\?\.score\?\?0/);
 assert.ok(html.includes('drawLiveStandingsCar(canvas,{...racer,...car,car:car.id})'));assert.match(css,/position:absolute!important/);assert.match(css,/max-width:40vw/);
});
