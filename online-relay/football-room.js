import {createMatch,makeTeams,matchSnapshot,stepMatch,setInput,neutral,STEP,DURATIONS,FOOTBALL_PROTOCOL,FOOTBALL_CARS,TEAM_COLOURS} from './football-engine.js';
const uid=()=>crypto.randomUUID();
const choose=arr=>arr.length?arr[crypto.getRandomValues(new Uint32Array(1))[0]%arr.length]:null;
const validTeam=t=>t==='red'||t==='blue';
function config(d={}){const teamSize=d.teamSize??2,duration=d.duration??180;if(![1,2].includes(teamSize)||!DURATIONS.includes(duration))throw Error('Choose a valid team size and match time.');return {teamSize,duration}}
export class FootballRoom {
 constructor(code,clock=Date.now,d={}){
  Object.assign(this,config(d));this.code=code;this.clock=clock;this.kind='football';this.host=null;this.players=new Map();this.phase='lobby';this.round=0;this.match=null;this.lastTick=0;this.acc=0;this.returnAt=0;
 }
 members(team){return [...this.players.values()].filter(p=>p.team===team&&!p.disconnected)}
 captains(random=false){
  for(const team of ['red','blue']){
   const members=this.members(team),old=members.find(p=>p.captain),captain=!random&&old||choose(members);
   for(const p of members)p.captain=p===captain;
  }
 }
 resetReady(){for(const p of this.players.values())p.ready=false}
 register(key,d,host=false){
  if(d.footballProtocol!==FOOTBALL_PROTOCOL)throw Error('Use the Car Football page to join this room.');
  if(this.phase!=='lobby')throw Error('Match already in progress.');
  if(this.players.has(key)||this.players.size>=2*this.teamSize)throw Error('Football room is full.');
  const name=String(d.name||'').trim().slice(0,24);if(!name)throw Error('Enter your racer name.');
  const team=this.members('red').length<=this.members('blue').length?'red':'blue';
  this.players.set(key,{id:uid(),name,car:FOOTBALL_CARS.includes(d.car)?d.car:'fiesta',team,ready:false,captain:false,disconnected:false,continued:false,lastInput:0});
  if(host)this.host=key;this.captains(true);this.resetReady();return this.snapshot(key);
 }
 snapshot(key,knownReplayTick=null){
  const me=this.players.get(key);if(!me)throw Error('Your football session ended.');
  return {footballProtocol:FOOTBALL_PROTOCOL,mode:'football',phase:this.phase,code:this.code,host:key===this.host,you:me.id,round:this.round,
   teamSize:this.teamSize,duration:this.duration,serverTime:this.clock(),returnAt:this.returnAt,
   players:[...this.players].map(([k,p])=>({id:p.id,name:p.name,car:p.car,team:p.team,color:TEAM_COLOURS[p.team],captain:p.captain,ready:p.ready,host:k===this.host,disconnected:p.disconnected})),
   match:this.match?matchSnapshot(this.match,knownReplayTick):null};
 }
 toLobby(){
  this.phase='lobby';this.match=null;this.returnAt=0;this.acc=0;
  for(const [k,p] of this.players){if(p.disconnected)this.players.delete(k);else{p.ready=false;p.continued=false}}
  this.captains(true);
 }
 advance(t){
  if(this.phase==='results'){if(t>=this.returnAt)this.toLobby();return}
  if(this.phase!=='match')return;
  // Monotonic fixed steps, bounded catchup in an inactive tab/network outage.
  const elapsed=Math.max(0,Math.min(.25,(t-this.lastTick)/1000));this.lastTick=Math.max(t,this.lastTick);this.acc+=elapsed;
  for(const p of this.players.values())if(!p.disconnected&&t-p.lastInput>500)setInput(this.match,p.id,neutral());
  let n=0;while(this.acc+1e-8>=STEP&&n++<16){stepMatch(this.match);this.acc-=STEP}
  if(this.match.phase==='finished'){this.phase='results';this.returnAt=t+14000;this.acc=0}
 }
 drop(key){
  const p=this.players.get(key);if(!p)return;
  if(this.phase==='lobby'){this.players.delete(key);this.captains(true);this.resetReady()}
  else {p.disconnected=true;p.continued=true;if(this.match){const c=this.match.cars.find(c=>c.id===p.id);if(c){c.bot=true;c.input=neutral();c.name=(p.name+' (AI)').slice(0,24)}}}
 }
 act(key,action,d={}){
  const p=this.players.get(key);if(!p||p.disconnected)throw Error('Your football session ended.');
  const now=this.clock();this.advance(now);
  if(action==='leave'){this.drop(key);return {ok:true}}
  if(action==='poll'){
   if(this.phase==='match'&&d.round===this.round){setInput(this.match,p.id,d.input);p.lastInput=now}
   return this.snapshot(key,d.replayTick);
  }
  if(action==='continue'){
   if(this.phase==='results'){p.continued=true;if([...this.players.values()].every(q=>q.continued||q.disconnected))this.toLobby()}
   return this.snapshot(key);
  }
  if(action==='reset'){
   if(key!==this.host||this.phase!=='results')throw Error('Match must finish first.');
   this.toLobby();return this.snapshot(key);
  }
  if(this.phase!=='lobby')throw Error('Settings are locked during a match.');
  if(action==='team'){
   if(!validTeam(d.team))throw Error('Choose red or blue.');
   if(p.team!==d.team){p.team=d.team;p.captain=false;this.captains(true);this.resetReady()}
  }else if(action==='ready'){
   p.ready=d.ready===true;
  }else if(action==='loadout'){
   if(!FOOTBALL_CARS.includes(d.car))throw Error('Choose a valid car.');
   p.car=d.car;p.ready=false;
  }else if(action==='config'){
   if(key!==this.host)throw Error('Only the host can change match settings.');
   const next=config({...d,teamSize:d.teamSize??this.teamSize,duration:d.duration??this.duration});
   if(this.players.size>next.teamSize*2)throw Error('Too many connected players for that match size.');
   if(next.teamSize!==this.teamSize||next.duration!==this.duration){Object.assign(this,next);this.resetReady()}
  }else if(action==='start'){
   if(key!==this.host)throw Error('Only the host can start the match.');
   if(this.players.size<2)throw Error('At least two human players are required for online matches.');
   if([...this.players.values()].some(q=>!q.ready))throw Error('All players need to ready up.');
   if(['red','blue'].some(t=>this.members(t).length<1||this.members(t).length>this.teamSize))throw Error('Move players so both teams have 1–'+this.teamSize+' humans.');
   this.captains(true);this.round++;this.match=createMatch(makeTeams([...this.players.values()],this.teamSize),{duration:this.duration,teamSize:this.teamSize});
   this.lastTick=now;this.acc=0;this.phase='match';this.returnAt=0;
   for(const q of this.players.values()){q.lastInput=now;q.continued=false}
  }else throw Error('Unknown football action.');
  return this.snapshot(key);
 }
}
