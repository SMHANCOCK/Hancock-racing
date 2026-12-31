// Shared eight-team World Cup knockout, used by the offline client and
// authoritative online relay. Simulated AI-only fixtures are deterministic
// and never touch the user's competitive Cup, career points or live scores.
export const WORLD_CUP_COLOURS=Object.freeze({england:'#ffffff',argentina:'#69b9e9',brazil:'#f8d117',spain:'#c60b1e',italy:'#0066ad',france:'#123d80',japan:'#f8f8f4',germany:'#f4f1e8',portugal:'#a81925'});
export const WORLD_CUP_NATIONS=Object.freeze(Object.keys(WORLD_CUP_COLOURS));
export const WORLD_CUP_ROUNDS=Object.freeze(['Quarter-final','Semi-final','Final']);
export const isWorldCupNation=n=>WORLD_CUP_NATIONS.includes(n);
export const nationName=n=>isWorldCupNation(n)?n[0].toUpperCase()+n.slice(1):'';
const hash=x=>{let h=2166136261;for(const c of String(x)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
const fixture=(home,away)=>({home,away,score:null,winner:null});
export class WorldCupSeries{
 constructor(nation='england',seed=Date.now()){
  if(!isWorldCupNation(nation))throw Error('Choose a World Cup nation.');
  this.nation=nation;this.seed=String(seed);this.phase='ready';this.started=false;this.index=0;this.played=0;this.replay=false;this.champion=null;this.lastResult=null;
  const rivals=WORLD_CUP_NATIONS.filter(n=>n!==nation).sort((a,b)=>hash(this.seed+a)-hash(this.seed+b)).slice(0,7);
  const teams=[nation,...rivals];this.rounds=[Array.from({length:4},(_,i)=>fixture(teams[i*2],teams[i*2+1])),[],[]];
 }
 get opponent(){return this.rounds[this.index]?.find(f=>f.home===this.nation||f.away===this.nation)?.away??null}
 get complete(){return this.phase==='champion'||this.phase==='eliminated'}
 start(){if(this.phase!=='ready'||!this.opponent)throw Error('A World Cup match is not ready.');this.phase='playing';this.started=true;this.replay=false;return this.snapshot()}
 #simulate(f,r,i){
  const h=hash([this.seed,r,i,f.home,f.away].join('|'));let a=h%5,b=(h>>>9)%5;if(a===b){if((h>>>20)&1)a++;else b++}f.score=[a,b];f.winner=a>b?f.home:f.away;
 }
 #nextRound(r){
  const winners=this.rounds[r].map(f=>f.winner);if(winners.some(w=>!w))throw Error('Incomplete round.');
  if(r<2)this.rounds[r+1]=Array.from({length:winners.length/2},(_,i)=>fixture(winners[i*2],winners[i*2+1]));else this.champion=winners[0];
 }
 record(match){
  if(this.phase!=='playing'||!match||match.phase!=='finished')return false;
  const red=match.score?.red,blue=match.score?.blue;
  if(!Number.isInteger(red)||red<0||!Number.isInteger(blue)||blue<0||red>999||blue>999)throw Error('Invalid match result.');
  if(match.winner!==null&&match.winner!=='red'&&match.winner!=='blue')throw Error('Invalid winner.');
  this.lastResult={index:this.index,opponent:this.opponent,score:[red,blue],winner:match.winner};
  if(!match.winner){this.replay=true;this.phase='ready';return true} // replay decisive knockout match after a draw
  if((match.winner==='red')!==(red>blue)||red===blue)throw Error('Invalid knockout score.');
  this.played++;
  const current=this.rounds[this.index],ours=current.find(f=>f.home===this.nation);ours.score=[red,blue];ours.winner=match.winner==='red'?ours.home:ours.away;
  current.forEach((f,i)=>{if(!f.winner)this.#simulate(f,this.index,i)});
  this.#nextRound(this.index);
  if(match.winner==='red'){
   if(this.index===2){this.phase='champion';return true}
   this.index++;this.phase='ready';return true;
  }
  // The other nations play out the remaining bracket for a useful final
  // standings view even when the player's own run ends early.
  for(let r=this.index+1;r<3;r++){this.rounds[r].forEach((f,i)=>this.#simulate(f,r,i));this.#nextRound(r)}
  this.phase='eliminated';return true;
 }
 snapshot({compact=false}={}){
  return {nation:this.nation,index:this.index,round:WORLD_CUP_ROUNDS[this.index],opponent:this.opponent,phase:this.phase,started:this.started,played:this.played,replay:this.replay,complete:this.complete,champion:this.champion,...(!compact?{lastResult:this.lastResult&&{...this.lastResult,score:[...this.lastResult.score]},rounds:this.rounds.map(round=>round.map(f=>({...f,score:f.score&&[...f.score]})))}:{})};
 }
}
