// Deterministic snow burst: authoritative impact location, simulated tick clock.
// Shared by live, online-interpolated and replay views; no accumulating emitters.
export const SNOW_HIT_LIFE=30;
export const SNOW_HIT_PARTICLES=8;
export const SNOW_HIT_MAX=8;
export function snowHitParticles(state,mode,emit){
 if(!state||!(state.phase==='play'||state.phase==='goal'||mode==='replay')||!Array.isArray(state.ballHits))return;
 const tick=state.tick;
 if(!Number.isFinite(tick))return;
 for(const hit of state.ballHits.filter(h=>Array.isArray(h)&&h.length===6&&h.every(Number.isFinite)&&h[0]<=tick&&tick-h[0]<SNOW_HIT_LIFE).slice(-SNOW_HIT_MAX)){
  const [start,x,z,nx,nz,power]=hit,age=(tick-start)/SNOW_HIT_LIFE;
  if(age<0||age>=1)continue;
  for(let i=0;i<SNOW_HIT_PARTICLES;i++){
   const angle=i*Math.PI*2/SNOW_HIT_PARTICLES+start*.618,spread=.35+((i*7+3)%9)*.07;
   const drift=(.3+age*1.35)*(.65+Math.min(1,Math.max(0,power))*.35);
   const lift=Math.sin(age*Math.PI*.8)*(.95+(i%3)*.20);
   emit(x+(Math.cos(angle)*spread+nx*.32)*drift,.54+lift+(i%3)*.10,z+(Math.sin(angle)*spread+nz*.32)*drift,
    (.76+age*1.25)*(.82+(i%3)*.13),Math.min(1,age*8+.25)*Math.pow(1-age,1.65)*.86);
  }
 }
}
export function createSnowHitTexture(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
 const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,30,2,32,32,31);
 g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.38,'rgba(250,253,255,.92)');
 g.addColorStop(.67,'rgba(174,201,222,.72)');g.addColorStop(1,'rgba(131,165,191,0)');
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return canvas;
}
