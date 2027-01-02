import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {VEHICLE_ROSTER,MOTORWAY_VEHICLES} from './vehicle-roster.js';
import {FOOTBALL_CARS} from './online-relay/football-engine.js';
const raw=await readFile(new URL('./secret-vehicle.js',import.meta.url),'utf8');
const source=raw.replace("import {currentAccount} from './account-client.js?v=9';","const currentAccount=()=>null;");
const {orderedGarageVehicles,sortGarageTiles,canSelectVehicle,SECRET_VEHICLES}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const collator=new Intl.Collator('en',{sensitivity:'base',numeric:true});
const name=v=>v.id==='countach'?'Lamborghini Countach QV':v.name;
const expected=(roster,account)=>{let pass=v=>canSelectVehicle(v.id,account),sort=arr=>arr.sort((a,b)=>collator.compare(name(a),name(b))||collator.compare(a.id,b.id));return [...sort(roster.filter(pass)),...sort(roster.filter(v=>!pass(v)))].map(v=>v.id)};
test('alphabetical visible gallery orders by eligibility, then full displayed name; all raw rosters stay untouched',()=>{
 const lists=[VEHICLE_ROSTER,MOTORWAY_VEHICLES,VEHICLE_ROSTER.filter(v=>FOOTBALL_CARS.includes(v.id))],owner={unlocks:Object.values(SECRET_VEHICLES)},partial={unlocks:['football-wins-5','circuit-wins-10']};
 for(const roster of lists){
  const prior=roster.map(v=>v.id);
  for(const account of [null,{unlocks:[]},partial,owner]){
   const actual=orderedGarageVehicles(roster,account);assert.deepEqual(actual.map(v=>v.id),expected(roster,account));assert.deepEqual(roster.map(v=>v.id),prior);assert.notEqual(actual,roster);
   const available=actual.filter(v=>canSelectVehicle(v.id,account)),locked=actual.filter(v=>!canSelectVehicle(v.id,account));
   assert.deepEqual(actual,[...available,...locked]);if(roster===MOTORWAY_VEHICLES||roster===lists[2])assert.ok(!actual.some(v=>v.id==='original'));
  }
  const guest=orderedGarageVehicles(roster,null),unlocked=orderedGarageVehicles(roster,owner);for(const id of ['f40','aygo','impreza','modely','skyline'])if(prior.includes(id)){assert.ok(guest.indexOf(guest.find(v=>v.id===id))>=guest.length-5);assert.ok(unlocked.some(v=>v.id===id))}
 }
});
test('DOM reordering moves existing nodes on unlock/account switch, preserves canvas/selection/focus and does not move again on repaint',()=>{
 const roster=VEHICLE_ROSTER,nodes=roster.map(v=>({dataset:{vehicle:v.id},canvas:{},pressed:v.id==='fiesta',disabled:false,focus(){grid.ownerDocument.activeElement=this}}));
 const grid={children:[...nodes],scrollTop:125,scrollLeft:7,ownerDocument:{activeElement:nodes.find(n=>n.pressed)},insertBefore(node,ref){const i=this.children.indexOf(node);this.children.splice(i,1);const j=ref?this.children.indexOf(ref):this.children.length;this.children.splice(j,0,node);this.moves++},contains(node){return this.children.includes(node)},moves:0};
 const owner={unlocks:Object.values(SECRET_VEHICLES)},partial={unlocks:['football-wins-5']};
 const check=(account)=>{const moves=grid.moves;sortGarageTiles(grid,roster,account);assert.deepEqual(grid.children.map(n=>n.dataset.vehicle),expected(roster,account));assert.ok(grid.children.every(n=>nodes.includes(n)));assert.equal(grid.children.filter(n=>n.pressed).length,1);assert.equal(grid.ownerDocument.activeElement.dataset.vehicle,'fiesta');assert.equal(grid.scrollTop,125);assert.equal(grid.scrollLeft,7);assert.ok(grid.moves>=moves);const done=grid.moves;assert.equal(sortGarageTiles(grid,roster,account),false);assert.equal(grid.moves,done)};
 check(null);check(partial);check(owner);check(null);
});
test('all three actual garage sync functions use the order helper; source arrays are not sorted in place',async()=>{
 const [c,m,f]=await Promise.all(['index.html','motorway-mayhem.html','car-football.js'].map(p=>readFile(new URL('./'+p,import.meta.url),'utf8')));
 assert.match(c,/sortGarageTiles\(grid,VEHICLE_ROSTER\)/);assert.match(m,/sortGarageTiles\(\$\('garageGrid'\),MOTORWAY_VEHICLES\)/);assert.match(f,/sortGarageTiles\(\$\('garageGrid'\),roster\)/);
 for(const source of [c,m,f])assert.match(source,/hancock-account-changed/);
});
