// Original procedural sound effects plus a CC0 ten-pin strike recording.
// See bowling-sound-credits.md for source and licence.
// A lane's actual visible ball/pin frames drive the cues, including replay.
const TAU=2*Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const randomGenerator=seed=>()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1};
export function renderBowlingRollNoise(samples,rate){
 const rand=randomGenerator(724937),alpha=1-Math.exp(-TAU*380/rate),beta=1-Math.exp(-TAU*95/rate);let low=0,bass=0;
 for(let i=0;i<samples.length;i++){
  const t=i/rate,n=rand();low+=(n-low)*alpha;bass+=(low-bass)*beta;
  // Low, textured lane rumble with a very soft rhythmic rolling component.
  const edge=Math.min(1,i/(rate*.016),(samples.length-1-i)/(rate*.016));
  samples[i]=edge*(.64*bass+.29*low+.065*(n-low)+.018*Math.sin(TAU*47*t))*(.86+.14*Math.cos(TAU*3.2*t));
 }
 return samples;
}
export function renderBowlingClack(samples,rate,seed=9561,heavy=false){
 const rand=randomGenerator(seed),alpha=1-Math.exp(-TAU*1250/rate),beta=1-Math.exp(-TAU*4100/rate);let mid=0,high=0;
 if(!heavy){
  // A heavy ball-to-rack crack, followed by overlapping hard plastic/wood
  // impacts and a short low room tail. Offline sample, not per-frame DSP.
  const offsets=[0,.012,.031,.057,.088,.136,.187,.246,.321],
   levels=[1,.74,.83,.67,.56,.49,.41,.31,.23];
  const lowAlpha=1-Math.exp(-TAU*210/rate);let low=0;
  for(let i=0;i<samples.length;i++){
   const t=i/rate,n=rand();mid+=(n-mid)*alpha;high+=(n-high)*beta;low+=(mid-low)*lowAlpha;let v=0;
   for(let k=0;k<offsets.length;k++){const age=t-offsets[k];if(age<0)continue;
    const attack=Math.min(1,age/.0011),body=Math.exp(-age*(k===0?19:35)),snap=Math.exp(-age*92);
    const wood=Math.sin(TAU*(174+31*k)*age)*.42+Math.sin(TAU*(413+47*k)*age)*.25+Math.sin(TAU*(893+69*k)*age)*.14;
    const slam=k===0?(.45*Math.sin(TAU*96*age)+.18*Math.sin(TAU*154*age)+.48*low)*Math.exp(-age*17):0;
    v+=levels[k]*attack*(wood*body+slam+.85*(high-mid)*snap+.47*mid*Math.exp(-age*36));
   }
   const tail=Math.min(1,(samples.length-1-i)/(rate*.025));
   samples[i]=tail*.94*Math.tanh(v*1.58);
  }
  return samples;
 }
 const offsets=heavy?[0,.049]:[0,.021,.057,.098,.151],levels=heavy?[1,.32]:[1,.74,.60,.42,.25];
 for(let i=0;i<samples.length;i++){
  const t=i/rate,n=rand();mid+=(n-mid)*alpha;high+=(n-high)*beta;let v=0;
  for(let k=0;k<offsets.length;k++){const age=t-offsets[k];if(age<0)continue;
   const attack=Math.min(1,age/.0018),d=Math.exp(-age*(heavy?24:32)),click=Math.exp(-age*104);
   const thump=(heavy?Math.sin(TAU*81*age)*.4+Math.sin(TAU*143*age)*.16:Math.sin(TAU*(228+k*21)*age)*.25+Math.sin(TAU*(479+k*39)*age)*.11+Math.sin(TAU*807*age)*.06);
   v+=levels[k]*attack*(thump*d+.38*(high-mid)*click+.20*mid*Math.exp(-age*48));
  }
  samples[i]=clamp(v,-.93,.93);
 }
 return samples;
}
// Infer actual contacts from the visible sample, not from the score string.
// Count changes accumulate briefly rather than spawning a sound per pin.
export function createBowlingCueTracker(){
 const states=new Map();
 return {clear(){states.clear()},sample(id,{shot,replay=false,elapsed=0,frame=null,time=0}={}){
  if(!shot||!frame){states.delete(id);return []}
  const key=shot.serial+'|'+Number(replay),down=frame.pins.reduce((n,p)=>n+Number(!!p.down),0),
   contact=down>0||frame.pins.some(p=>{const initial=shot.before.find(q=>q.id===p.id);return initial&&Math.hypot(p.x-initial.x,p.z-initial.z)>.045});
  let s=states.get(id),cues=[];
  if(!s||s.key!==key){s={key,down:0,contact:false,last:-Infinity,pending:0};states.set(id,s);
   if(elapsed<320)cues.push({kind:'launch',strength:.6});
   // A late join/resume must not play old clacks all at once.
   if(elapsed>3000){s.down=down;s.contact=contact;return cues}
  }
  const first=contact&&!s.contact;
  if(first){s.contact=true;s.pending=Math.max(1,s.pending)}
  if(down>s.down){s.pending+=down-s.down;s.down=down}
  if(s.pending&&time-s.last>=170){
   // The authoritative roll has already been simulated. Use its pin count
   // only for audio selection, never to trigger a sound before visual contact.
   const count=Number.isFinite(shot.knocked)?shot.knocked:s.pending;
   cues.push({kind:'pins',strength:first?(count>=6?1:clamp(.36+count*.09,.36,.81)):clamp(.22+s.pending*.065,.27,.50),major:first&&count>=6});
   s.pending=0;s.last=time
  }
  return cues;
 }};
}
export function bowlingFrameSpeed(frames,index){
 if(!frames?.length)return 0;
 const i=clamp(Math.floor(index),0,frames.length-1),a=frames[Math.max(0,i-1)].ball,b=frames[Math.min(i+1,frames.length-1)].ball;
 const n=Math.min(i+1,frames.length-1)-Math.max(0,i-1);
 return n&&a&&!a.out&&!b.out?Math.hypot(b.x-a.x,b.z-a.z)*30/n:0;
}
export function createBowlingSoundscape(){
 let ctx=null,buffers=null,recording=null,recordingRequest=null,lastUpdate=new Map();const voices=new Map(),tracker=createBowlingCueTracker();
 function unlock(){
  try{const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return;if(!ctx)ctx=new AC();
   if(ctx.state!=='running'&&ctx.state!=='closed')ctx.resume().catch(()=>{});
   if(!recordingRequest&&typeof fetch==='function'){
    const owner=ctx;
    recordingRequest=fetch(new URL('./bowling-strike.mp3?v=1',import.meta.url)).then(r=>{if(!r.ok)throw Error('audio unavailable');return r.arrayBuffer()}).then(b=>owner.decodeAudioData(b)).then(b=>{if(ctx===owner)recording=b}).catch(()=>{});
   }
  }catch{}
 }
 function createBuffer(seconds,synth,...args){const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate);synth(b.getChannelData(0),ctx.sampleRate,...args);return b}
 function load(){if(!buffers)buffers={roll:createBuffer(1.5,renderBowlingRollNoise),launch:createBuffer(.22,renderBowlingClack,1833,true),pins:[createBuffer(.52,renderBowlingClack,9561),createBuffer(.52,renderBowlingClack,13981)]};return buffers}
 function pan(g,n){if(!ctx.createStereoPanner){g.connect(ctx.destination);return null}const p=ctx.createStereoPanner();p.pan.value=clamp(n,-1,1);g.connect(p);p.connect(ctx.destination);return p}
 function quiet(id){const v=voices.get(id);if(!v)return;voices.delete(id);try{v.gain.gain.setTargetAtTime(.0001,ctx.currentTime,.035);v.src.stop(ctx.currentTime+.16)}catch{}}
 function clear(){for(const id of voices.keys())quiet(id);tracker.clear();lastUpdate.clear()}
 let variant=0;
 function cue(kind,volume,panning,major=false){
  if(ctx?.state!=='running'||volume<.02)return;const b=load(),src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=kind==='launch'?b.launch:major&&recording?recording:b.pins[(variant++)%b.pins.length];g.gain.value=volume;if(kind==='pins'&&!major)src.playbackRate.value=1.10+(variant%3)*.055;src.connect(g);const p=pan(g,panning);src.onended=()=>{src.disconnect();g.disconnect();p?.disconnect()};src.start();
 }
 function update(id,{shot,replay=false,elapsed=0,frame=null,time=0,speed=0,volume=1,panning=0}={}){
  const active=!!shot&&!!frame,rolling=active&&!frame.ball.out&&speed>.35;
  if(ctx?.state!=='running'||globalThis.document?.hidden){quiet(id);return}
  if(!active){quiet(id);tracker.sample(id);lastUpdate.delete(id);return}
  if(time-(lastUpdate.get(id)??-Infinity)<30)return;lastUpdate.set(id,time);
  for(const c of tracker.sample(id,{shot,replay,elapsed,frame,time}))cue(c.kind,c.strength*volume*(c.kind==='launch'?.55:.96),panning,c.major);
  if(!rolling){quiet(id);return}
  let v=voices.get(id);const target=clamp(speed/24,.035,1)*.85*volume*(frame.ball.gutter?.72:1);
  if(!v){const src=ctx.createBufferSource(),g=ctx.createGain(),filter=ctx.createBiquadFilter();src.buffer=load().roll;src.loop=true;filter.type='lowpass';filter.frequency.value=800;g.gain.value=.0001;src.connect(filter);filter.connect(g);const p=pan(g,panning);src.onended=()=>{src.disconnect();filter.disconnect();g.disconnect();p?.disconnect()};src.start();v={src,gain:g,filter};voices.set(id,v)}
  const t=ctx.currentTime;v.gain.gain.setTargetAtTime(target,t,.07);v.filter.frequency.setTargetAtTime(280+clamp(speed/24,0,1)*1050,t,.075);v.src.playbackRate.setTargetAtTime(.76+clamp(speed/24,0,1)*.42,t,.08);
 }
 return {unlock,update,clear,close(){clear();ctx?.close().catch(()=>{});ctx=null;buffers=null;recording=null;recordingRequest=null}};
}
