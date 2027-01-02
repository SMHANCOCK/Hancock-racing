// Original procedural arcade sound effects. No recordings, music or samples
// from other games are used. The shared visual fuse determines cue timing.
import {bombFusePulse} from './bomb-tag-engine.js?v=6';

const TAU=Math.PI*2,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function createBombCueTracker(){
 let deadline=null,lastBeat=-1,lastGhost=-1;
 return {
  reset(){deadline=null;lastBeat=-1;lastGhost=-1},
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
   const e=match.event,age=e?t-e.at:Infinity;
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
