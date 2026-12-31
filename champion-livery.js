import {FREE_VEHICLE_LIVERY_IDS,isFreeVehicleSkin} from './vehicle-exclusive-livery.js?v=2';
import {WORLD_CUP_NATION_PAINTS,WORLD_CUP_ONLINE_CHAMPION,WORLD_CUP_NATIONAL_SKINS,worldCupSkinUnlock,isWorldCupNationalSkin} from './world-cup-rewards.js?v=2';
// Cosmetic only. Shared by both WebGL and software face rendering.
export const CHAMPION_SKIN='sunset-cup';
export const CHAMPION_GOLD='#c69731';
export const CHAMPION_INK='#202329';
export const ONLINE_CHAMPION_BODY='#d6ad47';
export const ONLINE_CHAMPION_GOLD='#d6ad47';
export const ONLINE_CHAMPION_STRIPE='#181e25';
export const ONLINE_CHAMPION_BUILD_PAINT='#b52ad3';
export const ONLINE_CHAMPION_SKIN=WORLD_CUP_ONLINE_CHAMPION;
export const FOOTBALL_TEN_SKIN='football-10';
export const MR_BEAN_SKIN='mr-bean-mini';
export const MR_BEAN_YELLOW='#e7f000';
export const MR_BEAN_BONNET='#101518';
export const FOOTBALL_KIT_UNLOCK='football-25';
export const FOOTBALL_KIT_COLOURS=Object.freeze({'football-red-kit':'#e82032','football-blue-kit':'#196de3','football-yellow-kit':'#f1c42b',...Object.fromEntries(Object.entries(WORLD_CUP_NATION_PAINTS).map(([nation,paint])=>['football-'+nation+'-kit',paint]))});
export const footballKitPaint=skin=>Object.hasOwn(FOOTBALL_KIT_COLOURS,skin)?FOOTBALL_KIT_COLOURS[skin]:null;
export const footballKitStyle=skin=>footballKitPaint(skin)?skin.slice('football-'.length,-'-kit'.length):null;
export const LIVERY_SKINS=Object.freeze([CHAMPION_SKIN,FOOTBALL_TEN_SKIN,MR_BEAN_SKIN,ONLINE_CHAMPION_SKIN,...FREE_VEHICLE_LIVERY_IDS,...Object.keys(FOOTBALL_KIT_COLOURS)]);
export const validSkin=value=>LIVERY_SKINS.includes(value)?value:'';
export const skinUnlockFor=skin=>isFreeVehicleSkin(skin)?'':isWorldCupNationalSkin(skin)?worldCupSkinUnlock(skin):footballKitPaint(skin)?FOOTBALL_KIT_UNLOCK:validSkin(skin);
const rgb=c=>/^#[0-9a-f]{6}$/i.test(c)?[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)):null;
function isBodyColour(col,body){
 const a=rgb(col),b=rgb(body);if(!a||!b)return false;
 // Body highlight/shadow colours follow the paint hue. Exclude tyres, trim,
 // glass and lamps; even dark shades stay recognisably in the paint family.
 const range=x=>Math.max(...x)-Math.min(...x);if(range(a)<22||range(b)<22)return false;
 const norm=x=>{let n=Math.max(...x);return x.map(v=>v/n)};
 const x=norm(a),y=norm(b);
 return Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])<.29;
}
function clip(poly,z,keepHigh){
 const result=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],inside=keepHigh?a[2]>=z-1e-8:a[2]<=z+1e-8,next=keepHigh?b[2]>=z-1e-8:b[2]<=z+1e-8;
  if(inside)result.push(a);
  if(inside!==next){const t=(z-a[2])/(b[2]-a[2]);result.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z])}
 }return result;
}
function upward(poly){
 const a=poly[0];for(let i=1;i<poly.length-1;i++){
  const b=poly[i],c=poly[i+1],u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);
  if(l>1e-8)return Math.abs(n[1])/l>.48;
 }return false;
}
export function applyChampionStripes(faces,width,paint,team=false){
 // Thin champagne pinstripes frame two charcoal longitudinal bands. All cuts
 // are in the actual surface geometry (no floating decals or changed bounds).
 const k=width*.5,edges=[-.37*k,-.34*k,-.12*k,-.09*k,.09*k,.12*k,.34*k,.37*k];
 const stripe=team?CHAMPION_GOLD:CHAMPION_INK,pin=team?CHAMPION_INK:'#ffe6a0';
 const colors=[null,pin,stripe,pin,null,pin,stripe,pin,null],out=[];
 for(const f of faces){
  const p=f.p;if(!p||p.length<3||f.group||!isBodyColour(f.c,paint)||!upward(p)||p.every(v=>v[1]<.44)){out.push(f);continue}
  const min=Math.min(...p.map(v=>v[2])),max=Math.max(...p.map(v=>v[2]));
  if(max<=edges[0]||min>=edges.at(-1)){out.push(f);continue}
  for(let i=0;i<colors.length;i++){
   const lo=i===0?-Infinity:edges[i-1],hi=i===edges.length?Infinity:edges[i];
   if(min>=hi||max<=lo)continue;
   let q=p;if(Number.isFinite(lo))q=clip(q,lo,true);if(Number.isFinite(hi))q=clip(q,hi,false);
   if(q.length>=3)out.push({...f,p:q,c:colors[i]||f.c});
  }
 }return out;
}


// Project the roundels onto the actual panel triangles. This follows sloping
// bonnets, curved roofs and real doors without a floating flat sticker.
const ROUND_WHITE='#fffdf2',ROUND_INK='#15191e';
function surfaceProjector(faces,axes,sign,center,radius){
 const [uAxis,vAxis,wAxis]=axes,triangles=[];
 for(const f of faces){const p=f.p;if(!p||p.length<3)continue;
  for(let i=1;i<p.length-1;i++){
   const a=p[0],b=p[i],c=p[i+1],u=[a[uAxis],b[uAxis],c[uAxis]],v=[a[vAxis],b[vAxis],c[vAxis]];
   if(Math.max(...u)<center[0]-radius||Math.min(...u)>center[0]+radius||Math.max(...v)<center[1]-radius||Math.min(...v)>center[1]+radius)continue;
   const du=b[uAxis]-a[uAxis],dv=b[vAxis]-a[vAxis],eu=c[uAxis]-a[uAxis],ev=c[vAxis]-a[vAxis],det=du*ev-dv*eu;
   if(Math.abs(det)<1e-9)continue;
   triangles.push({a,b,c,du,dv,eu,ev,det});
  }
 }
 return (u,v,offset)=>{
  let best=-Infinity;
  for(const t of triangles){const x=u-t.a[uAxis],y=v-t.a[vAxis],k=(x*t.ev-y*t.eu)/t.det,m=(t.du*y-t.dv*x)/t.det;
   if(k<-.0001||m<-.0001||k+m>1.0001)continue;
   const w=t.a[wAxis]+(t.b[wAxis]-t.a[wAxis])*k+(t.c[wAxis]-t.a[wAxis])*m;
   best=Math.max(best,sign*w);
  }
  if(!Number.isFinite(best))return null;
  const p=[0,0,0];p[uAxis]=u;p[vAxis]=v;p[wAxis]=sign*(best+offset);return p;
 };
}
function decal(faces,axes,sign,center,radius,flip=1){
 const project=surfaceProjector(faces,axes,sign,center,radius),out=[];
 const map=(x,y,offset)=>project(center[0]+x*radius*flip,center[1]+y*radius,offset);
 function tri(a,b,c,col,offset){const p=[a,b,c].map(q=>map(q[0],q[1],offset));if(p.every(Boolean))out.push({p,c:col,unlit:true,group:null,roundel:true})}
 function quad(a,b,c,d,col,offset){tri(a,b,c,col,offset);tri(a,c,d,col,offset)}
 // Three dense radial rings conform the disc to real panel contours.
 const N=32,R=5;
 const polar=(r,i)=>[r*Math.cos(i*2*Math.PI/N),r*Math.sin(i*2*Math.PI/N)];
 for(let j=0;j<R;j++)for(let i=0;i<N;i++){const a=polar(j/R,i),b=polar(j/R,i+1),c=polar((j+1)/R,i+1),d=polar((j+1)/R,i);if(j===0)tri(a,c,d,ROUND_WHITE,.006);else quad(a,b,c,d,ROUND_WHITE,.006)}
 // Number 1, then a zero with a real white centre. Simple high-contrast
 // motorsport numerals with thick strokes readable even from a chase camera.
 const ink=ROUND_INK,z=.010;
 const rect=(x,y,w,h)=>quad([x,y],[x+w,y],[x+w,y+h],[x,y+h],ink,z);
 // 1's angled head and broad foot.
 quad([-.63,.30],[-.39,.52],[-.22,.52],[-.22,.29],ink,z);
 rect(-.40,-.48,.18,1.0);rect(-.62,-.50,.57,.16);
 const N0=24,outer=(i)=>[.28+.31*Math.cos(i*2*Math.PI/N0),.51*Math.sin(i*2*Math.PI/N0)],inner=(i)=>[.28+.135*Math.cos(i*2*Math.PI/N0),.35*Math.sin(i*2*Math.PI/N0)];
 for(let i=0;i<N0;i++)quad(outer(i),outer(i+1),inner(i+1),inner(i),ink,z);
 return out;
}
export function applyNumberTenRoundels(faces,def){
 const open=def.style==='mx5'||def.style==='midget',roofRadius=Math.min(.37,def.w*.225);
 // Most closed cars have cabin roof centred just behind the geometric
 // midpoint. Open-top models instead wear their number on the bonnet.
 const top=decal(faces,[2,0,1],1,[0,open?def.len*.26:-def.len*.075],roofRadius,1);
 const doorRadius=Math.min(.27,Math.max(.205,def.h*.28)),doorY=Math.max(.43,def.h*.54),doorX=def.len*.085;
 const left=decal(faces,[0,1,2],1,[doorX,doorY],doorRadius,1);
 const right=decal(faces,[0,1,2],-1,[doorX,doorY],doorRadius,-1);
 return faces.concat(top,left,right);
}
// Online World Cup Elite. Paint provenance uses a chromatic marker then
// restores gold on the painted shell only, including subtle model-specific
// highlights; black speed stripes and three stars are geometry-native.
const ELITE_PIN='#32363d';
function eliteClip(poly,axis,cut,high){
 const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],aa=axis(a),bb=axis(b),inside=high?aa>=cut-1e-8:aa<=cut+1e-8,next=high?bb>=cut-1e-8:bb<=cut+1e-8;if(inside)out.push(a);if(inside!==next){const t=(cut-aa)/(bb-aa);out.push(a.map((v,j)=>v+(b[j]-v)*t))}}return out;
}
function eliteStars(faces,axes,sign,center,radius,flip=1){
 const project=surfaceProjector(faces,axes,sign,center,radius*1.2),out=[];
 function projectTri(a,b,c,col,kind){
  const p=[a,b,c].map(q=>project(center[0]+q[0]*radius*flip,center[1]+q[1]*radius,.009));
  if(p.every(Boolean))out.push({p,c:col,unlit:true,group:null,worldCupChampionGraphic:kind,worldCupChampionSurface:axes[2]===1?'bonnet':sign>0?'left':'right'});
 }
 function tri(a,b,c,col,kind='star'){
  // Subdivide the larger strokes to follow the actual curved door/bonnet
  // rather than bridging slightly through the body surface.
  const mid=(a,b)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5],ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
  for(const p of [[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]])projectTri(...p,col,kind)
 }
 // Three clean five-point stars, centred on the painted panel.
 for(const [x,y,r] of [[-.46,.02,.16],[0,.08,.22],[.46,.02,.16]]){
  const point=i=>{const a=Math.PI/2+i*Math.PI/5,R=i%2?r*.42:r;return [x+Math.cos(a)*R,y+Math.sin(a)*R]};
  for(let i=0;i<10;i++)tri([x,y],point(i),point(i+1),ELITE_PIN,'star')
 }
 return out;
}
export function applyOnlineChampionLivery(faces,def,paint=ONLINE_CHAMPION_BUILD_PAINT){
 const out=[],painted=faces.filter(f=>!f.group&&!f.unlit&&(f.metallicPaint||f.c===paint||isBodyColour(f.c,paint))),set=new Set(painted),baseRGB=rgb(ONLINE_CHAMPION_BODY),buildRGB=rgb(paint);
 const baseColor=c=>{const a=rgb(c),v=a&&buildRGB?Math.max(.2,Math.min(1.3,Math.max(...a)/Math.max(...buildRGB))):1;return '#'+baseRGB.map(n=>Math.round(n*v).toString(16).padStart(2,'0')).join('')};
 function emit(f,poly,c,graphic=false){if(poly.length>=3){const row={...f,p:poly,c};if(graphic){delete row.metallicPaint;row.worldCupChampionGraphic='stripe'}else row.metallicPaint=1;out.push(row)}}
 function stripes(f,p,axis,edges,palette,base){for(let i=0;i<palette.length;i++){let part=p;if(i>0)part=eliteClip(part,axis,edges[i-1],true);if(i<edges.length)part=eliteClip(part,axis,edges[i],false);emit(f,part,palette[i]||base,!!palette[i])}}
 for(const f of faces){const p=f.p;if(f.group){const a=rgb(f.c);if(a&&Math.max(...a)>40){const v=Math.round(14+Math.max(...a)*.105);out.push({...f,c:'#'+[v,v+2,v+4].map(n=>n.toString(16).padStart(2,'0')).join('')})}else out.push(f);continue}if(!set.has(f)){out.push(f);continue}const base=baseColor(f.c);if(p.every(v=>v[1]<.26)){emit(f,p,base);continue}
  if(upward(p)){const half=def.w*.5;stripes(f,p,v=>v[2]/half,[-.34,-.30,-.16,-.12,.12,.16,.30,.34],[null,ELITE_PIN,ONLINE_CHAMPION_STRIPE,ELITE_PIN,null,ELITE_PIN,ONLINE_CHAMPION_STRIPE,ELITE_PIN,null],base)}
  else{const n=eliteSideNormal(p);if(n){const q=v=>v[0]/def.len+.48*(v[1]/def.h-.5);stripes(f,p,q,[-.42,-.32,-.28],[ONLINE_CHAMPION_STRIPE,ELITE_PIN,null,null],base)}else emit(f,p,base)}
 }
 const radius=Math.min(.32,Math.max(.22,def.h*.29)),doorY=Math.max(.43,def.h*.54),doorX=def.len*.08;
 const left=eliteStars(painted,[0,1,2],1,[doorX,doorY],radius,1),right=eliteStars(painted,[0,1,2],-1,[doorX,doorY],radius,-1);
 // Bonnet stars centred between the twin stripes; open cars and hatchbacks
 // all have painted front decks. Projection is onto paint only.
 const top=eliteStars(painted,[2,0,1],1,[0,def.len*.29],Math.min(.28,def.w*.17),1);
 return out.concat(left,right,top);
}
function eliteSideNormal(p){
 const a=p[0];for(let i=1;i<p.length-1;i++){const b=p[i],c=p[i+1],u=b.map((v,j)=>v-a[j]),v=c.map((x,j)=>x-a[j]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);if(l>1e-8)return Math.abs(n[2])/l>.45}return false;
}
export function addKartOnlineChampion(THREE,group){
 const gold=new THREE.MeshStandardMaterial({color:ONLINE_CHAMPION_STRIPE,metalness:.08,roughness:.36});
 for(const [z,len] of [[1.31,.47],[-1.36,.36]])for(const x of [-.26,.26]){const p=new THREE.Mesh(new THREE.PlaneGeometry(.19,len),gold);p.position.set(x,.903,z);p.rotation.x=-Math.PI/2;group.add(p)}
 // One compact local texture, generated independently per kart for safe
 // podium cleanup; no network asset or persistent extra graphics context.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=96;const c=canvas.getContext('2d');c.fillStyle=ONLINE_CHAMPION_STRIPE;
 for(const [x,y,r] of [[23,49,10],[48,43,14],[73,49,10]]){c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,R=i%2?r*.42:r;i?c.lineTo(x+Math.cos(a)*R,y+Math.sin(a)*R):c.moveTo(x+Math.cos(a)*R,y+Math.sin(a)*R)}c.closePath();c.fill()}
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
 for(const side of [0,-1,1]){const p=new THREE.Mesh(new THREE.PlaneGeometry(.38,.38),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:THREE.DoubleSide}));if(!side){p.position.set(0,.907,1.31);p.rotation.x=-Math.PI/2}else{p.position.set(side*1.11,.65,0);p.rotation.y=side*Math.PI/2}group.add(p)}
}
// Original kart is an independent circuit mesh: bonnet/deck and both side
// panels receive the same roundel design, never a nonexistent roof.
let kartRoundelTexture=null;
export function addKartNumberTen(THREE,group){
 if(!kartRoundelTexture){const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d');c.beginPath();c.arc(64,64,61,0,Math.PI*2);c.fillStyle=ROUND_WHITE;c.fill();c.font='900 69px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=ROUND_INK;c.fillText('10',64,68);kartRoundelTexture=new THREE.CanvasTexture(canvas);kartRoundelTexture.colorSpace=THREE.SRGBColorSpace}
 for(const side of [0,-1,1]){
  const size=side===0?.45:.35,m=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshBasicMaterial({map:kartRoundelTexture,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
  if(!side){m.position.set(0,.907,1.31);m.rotation.x=-Math.PI/2}else{m.position.set(side*1.107,.65,0);m.rotation.y=side*Math.PI/2}
  group.add(m);
 }
}
