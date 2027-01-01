// Original, precomputed asphalt albedo. All wear lives in one mipmapped
// 512² diffuse texture on the existing opaque road mesh (one fetch, no decals,
// no per-frame work). The UV direction follows the course and its corners.
const SIZE=512;
const TAU=Math.PI*2;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const STYLE=Object.freeze({
 sunset:{seed:411,base:[91,96,101],rubber:24,patchTone:17,grain:18},
 london:{seed:853,base:[72,79,91],rubber:20,patchTone:23,grain:16},
 cliff:{seed:196,base:[94,100,103],rubber:24,patchTone:15,grain:24},
 // Approximate the previous runway's color when illuminated, avoiding an
 // artificial dark band across the airfield runway/apron intersections.
 topgear:{seed:1973,base:[85,86,84],rubber:12,patchTone:12,grain:16},
 // Same grey mean and world coordinates as Heathfield's original village tile.
 heathfield:{seed:416,base:[125,124,122],rubber:9,patchTone:16,grain:21}
});
function periodicNoise(size,n,r){
 const a=Float32Array.from({length:n*n},r),out=new Float32Array(size*size);
 for(let y=0;y<size;y++){
  const fy=y*n/size,iy=Math.floor(fy),v=smooth(fy-iy),k=(iy+1)%n;
  for(let x=0;x<size;x++){
   const fx=x*n/size,ix=Math.floor(fx),u=smooth(fx-ix),j=(ix+1)%n;
   out[y*size+x]=(a[iy*n+ix]*(1-u)+a[iy*n+j]*u)*(1-v)+(a[k*n+ix]*(1-u)+a[k*n+j]*u)*v;
  }
 }return out;
}
export function roadSurfacePixels(track,size=SIZE){
 const style=STYLE[track]||STYLE.sunset,r=rng(style.seed),coarse=periodicNoise(size,5,r),mid=periodicNoise(size,23,r),fine=periodicNoise(size,98,r),data=new Uint8Array(size*size*4);
 const patches=Array.from({length:track==='heathfield'?9:5},()=>({x:r(),y:r(),w:.012+r()*.055,h:.018+r()*.072,angle:(r()-.5)*.8,tone:(r()<.8?-1:1)*(.42+r()*.58)})).map(p=>({...p,c:Math.cos(p.angle),s:Math.sin(p.angle)}));
 const cracks=Array.from({length:9},()=>({x:r(),y:r(),len:.07+r()*.19,slope:(r()-.5)*.30,bend:.002+r()*.006,phase:r()*TAU,shade:.7+r()*.3}));
 // Direction-aligned longitudinal rubber trails gently wander, fade and
 // overlap in pairs. Their lanes are fractional, so they follow every bend.
 const pairs=track==='heathfield'?[]:[.28,.50,.72].map((x,i)=>({x,phase:r()*TAU*2,span:track==='topgear'?.029:.032,amount:.58+r()*.42}));
 // Rasterize sparse repairs into temporary bake maps. This keeps startup
 // work linear in pixels rather than scanning every decal for every texel.
 const wear=new Float32Array(size*size);
 const at=(x,y)=>((y%size+size)%size)*size+(x%size+size)%size;
 for(const p of patches){
  const rx=(p.w+p.h)*size*1.08,ry=rx,cx=p.x*size,cy=p.y*size;
  for(let y=Math.floor(cy-ry);y<=Math.ceil(cy+ry);y++)for(let x=Math.floor(cx-rx);x<=Math.ceil(cx+rx);x++){
   const i=at(x,y),dx=x/size-p.x,dy=y/size-p.y;
   const ax=Math.abs((dx*p.c-dy*p.s)/p.w),ay=Math.abs((dx*p.s+dy*p.c)/p.h);
   const edge=Math.max(ax,ay)+(fine[i]-.5)*.13;
   if(edge<1.04)wear[i]+=p.tone*style.patchTone*(1-smooth((edge-.89)/.15))+(edge>.91&&edge<.98?-.8:0);
  }
 }
 for(const c of cracks){
  const cx=c.x*size;
  for(let x=Math.ceil(cx-c.len*.5*size);x<=Math.floor(cx+c.len*.5*size);x++){
   const dx=x/size-c.x,fade=1-smooth((Math.abs(dx)/(c.len/2)-.60)/.4);
   const cy=(c.y+dx*c.slope+c.bend*Math.sin(dx*85+c.phase))*size;
   for(let y=Math.floor(cy-.006*size);y<=Math.ceil(cy+.006*size);y++){
    const i=at(x,y),dist=Math.abs((y-cy)/size-(fine[i]-.5)*.0023);
    if(dist<.004)wear[i]+=fade*c.shade*(-12*(1-smooth(dist/.0019))+2*(1-smooth(Math.abs(dist-.0027)/.0013)));
   }
  }
 }
 for(const p of pairs)for(let y=0;y<size;y++){
  const v=y/size,fade=.16+.84*smooth(.5+.5*Math.sin(TAU*v+p.phase+.45*Math.sin(TAU*v*2+p.phase)));
  const center=p.x+.012*Math.sin(TAU*v+p.phase)+.006*Math.sin(TAU*v*3+p.phase);
  for(let x=Math.floor((center-p.span-.019)*size);x<=Math.ceil((center+p.span+.019)*size);x++){
   const u=x/size,i=y*size+x;
   const pair=Math.min(Math.abs(u-center-p.span),Math.abs(u-center+p.span));
   const rubber=1-smooth(pair/.0085),haze=1-smooth(pair/.019);
   wear[i]-=style.rubber*fade*p.amount*(rubber*.51+haze*.24)*(.68+.32*mid[i]);
  }
 }
 for(let i=0;i<size*size;i++){
  const stone=(r()-.5)*style.grain,mottle=(coarse[i]-.5)*18+(mid[i]-.5)*11+(fine[i]-.5)*13,k=i*4;
  const vout=mottle+stone+wear[i];
  for(let channel=0;channel<3;channel++)data[k+channel]=Math.round(clamp(style.base[channel]+vout,0,255));
  data[k+3]=255;
 }return data;
}
const cache=new WeakMap();
export function circuitRoadTexture(THREE,track){
 let map=cache.get(THREE);if(!map){map=new Map();cache.set(THREE,map)}
 if(map.has(track))return map.get(track);
 const texture=new THREE.DataTexture(roadSurfacePixels(track),SIZE,SIZE,THREE.RGBAFormat);
 texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=THREE.ClampToEdgeWrapping;texture.wrapT=THREE.RepeatWrapping;
 texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
 texture.generateMipmaps=true;texture.anisotropy=2;texture.needsUpdate=true;
 texture.name='Baked circuit asphalt: '+track;map.set(track,texture);return texture;
}
// Build a length-corrected UV ribbon once. An integral number of repeated
// tiles means there is no change of texture phase at the start/finish seam.
export function circuitRoadUVs(positions,tileLength=38){
 const count=positions.length/6,lengths=new Float64Array(count);let length=0;
 for(let i=1;i<count;i++){
  const a=(i-1)*6,b=i*6;
  const dx=(positions[b]+positions[b+3]-positions[a]-positions[a+3])*.5;
  const dz=(positions[b+2]+positions[b+5]-positions[a+2]-positions[a+5])*.5;
  length+=Math.hypot(dx,dz);lengths[i]=length;
 }
 const repeats=Math.max(1,Math.round(length/tileLength)),uv=new Float32Array(count*4);
 for(let i=0;i<count;i++){const v=length>0?lengths[i]/length*repeats:0;uv.set([0,v,1,v],i*4)}
 return uv;
}
