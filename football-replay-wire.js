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
 clear(){this.tick=null;this.left=null;this.now=null;this.rate=1}
 sample(tick,phaseTime,receivedAt,now){
  const target=Math.max(0,phaseTime-Math.max(0,now-receivedAt)/1000);
  if(this.tick!==tick){this.tick=tick;this.left=target;this.now=now;this.rate=1;return this.left}
  // The recording advances on a continuous local clock. A suddenly late or
  // early server packet slightly adjusts playback speed, not its position.
  const dt=Math.max(0,(now-this.now)/1000);this.now=now;
  const desired=Math.max(.88,Math.min(1.12,1+(this.left-dt-target)*.65));
  this.rate+=(desired-this.rate)*(1-Math.exp(-dt*5));
  this.left=Math.max(0,this.left-dt*this.rate);return this.left;
 }
}
// Shape-preserving interpolation for the recorded ball only. A cubic joins
// the 15Hz samples with continuous tangents; it cannot overshoot a recorded
// bounce or change the path endpoints. Live play and the score are untouched.
function tangent(a,b,h0,h1){if(!a||!b||Math.sign(a)!==Math.sign(b))return 0;const w1=2*h1+h0,w2=h1+2*h0;return (w1+w2)/(w1/a+w2/b)}
export function smoothFootballReplayBall(clip,tick,ball){
 const frames=clip?.frames;if(!ball||!frames||frames.length<2)return ball;
 let i=1;while(i<frames.length&&frames[i].tick<tick)i++;if(i>=frames.length)return ball;
 const a=frames[i-1],b=frames[i],p=frames[i-2],q=frames[i+1],h=b.tick-a.tick;if(!(h>0))return ball;
 const t=Math.max(0,Math.min(1,(tick-a.tick)/h)),t2=t*t,t3=t2*t,out={...ball};
 for(const [k,key] of [[0,'x'],[1,'z'],[2,'rollX'],[3,'rollZ']]){
  const x=a.ball[k],y=b.ball[k],d=(y-x)/h;if(!Number.isFinite(d))continue;
  const hp=p?a.tick-p.tick:0,hq=q?q.tick-b.tick:0;
  const m0=hp>0?tangent((x-p.ball[k])/hp,d,hp,h):d,m1=hq>0?tangent(d,(q.ball[k]-y)/hq,h,hq):d;
  const v=x*(2*t3-3*t2+1)+m0*h*(t3-2*t2+t)+y*(-2*t3+3*t2)+m1*h*(t3-t2);
  out[key]=Math.max(Math.min(x,y),Math.min(Math.max(x,y),v));
 }
 return out;
}
