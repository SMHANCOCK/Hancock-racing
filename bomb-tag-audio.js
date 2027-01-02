// Original procedural cues plus licensed recorded trolley and explosion effects.
// The shared visual fuse determines cue timing; see bomb-tag-sound-credits.md.
import {bombFusePulse,BOMB_PROPS} from './bomb-tag-engine.js?v=8';

const TAU=Math.PI*2,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function createBombCueTracker(){
 let deadline=null,lastBeat=-1,lastGhost=-1,lastExplosion=-1;const knocks=new Map();
 return {
  reset(){deadline=null;lastBeat=-1;lastGhost=-1;lastExplosion=-1;knocks.clear()},
  sample(match,t){
   const cues=[];
   if(!match)return cues;
   if(match.carrier&&!match.finished&&!match.nextAt&&t>=match.startAt&&t<match.deadline){
    if(deadline!==match.deadline){deadline=match.deadline;lastBeat=-1}
    const f=bombFusePulse(match,t),beat=Math.floor((f.phase+Math.PI)/TAU);
    // One cue at the bounce peak (never a burst of missed sounds after
    // dropped frames, a suspended tab, or an online clock correction).
    if(beat>lastBeat){lastBeat=beat;if(beat>0)cues.push({kind:'beep',urgency:f.urgency,carrier:match.carrier})}
   }
   for(const k of match.knocks||[]){
    if(!BOMB_PROPS.some(p=>p.id===k.id&&p.type==='trolley'))continue;
    const key=k.at+':'+k.hits;
    if(knocks.get(k.id)===key)continue;
    knocks.set(k.id,key);
    const age=t-k.at;
    if(age>=0&&age<550)cues.push({kind:'trolley',id:k.id,x:k.x,z:k.z,age:age/1000,hits:k.hits});
   }
   const e=match.event,age=e?t-e.at:Infinity;
   if(e?.kind==='out'&&e.serial!==lastExplosion&&age>=0&&age<650){lastExplosion=e.serial;cues.push({kind:'explosion',id:e.id,x:e.x,z:e.z,age:age/1000})}
   if(e?.kind==='out'&&e.serial!==lastGhost&&age>=160&&age<2000){lastGhost=e.serial;cues.push({kind:'ghost',id:e.id,age:age/1000})}
   return cues;
  }
 };
}
function envelope(ctx,target,when,attack,hold,decay,level){
 const g=ctx.createGain();g.gain.setValueAtTime(.0001,when);g.gain.linearRampToValueAtTime(level,when+attack);g.gain.setValueAtTime(level,when+hold);g.gain.exponentialRampToValueAtTime(.0001,when+decay);g.connect(target);return g;
}
function oscillator(ctx,g,{type='sine',hz,end=hz,t,duration}){
 const o=ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+duration*.82);o.connect(g);o.start(t);o.stop(t+duration);o.onended=()=>o.disconnect();
}
export function playTntBeep(ctx,urgency,volume=1){
 if(ctx?.state!=='running')return false;
 const u=clamp(urgency,0,1),level=clamp(volume,0,1),t=ctx.currentTime,duration=.095-u*.025,hz=680+u*600;
 if(level<.02)return false;
 const g=envelope(ctx,ctx.destination,t,.005,.028,duration,.065*level);
 oscillator(ctx,g,{type:'triangle',hz,end:hz*1.14,t,duration});
 const edge=envelope(ctx,ctx.destination,t,.003,.014,duration*.55,.016*level);
 oscillator(ctx,edge,{type:'square',hz:hz*1.72,end:hz*1.88,t,duration:duration*.59});
 setTimeout(()=>{g.disconnect();edge.disconnect()},160);return true;
}
// The audible downstroke follows the same phase as the visible wing pivots.
// A cached, original sound effect blends feather rustles with a soft
// non-melodic, glassy halo. No rising whistle or additional network data.
export const GHOST_WING_RATE=9.5;
export const GHOST_FLIGHT_END=2.9;
const flightBuffers=new WeakMap();
export function renderGhostFlight(samples,sampleRate){
 let x=18573,low=0,mid=0;
 const lowStep=1-Math.exp(-TAU*360/sampleRate),midStep=1-Math.exp(-TAU*2400/sampleRate);
 const smooth=n=>{n=clamp(n,0,1);return n*n*(3-2*n)};
 for(let i=0;i<samples.length;i++){
  const t=i/sampleRate;
  x=(1664525*x+1013904223)>>>0;
  const white=x/2147483648-1;
  low+=(white-low)*lowStep;
  mid+=(white-mid)*midStep;
  const flight=smooth((t-.16)/.075)*smooth((GHOST_FLIGHT_END-t)/.42);
  const distance=1-.63*clamp((t-.16)/2.74,0,1);
  const down=Math.pow(Math.max(0,-Math.cos(t*GHOST_WING_RATE)),6);
  const up=Math.pow(Math.max(0,Math.cos(t*GHOST_WING_RATE)),10);
  const flutter=(.68*low+.44*(mid-low)+.12*(white-mid))*(down+.25*up)*.73*distance;
  const halo=smooth((t-.24)/.42)*smooth((GHOST_FLIGHT_END-t)/.75);
  // Inharmonic, simultaneous partials: an airy celestial shimmer, not a tune.
  const shimmer=(.028*Math.sin(TAU*623*t)+.018*Math.sin(TAU*1371*t+.6)+.010*Math.sin(TAU*1919*t+1.2)+.005*Math.sin(TAU*2763*t))*(.77+.23*Math.sin(TAU*1.35*t))*halo*distance;
  samples[i]=(flutter+shimmer)*flight;
 }
 return samples;
}
function ghostFlightBuffer(ctx){
 if(flightBuffers.has(ctx))return flightBuffers.get(ctx);
 const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*GHOST_FLIGHT_END),ctx.sampleRate);
 renderGhostFlight(buffer.getChannelData(0),ctx.sampleRate);
 flightBuffers.set(ctx,buffer);return buffer;
}
export function playGhostFlight(ctx,volume=1,age=.16){
 if(ctx?.state!=='running')return false;
 const level=clamp(volume,0,1),offset=clamp(age,0,GHOST_FLIGHT_END);
 if(level<.02||offset>=GHOST_FLIGHT_END)return false;
 const source=ctx.createBufferSource(),gain=ctx.createGain();
 source.buffer=ghostFlightBuffer(ctx);
 const t=ctx.currentTime;
 gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(level,t+.025);
 source.connect(gain);gain.connect(ctx.destination);
 source.onended=()=>{source.disconnect();gain.disconnect()};
 source.start(t,offset);return true;
}

// Both licensed clips are fetched once in Bomb Tag, decoded once per
// unlocked context and reused; no network requests during individual hits.
const recordedBuffers=new WeakMap();
export function prepareBombRecordings(ctx,fetcher=globalThis.fetch){
 if(!ctx||typeof fetcher!=='function')return Promise.resolve();
 const cached=recordedBuffers.get(ctx);if(cached)return cached.ready;
 const entry={trolley:null,explosion:null,ready:null};recordedBuffers.set(ctx,entry);
 const load=async(kind,path)=>{try{const response=await fetcher(new URL(path,import.meta.url));if(!response.ok)throw Error('Sound unavailable');entry[kind]=await ctx.decodeAudioData(await response.arrayBuffer())}catch{}};
 entry.ready=Promise.all([load('trolley','./bomb-trolley-crash.mp3?v=1'),load('explosion','./bomb-explosion.mp3?v=1')]);
 return entry.ready;
}
function playRecorded(ctx,kind,volume,age,rate=1){
 const buffer=recordedBuffers.get(ctx)?.[kind];
 if(ctx?.state!=='running'||!buffer||volume<.025||age>=buffer.duration/rate)return false;
 const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffer;src.playbackRate.value=rate;
 gain.gain.value=clamp(volume,0,1);src.connect(gain);gain.connect(ctx.destination);
 src.onended=()=>{src.disconnect();gain.disconnect()};
 src.start(ctx.currentTime,Math.max(0,age*rate));return true;
}
export function playBombExplosion(ctx,volume=1,age=0){
 if(ctx?.state!=='running')return false;
 return playRecorded(ctx,'explosion',.86*volume,age);
}
// Original resonant metal fallback if the recorded asset is unavailable.
export const TROLLEY_CRASH_END=.84;
const trolleyBuffers=new WeakMap();
export function renderTrolleyCrash(samples,rate){
 let seed=574392,low=0,mid=0;
 const taps=[[0,1],[.042,.66],[.105,.52],[.176,.40],[.26,.29],[.37,.19],[.49,.11],[.61,.07]];
 for(let i=0;i<samples.length;i++){
  const t=i/rate;seed=(1664525*seed+1013904223)>>>0;const n=seed/2147483648-1;
  low+=(n-low)*.075;mid+=(n-mid)*.37;let sound=0;
  for(let j=0;j<taps.length;j++){
   const [at,a]=taps[j],d=t-at;if(d<0||d>.26)continue;
   const attack=Math.min(1,d/.003),decay=Math.exp(-d*(18+j*2)),r=(j%3)*.055+1;
   const metal=.27*Math.sin(TAU*438*r*d)+.18*Math.sin(TAU*891*r*d)+.14*Math.sin(TAU*1597*r*d)+.09*Math.sin(TAU*2407*r*d);
   sound+=a*attack*decay*(metal+.46*(mid-low)+.11*(n-mid)+.15*low);
  }
  samples[i]=clamp(sound*Math.min(1,(TROLLEY_CRASH_END-t)/.08),-.85,.85);
 }
 return samples;
}
export function playTrolleyCrash(ctx,volume=1,age=0,hits=1){
 if(ctx?.state!=='running'||volume<.025)return false;
 if(playRecorded(ctx,'trolley',.85*volume,age,.96+(hits%4)*.025))return true;
 if(age>=TROLLEY_CRASH_END)return false;
 let buffer=trolleyBuffers.get(ctx);
 if(!buffer){buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*TROLLEY_CRASH_END),ctx.sampleRate);renderTrolleyCrash(buffer.getChannelData(0),ctx.sampleRate);trolleyBuffers.set(ctx,buffer)}
 const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffer;src.playbackRate.value=.94+(hits%4)*.035;
 gain.gain.value=.68*clamp(volume,0,1);src.connect(gain);gain.connect(ctx.destination);src.onended=()=>{src.disconnect();gain.disconnect()};src.start(ctx.currentTime,clamp(age,0,TROLLEY_CRASH_END-.01));return true;
}
// Three distinct car-horn voicings distributed across the parked models.
export function parkedAlarmVoice(id){
 const i=/^park(\d)(\d)$/.exec(id||''),n=i?Number(i[1])*4+Number(i[2]):0;
 return [{hz:[390,490],type:'triangle',end:1,hold:.17},{hz:[470,590],type:'sawtooth',end:.97,hold:.13},{hz:[340,430],type:'triangle',end:1.10,hold:.23}][n%3];
}
export function playParkedAlarm(ctx,id,distance){
 if(ctx?.state!=='running'||distance>35)return false;
 const v=parkedAlarmVoice(id),t=ctx.currentTime,level=.036*Math.max(.08,1-distance/38),duration=v.hold+.055;
 const g=envelope(ctx,ctx.destination,t,.012,v.hold,duration,level);
 for(const hz of v.hz)oscillator(ctx,g,{type:v.type,hz,end:hz*v.end,t,duration});
 setTimeout(()=>g.disconnect(),(duration+.1)*1000);return true;
}
