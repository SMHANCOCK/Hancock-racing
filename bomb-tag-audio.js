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
   if(e?.kind==='out'&&e.serial!==lastGhost&&age>=140&&age<2000){lastGhost=e.serial;cues.push({kind:'ghost',id:e.id})}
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
const noiseBuffers=new WeakMap();
function ghostNoise(ctx){
 if(noiseBuffers.has(ctx))return noiseBuffers.get(ctx);
 const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*1.35),ctx.sampleRate),samples=buffer.getChannelData(0);
 let x=18573;
 for(let i=0;i<samples.length;i++){x=(1664525*x+1013904223)>>>0;samples[i]=(x/4294967296)*2-1}
 noiseBuffers.set(ctx,buffer);return buffer;
}
export function playGhostWhoosh(ctx,volume=1){
 if(ctx?.state!=='running')return false;
 const level=clamp(volume,0,1),t=ctx.currentTime,duration=1.28;
 const g=envelope(ctx,ctx.destination,t,.16,.46,duration,.055*level);
 // Airy upward sweep with a gentle rising whistle; no tune or sampled motif.
 const air=ctx.createBufferSource();air.buffer=ghostNoise(ctx);const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.Q.setValueAtTime(.72,t);filter.frequency.setValueAtTime(410,t);filter.frequency.exponentialRampToValueAtTime(2700,t+1.05);air.connect(filter);filter.connect(g);air.start(t);air.stop(t+duration);air.onended=()=>{air.disconnect();filter.disconnect()};
 const whistle=envelope(ctx,ctx.destination,t,.08,.30,1.19,.039*level);oscillator(ctx,whistle,{type:'sine',hz:330,end:1580,t,duration:1.23});
 const soft=envelope(ctx,ctx.destination,t,.09,.25,.66,.011*level);oscillator(ctx,soft,{type:'triangle',hz:245,end:680,t,duration:.72});
 setTimeout(()=>{g.disconnect();whistle.disconnect();soft.disconnect()},1480);return true;
}
