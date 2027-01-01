// Heathfield street scenery: an original, game-scaled interpretation of the
// public road character. No photographs, addresses, house numbers, identifying
// private buildings or third-party map tiles are embedded in this track.
import {HEATHFIELD_GUIDE_TURNS} from './heathfield-route.js';
const TAU=Math.PI*2;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const wrap=t=>((t%1)+1)%1;
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const pattern=(size,cells,rand)=>{
 const a=Float32Array.from({length:cells*cells},rand),out=new Float32Array(size*size);
 for(let y=0;y<size;y++){const fy=y*cells/size,iy=Math.floor(fy),qy=fy-iy,v=qy*qy*(3-2*qy);
  for(let x=0;x<size;x++){const fx=x*cells/size,ix=Math.floor(fx),qx=fx-ix,u=qx*qx*(3-2*qx),j=(ix+1)%cells,k=(iy+1)%cells;
   out[y*size+x]=(a[iy*cells+ix]*(1-u)+a[iy*cells+j]*u)*(1-v)+(a[k*cells+ix]*(1-u)+a[k*cells+j]*u)*v;
  }}
 return out;
};
const textureCache=new WeakMap();
function tile(THREE,name,size,draw){
 if(typeof document==='undefined')return null;
 let cache=textureCache.get(THREE);if(!cache){cache={};textureCache.set(THREE,cache)}
 if(cache[name])return cache[name];
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size;draw(canvas.getContext('2d'),size);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=2;cache[name]=tex;return tex;
}
// Worn grey British asphalt, small aggregate and old tar repairs. Root sets
// UVs in world units, so the original tile repeats naturally over inclines.
export function heathfieldAsphaltTexture(THREE){return tile(THREE,'asphalt',512,(c,n)=>{
 const r=rng(416),coarse=pattern(n,5,r),fine=pattern(n,74,r),mid=pattern(n,24,r),im=c.createImageData(n,n);
 for(let i=0;i<n*n;i++){const v=123+(coarse[i]-.5)*21+(mid[i]-.5)*10+(fine[i]-.5)*20+(r()-.5)*30,k=i*4;
  im.data[k]=v+2;im.data[k+1]=v+1;im.data[k+2]=v-1;im.data[k+3]=255}
 c.putImageData(im,0,0);
 for(let i=0;i<10;i++){
  const x=r()*n,y=r()*n,w=12+r()*75,h=25+r()*55;for(const dx of [-n,0,n])for(const dy of [-n,0,n]){
   c.fillStyle='rgba(69,70,67,.11)';c.fillRect(x+dx,y+dy,w,h);
  }
 }
 for(let i=0;i<11;i++){let x=r()*n,y=r()*n;const pts=[[x,y]];
  for(let j=0;j<4;j++){x+=6+r()*16;y+=(r()-.5)*17;pts.push([x,y]);}
  for(const dx of [-n,0,n])for(const dy of [-n,0,n]){
   c.beginPath();c.moveTo(pts[0][0]+dx,pts[0][1]+dy);for(const p of pts.slice(1))c.lineTo(p[0]+dx,p[1]+dy);c.lineWidth=.7+r()*.6;c.strokeStyle='rgba(31,32,31,.19)';c.stroke();
  }
 }
});}
export function heathfieldPavementTexture(THREE){return tile(THREE,'pavement',256,(c,n)=>{
 const r=rng(829),im=c.createImageData(n,n),m=pattern(n,11,r);
 for(let i=0;i<n*n;i++){const v=190+(m[i]-.5)*24+(r()-.5)*27,k=i*4;im.data[k]=v+3;im.data[k+1]=v+1;im.data[k+2]=v-4;im.data[k+3]=255}
 c.putImageData(im,0,0);
 // Concrete slab joints, not a strong checkerboard. Muted and worn edges.
 for(let y=0;y<n;y+=64){c.fillStyle='rgba(55,58,57,.25)';c.fillRect(0,y,n,1);c.fillStyle='rgba(255,255,255,.14)';c.fillRect(0,y+1,n,1);for(let x=-64+(y/64%2)*32;x<n;x+=128){c.fillStyle='rgba(68,70,66,.23)';c.fillRect(x,y,1,64);}}
});}
export function heathfieldWoodTexture(THREE){return tile(THREE,'wood',256,(c,n)=>{
 const r=rng(127),im=c.createImageData(n,n),g=pattern(n,19,r),tones=Array.from({length:8},()=>r()*25-12);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,k=i*4,p=Math.floor(x/32),grain=5*Math.sin(x*2.15+.13*y+8*g[i]),edge=(x%32)<2?-35:((x%32)===2?12:0),v=155+tones[p]+grain+10*g[i]+edge+(r()-.5)*13;im.data[k]=v+7;im.data[k+1]=v+1;im.data[k+2]=v-8;im.data[k+3]=255}
 c.putImageData(im,0,0);
 for(let x=16;x<n;x+=32){const y=20+r()*210;c.strokeStyle='rgba(60,55,43,.22)';c.lineWidth=1;c.beginPath();c.ellipse(x,y,2,7,0,0,TAU);c.stroke();}
});}
function brickTexture(THREE){const t=tile(THREE,'brick',256,(c,n)=>{
 const r=rng(703);c.fillStyle='#d2c7b6';c.fillRect(0,0,n,n);
 for(let row=0;row<16;row++)for(let x=-32+(row%2)*16;x<n;x+=32){
  const b=r();c.fillStyle='rgb('+Math.round(170+b*45)+','+Math.round(95+b*44)+','+Math.round(70+b*41)+')';c.fillRect(x+1,row*16+1,30,14);
  c.fillStyle='rgba(59,41,35,.10)';c.fillRect(x+1,row*16+13,30,2);
 }
 for(let i=0;i<2800;i++){c.fillStyle=r()<.5?'rgba(48,28,18,.12)':'rgba(255,219,176,.12)';c.fillRect(r()*n,r()*n,1+r()*2,1+r()*2)}
});if(t)t.repeat.set(3,3);return t;}
function roofTexture(THREE){const t=tile(THREE,'roof',256,(c,n)=>{
 const r=rng(109);c.fillStyle='#574b42';c.fillRect(0,0,n,n);
 for(let y=0;y<n;y+=16)for(let x=-20+((y/16)%2)*10;x<n;x+=20){
  const q=70+r()*40;c.fillStyle='rgb('+Math.round(q+29)+','+Math.round(q+9)+','+Math.round(q-3)+')';c.fillRect(x+1,y+1,18,15);c.fillStyle='rgba(39,30,26,.32)';c.fillRect(x+1,y+14,18,2);
 }
});if(t)t.repeat.set(3,3);return t;}
function sashTexture(THREE){return tile(THREE,'sash',128,(c,n)=>{
 c.fillStyle='#efebe3';c.fillRect(0,0,n,n);c.fillStyle='#c4c0b8';c.fillRect(8,8,n-16,n-16);
 const g=c.createLinearGradient(14,14,98,115);g.addColorStop(0,'#708c9d');g.addColorStop(.45,'#53707c');g.addColorStop(1,'#394f5e');
 c.fillStyle=g;c.fillRect(12,12,n-24,n-25);c.fillStyle='rgba(206,219,222,.24)';c.fillRect(17,17,10,94);
 c.fillStyle='#eeeae0';c.fillRect(60,10,8,109);c.fillRect(10,60,109,6);c.fillRect(0,118,n,10);
});}
function doorTexture(THREE){return tile(THREE,'door',128,(c,n)=>{
 c.fillStyle='#f0ebe1';c.fillRect(0,0,n,n);c.fillStyle='#334451';c.fillRect(12,4,n-24,n-4);
 c.fillStyle='#778b97';c.fillRect(22,13,84,44);c.fillStyle='#dcdad2';c.fillRect(62,11,4,48);c.fillRect(19,33,90,3);
 c.fillStyle='#26353d';for(const x of [24,68])for(const y of [70,94])c.fillRect(x,y,32,19);
 c.fillStyle='#c3b596';c.fillRect(95,66,10,4);
});}
function grassTexture(THREE){return tile(THREE,'grass',256,(c,n)=>{
 const r=rng(1097),m=pattern(n,9,r),im=c.createImageData(n,n);
 for(let i=0;i<n*n;i++){const v=165+(m[i]-.5)*30+(r()-.5)*42,k=i*4;im.data[k]=v-18;im.data[k+1]=v+5;im.data[k+2]=v-45;im.data[k+3]=255}
 c.putImageData(im,0,0);
});}
function leafTexture(THREE){return tile(THREE,'leaf',128,(c,n)=>{
 const r=rng(701);c.fillStyle='#91a562';c.fillRect(0,0,n,n);
 for(let i=0;i<900;i++){
  const x=r()*n,y=r()*n,v=Math.floor(75+r()*95),s=.4+r()*2.1;
  c.fillStyle='rgba('+Math.round(v*.76)+','+Math.round(v*1.05)+','+Math.round(v*.53)+',.57)';
  c.beginPath();c.ellipse(x,y,s,s*.42,r()*TAU,0,TAU);c.fill();
 }
});}
function lineGeometry(THREE,positions,uv,indices){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
function pitchedRoof(THREE){
 // Two pitched planes, normalized to footprint 1x1 and ridge height 1.
 const p=[-.5,0,-.5,.5,0,-.5,-.5,1,0,.5,1,0,-.5,0,.5,.5,0,.5],uv=[0,0,1,0,0,.5,1,.5,0,1,1,1];
 return lineGeometry(THREE,p,uv,[0,2,1,1,2,3,2,4,3,3,4,5]);
}
function hippedRoof(THREE){
 const p=[-.5,0,-.5,.5,0,-.5,.5,0,.5,-.5,0,.5,-.28,1,0,.28,1,0],uv=[0,0,1,0,1,1,0,1,.22,.5,.78,.5];
 return lineGeometry(THREE,p,uv,[0,4,1,1,4,5,1,5,2,2,5,3,3,5,4,3,4,0]);
}
function showroomSign(THREE){return tile(THREE,'hks-sign',256,(c,n)=>{
 c.fillStyle='#e6e5dd';c.fillRect(0,0,n,n);
 c.fillStyle='#15293f';c.beginPath();c.arc(128,110,83,0,TAU);c.fill();
 c.fillStyle='#f5f6f3';c.font='bold 56px Georgia,serif';c.textAlign='center';c.textBaseline='middle';c.fillText('HKS',128,111);
 c.font='11px Arial,sans-serif';c.fillText('INTERIORS',128,146);
 c.fillStyle='#22313e';c.font='bold 16px Arial,sans-serif';c.fillText('KITCHENS',128,217);
});}
function townSignTexture(THREE){return tile(THREE,'town-sign',256,(c,n)=>{
 c.fillStyle='#e8e8e0';c.fillRect(0,0,n,n);
 c.strokeStyle='#292d2a';c.lineWidth=7;c.beginPath();c.moveTo(7,249);c.lineTo(7,45);
 c.bezierCurveTo(7,39,20,39,37,38);c.bezierCurveTo(66,38,91,8,128,8);
 c.bezierCurveTo(165,8,190,38,219,38);c.bezierCurveTo(236,39,249,39,249,45);c.lineTo(249,249);c.closePath();c.stroke();
 c.fillStyle='#ab4543';c.beginPath();c.moveTo(109,23);c.lineTo(147,23);c.lineTo(145,49);c.quadraticCurveTo(141,59,128,70);c.quadraticCurveTo(115,61,111,49);c.closePath();c.fill();
 c.fillStyle='#dfc7a6';c.fillRect(111,37,34,3);c.fillRect(120,47,15,2);c.fillRect(125,45,3,10);
 c.fillStyle='#1f2426';c.font='bold 31px Arial,sans-serif';c.textAlign='center';c.fillText('HEATHFIELD',128,124);
 c.fillStyle='#266eb4';c.fillRect(29,145,18,33);c.fillStyle='#fff';c.fillRect(47,145,18,33);c.fillStyle='#bb3940';c.fillRect(65,145,18,33);
 c.fillStyle='#282e30';c.font='bold 20px Arial,sans-serif';c.fillText('Twinned with',164,170);c.font='bold 21px Arial,sans-serif';c.fillText('Forges - Les - Eaux',128,221);
});}
function townSignGeo(THREE){
 // Shallow arched upper edge, two-sided board, UV follows its silhouette.
 const p=[],uv=[],idx=[];for(let i=0;i<=20;i++){const x=i/20-.5,h=.36+.14*Math.pow(Math.cos(x*Math.PI),2);p.push(x,-.5,0,x,h,0);uv.push(.5-x,0,.5-x,h+.5);}
 for(let i=0;i<20;i++){const j=i*2;idx.push(j,j+1,j+2,j+1,j+3,j+2);}
 return lineGeometry(THREE,p,uv,idx);
}
function heathfieldSky(THREE){
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=1024;c.height=512;const ctx=c.getContext('2d'),im=ctx.createImageData(1024,512),rand=rng(93371),large=pattern(512,10,rand),medium=pattern(512,30,rand),detail=pattern(512,62,rand);
 for(let y=0;y<512;y++)for(let x=0;x<1024;x++){
  const sv=y/512,a=clamp(sv/.50),ix=Math.min(511,Math.floor(x*.5)),idx=y*512+ix;
  const cr=(large[idx]*.67+medium[idx]*.24+detail[idx]*.09),band=clamp((.52-sv)*6)*clamp(sv*8);
  const cloud=clamp((cr-.49)/.17)*band,shade=clamp((medium[idx]-.25)*1.4),white=198+48*shade,k=(y*1024+x)*4;
  const base=[119+70*a,167+44*a,211+21*a];
  for(let i=0;i<3;i++)im.data[k+i]=base[i]*(1-cloud)+(white+i*3)*cloud;
  im.data[k+3]=255;
 }
 ctx.putImageData(im,0,0);const tex=new THREE.CanvasTexture(c);tex.mapping=THREE.EquirectangularReflectionMapping;tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
function gables(THREE){
 return lineGeometry(THREE,[-.5,0,-.5,-.5,0,.5,-.5,1,0,.5,0,-.5,.5,1,0,.5,0,.5],[0,0,1,0,.5,1,0,0,.5,1,1,0],[0,1,2,3,4,5]);
}
function junctionBranches(frame,widthAt){
 const t=HEATHFIELD_GUIDE_TURNS[0].t,apex=frame(t-.008),approach=frame(t-.026);
 const tx=approach.tan.x,tz=approach.tan.z;
 return [{x:apex.p.x,z:apex.p.z,tx,tz,w:13.8,length:50},{x:apex.p.x,z:apex.p.z,tx:-tz,tz:tx,w:8.2,length:42}];
}
function routeSamples(frame,widthAt,alleyWeight){
 const N=1100;
 return Array.from({length:N},(_,i)=>{const t=i/N,f=frame(t);return {t,x:f.p.x,z:f.p.z,y:f.p.y,tx:f.tan.x,tz:f.tan.z,nx:f.normal.x,nz:f.normal.z,w:widthAt(t),wood:alleyWeight(t)}});
}
const cyclicGap=(a,b)=>Math.abs(wrap(a-b+.5)-.5);
// Independent geometry selection for tests and no private map data.
// We conservatively reserve a circle containing each visible house, tree,
// or street furniture object and test against the whole road, not just
// adjacent samples. This keeps scenery out of two nearby branches.
export function planHeathfieldScenery(frame,widthAt,alleyWeight){
 const samples=routeSamples(frame,widthAt,alleyWeight),branches=junctionBranches(frame,widthAt),r=rng(73713),houses=[],trees=[],furniture=[],hedges=[];
 const p=(s,side,dist)=>({x:s.x+s.nx*side*dist,z:s.z+s.nz*side*dist,y:s.y,t:s.t,side,yaw:Math.atan2(s.nx*side,s.nz*side)});
 function clear(x,z,radius,margin=0){return samples.every(s=>Math.hypot(x-s.x,z-s.z)>s.w/2+radius+margin)&&branches.every(b=>{const u=clamp((x-b.x)*b.tx+(z-b.z)*b.tz,0,b.length);return Math.hypot(x-b.x-u*b.tx,z-b.z-u*b.tz)>b.w/2+radius+margin;})}
 const junction=HEATHFIELD_GUIDE_TURNS[0].t,landmarkT=wrap(junction-.020),landmarkF=frame(landmarkT),landmarkSide=-1,landmarkRadius=7.3;
 const showroom={t:landmarkT,side:landmarkSide,x:landmarkF.p.x+landmarkF.normal.x*landmarkSide*14.45,z:landmarkF.p.z+landmarkF.normal.z*landmarkSide*14.45,yaw:Math.atan2(landmarkF.normal.x*landmarkSide,landmarkF.normal.z*landmarkSide),radius:landmarkRadius};
 const signF=frame(junction-.031),townSign={x:signF.p.x-signF.normal.x*(widthAt(junction-.031)/2+1.95),z:signF.p.z-signF.normal.z*(widthAt(junction-.031)/2+1.95),yaw:Math.atan2(signF.tan.x,signF.tan.z),t:junction-.031};
 const shopClear=(x,z,rad=0)=>Math.hypot(x-showroom.x,z-showroom.z)>showroom.radius+rad+1&&Math.hypot(x-townSign.x,z-townSign.z)>rad+1.5;
 const metreIndex=[0];for(let i=1;i<samples.length;i++)metreIndex.push(metreIndex[i-1]+Math.hypot(samples[i].x-samples[i-1].x,samples[i].z-samples[i-1].z));
 const length=metreIndex.at(-1)+Math.hypot(samples.at(-1).x-samples[0].x,samples.at(-1).z-samples[0].z);
 function sampleAtDistance(m){const d=wrap(m/length)*length;let lo=0,hi=samples.length;while(hi-lo>1){const mid=(lo+hi)>>1;if(metreIndex[mid]<=d)lo=mid;else hi=mid}return samples[lo];}
 for(let side of [-1,1]){
  for(let d=7+r()*18;d<length-8;d+=11+r()*9){
   const s=sampleAtDistance(d);if(s.wood>.02)continue;
   const width=5.5+r()*3.3,depth=5.4+r()*2.0,radius=Math.hypot(width,depth)/2+.5;
   const h=p(s,side,s.w/2+2.0+radius+r()*3.0);
   if(!clear(h.x,h.z,radius,1.3)||!shopClear(h.x,h.z,radius)||houses.some(v=>Math.hypot(v.x-h.x,v.z-h.z)<v.radius+radius+.8))continue;
   houses.push({...h,width,depth,radius,floors:r()<.78?2:1,style:r()<.58?'brick':'render',roof:r(),garage:r()<.22,shade:r()});
  }
  for(let d=3;d<length;d+=sSpacing(d)){
   const s=sampleAtDistance(d),inside=s.wood>.17;
   const size=inside?1.0+r()*.45:.62+r()*.75;
   const dist=inside?s.w/2+2.6+r()*3.0:s.w/2+4.1+r()*11;
   const tr=p(s,side,dist),radius=inside?1.2:2*size;
   if(!clear(tr.x,tr.z,radius,inside?.1:1.2)||!shopClear(tr.x,tr.z,radius)||houses.some(h=>Math.hypot(h.x-tr.x,h.z-tr.z)<h.radius+radius+.7)||trees.some(h=>Math.hypot(h.x-tr.x,h.z-tr.z)<1.6*(size+h.size)))continue;
   trees.push({...tr,size,inside,shade:r()});
  }
  // Dense trimmed hedges and shrubs at varying setbacks; keep entrances open.
  for(let d=3+r()*3;d<length;d+=5+r()*3){
   const s=sampleAtDistance(d);if(s.wood>.12||r()<.20)continue;
   const v=p(s,side,s.w/2+2.0+r()*1.8),radius=1.15;
   if(!clear(v.x,v.z,radius,.30)||!shopClear(v.x,v.z,radius)||houses.some(h=>Math.hypot(h.x-v.x,h.z-v.z)<h.radius+radius))continue;
   hedges.push({...v,radius,height:.85+r()*.85,length:1.5+r()*2.5,shade:r()});
  }
  // Lamps on public tarmac sections, telegraph poles on narrower streets.
  for(let d=11+side*5;d<length;d+=27+r()*17){
   const s=sampleAtDistance(d);if(s.wood>.01)continue;
   const v=p(s,side,s.w/2+1.35);
   if(clear(v.x,v.z,.2,.35)&&shopClear(v.x,v.z,.2))furniture.push({...v,kind:s.w>=10?'lamp':'pole'});
  }
 }
 function sSpacing(d){return sampleAtDistance(d).wood>.05?4.0+r()*3.0:11+r()*7.0}
 // Public junction-side context: houses line the additional approaches,
 // avoiding blank fields immediately behind the Fiveways traffic lights.
 for(const b of branches)for(const side of [-1,1])for(const d of [16,33,47]){
  const width=6.8+r()*1.7,depth=6.0+r()*1.4,rad=Math.hypot(width,depth)/2+.5,gap=b.w/2+rad+2.2,
   x=b.x+b.tx*d-b.tz*side*gap,z=b.z+b.tz*d+b.tx*side*gap;
  if(!clear(x,z,rad,1.3)||!shopClear(x,z,rad)||houses.some(h=>Math.hypot(h.x-x,h.z-z)<h.radius+rad+1)||trees.some(h=>Math.hypot(h.x-x,h.z-z)<h.size+rad+1))continue;
  houses.push({x,z,t:HEATHFIELD_GUIDE_TURNS[0].t+.022,side,yaw:Math.atan2(-b.tz*side,b.tx*side),width,depth,radius:rad,floors:2,style:r()<.68?'brick':'render',roof:r(),garage:false,shade:r()});
 }
 // One small UK bus stop and traffic lights near the transition from broad
 // main road to residential lanes (all generic, no precise address/labels).
 // Four heads at the Fiveways corner, two directional phases. Move
 // a head outwards only if another leg of the course would intersect it.
 for(const [group,t] of [[0,junction-.015],[1,junction+.019]])for(const side of [-1,1]){
  const f=frame(t),s={t,x:f.p.x,z:f.p.z,nx:f.normal.x,nz:f.normal.z,w:widthAt(t)};
  for(let gap=.85;gap<=4.2;gap+=.45){const v=p(s,side,s.w/2+gap);if(clear(v.x,v.z,.22,.12)&&shopClear(v.x,v.z,.18)){
   v.yaw=Math.atan2(f.tan.x,f.tan.z)+(group===1?Math.PI:0);furniture.push({...v,kind:'signal',group});break;
  }}
 }
 const stop=sampleAtDistance(length*.17),sign=p(stop,1,stop.w/2+1.4);if(stop.wood<.01&&clear(sign.x,sign.z,.24,.25))furniture.push({...sign,kind:'bus'});
 return {samples,houses,trees,hedges,furniture,length,showroom,townSign,branches};
}
export function addHeathfieldScenery(THREE,scene,mesh,frame,widthAt,elevation,alleyWeight){
 const childrenBefore=scene.children.length,plan=planHeathfieldScenery(frame,widthAt,alleyWeight),samples=plan.samples,r=rng(4189);
 const mat=(name,color,map=null,roughness=1)=>new THREE.MeshStandardMaterial({name,color,map,roughness,flatShading:true});
 const materials={
  wall:mat('rough cream render',0xffffff),brick:mat('weathered brickwork',0xffffff,brickTexture(THREE)),
  roof:mat('aged clay roof tile',0xffffff,roofTexture(THREE)),pave:mat('old stone and concrete',0xffffff,heathfieldPavementTexture(THREE)),
  dark:mat('dark iron and glazing',0x26323a),glass:mat('cloudy window glass',0x819caa,null,.4),wood:mat('weathered timber',0xffffff,heathfieldWoodTexture(THREE)),
  foliage:mat('mixed leafy foliage',0xffffff,leafTexture(THREE)),bark:mat('bark and utility wood',0xffffff,heathfieldWoodTexture(THREE)),
  sash:mat('painted sash windows',0xffffff,sashTexture(THREE)),door:mat('painted residential doors',0xffffff,doorTexture(THREE)),metal:mat('painted street furniture',0xffffff),green:mat('signal green lamp',0x51a641),signal:mat('signal housing',0x222528),hks:mat('HKS showroom sign',0xffffff,showroomSign(THREE)),townSign:mat('Heathfield welcome sign',0xffffff,townSignTexture(THREE))
 };
 // Low triangles, few spatially partitioned instanced batches, color tint
 // per instance rather than extra materials or a scene object per window.
 const geos={box:new THREE.BoxGeometry(1,1,1),townSign:townSignGeo(THREE),roof:pitchedRoof(THREE),hipped:hippedRoof(THREE),gable:gables(THREE),trunk:new THREE.CylinderGeometry(.32,.5,1,6),leaf:new THREE.DodecahedronGeometry(1,0),sphere:new THREE.IcosahedronGeometry(1,0)};
 materials.townSign.side=THREE.DoubleSide;
 const batches=new Map(),color=new THREE.Color(),dummy=new THREE.Object3D();
 const row=(g,m,x,y,z,sx,sy,sz,yaw=0,tint=0xffffff,tilt=0)=>{
  const key=[g,m,Math.floor(x/105),Math.floor(z/105)].join('/');
  if(!batches.has(key))batches.set(key,{g,m,rows:[]});
  batches.get(key).rows.push([x,y,z,sx,sy,sz,yaw,tint,tilt]);
 };
 function house(h){
  const {x,z,width:w,depth:d,yaw:a}=h,by=elevation(x,z),height=h.floors===2?5.5:3.2,c=Math.cos(a),s=Math.sin(a),body=h.style==='brick'?'brick':'wall';
  const tint=h.style==='brick'?(h.shade<.35?0xa88b84:h.shade>.7?0xdac3aa:0xffffff):(h.shade<.35?0xc7bca9:h.shade>.7?0xf0e6ce:0xe5e2d7);
  function local(g,m,lx,y,lz,wx,hy,dz,t=0xffffff,rot=0){row(g,m,x+lx*c+lz*s,by+y,z-lx*s+lz*c,wx,hy,dz,a+rot,t);}
  local('box','pave',0,-.48,0,w+.4,1.0,d+.4,0x99938c);
  local('box',body,0,height/2-.08,0,w,height+.16,d,tint);
  const roofHeight=1.3+h.roof*.7;
  local('roof','roof',0,height-.05,0,w+.55,roofHeight,d+.6,h.roof<.5?0xbca38f:0x9d8985);
  local('gable',body,0,height-.035,0,w,roofHeight,d,tint);
  local('box','dark',0,height-.04,-d*.5-.22,w+.40,.09,.12,0xaaa7a0);
  if(h.floors===2||r()<.45){
   local('box','brick',w*.30,height+roofHeight*.72,-.1,.66,1.50,.65,0xc9b0a0);
   local('box','dark',w*.30,height+roofHeight*.72+.74,-.1,.79,.12,.76);
  }
  const front=-d/2-.045;
  function window(xw,yw,ww=1.0,wh=1.1){
   // The original reflective window/mullion/sill texture is one instanced
   // shallow inset panel, rather than five independent meshes per window.
   local('box','sash',xw,yw,front,ww+.14,wh+.12,.13,0xffffff);
  }
  const doorX=h.shade>.5?-w*.28:w*.28;
  local('box','door',doorX,1.08,front,1.03,2.0,.12,0xffffff);
  local('box','pave',doorX,.05,front-.28,1.1,.22,.58);
  window(-doorX,1.47,Math.min(1.75,w*.28),1.17);
  if(h.floors===2){window(-w*.28,4.04,1.14,1.13);window(w*.28,4.04,1.14,1.13);}
  // Side window creates readable side elevations while cornering.
  if(r()<.74){
   local('box','sash',w/2+.025,1.58,.1,.12,1.03,1.0,0xffffff);
   if(h.floors===2)local('box','sash',w/2+.025,4.1,.1,.12,.99,.97,0xffffff);
  }
  // Small original gardens: stone paths and lawns, not copied footprints.
  const pathLength=1.35+r()*.75,walkZ=front-pathLength/2;
  const px=x+doorX*c+walkZ*s,pz=z-doorX*s+walkZ*c;
  if(samples.every(v=>Math.hypot(v.x-px,v.z-pz)>v.w/2+1.1))
   row('box','pave',px,elevation(px,pz)-.35,pz,.93,.12,pathLength,a,0xb9b4a9);
  if(h.shade<.43){const sx=x+Math.sin(a)*(-d*.5-1.6),sz=z+Math.cos(a)*(-d*.5-1.6);if(samples.every(v=>Math.hypot(v.x-sx,v.z-sz)>v.w/2+3.2)){row('box','wood',sx,elevation(sx,sz)+.07,sz,w*.67,.92,.11,a,0xc9bba2);}}
  if(h.garage&&h.shade>.28){
   const lx=(doorX<0?1:-1)*w*.52,lz=front-1.3,xp=x+lx*c+lz*s,zp=z-lx*s+lz*c;
   if(samples.every(v=>Math.hypot(v.x-xp,v.z-zp)>v.w/2+2.4)&&plan.houses.every(v=>v===h||Math.hypot(v.x-xp,v.z-zp)>v.radius+1.6)){
    const py=elevation(xp,zp)-.4,col=h.shade>.62?0xc3c8cc:0x65788a;
    row('box','metal',xp,py+.50,zp,1.48,.77,3.18,a,col);
    row('box','glass',xp,py+1.02,zp,1.24,.58,1.48,a);
    row('box','metal',xp,py+1.32,zp,1.20,.10,1.38,a,col);
    for(const wside of [-1,1])for(const zside of [-1,1])row('box','dark',xp+wside*.73*c+zside*1.05*s,py+.3,zp-wside*.73*s+zside*1.05*c,.27,.53,.53,a);
   }
  }
 }
 for(const h of plan.houses)house(h);
 // Hill House's recognisable public showroom: brick two-storey corner
 // structure, clay hipped roof, white vertical pilasters and glazed
 // showroom bays, navy HKS circular marks on cream fascias. Not copied
 // from imagery; original low-poly geometry and canvas artwork.
 {
  const h=plan.showroom,{x,z,yaw:a}=h,by=elevation(x,z),c=Math.cos(a),s=Math.sin(a),w=10.8,d=8.2,H=6.0;
  const local=(g,m,lx,y,lz,wx,hy,dz,t=0xffffff,rot=0)=>row(g,m,x+lx*c+lz*s,by+y,z-lx*s+lz*c,wx,hy,dz,a+rot,t);
  local('box','pave',0,-.34,0,w+.32,.85,d+.32,0xbab4a7);
  local('box','brick',0,H/2,0,w,H,d,0xd0a58e);
  local('hipped','roof',0,H,0,w+.55,2.7,d+.58,0xc2a38d);
  local('box','wall',0,H-.07,-d*.5-.14,w+.36,.16,.31,0xe8e0d4);
  local('box','wall',0,H-.07,d*.5+.14,w+.36,.16,.31,0xe8e0d4);
  for(const side of [-1,1]){
   local('box','wall',w/2*side,H-.07,0,.31,.16,d+.36,0xe8e0d4);
   // Front corner white columns and lintel details.
   local('box','wall',w*.475*side,2.0,-d/2-.09,.28,4.0,.2,0xeeeae0);
  }
  function glazedBay(lx,lz,ww,rot=0){
   const side=Math.abs(rot)>1,xx=(u)=>side?lx:lx+u,zz=(u)=>side?lz+u:lz;
   const box=(m,u,y,depth,wid,ht,dep,t)=>local('box',m,xx(u),y,zz(u)+(side?0:depth),side?dep:wid,ht,side?wid:dep,t);
   const ext=side?Math.sign(lx):0;
   if(side){
    local('box','wall',lx+ext*.04,1.57,lz,.12,2.9,ww+.30,0xeae6de);
    local('box','glass',lx+ext*.125,1.57,lz,.07,2.54,ww-.09,0xa7b3ab);
    for(const f of [-.32,0,.32])local('box','wall',lx+ext*.18,1.57,lz+f*ww,.045,2.54,.055,0xf3eee5);
    for(const y of [1.10,2.18])local('box','wall',lx+ext*.18,y,lz,.045,.07,ww,0xf3eee5);
    local('box','wall',lx+ext*.13,3.26,lz,.15,.51,ww+.25,0xeae7dc);
    // Box UV on outer face gives an actual readable HKS mark.
    local('box','hks',lx+ext*.225,3.26,lz,.04,.71,1.02);
   }else{
    box('wall',0,1.57,-.04,ww+.30,2.9,.12,0xece7df);
    box('glass',0,1.57,-.125,ww-.09,2.54,.07,0xa8bbb4);
    for(const f of [-.32,0,.32])box('wall',f*ww,1.57,-.18,.06,2.54,.038,0xf3eee5);
    for(const y of [1.10,2.18])box('wall',0,y,-.18,ww,.06,.038,0xf3eee5);
    box('wall',0,3.30,-.10,ww+.28,.61,.17,0xebe7df);
    box('hks',0,3.30,-.205,1.04,.76,.05,0xffffff);
   }
  }
  glazedBay(-2.8,-d/2,3.3);glazedBay(2.8,-d/2,3.3);
  glazedBay(-w/2,-2,3.0,Math.PI/2);glazedBay(-w/2,2,3.0,Math.PI/2);glazedBay(w/2,-2,3.0,Math.PI/2);glazedBay(w/2,2,3.0,Math.PI/2);
  // Dark navy entrance and cream vertical details, upper sash windows.
  local('box','wall',0,1.3,-d/2-.09,1.32,2.75,.21,0xf1eee4);
  local('box','metal',0,1.22,-d/2-.22,1.09,2.48,.09,0x1b4267);
  local('box','glass',0,1.55,-d/2-.285,.85,1.63,.055,0x93a8b5);
  for(const lx of [-3.2,0,3.2]){local('box','wall',lx,4.72,-d/2-.035,1.20,1.53,.08,0xf1ede2);local('box','glass',lx,4.72,-d/2-.085,1.02,1.34,.045);local('box','wall',lx,4.72,-d/2-.12,1.02,.06,.03,0xf1ede2);local('box','wall',lx,4.72,-d/2-.12,.05,1.34,.03,0xf1ede2);}
  for(const lz of [-2.8,0,2.8]){local('box','wall',-w/2-.035,4.72,lz,.08,1.53,1.20,0xf1ede2);local('box','glass',-w/2-.085,4.72,lz,.045,1.34,1.02);local('box','wall',-w/2-.12,4.72,lz,.03,.06,1.02,0xf1ede2);}
 }

 for(const tree of plan.trees){
  const base=elevation(tree.x,tree.z)-.38,s=tree.size,tint=tree.shade<.34?0x87aa64:tree.shade>.67?0xa0bd6a:0x789753,ht=3.8+s*2.0;
  row('trunk','bark',tree.x,base+ht*.43,tree.z,s*.64,ht*.85,s*.65,tree.yaw,0x82765f);
  row('leaf','foliage',tree.x,base+ht*.9,tree.z,2.05*s,2.40*s,2.03*s,tree.yaw,tint);
  row('leaf','foliage',tree.x+.8*s,base+ht*.8,tree.z-.3*s,1.62*s,1.7*s,1.56*s,tree.yaw+.4,tint);
  row('leaf','foliage',tree.x-.8*s,base+ht*.77,tree.z+.6*s,1.7*s,1.61*s,1.58*s,tree.yaw-.5,tint);
  if(tree.inside||tree.shade<.36)row('leaf','foliage',tree.x+.30*s,base+ht*1.15,tree.z+.20*s,1.35*s,1.55*s,1.40*s,tree.yaw+.8,0x91b46a);
 }
 for(const h of plan.hedges){
  const base=elevation(h.x,h.z)-.4,tint=h.shade<.5?0x759a53:0x6b8f4c;
  // Hedge front faces softly varied, rectangular trimming holds the
  // Sussex residential silhouette rather than uniform conifer rows.
  row('leaf','foliage',h.x,base+h.height*.50,h.z,h.length*.60,h.height*.66,.77,h.yaw,tint);
  if(h.length>2.85)row('leaf','foliage',h.x+Math.cos(h.yaw)*h.length*.24,base+h.height*.55,h.z-Math.sin(h.yaw)*h.length*.24,h.length*.40,h.height*.61,.73,h.yaw+.05,tint);
 }
 const signalLenses=[],lensGeo=new THREE.SphereGeometry(.10,8,6),lampColors=[0xea3c29,0xffbf2d,0x4cd45f];
 const offLamps=lampColors.map(color=>{const m=new THREE.MeshBasicMaterial({color});m.color.multiplyScalar(.14);return m});
 const onLamps=lampColors.map(color=>new THREE.MeshBasicMaterial({color}));
 for(const f of plan.furniture){
  const y=elevation(f.x,f.z)-.4;
  if(f.kind==='lamp'){
   row('trunk','metal',f.x,y+3.35,f.z,.13,6.7,.13,f.yaw,0x919797);
   const dx=-Math.sin(f.yaw)*.50,dz=-Math.cos(f.yaw)*.50;
   row('box','metal',f.x+dx,y+6.68,f.z+dz,.11,.10,1.15,f.yaw,0x999c95);
   row('box','pave',f.x+2*dx,y+6.67,f.z+2*dz,.31,.16,.51,f.yaw,0xe4dfcb);
  }else if(f.kind==='pole'){
   row('trunk','bark',f.x,y+3.6,f.z,.30,7.2,.30,0,0x927b60);
   row('box','bark',f.x,y+6.7,f.z,1.25,.10,.10,f.yaw,0x74634f);
  }else if(f.kind==='signal'){
   row('trunk','metal',f.x,y+1.85,f.z,.20,3.7,.20,0,0x313837);
   row('box','signal',f.x,y+3.18,f.z,.40,.99,.30,f.yaw);
   // Recessed lens hoods and three colored dynamic lamps facing drivers.
   const quartet=[];
   for(let k=0;k<3;k++){
    const hy=y+3.49-k*.31,fx=f.x-Math.sin(f.yaw)*.19,fz=f.z-Math.cos(f.yaw)*.19;
    row('box','signal',fx,hy+.105,fz,.23,.055,.13,f.yaw);
    const o=new THREE.Mesh(lensGeo,offLamps[k]);o.position.set(fx,hy,fz);o.rotation.y=f.yaw;o.scale.set(1,1,.45);o.name='Heathfield traffic signal lamp';scene.add(o);quartet.push(o);
   }
   signalLenses.push({group:f.group,lamps:quartet});
  }else{row('trunk','metal',f.x,y+1.25,f.z,.10,2.5,.10,0,0x6b8384);row('box','metal',f.x,y+2.43,f.z,.42,.30,.055,f.yaw,0xf0e5c6);row('box','metal',f.x,y+2.52,f.z-.033,.39,.09,.035,f.yaw,0x3b954d);}
 }
 // Grassy height field with a fine enough spacing to preserve the road
 // elevations. A conservative offset keeps underlying triangles under tarmac.
 const minX=Math.min(...samples.map(s=>s.x))-100,maxX=Math.max(...samples.map(s=>s.x))+100,minZ=Math.min(...samples.map(s=>s.z))-100,maxZ=Math.max(...samples.map(s=>s.z))+100;
 const NX=Math.min(110,Math.max(48,Math.ceil((maxX-minX)/9))),NZ=Math.min(110,Math.max(48,Math.ceil((maxZ-minZ)/9))),tp=[],tu=[],ti=[];
 for(let j=0;j<=NZ;j++)for(let i=0;i<=NX;i++){
  const x=minX+(maxX-minX)*i/NX,z=minZ+(maxZ-minZ)*j/NZ;tp.push(x,elevation(x,z)-.58,z);tu.push(x/13,z/13);
 }
 for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const k=j*(NX+1)+i;ti.push(k,k+NX+1,k+1,k+1,k+NX+1,k+NX+2);}
 const terrain=mesh(lineGeometry(THREE,tp,tu,ti),mat('textured grassy terrain',0xa3bd7e,grassTexture(THREE)),0,0,0);terrain.name='Heathfield undulating terrain';
 // A continuous scenic, solid-looking plank fence on both sides of the
 // wooded alley. Match every road section width and grade; no intersection
 // with the drivable surface. The collision rules use the same widthAt.
 let fencePanels=0;
 for(const side of [-1,1]){
  const fp=[],fu=[],fi=[];let last=null,arc=0;
  for(let i=0;i<=samples.length;i++){
   const s=samples[i%samples.length],w=s.w;
   if(last)arc+=Math.hypot(s.x-last.x,s.z-last.z);last=s;
   if(s.wood<.22){last.skip=true;continue;}
   const x=s.x+s.nx*side*(w/2+.13),z=s.z+s.nz*side*(w/2+.13);
   // Non-local branch checks in addition to matching the own road boundary.
   const safe=samples.every(b=>cyclicGap(b.t,s.t)<.018||Math.hypot(b.x-x,b.z-z)>b.w/2+.03);
   if(!safe){last.skip=true;continue;}
   const b=fp.length/3,y=Math.min(s.y-.48,elevation(x,z)-.60),height=s.y-y+1.8+.82*clamp(s.wood);
   const u=arc/1.65;
   fp.push(x,y,z,x,y+height,z);fu.push(u,0,u,1);
   if(i>0&&b>=2&&!samples[(i-1+samples.length)%samples.length].skip){fi.push(b-2,b-1,b,b,b-1,b+1);fencePanels++;}
   if(i%8===0)row('box','wood',x+s.nx*side*.08,y+height/2,z+s.nz*side*.08,.11,height+.08,.11,0,0x9a8b74);
  }
  // Double sides are necessary as the corridor is viewed from both the
  // road and outer cameras; no transparent material or dynamic geometry.
  if(fi.length){const fm=mat('tall weathered timber alley fence',0xe2d8c6,heathfieldWoodTexture(THREE));fm.side=THREE.DoubleSide;const f=mesh(lineGeometry(THREE,fp,fu,fi),fm,0,0,0);f.name='Heathfield wooded alley timber fence '+side;}
  for(const s of samples)delete s.skip;
 }
 // A densely wooded verge behind both alley fences. Place bushes and
 // crowns above the visible fencing, leaving the asphalt corridor open.
 for(let i=0;i<samples.length;i+=4){const q=samples[i];if(q.wood<.22)continue;
  for(const side of [-1,1]){
   const dx=q.nx*side,dz=q.nz*side,dist=q.w/2+1.35,x=q.x+dx*dist,z=q.z+dz*dist;
   if(samples.some(b=>cyclicGap(b.t,q.t)>.025&&Math.hypot(x-b.x,z-b.z)<b.w/2+1.1))continue;
   const base=elevation(x,z),size=.76+r()*.25;row('leaf','foliage',x,base+1.15,z,size,1.8+r()*.6,size,Math.atan2(dx,dz),0x779652);
  }
 }
 // The photographed town sign sits on a grass verge before the junction.
 // Face the approaching main-road car rather than the opposite direction.
 {
  const f=plan.townSign,a=f.yaw,y=elevation(f.x,f.z),cx=Math.cos(a),sz=Math.sin(a);
  for(const q of [-.53,.53])row('trunk','metal',f.x+cx*q,y+.73,f.z-sz*q,.105,1.62,.105,a,0x8b8f8b);
  row('townSign','townSign',f.x,y+1.76,f.z,1.8,1.31,1,a,0xffffff);
  // Small pale daffodil bed at the familiar sign feet; all stems and
  // blossoms share the existing lightweight instanced geometry.
  for(let i=0;i<24;i++){
   const vx=(r()-.5)*2.9,vz=(r()-.5)*.85,x=f.x+cx*vx+Math.sin(a)*vz,z=f.z-sz*vx+Math.cos(a)*vz,by=elevation(x,z),h=.26+r()*.16;
   row('trunk','metal',x,by+h*.5,z,.025,h,.025,0,0x55733b);
   row('sphere','metal',x,by+h,z,.10,.056,.10,0,0xecead1);
   row('sphere','metal',x,by+h+.035,z,.033,.035,.033,0,0xe2be59);
  }

 }
 // Non-racing side-road stubs make Fiveways visibly a real junction,
 // but only the intended circuit has physics/progress. All other scenery
 // stayed clear of these branches via the placement preflight.
 {
  const asphalt=mat('Fiveways connected street asphalt',0xffffff,heathfieldAsphaltTexture(THREE)),pave=materials.pave,white=mat('side road faded white markings',0xe6e3d8);
  for(const b of plan.branches){
   const strip=(offsetA,offsetB,material,dy,start=0,end=b.length)=>{
    const pp=[],uu=[],ii=[],n=Math.max(1,Math.ceil((end-start)/3));for(let i=0;i<=n;i++){const t=start+(end-start)*i/n;for(const off of [offsetA,offsetB]){const x=b.x+b.tx*t-b.tz*off,z=b.z+b.tz*t+b.tx*off;pp.push(x,elevation(x,z)+dy,z);uu.push(x/14,z/14);}}
    for(let i=0;i<n;i++){const k=i*2;ii.push(k,k+1,k+2,k+1,k+3,k+2);}
    const m=mesh(lineGeometry(THREE,pp,uu,ii),material,0,0,0);m.name='Fiveways scenery road extension';
   };
   // Lower than route surface at the confluence to avoid z-fighting.
   strip(-b.w/2,b.w/2,asphalt,-.14);
   strip(-b.w/2-1.12,-b.w/2,pave,-.16,7);
   strip(b.w/2,b.w/2+1.12,pave,-.16,7);
   if(b.w>10)for(let d=10;d<b.length-4;d+=6)strip(-.07,.07,white,-.12,d,d+2.4);
  }
 }
 // Extra backdrop cottages and trees hide bare horizon around the crest.
 // These low-detail silhouettes are deliberately beyond the street frontages.
 for(let i=0;i<21;i++){
  const q=samples[Math.floor(samples.length*(.275+.075*r()))],side=r()<.5?-1:1,dist=24+r()*26;
  const x=q.x+q.nx*side*dist,z=q.z+q.nz*side*dist,bw=6+r()*3,bd=5+r()*3;
  if(samples.some(v=>Math.hypot(x-v.x,z-v.z)<v.w/2+13)||plan.branches.some(b=>{const u=clamp((x-b.x)*b.tx+(z-b.z)*b.tz,0,b.length);return Math.hypot(x-b.x-u*b.tx,z-b.z-u*b.tz)<b.w/2+7;})||plan.houses.some(v=>Math.hypot(x-v.x,z-v.z)<v.radius+5))continue;
  const y=elevation(x,z),h=4.2+r()*1.2,a=Math.atan2(q.nx,q.nz);
  row('box','brick',x,y+h*.5,z,bw,h,bd,a,0xb4a29a);row('hipped','roof',x,y+h,z,bw+.18,1.5,bd+.18,a,0xaf9384);
 }
 const sky=heathfieldSky(THREE);if(sky)scene.background=sky;
 // Distant woodland framing the horizon: a few irregular dark silhouettes
 // beyond the populated route with long-range frustum culling.
 for(let i=0;i<80;i++){
  const s=samples[Math.floor(r()*samples.length)],side=r()<.5?-1:1,dist=30+r()*45,x=s.x+s.nx*side*dist,z=s.z+s.nz*side*dist;
  if(samples.some(v=>Math.hypot(x-v.x,z-v.z)<v.w/2+13))continue;
  const y=elevation(x,z)-.45,sz=4+r()*3;
  row('leaf','foliage',x,y+sz*.75,z,sz,sz*.9,sz,0,0x7d9a61);
 }
 // Broad, irregular canopy banks at the edge of the local landscape.
 for(let i=0;i<44;i++){const t=i/44*TAU,x=(minX+maxX)/2+Math.cos(t)*(maxX-minX)*.43,z=(minZ+maxZ)/2+Math.sin(t)*(maxZ-minZ)*.45;
  if(samples.some(v=>Math.hypot(x-v.x,z-v.z)<v.w/2+19))continue;
  const y=elevation(x,z),sz=6+r()*5;row('leaf','foliage',x,y+sz*.64,z,sz*1.4,sz,sz,0,0x819d67);
 }
 let triangles=0,instances=0,draws=0;
 for(const b of batches.values()){
  const g=geos[b.g],m=materials[b.m],n=b.rows.length,inst=new THREE.InstancedMesh(g,m,n);
  for(let i=0;i<n;i++){const [x,y,z,sx,sy,sz,yaw,tint,tilt]=b.rows[i];dummy.position.set(x,y,z);dummy.rotation.set(tilt,yaw,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);color.set(tint);inst.setColorAt(i,color);}
  inst.instanceMatrix.needsUpdate=true;if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
  inst.name='Heathfield '+b.g+' '+b.m;inst.receiveShadow=true;inst.castShadow=false;inst.computeBoundingSphere();scene.add(inst);draws++;instances+=n;triangles+=n*(g.index?.count||g.attributes.position.count)/3;
 }
 let lastPhase=-1;
 function tick(timeSeconds=0){
  const t=((timeSeconds%24)+24)%24,phase=t<1?0:t<9?1:t<10.5?2:t<12?3:t<13?4:t<21?5:t<22.5?6:7;
  if(phase===lastPhase)return;lastPhase=phase;
  const lightState=[[3,1],[4,1],[2,1],[1,1],[1,3],[1,4],[1,2],[1,1]][phase];
  for(const o of signalLenses){const bits=lightState[o.group]||1;for(let k=0;k<3;k++)o.lamps[k].material=bits&(1<<k)?onLamps[k]:offLamps[k];}
 }
 tick(0);
 const objects=scene.children.slice(childrenBefore),staticTriangles=objects.reduce((n,o)=>{const g=o.geometry;if(!g)return n;return n+(g.index?.count||g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);},0);
 return {tick,houses:plan.houses.length,trees:plan.trees.length,hedges:plan.hedges.length,furniture:plan.furniture.length,fencePanels,draws:objects.length,instances,triangles:staticTriangles,signalHeads:signalLenses.length};
}
