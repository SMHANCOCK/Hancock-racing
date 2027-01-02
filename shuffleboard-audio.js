// Recording-based, render-only sound effects. No network/physics changes.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function shuffleAudioEvents(animation,travelMs,approach=0){
 const {frames,contacts=[],falls,shot}=animation;
 const toTime=index=>approach+clamp(index/Math.max(1,frames.length-1),0,1)*travelMs;
 const events=[{at:approach,kind:'launch',strength:.55+.4*(shot.power??.6),pan:0}];
 for(const c of contacts)events.push({at:toTime(c.index),kind:'contact',strength:clamp(.19+c.strength/12,.23,.95),pan:clamp(c.x/3,-.7,.7)});
 for(const f of falls?.values()||[])events.push({at:toTime(f.index)+780,kind:'floor',strength:.65,pan:clamp(f.x/3,-.7,.7)});
 return events.sort((a,b)=>a.at-b.at);
}
export function shuffleFrameSpeed(frames,index,travelMs){
 const n=frames?.length||0;if(n<2||travelMs<=0)return 0;
 const i=clamp(Math.floor(index),0,n-2),a=frames[i],b=frames[i+1],dt=travelMs/1000/(n-1);let speed=0;
 for(const p of a){const q=b.find(v=>v.id===p.id);if(q&&!p.out&&!q.out)speed=Math.max(speed,Math.hypot(q.x-p.x,q.z-p.z)/dt)}
 return speed;
}
export function createShuffleAudio(){
 let ctx=null,request=null,glide=null,clack=null,voice=null,key=null,previous=-1,lastClack=-Infinity,lastUpdate=-Infinity;
 function unlock(){
  try{const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return;if(!ctx)ctx=new AC();ctx.resume().catch(()=>{});
   if(!request){const owner=ctx,load=name=>fetch(new URL(name,import.meta.url)).then(r=>{if(!r.ok)throw Error('sound unavailable');return r.arrayBuffer()}).then(data=>owner.decodeAudioData(data));
    request=Promise.all([load('./shuffleboard-glide.wav?v=1'),load('./shuffleboard-clack.wav?v=1')]).then(([g,c])=>{if(ctx===owner){glide=g;clack=c}}).catch(()=>{});
   }
  }catch{}
 }
 function quiet(){if(!voice)return;const v=voice;voice=null;try{v.gain.gain.setTargetAtTime(.0001,ctx.currentTime,.045);v.src.stop(ctx.currentTime+.18)}catch{}}
 function reset(){quiet();key=null;previous=-1;lastClack=-Infinity;lastUpdate=-Infinity}
 function cue(event,volume){
  if(!clack||ctx?.state!=='running')return;
  const src=ctx.createBufferSource(),g=ctx.createGain(),pan=ctx.createStereoPanner?.();
  src.buffer=clack;src.playbackRate.value=event.kind==='floor'?.72:event.kind==='launch'?.80:1.04+.12*event.strength;
  g.gain.value=clamp(event.strength*volume,0,1);src.connect(g);
  if(pan){pan.pan.value=event.pan;g.connect(pan);pan.connect(ctx.destination)}else g.connect(ctx.destination);
  src.onended=()=>{src.disconnect();g.disconnect();pan?.disconnect()};src.start();
 }
 function motion(speed,volume){
  if(!glide||ctx?.state!=='running'||speed<.25){quiet();return}
  if(!voice){const src=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();src.buffer=glide;src.loop=true;filter.type='lowpass';gain.gain.value=.0001;src.connect(filter);filter.connect(gain);gain.connect(ctx.destination);src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect()};src.start();voice={src,gain,filter}}
  const t=ctx.currentTime,pace=clamp(speed/15,0,1);
  voice.gain.gain.setTargetAtTime(volume*(.10+.64*Math.sqrt(pace)),t,.06);voice.src.playbackRate.setTargetAtTime(.78+.5*pace,t,.10);voice.filter.frequency.setTargetAtTime(700+4400*pace,t,.08);
 }
 function update({serial=null,replay=false,elapsed=0,events=[],speed=0,sweeping=false,setupMoving=false,time=0}={}){
  if(ctx?.state!=='running'||globalThis.document?.hidden){reset();return}
  if(time-lastUpdate<30)return;lastUpdate=time;
  const next=serial===null?null:serial+'|'+Number(replay),volume=replay?.66:1;
  if(next!==key){key=next;previous=elapsed>180?elapsed:-1;lastClack=-Infinity}
  if(next!==null){
   for(const event of events)if(event.at>previous&&event.at<=elapsed&&elapsed-event.at<200&&event.at-lastClack>=55){cue(event,volume);lastClack=event.at}
   previous=elapsed;motion(speed,volume);
  }else if(sweeping||setupMoving)motion(sweeping?7:2,sweeping?.55:.32);
  else quiet();
 }
 return {unlock,update,reset,close(){reset();ctx?.close().catch(()=>{});ctx=null;request=glide=clack=null}};
}
