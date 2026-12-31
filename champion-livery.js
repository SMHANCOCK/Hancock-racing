import {WORLD_CUP_NATION_PAINTS,WORLD_CUP_NATIONAL_SKINS,worldCupSkinUnlock,isWorldCupNationalSkin} from './world-cup-rewards.js?v=1';
// Cosmetic only. Shared by both WebGL and software face rendering.
export const CHAMPION_SKIN='sunset-cup';
export const CHAMPION_GOLD='#c69731';
export const CHAMPION_INK='#202329';
export const FOOTBALL_TEN_SKIN='football-10';
export const MR_BEAN_SKIN='mr-bean-mini';
export const MR_BEAN_YELLOW='#e7f000';
export const MR_BEAN_BONNET='#101518';
export const FOOTBALL_KIT_UNLOCK='football-25';
export const FOOTBALL_KIT_COLOURS=Object.freeze({'football-red-kit':'#e82032','football-blue-kit':'#196de3','football-yellow-kit':'#f1c42b',...Object.fromEntries(Object.entries(WORLD_CUP_NATION_PAINTS).map(([nation,paint])=>['football-'+nation+'-kit',paint]))});
export const footballKitPaint=skin=>Object.hasOwn(FOOTBALL_KIT_COLOURS,skin)?FOOTBALL_KIT_COLOURS[skin]:null;
export const footballKitStyle=skin=>footballKitPaint(skin)?skin.slice('football-'.length,-'-kit'.length):null;
export const LIVERY_SKINS=Object.freeze([CHAMPION_SKIN,FOOTBALL_TEN_SKIN,MR_BEAN_SKIN,...Object.keys(FOOTBALL_KIT_COLOURS)]);
export const validSkin=value=>LIVERY_SKINS.includes(value)?value:'';
export const skinUnlockFor=skin=>isWorldCupNationalSkin(skin)?worldCupSkinUnlock(skin):footballKitPaint(skin)?FOOTBALL_KIT_UNLOCK:validSkin(skin);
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
