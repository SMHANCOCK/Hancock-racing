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
// Match the animation's visual frame clock. Cache this once per roll
// to recover contacts even when a remote lane is sampled late.
export function bowlingContactElapsed(frames,shot,shotMs=4300){
 const start=new Map(shot.before.map(p=>[p.id,p]));
 const index=frames.findIndex(f=>f.pins.some(p=>p.down||(start.has(p.id)&&Math.hypot(p.x-start.get(p.id).x,p.z-start.get(p.id).z)>.025)));
 return index<0?Infinity:index/Math.max(.030,(frames.length-1)/(shotMs*.82));
}
const gutterContact=frame=>!!frame?.ball.gutter&&!frame.ball.out&&(!Number.isFinite(frame.ball.y)||frame.ball.y<.84);
export function bowlingGutterElapsed(frames,shotMs=4300){
 const index=frames.findIndex(gutterContact);
 return index<0?Infinity:index/Math.max(.030,(frames.length-1)/(shotMs*.82));
}
export function bowlingSideAudioMix(x){
 return {volume:Math.max(.40,.59-Math.abs(x)*.008),panning:clamp(-x/32,-.56,.56)};
}
// Infer actual contacts from the visible sample, not from the score string.
// Count changes accumulate briefly rather than spawning a sound per pin.
export function createBowlingCueTracker(){
 const states=new Map();
 return {clear(){states.clear()},sample(id,{shot,replay=false,elapsed=0,frame=null,time=0,contactAt=Infinity,gutterAt=Infinity}={}){
  if(!shot||!frame){states.delete(id);return []}
  const key=shot.serial+'|'+Number(replay),down=frame.pins.reduce((n,p)=>n+Number(!!p.down),0),
   contact=down>0||frame.pins.some(p=>{const initial=shot.before.find(q=>q.id===p.id);return initial&&Math.hypot(p.x-initial.x,p.z-initial.z)>.025});
  let s=states.get(id),cues=[];
  if(!s||s.key!==key){s={key,down:0,contact:false,last:-Infinity,pending:0,majorUntil:-Infinity,gutterPlayed:false};states.set(id,s);
   if(elapsed<320)cues.push({kind:'launch',strength:.6});
   // A late join/resume must not play old clacks all at once.
   if(elapsed>3000&&(!Number.isFinite(contactAt)||elapsed-contactAt>500)){s.down=down;s.contact=contact}
   if(elapsed>3000&&(!Number.isFinite(gutterAt)||elapsed-gutterAt>500))s.gutterPlayed=gutterContact(frame);
  }
  if(gutterContact(frame)&&!s.gutterPlayed){s.gutterPlayed=true;cues.push({kind:'gutter',strength:.9})}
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
   cues.push({kind:'pins',strength:first?(count>=6?1:count===0?.58:clamp(.70+count*.06,.76,.96)):clamp(.22+s.pending*.065,.27,.50),major:first&&count>=6});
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
 let ctx=null,buffers=null,recording=null,pinKnocks=null,pinsetter=null,pinSweep=null,gutterThud=null,gutterRoll=null,recordingRequest=null,nextAudioRetry=0,lastUpdate=new Map(),pendingCues=new Map();const voices=new Map(),setterVoices=new Map(),setterKeys=new Map(),tracker=createBowlingCueTracker();
 function unlock(){
  try{const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return;if(!ctx)ctx=new AC();
   if(ctx.state!=='running'&&ctx.state!=='closed')ctx.resume().catch(()=>{});
   ensureAudio();

  }catch{}
 }
 function ensureAudio(){
  if(!ctx||recordingRequest||typeof fetch!=='function'||Date.now()<nextAudioRetry||(recording&&pinKnocks&&pinsetter&&pinSweep&&gutterThud&&gutterRoll))return;
  const owner=ctx;
  const loadAudio=(path,accept)=>fetch(new URL(path,import.meta.url)).then(r=>{if(!r.ok)throw Error('audio unavailable');return r.arrayBuffer()}).then(b=>owner.decodeAudioData(b)).then(b=>{if(ctx===owner)accept(b)}).catch(()=>{});
  recordingRequest=Promise.all([recording||loadAudio('./bowling-strike.mp3?v=1',b=>recording=b),pinKnocks||loadAudio('./bowling-pin-knocks.wav?v=1',b=>pinKnocks=b),pinsetter||loadAudio('./bowling-pinsetter.mp3?v=1',b=>pinsetter=b),pinSweep||loadAudio('./bowling-pin-sweep.mp3?v=1',b=>pinSweep=b),gutterThud||loadAudio('./bowling-gutter-thud.wav?v=1',b=>gutterThud=b),gutterRoll||loadAudio('./bowling-gutter-roll.wav?v=1',b=>gutterRoll=b)]).finally(()=>{if(ctx===owner){recordingRequest=null;nextAudioRetry=Date.now()+2000}});
 }
 function createBuffer(seconds,synth,...args){const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate);synth(b.getChannelData(0),ctx.sampleRate,...args);return b}
 function load(){if(!buffers)buffers={roll:createBuffer(1.5,renderBowlingRollNoise)};return buffers}
 function pan(g,n){if(!ctx.createStereoPanner){g.connect(ctx.destination);return null}const p=ctx.createStereoPanner();p.pan.value=clamp(n,-1,1);g.connect(p);p.connect(ctx.destination);return p}
 function quiet(id){const v=voices.get(id);if(!v)return;voices.delete(id);try{v.gain.gain.setTargetAtTime(.0001,ctx.currentTime,.035);v.src.stop(ctx.currentTime+.16)}catch{}}
 function stopSetter(id){const v=setterVoices.get(id);if(!v)return;setterVoices.delete(id);try{v.src.stop()}catch{}}
 function clear(){for(const id of voices.keys())quiet(id);for(const id of setterVoices.keys())stopSetter(id);setterKeys.clear();tracker.clear();lastUpdate.clear();pendingCues.clear()}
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
  if(ctx?.state!=='running'||volume<.02)return true;
  const big=kind==='pins'&&major&&recording,buffer=kind==='gutter'?gutterThud:big?recording:pinKnocks||(recording&&kind==='pins'?recording:null);
  if(!buffer)return false; // Never substitute a synthetic ping if a recording fails to load.
  const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buffer;g.gain.value=volume*(big?1:kind==='launch'?.58:kind==='gutter'?.96:1.0);
  if(!big&&kind!=='gutter')src.playbackRate.value=kind==='launch'?.78:.96+(variant%3)*.02;
  src.connect(g);const p=pan(g,panning);src.onended=()=>{src.disconnect();g.disconnect();p?.disconnect()};
  if(big||kind==='gutter')src.start();else if(buffer===recording){g.gain.value*=.60;src.start(0,0,.23)}else src.start(0,(variant++%4)*.32,.32);return true;
 }
 function update(id,{shot,replay=false,elapsed=0,frame=null,time=0,speed=0,volume=1,panning=0,reset=null,contactAt=Infinity,gutterAt=Infinity}={}){
  const active=!!shot&&!!frame,rolling=active&&!frame.ball.out&&speed>.35;
  if(ctx?.state!=='running'||globalThis.document?.hidden){quiet(id);stopSetter(id);setterKeys.delete(id);return}
  ensureAudio();setter(id,reset,volume,panning);
  if(!active){quiet(id);tracker.sample(id);lastUpdate.delete(id);pendingCues.delete(id);return}
  if(time-(lastUpdate.get(id)??-Infinity)<30)return;lastUpdate.set(id,time);
  const token=shot.serial+'|'+Number(replay),pending=pendingCues.get(id);
  if(pending&&(pending.token!==token||time-pending.time>500||cue(pending.kind,pending.volume,pending.panning,pending.major)))pendingCues.delete(id);
  for(const c of tracker.sample(id,{shot,replay,elapsed,frame,time,contactAt,gutterAt})){
   const loudness=c.strength*volume*(c.kind==='launch'?.55:.96);
   if(!cue(c.kind,loudness,panning,c.major)&&(c.kind==='pins'||c.kind==='gutter'))pendingCues.set(id,{...c,volume:loudness,panning,time,token});
  }
  if(!rolling){quiet(id);return}
  const inGutter=!!frame.ball.gutter&&!!gutterRoll;
  let v=voices.get(id);if(v&&v.gutter!==inGutter){quiet(id);v=null}
  const target=clamp(speed/24,.035,1)*.85*volume;

  if(!v){const src=ctx.createBufferSource(),g=ctx.createGain(),filter=ctx.createBiquadFilter();src.buffer=inGutter?gutterRoll:load().roll;src.loop=true;filter.type='lowpass';filter.frequency.value=800;g.gain.value=.0001;src.connect(filter);filter.connect(g);const p=pan(g,panning);src.onended=()=>{src.disconnect();filter.disconnect();g.disconnect();p?.disconnect()};src.start();v={src,gain:g,filter,gutter:inGutter};voices.set(id,v)}
  const t=ctx.currentTime;v.gain.gain.setTargetAtTime(target,t,.07);v.filter.frequency.setTargetAtTime((inGutter?420:280)+clamp(speed/24,0,1)*(inGutter?1400:1050),t,.075);v.src.playbackRate.setTargetAtTime((inGutter?.72:.76)+clamp(speed/24,0,1)*(inGutter?.52:.42),t,.08);
 }
 return {unlock,update,clear,close(){clear();ctx?.close().catch(()=>{});ctx=null;buffers=null;recording=null;pinKnocks=null;pinsetter=null;pinSweep=null;gutterThud=null;gutterRoll=null;recordingRequest=null;nextAudioRetry=0}};
}
