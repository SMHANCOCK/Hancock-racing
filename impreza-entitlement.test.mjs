import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const raw=await readFile(new URL('./secret-vehicle.js',import.meta.url),'utf8');
// The only dependency is account identity; isolate account state in unit tests.
const source=raw.replace("import {currentAccount} from './account-client.js?v=7';","const currentAccount=()=>null;");
const {canSelectVehicle,selectableVehicleId,revealVehicleTile,SECRET_VEHICLES,mysteryCondition,createFootballWinProgress}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const roster=['fiesta','aygo','impreza'],owner={unlocks:['circuit-wins-10']},aygoOwner={unlocks:['football-wins-5']};
test('Impreza is independently gated and existing Aygo award preserved',()=>{
 assert.equal(SECRET_VEHICLES.impreza,'circuit-wins-10');
 assert.equal(canSelectVehicle('impreza',null),false);
 assert.equal(canSelectVehicle('impreza',aygoOwner),false);
 assert.equal(canSelectVehicle('impreza',owner),true);
 assert.equal(canSelectVehicle('aygo',owner),false);
 assert.equal(canSelectVehicle('aygo',aygoOwner),true);
 assert.equal(selectableVehicleId('impreza',roster,'fiesta',null),'fiesta');
 assert.equal(selectableVehicleId('impreza',roster,'fiesta',owner),'impreza');
});
test('locked mystery tiles remain visible and disabled; actual names restore only on achievement',()=>{
 class El{
  constructor(tag,doc){Object.assign(this,{tag,ownerDocument:doc,children:[],dataset:{},attrs:{},style:{removeProperty(p){delete this[p]}},_text:''})}
  set textContent(t){this._text=t;this.children=[]}
  get textContent(){return this._text+this.children.map(x=>x.textContent).join('')}
  set title(v){this.attrs.title=v}get title(){return this.attrs.title}
  append(x){this.children.push(x)}
  insertBefore(x,y){this.children.splice(this.children.indexOf(y),0,x)}
  querySelector(sel){return this.children.find(x=>x.tag===sel||('.'+x.className)===sel)||null}
  getAttribute(k){return this.attrs[k]??null}setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}
 }
 const doc={createElement:t=>new El(t,doc),getElementById:()=>null,head:{append(){}}};
 for(const [id,award,name,art] of [['impreza','circuit-wins-10','Subaru Impreza','01'],['aygo','football-wins-5','Toyota Aygo','02'],['f40','circuit-gp-wins-10','Ferrari F40','03'],['skyline','motorway-overtakes-100','Nissan Skyline R34 GT-R','04'],['modely','circuit-launch-boosts-20','Tesla Model Y','05']]){
  const tile=new El('button',doc);tile.dataset.vehicle=id;
  const label=new El('span',doc);label.textContent=name;tile.append(label);
  assert.equal(revealVehicleTile(tile,false,null),false);
  assert.equal(tile.hidden,false);assert.equal(tile.disabled,true);assert.equal(tile.style.display,undefined);
  assert.match(label.textContent,/LOCKED.*Sign in/);assert.ok(!label.textContent.includes(name));assert.ok(!tile.getAttribute('aria-label').includes(name));
  const img=tile.querySelector('.mysteryCarArt');assert.equal(img.src,'./menu-assets/mystery-car-'+art+'.webp');
  assert.equal(revealVehicleTile(tile,false,{unlocks:[],onlineCircuitWins:4,onlineFootballWins:2,circuitGpWins:6,motorwayBestOvertakes:72,circuitLaunchBoosts:19}),false);
  assert.match(label.textContent,id==='impreza'?/4\/10 online circuit wins/:id==='f40'?/6\/10 circuit wins/:id==='skyline'?/72\/100 overtakes/:id==='modely'?/19\/20 successful start boosts/:/2\/5 online football wins/);
  assert.equal(revealVehicleTile(tile,false,{unlocks:[award]}),true);
  assert.equal(tile.hidden,false);assert.equal(tile.disabled,false);assert.equal(label.textContent,name);assert.equal(tile.dataset.mystery,undefined);
  assert.equal(revealVehicleTile(tile,true,{unlocks:[award]}),false);assert.equal(tile.hidden,true);
  assert.equal(revealVehicleTile(tile,false,null),false);assert.equal(tile.hidden,false);assert.equal(tile.disabled,true);
  assert.equal(tile.querySelector('.mysteryCarArt'),img);assert.ok(!label.textContent.includes(name));
 }
});

test('Aygo progress uses authoritative wins, not goals or circuit wins, and never unlocks the car by display alone',()=>{
 for(let wins=0;wins<=4;wins++){const a={unlocks:[],onlineFootballWins:wins,onlineCircuitWins:20};assert.equal(mysteryCondition('aygo',a),wins+'/5 online football wins');assert.equal(canSelectVehicle('aygo',a),false)}
 assert.equal(mysteryCondition('aygo',{unlocks:[],onlineFootballWins:8}),'5/5 online football wins');
 assert.equal(mysteryCondition('aygo',{unlocks:[]}), '—/5 online football wins');
 assert.equal(mysteryCondition('aygo',null),'5 online football wins');
});
test('private career fetch caches by account, deduplicates pending requests and cannot leak rival wins',async()=>{
 let a={id:'one'},calls=0,now=0,resolve;const cache=createFootballWinProgress({identity:()=>a,now:()=>now,load:()=>{calls++;return new Promise(r=>resolve=r)}});
 const one=cache.refresh(a);assert.equal(cache.refresh(a),one);await Promise.resolve();assert.equal(calls,1);resolve([{category:'football_online_goals',value:80},{category:'football_online_wins',value:3}]);await one;
 assert.equal(cache.value(a),3);assert.equal(cache.refresh(a),null);
 const old=a;a={id:'two'};assert.equal(cache.value(a),undefined);const two=cache.refresh(a);await Promise.resolve();resolve([]);await two;assert.equal(cache.value(a),0);assert.equal(cache.value(old),3);
 now=16000;const next=cache.refresh(a);await Promise.resolve();a={id:'three'};resolve([{category:'football_online_wins',value:5}]);await next;assert.equal(cache.value(a),undefined);assert.equal(cache.value({id:'two'}),0);
});

test('F40 uses combined authoritative circuit race progress and unlocks independently',()=>{
 const a={unlocks:[],onlineCircuitWins:6,circuitGpWins:9};assert.equal(mysteryCondition('f40',a),'9/10 circuit wins (online / GP)');assert.equal(canSelectVehicle('f40',a),false);
 assert.equal(canSelectVehicle('f40',{unlocks:['circuit-wins-10']}),false);
 assert.equal(canSelectVehicle('impreza',{unlocks:['circuit-gp-wins-10']}),false);
 assert.equal(canSelectVehicle('f40',{unlocks:['circuit-gp-wins-10']}),true);
});

test('Skyline progress is highest raw overtakes in one run; entitlement remains independent',()=>{
 const a={unlocks:[],motorwayBestOvertakes:99,onlineCircuitWins:25,circuitGpWins:25};assert.equal(mysteryCondition('skyline',a),'99/100 overtakes in one run');assert.equal(canSelectVehicle('skyline',a),false);assert.equal(canSelectVehicle('skyline',{unlocks:['circuit-gp-wins-10']}),false);assert.equal(canSelectVehicle('skyline',{unlocks:['motorway-overtakes-100']}),true);assert.equal(canSelectVehicle('f40',{unlocks:['motorway-overtakes-100']}),false);
});

test('Tesla shows successful circuit launch count, hidden for guests and independent of other awards',()=>{
 const id='circuit-launch-boosts-20',a={unlocks:[],circuitLaunchBoosts:19,onlineCircuitWins:25,motorwayBestOvertakes:100};
 assert.equal(mysteryCondition('modely',{unlocks:[],circuitLaunchBoosts:0}),'0/20 successful start boosts');
 assert.equal(mysteryCondition('modely',a),'19/20 successful start boosts');assert.equal(canSelectVehicle('modely',a),false);assert.equal(canSelectVehicle('modely',null),false);
 assert.equal(canSelectVehicle('modely',{unlocks:['motorway-overtakes-100']}),false);assert.equal(canSelectVehicle('modely',{unlocks:[id]}),true);
});
