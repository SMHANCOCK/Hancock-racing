import {createMatch,makeTeams,matchSnapshot,stepMatch,setInput,neutral,STEP,DURATIONS,FOOTBALL_PROTOCOL,FOOTBALL_CARS,FOOTBALL_TEAM_PALETTE,teamColour,numberTeam} from './football-engine.js';
import {Room,createRacePlayer} from './room-state.js';
const uid=()=>crypto.randomUUID();
const choose=arr=>arr.length?arr[crypto.getRandomValues(new Uint32Array(1))[0]%arr.length]:null;
const validTeam=t=>t==='red'||t==='blue';
function config(d={}){const teamSize=d.teamSize??2,duration=d.duration??180;if(![1,2].includes(teamSize)||!DURATIONS.includes(duration))throw Error('Choose a valid team size and match time.');return {teamSize,duration}}
export class FootballRoom {
 constructor(code,clock=Date.now,d={}){
  Object.assign(this,config(d));this.code=code;this.clock=clock;this.kind='football';this.exhibitionCoop=true;this.host=null;this.players=new Map();this.phase='lobby';this.round=0;this.match=null;this.lastTick=0;this.acc=0;this.returnAt=0;this.integrated=d.integrated===true;this.racePlayers=new Map();this.raceReturnConfig=null;this.raceRound=0;this.raceContactSequence=0;this.teamColours={red:'red',blue:'blue'};
 }
 // The first, racing lobby is not a football match. Convert the seated
 // racers to a separate team-selection lobby with the very same player IDs
 // and WebSocket keys. Original loadouts remain untouched in racePlayers.
 static fromRacing(room,{cup=false}={}){
  const f=new FootballRoom(room.code,room.clock,{integrated:true,teamSize:room.maxPlayers>2?2:1,duration:180});
  // Only the relay decides whether this match belongs to a Cup.
  f.exhibitionCoop=!cup;
  f.raceReturnConfig=room.raceReturnConfig||{track:'sunset',laps:3,maxPlayers:room.maxPlayers};f.raceRound=room.round;f.raceContactSequence=room.motorwayContactState?.sequence??0;f.host=room.host;
  const ordered=[...room.players].filter(([,p])=>!p.disconnected).sort((a,b)=>a[1].slot-b[1].slot);
  for(const [i,[key,source]] of ordered.entries()){
   f.racePlayers.set(key,{...source});
   f.players.set(key,{id:source.id,name:source.name,rosterVersion:source.rosterVersion??0,footballTeamColourVersion:[1,2].includes(source.footballTeamColourVersion)?source.footballTeamColourVersion:0,accountId:source.accountId,accountUsername:source.accountUsername,skin:source.skin||'',car:FOOTBALL_CARS.includes(source.car)?source.car:'fiesta',team:i%2===0?'red':'blue',ready:false,captain:false,disconnected:false,continued:false,lastInput:0});
  }
  f.captains();return f;
 }
 // Return only active connections; earlier race settings and livery are
 // restored, but the roster is allowed to have grown during football.
 toRacing(key){
  if(!this.integrated||key!==this.host||this.phase!=='lobby')throw Error('Only the host can return from the football team lobby to the main lobby.');
  const entries=[...this.players].filter(([,p])=>!p.disconnected).map(([k,p])=>{
   const old=this.racePlayers.get(k);if(!old)throw Error('Cannot recover original racing profile.');
   return [k,{...old,id:p.id,name:p.name}];
  });
  const saved=this.raceReturnConfig||{track:'sunset',laps:3,maxPlayers:4};
  const racing=new Room(this.code,this.clock,{...saved,maxPlayers:Math.max(saved.maxPlayers,entries.length),mode:'online'}).restorePlayers(entries,this.host,this.raceRound);
  racing.motorwayContactState.sequence=this.raceContactSequence;return racing;
 }
 teamColourSelection(){return this.players.size>0&&[...this.players.values()].every(p=>p.footballTeamColourVersion>=1)}
 countryTeamKits(){return this.players.size>0&&[...this.players.values()].every(p=>p.footballTeamColourVersion>=2)}
 members(team){return [...this.players.values()].filter(p=>p.team===team&&!p.disconnected)}
 captains(random=false){
  for(const team of ['red','blue']){
   const members=this.members(team),old=members.find(p=>p.captain),captain=!random&&old||choose(members);
   for(const p of members)p.captain=p===captain;
  }
 }
 resetReady(){for(const p of this.players.values())p.ready=false}
 register(key,d,host=false){
  if(this.integrated?d.footballHandoff!==1||d.footballProtocol===FOOTBALL_PROTOCOL:d.footballProtocol!==FOOTBALL_PROTOCOL)throw Error(this.integrated?'Use the latest main Hancock Racing game to join this room.':'Use the Car Football page to join this room.');
  if(this.phase!=='lobby')throw Error('Match already in progress.');
  if(this.players.has(key)||this.players.size>=2*this.teamSize)throw Error('Football room is full.');
  const name=String(d.name||'').trim().slice(0,24);if(!name)throw Error('Enter your racer name.');
  const team=this.members('red').length<=this.members('blue').length?'red':'blue';
  let id=uid(),car=d.car;
  if(this.integrated){
   const used=new Set([...this.racePlayers.values()].map(p=>p.slot)),slot=Array.from({length:4},(_,i)=>i).find(i=>!used.has(i));
   if(slot===undefined)throw Error('Football room is full.');
   const source=createRacePlayer(d,slot,this.clock(),id);this.racePlayers.set(key,source);car=source.car;
  }
  this.players.set(key,{id,name,rosterVersion:[7,8,9].includes(d.rosterVersion)?d.rosterVersion:0,footballTeamColourVersion:[1,2].includes(d.footballTeamColourVersion)?d.footballTeamColourVersion:0,accountId:d.accountId||null,accountUsername:d.accountUsername||null,skin:d.car==='mini'&&d.skin==='mr-bean-mini'?'mr-bean-mini':['sunset-cup','football-10','football-red-kit','football-blue-kit','football-yellow-kit','football-england-kit','football-argentina-kit'].includes(d.skin)?d.skin:'',car:FOOTBALL_CARS.includes(car)?car:'fiesta',team,ready:false,captain:false,disconnected:false,continued:false,lastInput:0});
  if(!this.teamColourSelection()||!this.countryTeamKits()&&Object.values(this.teamColours).some(c=>['england','argentina'].includes(c)))this.teamColours={red:'red',blue:'blue'};
  if(host)this.host=key;this.captains();this.resetReady();return this.snapshot(key);
 }
 snapshot(key,knownReplayTick=null,compact=false){
  const me=this.players.get(key);if(!me)throw Error('Your football session ended.');
  const numbers=new Map(['red','blue'].flatMap(team=>[...numberTeam(this.members(team))]));
  return {teamColours:{...this.teamColours},teamColourSelection:this.teamColourSelection(),countryTeamKits:this.countryTeamKits(),footballProtocol:FOOTBALL_PROTOCOL,mode:'football',...(this.integrated?{integrated:true,track:'football'}:{}),phase:this.phase,code:this.code,host:key===this.host,you:me.id,round:this.round,
   exhibitionCoop:this.exhibitionCoop,teamSize:this.teamSize,duration:this.duration,serverTime:this.clock(),returnAt:this.returnAt,
   players:[...this.players].map(([k,p])=>({id:p.id,name:p.name,car:p.car,rosterVersion:p.rosterVersion??0,skin:p.skin||'',registered:!!p.accountId,team:p.team,color:teamColour(p.team,this.teamColours),number:this.match?.cars.find(c=>c.id===p.id)?.number??numbers.get(p.id)??null,captain:p.captain,ready:p.ready,host:k===this.host,disconnected:p.disconnected})),
   match:this.match?matchSnapshot(this.match,knownReplayTick,{compact}):null};
 }
 toLobby(){
  this.phase='lobby';this.match=null;this.returnAt=0;this.acc=0;
  for(const [k,p] of this.players){if(p.disconnected){this.players.delete(k);this.racePlayers.delete(k)}else{p.ready=false;p.continued=false}}
  this.captains();
 }
 advance(t){
  if(this.phase==='results'){if(this.returnAt&&t>=this.returnAt)this.toLobby();return}
  if(this.phase!=='match')return;
  // Monotonic fixed steps, bounded catchup in an inactive tab/network outage.
  const elapsed=Math.max(0,Math.min(.25,(t-this.lastTick)/1000));this.lastTick=Math.max(t,this.lastTick);this.acc+=elapsed;
  for(const p of this.players.values())if(!p.disconnected&&t-p.lastInput>500)setInput(this.match,p.id,neutral());
  let n=0;while(this.acc+1e-8>=STEP&&n++<16){stepMatch(this.match);this.acc-=STEP}
  if(this.match.phase==='finished'){this.phase='results';this.returnAt=t+(this.integrated?10000:14000);this.acc=0}
 }
 drop(key){
  const p=this.players.get(key);if(!p)return;
  if(this.phase==='lobby'){this.players.delete(key);this.racePlayers.delete(key);this.captains();this.resetReady()}
  else {p.disconnected=true;p.continued=true;if(this.match){const c=this.match.cars.find(c=>c.id===p.id);if(c){c.bot=true;c.input=neutral();c.name=(p.name+' (AI)').slice(0,24)}}}
 }
 act(key,action,d={}){
  const p=this.players.get(key);if(!p||p.disconnected)throw Error('Your football session ended.');
  const now=this.clock();this.advance(now);
  if(action==='leave'){this.drop(key);return {ok:true}}
  if(action==='poll'){
   if(this.phase==='match'&&d.round===this.round){setInput(this.match,p.id,d.input);p.lastInput=now}
   // A goal clip is large and the reliable socket can have several polls in
   // flight before the first clip is acknowledged. Send once per player,
   // with a bounded retry if a client has not yet cached it.
   let known=d.replayTick;
   const replay=this.match?.phase==='goal'&&this.match.replay;
   if(replay&&known!==replay.tick){
    if(p.replayRound===this.round&&p.replaySentTick===replay.tick&&now-p.replaySentAt<350)known=replay.tick;
    else {p.replayRound=this.round;p.replaySentTick=replay.tick;p.replaySentAt=now;}
   }
   return this.snapshot(key,known,d.compactFootball===1&&this.phase==='match');
  }
  if(action==='continue'){
   if(this.integrated)throw Error('Rematch is disabled. Everyone returns to team selection automatically.');
   if(this.phase==='results'){p.continued=true;if([...this.players.values()].every(q=>q.continued||q.disconnected))this.toLobby()}
   return this.snapshot(key);
  }
  if(action==='reset'){
   if(this.integrated)throw Error('Rematch is disabled. Everyone returns to team selection automatically.');
   if(key!==this.host||this.phase!=='results')throw Error('Match must finish first.');
   this.toLobby();return this.snapshot(key);
  }
  if(this.phase!=='lobby')throw Error('Settings are locked during a match.');
  if(action==='team'){
   if(!validTeam(d.team))throw Error('Choose red or blue.');
   if(p.team!==d.team){
    // Joining the other human in a two-player exhibition automatically
    // creates a 2v2 with two opponents; no change to Cup team selection.
    if(this.exhibitionCoop&&this.teamSize===1&&this.players.size===2&&this.members(d.team).length===1)this.teamSize=2;
    p.team=d.team;p.captain=false;this.captains();this.resetReady();
   }
  }else if(action==='team-colour'){
   if(!this.teamColourSelection())throw Error('Everyone needs the latest game to choose team colours.');
   if(!p.captain)throw Error('Only your team captain can change team colour.');
   if(typeof d.color!=='string'||!Object.hasOwn(FOOTBALL_TEAM_PALETTE,d.color))throw Error('Choose a valid team kit.');
   if(['england','argentina'].includes(d.color)&&!this.countryTeamKits())throw Error('Everyone needs the latest game to choose country kits.');
   const other=p.team==='red'?'blue':'red';
   if(d.color===this.teamColours[other])throw Error('The other team already uses that colour.');
   if(d.color!==this.teamColours[p.team]){this.teamColours[p.team]=d.color;this.resetReady()}
  }else if(action==='ready'){
   if(this.integrated&&d.ready===true&&d.track!==undefined)throw Error('Choose your team and ready up again in Car Football.');
   p.ready=d.ready===true;
  }else if(action==='loadout'){
   if(!FOOTBALL_CARS.includes(d.car))throw Error('Choose a valid car.');
   p.car=d.car;p.skin=d.car==='mini'&&d.skin==='mr-bean-mini'?'mr-bean-mini':['sunset-cup','football-10','football-red-kit','football-blue-kit','football-yellow-kit','football-england-kit','football-argentina-kit'].includes(d.skin)?d.skin:'';p.ready=false;
  }else if(action==='config'){
   if(key!==this.host)throw Error('Only the host can change match settings.');
   const next=config({...d,teamSize:d.teamSize??this.teamSize,duration:d.duration??this.duration});
   if(this.players.size>next.teamSize*2)throw Error('Too many connected players for that match size.');
   if(this.exhibitionCoop&&next.teamSize===1&&['red','blue'].some(t=>this.members(t).length>1))throw Error('Move one player to each team before selecting 1v1.');
   if(next.teamSize!==this.teamSize||next.duration!==this.duration){Object.assign(this,next);this.resetReady()}
  }else if(action==='start'){
   if(key!==this.host)throw Error('Only the host can start the match.');
   if(this.players.size<2)throw Error('At least two human players are required for online matches.');
   if([...this.players.values()].some(q=>q.car==='a1')&&[...this.players.values()].some(q=>(q.rosterVersion??0)<9))throw Error('Everyone must open the latest game link to use the Audi A1.');
   if([...this.players.values()].some(q=>!q.ready))throw Error('All players need to ready up.');
   if(['red','blue'].some(t=>this.members(t).length>this.teamSize||!this.exhibitionCoop&&this.members(t).length<1))throw Error(this.exhibitionCoop?'Move players so neither team has more than '+this.teamSize+' humans.':'Move players so both teams have 1–'+this.teamSize+' humans.');
   this.captains();this.round++;this.match=createMatch(makeTeams([...this.players.values()],this.teamSize,this.teamColours),{duration:this.duration,teamSize:this.teamSize,teamColours:this.teamColours});
   this.match.phaseTime+=this.cupIntroSeconds||0;
   this.lastTick=now;this.acc=0;this.phase='match';this.returnAt=0;
   for(const q of this.players.values()){q.lastInput=now;q.continued=false}
  }else throw Error('Unknown football action.');
  return this.snapshot(key);
 }
}
