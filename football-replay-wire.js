// Optional compact replay transport. Encode the same rounded authoritative
// samples as signed delta varints. No samples or precision are removed.
const cache=new WeakMap(),MAX_FRAMES=61,MAX_BYTES=30000;
const put=(out,n)=>{let v=n<0?-n*2-1:n*2;while(v>=128){out.push(v%128+128);v=Math.floor(v/128)}out.push(v)};
export function packFootballReplay(clip){
 if(!clip||!Array.isArray(clip.frames)||!clip.frames.length||clip.frames.length>MAX_FRAMES||!Array.isArray(clip.carIds)||clip.carIds.length>4)return null;
 if(cache.has(clip))return cache.get(clip);
 const width=(clip.carIds.length+1)*8,previous=new Array(width).fill(0),bytes=[];let tick=clip.tick;
 for(const f of clip.frames){
  const values=[...f.ball,...f.cars.flat()];if(values.length!==width||!Number.isInteger(f.tick)||values.some(n=>!Number.isFinite(n)||Math.abs(n)>1e6))return null;
  put(bytes,f.tick-tick);tick=f.tick;
  for(let i=0;i<width;i++){const n=Math.round(values[i]*1000);put(bytes,n-previous[i]);previous[i]=n}
 }
 if(bytes.length>MAX_BYTES)return null;
 const packed={version:1,tick:clip.tick,carIds:clip.carIds,count:clip.frames.length,data:btoa(String.fromCharCode(...bytes)),ballHits:clip.ballHits||[]};
 cache.set(clip,packed);return packed;
}
export function unpackFootballReplay(wire){
 if(!wire||wire.version!==1||!Number.isInteger(wire.tick)||!Number.isInteger(wire.count)||wire.count<1||wire.count>MAX_FRAMES||!Array.isArray(wire.carIds)||wire.carIds.length>4||typeof wire.data!=='string'||wire.data.length>MAX_BYTES*4/3+4)return null;
 try{
  const bytes=atob(wire.data);let cursor=0,tick=wire.tick;const width=(wire.carIds.length+1)*8,previous=new Array(width).fill(0),frames=[];
  const get=()=>{let n=0,scale=1;for(let i=0;i<6;i++){if(cursor>=bytes.length)throw Error('Truncated replay');const b=bytes.charCodeAt(cursor++);n+=(b&127)*scale;if(b<128)return n%2?-(n+1)/2:n/2;scale*=128}throw Error('Oversized replay value')};
  for(let j=0;j<wire.count;j++){
   tick+=get();if(j&&tick<=frames.at(-1).tick)throw Error('Unordered replay');
   const values=previous.map((v,i)=>{const n=v+get();if(!Number.isSafeInteger(n)||Math.abs(n)>1e9)throw Error('Invalid replay value');previous[i]=n;return n/1000});
   frames.push({tick,ball:values.slice(0,8),cars:wire.carIds.map((_,i)=>values.slice(8+i*8,16+i*8))});
  }
  if(cursor!==bytes.length)return null;return {tick:wire.tick,carIds:wire.carIds,frames,ballHits:wire.ballHits||[]};
 }catch{return null}
}
// A recorded replay can be played continuously even while a pose poll is
// late. The phase transition still comes solely from the server; no live
// position or clock is predicted. Never rewind the recorded clip.
export class FootballReplayClock{
 constructor(){this.clear()}
 clear(){this.tick=null;this.left=null}
 sample(tick,phaseTime,receivedAt,now){
  const left=Math.max(0,phaseTime-Math.max(0,now-receivedAt)/1000);
  if(this.tick!==tick){this.tick=tick;this.left=left}else this.left=Math.min(this.left,left);
  return this.left;
 }
}
