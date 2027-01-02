// Recorded CC0 bowling impacts; original procedural rolling rumble.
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
// Infer actual contacts from the visible sample, not from the score string.
// Count changes accumulate briefly rather than spawning a sound per pin.
export function createBowlingCueTracker(){
 const states=new Map();
 return {clear(){states.clear()},sample(id,{shot,replay=false,elapsed=0,frame=null,time=0}={}){
  if(!shot||!frame){states.delete(id);return []}
  const key=shot.serial+'|'+Number(replay),down=frame.pins.reduce((n,p)=>n+Number(!!p.down),0),
   contact=down>0||frame.pins.some(p=>{const initial=shot.before.find(q=>q.id===p.id);return initial&&Math.hypot(p.x-initial.x,p.z-initial.z)>.045});
  let s=states.get(id),cues=[];
  if(!s||s.key!==key){s={key,down:0,contact:false,last:-Infinity,pending:0,majorUntil:-Infinity};states.set(id,s);
   if(elapsed<320)cues.push({kind:'launch',strength:.6});
   // A late join/resume must not play old clacks all at once.
   if(elapsed>3000){s.down=down;s.contact=contact;return cues}
  }
  const first=contact&&!s.contact;
  if(first){s.contact=true;s.pending=Math.max(1,s.pending)}
  if(down>s.down){s.pending+=down-s.down;s.down=down}
  // The natural strike recording already contains the cascading clatter.
  // Do not add artificial-sounding extra hits over that recording.
  if(time<s.majorUntil){s.pending=0;return cues}
  if(s.pending&&time-s.last>=170){
   // The authoritative roll has already been simulated. Use its pin count
   // only for audio selection, never to trigger a sound before visual contact.
   const count=Number.isFinite(shot.knocked)?shot.knocked:s.pending;
   cues.push({kind:'pins',strength:first?(count>=6?1:clamp(.36+count*.09,.36,.81)):clamp(.22+s.pending*.065,.27,.50),major:first&&count>=6});
   if(first&&count>=6)s.majorUntil=time+1150;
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
 let ctx=null,buffers=null,recording=null,pinKnocks=null,pinsetter=null,pinSweep=null,recordingRequest=null,lastUpdate=new Map();const voices=new Map(),setterVoices=new Map(),setterKeys=new Map(),tracker=createBowlingCueTracker();
 function unlock(){
  try{const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return;if(!ctx)ctx=new AC();
   if(ctx.state!=='running'&&ctx.state!=='closed')ctx.resume().catch(()=>{});
   if(!recordingRequest&&typeof fetch==='function'){
    const owner=ctx;
    const loadAudio=(path,accept)=>fetch(new URL(path,import.meta.url)).then(r=>{if(!r.ok)throw Error('audio unavailable');return r.arrayBuffer()}).then(b=>owner.decodeAudioData(b)).then(b=>{if(ctx===owner)accept(b)}).catch(()=>{});
    recordingRequest=Promise.all([loadAudio('./bowling-strike.mp3?v=1',b=>recording=b),loadAudio('./bowling-pin-knocks.wav?v=1',b=>pinKnocks=b),loadAudio('./bowling-pinsetter.mp3?v=1',b=>pinsetter=b),loadAudio('./bowling-pin-sweep.mp3?v=1',b=>pinSweep=b)]);
   }
  }catch{}
 }
 function createBuffer(seconds,synth,...args){const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate);synth(b.getChannelData(0),ctx.sampleRate,...args);return b}
 function load(){if(!buffers)buffers={roll:createBuffer(1.5,renderBowlingRollNoise)};return buffers}
 function pan(g,n){if(!ctx.createStereoPanner){g.connect(ctx.destination);return null}const p=ctx.createStereoPanner();p.pan.value=clamp(n,-1,1);g.connect(p);p.connect(ctx.destination);return p}
 function quiet(id){const v=voices.get(id);if(!v)return;voices.delete(id);try{v.gain.gain.setTargetAtTime(.0001,ctx.currentTime,.035);v.src.stop(ctx.currentTime+.16)}catch{}}
 function stopSetter(id){const v=setterVoices.get(id);if(!v)return;setterVoices.delete(id);try{v.src.stop()}catch{}}
 function clear(){for(const id of voices.keys())quiet(id);for(const id of setterVoices.keys())stopSetter(id);setterKeys.clear();tracker.clear();lastUpdate.clear()}
 // One playback per actual pinsetter cycle, including remote lanes.
 function setter(id,reset,volume,panning){
  if(!reset){stopSetter(id);setterKeys.delete(id);return}
  const offset=clamp(reset.progress,0,1)*2.1,buffer=reset.knocked>0?(pinSweep||pinsetter):pinsetter;
  if(!buffer||setterKeys.get(id)===reset.serial||ctx?.state!=='running'||offset>=buffer.duration-.05)return;
  stopSetter(id);setterKeys.set(id,reset.serial);
  const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buffer;g.gain.value=volume*.65;src.connect(g);const p=pan(g,panning);
  src.onended=()=>{if(setterVoices.get(id)?.src===src)setterVoices.delete(id);src.disconnect();g.disconnect();p?.disconnect()};
  setterVoices.set(id,{src});src.start(0,offset);
 }
 let variant=0;
 function cue(kind,volume,panning,major=false){
  if(ctx?.state!=='running'||volume<.02)return;
  const big=kind==='pins'&&major&&recording,buffer=big?recording:pinKnocks;
  if(!buffer)return; // Never substitute a synthetic ping if a recording fails to load.
  const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buffer;g.gain.value=volume*(big?1:kind==='launch'?.58:.79);
  if(!big)src.playbackRate.value=kind==='launch'?.78:.96+(variant%3)*.02;
  src.connect(g);const p=pan(g,panning);src.onended=()=>{src.disconnect();g.disconnect();p?.disconnect()};
  if(big)src.start();else src.start(0,(variant++%4)*.32,.32);
 }
 function update(id,{shot,replay=false,elapsed=0,frame=null,time=0,speed=0,volume=1,panning=0,reset=null}={}){
  const active=!!shot&&!!frame,rolling=active&&!frame.ball.out&&speed>.35;
  if(ctx?.state!=='running'||globalThis.document?.hidden){quiet(id);stopSetter(id);setterKeys.delete(id);return}
  setter(id,reset,volume,panning);
  if(!active){quiet(id);tracker.sample(id);lastUpdate.delete(id);return}
  if(time-(lastUpdate.get(id)??-Infinity)<30)return;lastUpdate.set(id,time);
  for(const c of tracker.sample(id,{shot,replay,elapsed,frame,time}))cue(c.kind,c.strength*volume*(c.kind==='launch'?.55:.96),panning,c.major);
  if(!rolling){quiet(id);return}
  let v=voices.get(id);const target=clamp(speed/24,.035,1)*.85*volume*(frame.ball.gutter?.72:1);
  if(!v){const src=ctx.createBufferSource(),g=ctx.createGain(),filter=ctx.createBiquadFilter();src.buffer=load().roll;src.loop=true;filter.type='lowpass';filter.frequency.value=800;g.gain.value=.0001;src.connect(filter);filter.connect(g);const p=pan(g,panning);src.onended=()=>{src.disconnect();filter.disconnect();g.disconnect();p?.disconnect()};src.start();v={src,gain:g,filter};voices.set(id,v)}
  const t=ctx.currentTime;v.gain.gain.setTargetAtTime(target,t,.07);v.filter.frequency.setTargetAtTime(280+clamp(speed/24,0,1)*1050,t,.075);v.src.playbackRate.setTargetAtTime(.76+clamp(speed/24,0,1)*.42,t,.08);
 }
 return {unlock,update,clear,close(){clear();ctx?.close().catch(()=>{});ctx=null;buffers=null;recording=null;pinKnocks=null;pinsetter=null;pinSweep=null;recordingRequest=null}};
}
