import {partyBotRoster} from './party-bots.js';
import {advanceBowlingBots} from '../bowling-ai.js';
import {BOMB_TAG_VERSION,createBombTag,advanceBombTag,bombInput,bombTagSnapshot,dropBombPlayer} from '../bomb-tag-engine.js';
import {BOWLING_DRIVE_VERSION,newLaunchCar as bowlingCar,applyLaunchBatch as applyBowlingBatch,launchIntent as bowlingImpact,drivePose as bowlingPose} from '../bowling-drive.js';
import {createBowlingMatch,takeBowlingRoll,dropBowler,bowlingTurn} from '../bowling-engine.js';
import {SHUFFLE_DRIVE_VERSION,newLaunchCar,applyLaunchBatch,launchIntent,drivePose} from '../shuffleboard-drive.js';
import {createShuffleMatch,advanceShuffle,takeShuffleShot,dropShufflePlayer,shuffleTurn,previewShuffleShot} from '../shuffleboard-engine.js';
import {isMotorwayTrack,raceMiles,raceTarget,MOTORWAY_MAX_SPEED} from '../motorway-distance-race.js';
import {freeVehicleSkinAllowed,isFreeVehicleSkin} from '../vehicle-exclusive-livery.js';
// Shared game room logic mirrored from Hancock Racing v19.027 (garage-transport.js).
import {MotorwayRoomContacts} from './motorway-room-contact.js';
import {CircuitRoomContacts} from './circuit-room-contact.js';
import {DunsfoldRoomCones} from './dunsfold-room-cones.js';
import {wirePose} from './wire-pose.js';
import {REWARD_SKINS} from './account-membership.js';
const roomSkin=(skin,car)=>(freeVehicleSkinAllowed(skin,car)||REWARD_SKINS.has(skin))&&(skin!=='mr-bean-mini'||car==='mini')?skin:'';
const roomPaint=value=>value==='metallic'||value==='gold'?value:'standard';
const CODE_CHARS='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export function normalizeOnlineCode(value){const code=String(value??'').toUpperCase().replace(/[\s-]/g,'');return /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(code)?code:null}
export function createOnlineCode(){return Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>CODE_CHARS[b%CODE_CHARS.length]).join('')}
const TRACKS=new Set(['sunset','london','cliff','topgear','heathfield','motorway','motorway-race','football','shuffleboard','bowling','bombtag']);
const validLaps=n=>Number.isInteger(n)&&n>=1&&n<=10;
function raceConfig(d={}){if(!TRACKS.has(d.track)||!validLaps(d.laps))throw Error('Choose a valid circuit and 1–10 laps.');const worldCupEntry=d.track==='football'&&d.worldCupEntry===true,maxPlayers=worldCupEntry?2:d.maxPlayers??4;if(!Number.isInteger(maxPlayers)||maxPlayers<2||maxPlayers>4)throw Error('Choose 2–4 racers.');return {track:d.track,laps:d.track==='motorway-race'?raceMiles(d.laps):d.track==='motorway'||d.track==='football'||d.track==='shuffleboard'||d.track==='bowling'||d.track==='bombtag'?1:d.laps,maxPlayers,worldCupEntry}}
const CARS=new Set(['original','mx5','mini','clio','zx','sport','mr2','estate','fiesta','focus','p406','synergy','galaxy','tiguan','midget','aygo','impreza','a1','f40','skyline','modely','mclarenf1','veyron','porsche911','countach','etype','db9','gt40','shelbygt500','enzo','chiron']);
function randomId(){return Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('')}
const liveryPaint=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value:'#ffffff';
function miniLivery(car,d={}){return car==='mini'?{roofColor:liveryPaint(d.roofColor),stripeColor:liveryPaint(d.stripeColor)}:{}}
function forceRoadCar(p){if(p.car==='original'){p.car='fiesta';p.color='#c9ad16';delete p.roofColor;delete p.stripeColor;}return p}
function profile(d){
 const name=String(d.name??'').trim().slice(0,24);if(!name)throw Error('Enter your racer name.');
 return {name,car:CARS.has(d.car)?d.car:'mx5',color:typeof d.color==='string'&&/^#[0-9a-f]{6}$/i.test(d.color)?d.color:'#dd2222',...miniLivery(d.car,d)};
}
// Shared player construction also makes integrated football joins safely
// returnable to a racing lobby without changing the player's identity.
export function createRacePlayer(d,slot,now,id=randomId()){
 return {...profile(d),accountId:typeof d.accountId==='string'?d.accountId:null,accountUsername:typeof d.accountUsername==='string'?d.accountUsername:null,skin:roomSkin(d.skin,d.car),paintFinish:roomPaint(d.paintFinish),bombTagVersion:d.bombTagVersion===BOMB_TAG_VERSION?BOMB_TAG_VERSION:0,bowlingVersion:d.bowlingVersion===BOWLING_DRIVE_VERSION?BOWLING_DRIVE_VERSION:0,shuffleboardVersion:d.shuffleboardVersion===SHUFFLE_DRIVE_VERSION?SHUFFLE_DRIVE_VERSION:0,motorwayRaceVersion:d.motorwayRaceVersion===1?1:0,motorwayProtocol:d.motorwayProtocol===2?2:1,motorwayBonusVersion:d.motorwayBonusVersion===1?1:0,motorwayDraftVersion:d.motorwayDraftVersion===2?2:1,motorwayContactVersion:[1,2].includes(d.motorwayContactVersion)?d.motorwayContactVersion:0,motorwayCatchupVersion:d.motorwayCatchupVersion===1?1:0,circuitContactVersion:d.circuitContactVersion===1?1:0,circuitAssistVersion:d.circuitAssistVersion===1?1:0,circuitFinishView:d.circuitFinishView===1?1:0,topgearCircuit:d.topgearCircuit===1?1:0,heathfieldCircuit:[2,3,4].includes(d.heathfieldCircuit)?d.heathfieldCircuit:0,dunsfoldConeVersion:d.dunsfoldConeVersion===1?1:0,heathfieldConeVersion:d.heathfieldConeVersion===1?1:0,coneAck:0,resultsViewed:false,contactPose:null,rosterVersion:[7,8,9,10,11,12,13].includes(d.rosterVersion)?d.rosterVersion:0,footballHandoff:d.footballHandoff===1?1:0,footballTeamColourVersion:[1,2,3].includes(d.footballTeamColourVersion)?d.footballTeamColourVersion:0,tournamentProtocol:d.tournamentProtocol===1?1:0,eventCupVersion:d.eventCupVersion===1?1:0,id,slot,ready:false,state:null,finish:null,finishPlace:null,bestLap:null,continued:false,disconnected:false,seen:now};
}
export class Room {
 constructor(code,clock=Date.now,config={track:'sunset',laps:3}){Object.assign(this,raceConfig(config));this.code=code;this.mode=config.mode==='online'?'online':'lan';if(this.track==='football'&&this.mode!=='online')throw Error('Car Football is available in online multiplayer.');this.raceReturnConfig=this.track==='football'?{track:'sunset',laps:3,maxPlayers:this.maxPlayers}:null;this.clock=clock;this.phase='lobby';this.startAt=0;this.returnAt=0;this.finishCount=0;this.round=0;this.seed=0;this.players=new Map();this.partyBots=[];this.host=null;this.motorwayContactState=new MotorwayRoomContacts();this.circuitContactState=new CircuitRoomContacts();this.dunsfoldCones=new DunsfoldRoomCones()}
 // Rebuild a fresh lobby using the original keys, IDs, paint and loadouts.
 // Preserve a prior slot where possible, and compact gaps if required.
 restorePlayers(entries,host,round){
  if(this.phase!=='lobby'||this.players.size)throw Error('Invalid racing lobby restore.');
  this.host=host;this.round=round;
  const used=new Set();for(const [key,source] of entries){
   const slot=Number.isInteger(source.slot)&&source.slot>=0&&source.slot<this.maxPlayers&&!used.has(source.slot)?source.slot:Array.from({length:this.maxPlayers},(_,i)=>i).find(i=>!used.has(i));
   if(slot===undefined)throw Error('Cannot restore room: too many players.');
   const racer=createRacePlayer(source,slot,this.clock(),source.id);if(isMotorwayTrack(this.track)||this.track==='shuffleboard'||this.track==='bowling'||this.track==='bombtag')forceRoadCar(racer);used.add(slot);this.players.set(key,racer);
  }
  if(!this.players.has(host))throw Error('Cannot restore room without its host.');
  return this;
 }
 register(key,d,host=false){
  if(this.phase!=='lobby'&&this.phase!=='shuffle-lobby')throw Error('Race already underway.');if(this.players.size>=this.maxPlayers)throw Error('Match full ('+this.maxPlayers+' players).');
  if(this.players.has(key))throw Error('Already joined.');
  if(this.track==='bombtag'&&d.bombTagVersion!==BOMB_TAG_VERSION)throw Error('Open the latest game to join Bomb Tag.');
  if(this.track==='bowling'&&d.bowlingVersion!==BOWLING_DRIVE_VERSION)throw Error('Open the latest game to join Car Bowling.');
  if(this.track==='shuffleboard'&&d.shuffleboardVersion!==SHUFFLE_DRIVE_VERSION)throw Error('Open the latest game to join Car Shuffleboard.');
  if(this.track==='motorway-race'&&d.motorwayRaceVersion!==1)throw Error('Open the latest game to join Motorway Race.');
  if(this.worldCupEntry&&d.footballTeamColourVersion!==3)throw Error('Open the latest game to join World Cup.');
  const used=new Set([...this.players.values()].map(p=>p.slot)),slot=Array.from({length:this.maxPlayers},(_,i)=>i).find(s=>!used.has(s));
  const p=createRacePlayer(d,slot,this.clock());if(isMotorwayTrack(this.track)||this.track==='shuffleboard'||this.track==='bowling'||this.track==='bombtag')forceRoadCar(p);this.players.set(key,p);if(host)this.host=key;
  if(this.phase==='shuffle-lobby'){p.shuffleTeam=this.shuffleMembers('red').length<=this.shuffleMembers('blue').length?'red':'blue';this.resetShuffleReady()}
  return this.snapshot(key);
 }
 snapshot(key,coneReplay=false){
  if(!this.players.has(key))throw Error('Session ended. Please rejoin.');
  return {code:this.code,...(['bombtag','bowling'].includes(this.track)?{partyBots:this.phase==='lobby'?partyBotRoster(this.track,[...this.players.values()]):this.partyBots}:{}),...(this.track==='bombtag'&&this.bombMatch?{bombtag:bombTagSnapshot(this.bombMatch)}:{}),...(this.track==='bowling'&&this.bowlingMatch?{bowling:this.bowlingMatch}:{}),...(this.track==='shuffleboard'&&this.shuffleMatch?{shuffleboard:{...this.shuffleMatch,turn:shuffleTurn(this.shuffleMatch)}}:{}),mode:this.mode,phase:this.phase,startAt:this.startAt,returnAt:this.returnAt,round:this.round,seed:this.seed,sharedMotorway:true,footballHandoff:1,motorwayBonus:this.motorwayBonus(),motorwayDraftVersion:this.motorwayDraftVersion(),motorwayContacts:this.motorwayContacts(),motorwayCatchup:this.motorwayCatchup(),manualCircuitResults:this.manualCircuitResults(),circuitContacts:this.circuitContacts(),circuitAssists:this.circuitAssists(),...(this.coneSync()?this.dunsfoldCones.snapshot(coneReplay?0:this.players.get(key).coneAck):{}),circuitContactEvents:this.circuitContacts()?(this.players.size>=3?this.circuitContactState.forPlayer(this.clock(),this.players.get(key).id,this.players.get(key).state?.circuitContactAck??0):this.circuitContactState.read(this.clock())):[],motorwayContactEvents:this.motorwayContacts()?(this.players.size>=3&&[...this.players.values()].every(p=>p.motorwayContactVersion===2)?this.motorwayContactState.forObservers(this.clock(),this.players.values()):this.motorwayContactState.read(this.clock())):[],motorwayLeader:this.motorwayBonus()?this.motorwayLeader(this.clock()-this.startAt,this.clock()):null,players:[...this.players].map(([k,p])=>({id:p.id,name:p.name,car:p.car,color:p.color,...miniLivery(p.car,p),skin:p.skin||'',paintFinish:p.paintFinish||'standard',registered:!!p.accountId,slot:p.slot,...(this.track==='shuffleboard'?{shuffleTeam:p.shuffleTeam||null}:{}),motorwayProtocol:p.motorwayProtocol,motorwayBonusVersion:p.motorwayBonusVersion,motorwayDraftVersion:p.motorwayDraftVersion??1,motorwayContactVersion:p.motorwayContactVersion??0,motorwayCatchupVersion:p.motorwayCatchupVersion??0,circuitContactVersion:p.circuitContactVersion??0,rosterVersion:p.rosterVersion,footballHandoff:p.footballHandoff??0,footballTeamColourVersion:p.footballTeamColourVersion??0,tournamentProtocol:p.tournamentProtocol??0,ready:p.ready,state:wirePose(p.state),finish:p.finish,finishPlace:p.finishPlace,bestLap:p.bestLap,continued:p.continued,resultsViewed:p.resultsViewed===true,disconnected:p.disconnected,host:k===this.host})),you:this.players.get(key).id,host:key===this.host,serverTime:this.clock(),track:this.track,laps:this.laps,maxPlayers:this.maxPlayers,...(this.worldCupEntry?{worldCupEntry:true}:{})};
 }
 manualCircuitResults(){return ['sunset','london','cliff','topgear','heathfield'].includes(this.track)&&this.mode==='online'&&[...this.players.values()].every(p=>p.circuitFinishView===1)}
 coneSync(){return ['topgear','heathfield'].includes(this.track)&&this.mode==='online'&&this.players.size>=2&&[...this.players.values()].every(p=>this.track==='heathfield'?p.heathfieldConeVersion===1:p.dunsfoldConeVersion===1)}
 circuitAssists(){return ['sunset','london','cliff','topgear','heathfield'].includes(this.track)&&this.mode==='online'&&this.players.size>=2&&[...this.players.values()].every(p=>p.circuitAssistVersion===1)}
 circuitContacts(){return ['sunset','london','cliff','topgear','heathfield'].includes(this.track)&&this.mode==='online'&&this.players.size>=2&&[...this.players.values()].every(p=>p.circuitContactVersion===1)}
 motorwayContacts(){return isMotorwayTrack(this.track)&&this.mode==='online'&&this.players.size>=2&&[...this.players.values()].every(p=>p.motorwayContactVersion>=1)}
 motorwayCatchup(){return (this.motorwayBonus()||this.track==='motorway-race')&&[...this.players.values()].every(p=>p.motorwayCatchupVersion===1)}
 motorwayDraftVersion(){return (this.motorwayBonus()||this.track==='motorway-race')&&[...this.players.values()].every(p=>p.motorwayDraftVersion===2)?2:1}
 motorwayBonus(){return this.track==='motorway'&&this.mode==='online'&&this.players.size>=2&&[...this.players.values()].every(p=>p.motorwayBonusVersion===1)}
 // Compare active racers at a common race time, not at different packet arrival
 // times. No bonus on a tie, stale/missing pose, or after the last rival is out.
 motorwayLeader(elapsed,t){
  if(this.phase!=='race'||t<this.startAt)return null;
  const active=[...this.players.values()].filter(p=>p.finish===null&&!p.disconnected);
  if(active.length<2||active.some(p=>!p.state||t-p.state.sampleAt>1250||Math.abs(elapsed-p.state.elapsed)>1250))return null;
  const ranked=active.map(p=>({id:p.id,s:p.state.distance+p.state.speed*Math.max(-.48,Math.min(.48,(elapsed-p.state.elapsed)/1000))})).sort((a,b)=>b.s-a.s);
  return ranked[0].s-ranked[1].s>.5?ranked[0].id:null;
 }
 shuffleMembers(team){return [...this.players.values()].filter(p=>!p.disconnected&&p.shuffleTeam===team)}
 resetShuffleReady(){for(const p of this.players.values())p.ready=false}
 openShuffleLobby(){
  this.phase='shuffle-lobby';
  const ordered=[...this.players.values()].sort((a,b)=>a.slot-b.slot);
  ordered.forEach((p,i)=>{p.shuffleTeam=i%2?'blue':'red';p.ready=false});
 }
 validShuffleTeams(){const red=this.shuffleMembers('red').length,blue=this.shuffleMembers('blue').length;return red>0&&red<=2&&blue>0&&blue<=2&&red+blue===this.players.size}
 startShuffle(t){
  if(this.mode!=='online'||[...this.players.values()].some(v=>v.shuffleboardVersion!==SHUFFLE_DRIVE_VERSION))throw Error('Everyone must update for Car Shuffleboard.');
  this.phase='race';this.startAt=t+1500+1000*(this.cupIntroSeconds||0);this.returnAt=0;this.round++;this.shuffleMatch=createShuffleMatch([...this.players.values()],this.startAt);for(const v of this.players.values()){v.state=null;v.finish=null;v.finishPlace=null;v.continued=false}
 }
 drop(key){const p=this.players.get(key);if(this.phase==='race'&&p){p.disconnected=true;if(this.track==='bombtag')dropBombPlayer(this.bombMatch,p.id,this.clock());if(this.track==='bowling')dropBowler(this.bowlingMatch,p.id,this.clock());if(this.track==='shuffleboard')dropShufflePlayer(this.shuffleMatch,p.id,this.clock());this.advance(this.clock())}else{this.players.delete(key);if(this.phase==='shuffle-lobby')this.resetShuffleReady()}}
 advance(t){
  if(this.phase!=='race')return;
  if(this.track==='bombtag'){
   advanceBombTag(this.bombMatch,t,this.partyBots.map(p=>p.id));
   if(this.bombMatch?.finished&&!this.returnAt)this.returnAt=t+60000;
   if(this.returnAt&&t>=this.returnAt){this.phase='lobby';this.startAt=0;this.returnAt=0;this.bombMatch=null;this.partyBots=[];for(const [k,p] of this.players){if(p.disconnected)this.players.delete(k);else{p.ready=false;p.continued=false;p.state=null;p.finish=null;p.finishPlace=null}}}
   return;
  }
  if(this.track==='bowling'){
   advanceBowlingBots(this.bowlingMatch,this.partyBots,t);
   if(this.bowlingMatch?.finished&&!this.returnAt)this.returnAt=t+60000;
   if(this.returnAt&&t>=this.returnAt){this.phase='lobby';this.startAt=0;this.returnAt=0;this.bowlingMatch=null;this.partyBots=[];for(const [k,p] of this.players){if(p.disconnected)this.players.delete(k);else{p.ready=false;p.continued=false;p.state=null;p.finish=null;p.finishPlace=null}}}
   return;
  }
  if(this.track==='shuffleboard'){
   advanceShuffle(this.shuffleMatch,t);
   if(this.shuffleMatch?.finished&&!this.returnAt)this.returnAt=t+60000;
   if(this.returnAt&&t>=this.returnAt){this.phase='lobby';this.startAt=0;this.returnAt=0;this.shuffleMatch=null;for(const [k,p] of this.players){if(p.disconnected)this.players.delete(k);else{p.ready=false;p.continued=false;p.state=null;p.finish=null;p.finishPlace=null;delete p.shuffleTeam}}}
   return;
  }
  if(!this.returnAt&&[...this.players.values()].every(p=>p.finish!==null||p.disconnected)){
   if(isMotorwayTrack(this.track)){
    const ranked=[...this.players.values()].sort((a,b)=>Number(a.finish===null)-Number(b.finish===null)||(this.track==='motorway-race'?((a.finish??Infinity)-(b.finish??Infinity)||(b.state?.distance??0)-(a.state?.distance??0)):((b.state?.score??0)-(a.state?.score??0)||(b.finish??0)-(a.finish??0)))||a.slot-b.slot);
    let rank=0;for(const p of ranked){p.finishPlace=p.finish!==null?++rank:null}
    this.returnAt=t+60000;
   }else this.returnAt=this.manualCircuitResults()?Number.MAX_SAFE_INTEGER:t+12000;
  }
  if(this.returnAt&&(t>=this.returnAt||this.manualCircuitResults()&&[...this.players.values()].every(p=>p.continued||p.disconnected))){this.phase='lobby';this.startAt=0;this.returnAt=0;this.motorwayContactState.reset();this.circuitContactState.reset();this.dunsfoldCones.reset();for(const [k,p] of this.players){if(p.disconnected)this.players.delete(k);else{p.ready=false;p.coneAck=0;p.state=null;p.contactPose=null;p.finish=null;p.finishPlace=null;p.bestLap=null;p.continued=false;p.resultsViewed=false}}}
 }
 act(key,action,d={}){
  const p=this.players.get(key);if(!p)throw Error('Session ended. Please rejoin.');
  const t=this.clock();p.seen=t;this.advance(t);
  if(this.phase==='shuffle-lobby'&&this.track==='shuffleboard'){
   if(action==='poll')return this.snapshot(key);
   if(action==='leave'){this.drop(key);return {ok:true}}
   if(action==='team'){
    if(!['red','blue'].includes(d.team))throw Error('Choose red or blue.');
    if(p.shuffleTeam!==d.team){p.shuffleTeam=d.team;this.resetShuffleReady()}
   }else if(action==='ready'){
    if(d.track!==undefined||d.laps!==undefined)throw Error('Choose your team and ready up again in Shuffleboard.');
    if(!['red','blue'].includes(p.shuffleTeam))throw Error('Choose a team first.');
    p.ready=d.ready===true;
   }else if(action==='start'){
    if(key!==this.host)throw Error('Only the host can start Shuffleboard.');
    if(this.players.size<2||![...this.players.values()].every(v=>v.ready))throw Error('Everyone must be ready.');
    if(!this.validShuffleTeams())throw Error('Each team must have one or two players.');
    this.startShuffle(t);
   }else if(action==='shuffle-return-lobby'){
    if(key!==this.host)throw Error('Only the host can return to the main lobby.');
    this.phase='lobby';for(const v of this.players.values()){v.ready=false;delete v.shuffleTeam}
   }else throw Error('Choose teams in the Shuffleboard lobby first.');
   return this.snapshot(key);
  }
  if(action==='ready'){if(this.phase!=='lobby')throw Error('Race already started.');if(d.ready===true&&(d.track!==this.track||d.laps!==this.laps))throw Error('Race settings changed. Wait for the new circuit to load.');p.ready=d.ready===true}
  else if(action==='loadout'){if(this.phase!=='lobby')throw Error('Cars are locked during the race.');if(!CARS.has(d.car)||typeof d.color!=='string'||!/^#[0-9a-f]{6}$/i.test(d.color))throw Error('Invalid vehicle or paint.');if((isMotorwayTrack(this.track)||this.track==='shuffleboard'||this.track==='bowling'||this.track==='bombtag')&&d.car==='original')throw Error('The original kart is for circuit races only. Choose a road car.');p.car=d.car;p.color=d.color;delete p.roofColor;delete p.stripeColor;Object.assign(p,miniLivery(d.car,d));p.skin=roomSkin(d.skin,d.car);p.paintFinish=roomPaint(d.paintFinish);p.ready=false}
  else if(action==='config'){if(key!==this.host||this.phase!=='lobby')throw Error('Only the host can change race settings in the lobby.');const next=raceConfig({...d,maxPlayers:d.maxPlayers??this.maxPlayers});if(next.track==='football'&&this.mode!=='online')throw Error('Car Football is available in online multiplayer.');if(next.track==='bombtag'&&(this.mode!=='online'||[...this.players.values()].some(p=>p.bombTagVersion!==BOMB_TAG_VERSION)))throw Error('Everyone must update for Bomb Tag.');if(next.track==='bowling'&&[...this.players.values()].some(p=>p.bowlingVersion!==BOWLING_DRIVE_VERSION))throw Error('Everyone must update for Car Bowling.');if(next.track==='shuffleboard'&&[...this.players.values()].some(p=>p.shuffleboardVersion!==SHUFFLE_DRIVE_VERSION))throw Error('Everyone must update for Car Shuffleboard.');if(next.track==='motorway-race'&&[...this.players.values()].some(p=>p.motorwayRaceVersion!==1))throw Error('Everyone must update for Motorway Race.');if(next.maxPlayers<this.players.size)throw Error(next.worldCupEntry?'World Cup supports up to two human teammates.':'Cannot set fewer slots than connected racers.');if(next.worldCupEntry&&[...this.players.values()].some(p=>p.footballTeamColourVersion<3))throw Error('Everyone needs the latest game to play World Cup.');if(next.track!==this.track||next.laps!==this.laps||next.maxPlayers!==this.maxPlayers||next.worldCupEntry!==this.worldCupEntry){
    if(next.track==='football'&&this.track!=='football')this.raceReturnConfig={track:this.track,laps:this.laps,maxPlayers:this.maxPlayers,...(this.worldCupEntry?{worldCupEntry:true}:{})};
    Object.assign(this,next);if([...this.players.values()].some(v=>v.slot>=this.maxPlayers))[...this.players.values()].sort((a,b)=>a.slot-b.slot).forEach((v,i)=>v.slot=i);for(const v of this.players.values()){v.ready=false;if(isMotorwayTrack(this.track)||this.track==='shuffleboard'||this.track==='bowling'||this.track==='bombtag')forceRoadCar(v)}}}
  else if(action==='start'){
   if(key!==this.host||this.phase!=='lobby')throw Error('Only the host can start a lobby.');
   if(this.players.size<2||![...this.players.values()].every(v=>v.ready))throw Error('At least two ready racers are required.');
   if([...this.players.values()].some(v=>!CARS.has(v.car)))throw Error('A retired vehicle is selected. Choose another car.');
   if(this.track==='bombtag'){
    if(this.mode!=='online'||[...this.players.values()].some(v=>v.bombTagVersion!==BOMB_TAG_VERSION))throw Error('Everyone must update for Bomb Tag.');
    this.phase='race';this.startAt=t+5000+1000*(this.cupIntroSeconds||0);this.returnAt=0;this.round++;this.partyBots=partyBotRoster(this.track,[...this.players.values()]);this.bombMatch=createBombTag([...this.players.values(),...this.partyBots].sort((a,b)=>a.slot-b.slot),this.startAt,crypto.getRandomValues(new Uint32Array(1))[0]);for(const v of this.players.values()){v.state=null;v.finish=null;v.finishPlace=null;v.continued=false}
    return this.snapshot(key);
   }
   if(this.track==='bowling'){
    if(this.mode!=='online'||[...this.players.values()].some(v=>v.bowlingVersion!==BOWLING_DRIVE_VERSION))throw Error('Everyone must update for Car Bowling.');
    this.phase='race';this.startAt=t+1500+1000*(this.cupIntroSeconds||0);this.returnAt=0;this.round++;this.partyBots=partyBotRoster(this.track,[...this.players.values()]);this.bowlingMatch=createBowlingMatch([...this.players.values(),...this.partyBots],this.startAt);for(const v of this.players.values()){v.state=null;v.finish=null;v.finishPlace=null;v.continued=false}
    return this.snapshot(key);
   }
   if(this.track==='shuffleboard'){
    if(this.mode!=='online'||[...this.players.values()].some(v=>v.shuffleboardVersion!==SHUFFLE_DRIVE_VERSION))throw Error('Everyone must update for Car Shuffleboard.');
    if(this.players.size>2)this.openShuffleLobby();
    else{for(const v of this.players.values())delete v.shuffleTeam;this.startShuffle(t)}
    return this.snapshot(key);
   }
   if(this.track==='football'){
    if(this.mode!=='online'||[...this.players.values()].some(v=>v.footballHandoff!==1))throw Error('Everyone must open the latest game link before starting Car Football.');
    if(this.worldCupEntry&&(this.players.size>2||[...this.players.values()].some(v=>v.footballTeamColourVersion<3)))throw Error('World Cup requires up to two updated human teammates.');
    // FamilyRoom owns the atomic transition into FootballRoom; no race
    // pose or countdown is created until the second lobby has finished.
    return this.snapshot(key);
   }
   if([...this.players.values()].some(v=>v.car==='skyline')&&[...this.players.values()].some(v=>(v.rosterVersion??0)<11))throw Error('Everyone must open the latest game link to race the Nissan Skyline.');
   if([...this.players.values()].some(v=>v.car==='f40')&&[...this.players.values()].some(v=>(v.rosterVersion??0)<10))throw Error('Everyone must open the latest game link to race the Ferrari F40.');
   if([...this.players.values()].some(v=>(['gt40','shelbygt500','enzo','chiron'].includes(v.car)||isFreeVehicleSkin(v.skin)))&&[...this.players.values()].some(v=>(v.rosterVersion??0)<13))throw Error('Everyone must open the latest game link to race the new classic and exotic models.');
   if([...this.players.values()].some(v=>['mclarenf1','veyron','porsche911','countach','etype','db9'].includes(v.car))&&[...this.players.values()].some(v=>(v.rosterVersion??0)<12))throw Error('Everyone must open the latest game link to race the new classic and exotic cars.');
   if([...this.players.values()].some(v=>v.car==='modely')&&[...this.players.values()].some(v=>(v.rosterVersion??0)<11))throw Error('Everyone must open the latest game link to race the Tesla Model Y.');
   if([...this.players.values()].some(v=>v.car==='a1')&&[...this.players.values()].some(v=>(v.rosterVersion??0)<9))throw Error('Everyone must open the latest game link to race the Audi A1.');
   if([...this.players.values()].some(v=>v.car==='midget')&&[...this.players.values()].some(v=>(v.rosterVersion??0)<8))throw Error('Everyone must open the latest game link to race the MG Midget.');
   if(isMotorwayTrack(this.track)&&[...this.players.values()].some(v=>v.car==='original'))throw Error('The original kart is for circuit races only. Choose a road car.');
   if(isMotorwayTrack(this.track)&&[...this.players.values()].some(v=>v.motorwayProtocol!==2))throw Error('All racers must open the latest game link before starting online Motorway Survival.');
   if(this.track==='motorway-race'&&[...this.players.values()].some(v=>v.motorwayRaceVersion!==1))throw Error('Everyone must update for Motorway Race.');
   if(this.track==='heathfield'&&(![3,4].includes([...this.players.values()][0].heathfieldCircuit)||[...this.players.values()].some(v=>v.heathfieldCircuit!==[...this.players.values()][0].heathfieldCircuit)))throw Error('Everyone must open the latest game link for Heathfield Street Circuit.');
   if(this.track==='topgear'&&[...this.players.values()].some(v=>v.topgearCircuit!==1))throw Error('All racers must open the latest game link before starting the Top Gear Test Track.');
   if([...this.players.values()].some(v=>v.car==='tiguan')&&[...this.players.values()].some(v=>v.rosterVersion<7))throw Error('Everyone must open the latest game link to race the Volkswagen Tiguan.');
   this.phase='race';this.startAt=t+(isMotorwayTrack(this.track)?12000:4500+1000*(this.cupIntroSeconds||0));this.returnAt=0;this.finishCount=0;this.round++;this.seed=crypto.getRandomValues(new Uint32Array(1))[0];this.motorwayContactState.reset();this.circuitContactState.reset();this.dunsfoldCones.reset();for(const v of this.players.values()){v.coneAck=0;v.state=null;v.contactPose=null;v.finish=null;v.finishPlace=null;v.bestLap=null;v.continued=false;v.resultsViewed=false}
  }else if(action==='reset'){
   if(key!==this.host||this.phase!=='race'||!this.returnAt)throw Error('Wait for all racers to finish.');this.advance(this.returnAt)
  }else if(action==='continue'){if(this.phase!=='race'||!this.returnAt)throw Error('Wait for all racers to finish.');p.continued=true;if([...this.players.values()].every(v=>v.continued||v.disconnected)){this.returnAt=t;this.advance(t)}}else if(action==='poll'){
   if(this.track==='bombtag'){
    if(this.phase==='race'&&d.bombInput!==undefined&&d.round===this.round&&!p.disconnected)bombInput(this.bombMatch,p.id,d.bombInput,t);
    return this.snapshot(key);
   }
   if(this.track==='bowling'){
    if(this.phase==='race'&&d.bowlingDrive!==undefined){
     const m=this.bowlingMatch,l=m.lanes[p.id],turn=bowlingTurn(m,p.id),packet=d.bowlingDrive;
     if(d.round!==this.round||p.disconnected||!packet||typeof packet!=='object')throw Error('Invalid bowling drive.');
     if(l&&packet.shot<=l.serial)return this.snapshot(key);
     if(!turn||turn.id!==p.id||packet.shot!==turn.shot||t<l.readyAt||l.next)throw Error('Wait for your bowling turn.');
     if(!l.drive||l.drive.shot!==turn.shot||l.drive.player!==p.id)l.drive={...bowlingCar(p.car,true),player:p.id,shot:turn.shot};
     applyBowlingBatch(l.drive,packet,Math.max(0,Math.floor((t-l.readyAt)*.06)+30));
     if(l.drive.hit){const impact=bowlingPose(l.drive),intent={shot:turn.shot,...bowlingImpact(l.drive)};takeBowlingRoll(m,p.id,intent,t);l.lastRoll.carImpact=impact;l.drive=null;this.advance(t)}
    }
    if(d.bowlingShot!==undefined)throw Error('Drive into the bowling ball.');
    return this.snapshot(key);
   }
   if(this.track==='shuffleboard'){
    if(this.phase==='race'&&d.shuffleDrive!==undefined){
     const m=this.shuffleMatch,turn=shuffleTurn(m),packet=d.shuffleDrive;
     if(d.round!==this.round||p.disconnected||!packet||typeof packet!=='object')throw Error('Invalid shuffleboard drive.');
     if(turn&&packet.shot<turn.shot)return this.snapshot(key); // retry after accepted collision
     if(!turn||turn.id!==p.id||packet.shot!==turn.shot||t<m.readyAt||m.shot>=8)throw Error('Wait for your turn.');
     if(!m.drive||m.drive.shot!==turn.shot||m.drive.player!==p.id)m.drive={...newLaunchCar(p.car,true),player:p.id,shot:turn.shot};
     applyLaunchBatch(m.drive,packet,Math.max(0,Math.floor((t-m.readyAt)*.06)+30));
     if(m.drive.hit){const impact=drivePose(m.drive),intent={shot:turn.shot,...launchIntent(m.drive)};takeShuffleShot(m,p.id,intent,t);m.lastShot.carImpact=impact;m.drive=null;this.advance(t)}
    }
    if(d.shuffleShot!==undefined||d.shufflePreview!==undefined)throw Error('Please update to drive into the puck.');
    return this.snapshot(key);
   }
   if(this.phase==='race'&&d.round===this.round&&this.coneSync()&&Number.isSafeInteger(d.coneAck)&&d.coneAck>=0&&d.coneAck<=this.dunsfoldCones.events.length)p.coneAck=Math.max(p.coneAck,d.coneAck);
   if(this.phase==='race'&&d.round===this.round&&p.finish!==null&&d.resultsViewed===true)p.resultsViewed=true;
   if(this.phase==='race'&&d.round===this.round&&t>=this.startAt&&p.finish===null&&d.state&&typeof d.state==='object'){
    const s=d.state;
    if(isMotorwayTrack(this.track)){
     if(!Number.isSafeInteger(s.score)||s.score<0||s.score>100000||!Number.isFinite(s.elapsed)||s.elapsed<0||s.elapsed>t-this.startAt+3000)throw Error('Invalid survival state.');
     const elapsed=Math.max(p.state?.elapsed??0,Math.round(s.elapsed)),bonus=this.motorwayBonus();
     const old=p.state,passedCars=Math.max(old?.passedCars??old?.score??0,s.score);
     const pose={};
     for(const [k,lo,hi] of [['distance',0,600000],['offset',-300,300],['speed',0,MOTORWAY_MAX_SPEED],['steer',-12,12]]){
      if(!Number.isFinite(s[k])||s[k]<lo||s[k]>hi)throw Error('Invalid motorway position.');
      pose[k]=s[k];
     }
     if(p.motorwayContactVersion>=1){
      if(s.bump!==undefined&&(!Number.isFinite(s.bump)||s.bump<-6||s.bump>6))throw Error('Invalid motorway contact bump.');
      if(s.braking!==undefined&&typeof s.braking!=='boolean')throw Error('Invalid motorway braking state.');
      pose.bump=s.bump??0;pose.braking=s.braking===true;
      if(p.motorwayContactVersion===2&&Number.isSafeInteger(s.contactAck)&&s.contactAck>=0&&s.contactAck<=this.motorwayContactState.sequence)pose.contactAck=Math.max(old?.contactAck??0,s.contactAck);
     }
     // WebSocket packets are ordered but retain the most recent pose even if
     // a clock adjustment makes a later packet's elapsed timestamp older.
     if(p.state&&s.elapsed<p.state.elapsed&&!s.finished)for(const k of Object.keys(pose))pose[k]=p.state[k];
     // Clients continue sending the raw integer count. Only the relay awards
     // weighted points once per new pass, including the final crash packet.
     const delta=passedCars-(old?.passedCars??old?.score??0);
     p.state={score:old?.score??0,passedCars,elapsed,...pose,sampleAt:t};
     const multiplier=bonus&&this.motorwayLeader(elapsed,t)===p.id?1.5:1;
     p.state.score+=delta*multiplier;
     if(this.track==='motorway-race'){
      const prior=old?.distance??0,priorElapsed=old?.elapsed??0,dt=Math.max(0,elapsed-priorElapsed);
      // Ignore regenerative/out-of-order state and impossible distance jumps.
      // State poses remain client-simulated, but a finish flag alone cannot win.
      p.state.distance=Math.max(prior,Math.min(pose.distance,prior+MOTORWAY_MAX_SPEED*dt/1000+0.25,MOTORWAY_MAX_SPEED*elapsed/1000+1,raceTarget(this.laps)));
      if(p.state.distance>=raceTarget(this.laps)){
       const fraction=Math.max(0,Math.min(1,(raceTarget(this.laps)-prior)/Math.max(.001,pose.distance-prior)));
       p.finish=Math.round(priorElapsed+dt*fraction);p.contactPose=null;p.bestLap=null;this.advance(t);
      }
     }else if(s.finished===true){p.finish=elapsed;p.contactPose=null;p.bestLap=null;this.advance(t)}
     if(p.finish===null&&this.motorwayContacts()&&(!p.contactPose||elapsed>p.contactPose.elapsed)&&(!old||elapsed>old.elapsed)){
      p.contactPose={elapsed,distance:pose.distance,offset:pose.offset,speed:pose.speed,steer:pose.steer,bump:pose.bump??0,contactAck:pose.contactAck,sampleAt:t};
      this.motorwayContactState.detect([...this.players.values()],t,t-this.startAt,this.round);
     }
    }else{
    const out={};for(const [k,lo,hi] of [['x',-1000,1000],['y',-100,100],['z',-1000,1000],['yaw',-100000,100000],['roll',-2,2],['progress',0,this.laps+.999]]){
     const v=s[k];if(!Number.isFinite(v)||v<lo||v>hi)throw Error('Invalid race state.');out[k]=v;
    }
    if(p.circuitContactVersion===1&&Number.isFinite(s.vx)&&Number.isFinite(s.vz)&&Math.hypot(s.vx,s.vz)<=85){
      out.vx=s.vx;out.vz=s.vz;
      out.circuitAt=Number.isFinite(s.circuitElapsed)&&s.circuitElapsed>=0&&Math.abs(t-this.startAt-s.circuitElapsed)<=600?Math.min(t+120,this.startAt+s.circuitElapsed):t;
      if(p.state?.circuitAt>out.circuitAt){delete out.vx;delete out.vz;delete out.circuitAt;}
      const ack=Number.isSafeInteger(s.circuitContactAck)&&s.circuitContactAck>=0&&s.circuitContactAck<=this.circuitContactState.sequence?s.circuitContactAck:0;
      out.circuitContactAck=Math.max(p.state?.circuitContactAck??0,ack);
    }
    if(this.coneSync()&&!p.disconnected)this.dunsfoldCones.receive(d.coneHits,out,p.state,t,this.startAt,this.track);
    out.boost=s.boost===true;out.drifting=s.drifting===true;out.braking=s.braking===true;out.sampleAt=t;p.state=out;
    if(Number.isFinite(s.bestLap)&&s.bestLap>=1000&&s.bestLap<=t-this.startAt+1000)p.bestLap=Math.min(p.bestLap??Infinity,Math.round(s.bestLap));
    if(s.finished===true&&out.progress>=this.laps){p.finish=t-this.startAt;p.finishPlace=++this.finishCount;this.advance(t)}
    else if(this.circuitContacts())this.circuitContactState.detect([...this.players.values()],t,this.round,this.track==='heathfield');
    }
   }
  }else if(action==='leave'){this.drop(key);return {ok:true}}
  else throw Error('Unknown action.');
  return this.snapshot(key,action==='poll'&&d.coneReplay===1);
 }
}
