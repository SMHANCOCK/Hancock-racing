// Heathfield street scenery: an original, game-scaled interpretation of the
// public road character. No photographs, addresses, house numbers, identifying
// private buildings or third-party map tiles are embedded in this track.
import {HEATHFIELD_GUIDE_TURNS,HEATHFIELD_JUNCTIONS,HEATHFIELD_SECTIONS} from './heathfield-route.js?v=3';
// Anonymous, generalized footprints sampled from the public OpenStreetMap
// building layer. © OpenStreetMap contributors, ODbL 1.0.
// https://www.openstreetmap.org/copyright . Geometry and materials are original;
// no property identifiers, numbers, addresses, or street photographs.
const BUILDING_FOOTPRINTS=[
 [76,-9,11,5,-4.538,0.0009],
 [70,-9,11,5,-1.396,0.0053],
 [75,26,10,9,0.175,0.0085],
 [60,-31,11,7,0.262,0.0095],
 [65,-9,11,5,1.745,0.0096],
 [65,29,10,7,-4.451,0.0164],
 [50,31,11,8,-2.88,0.0287],
 [39,-8,21,18,-2.88,0.0304],
 [16,-6,20,18,0.262,0.0487],
 [25,62,47,11,-1.309,0.0549],
 [-10,6,20,18,-2.88,0.071],
 [0,49,15,11,0.262,0.0725],
 [-13,51,8,7,1.833,0.083],
 [-23,54,8,7,-1.309,0.092],
 [-41,6,15,8,-3.054,0.0951],
 [-35,57,12,8,0.262,0.1017],
 [-66,2,13,8,-2.531,0.1134],
 [-63,15,13,8,-2.531,0.1142],
 [-51,57,7,6,-2.88,0.1143],
 [-49,63,7,6,-2.88,0.1145],
 [-60,84,12,7,-1.309,0.1275],
 [-85,21,13,8,2.793,0.1325],
 [-78,71,13,6,1.833,0.1399],
 [-84,73,13,6,-1.309,0.1447],
 [-104,28,12,8,-2.793,0.1473],
 [-90,74,13,6,-4.451,0.1495],
 [-95,76,13,6,-1.309,0.1543],
 [-129,23,13,10,-0.873,0.1658],
 [-110,83,22,17,0.262,0.1673],
 [-138,92,20,15,-2.793,0.1914],
 [-180,48,73,33,0.349,0.2114],
 [-161,107,16,11,0.349,0.2134],
 [-193,120,16,11,-2.793,0.2413],
 [-229,122,11,8,-2.793,0.2531],
 [-247,128,11,9,0.349,0.2562],
 [-253,89,10,10,0.436,0.2705],
 [-243,85,12,9,-2.705,0.2706],
 [-274,78,14,12,-1.222,0.2848],
 [-259,52,12,10,-1.396,0.2996],
 [-223,37,13,11,-1.134,0.3],
 [-268,38,17,15,1.92,0.3128],
 [-230,16,12,12,0.349,0.318],
 [-275,21,17,15,-1.222,0.3282],
 [-236,-12,11,10,-2.793,0.3415],
 [-290,-3,14,11,-0.087,0.3458],
 [-305,-41,12,10,-2.705,0.3715],
 [-278,-47,18,15,0.087,0.3766],
 [-277,-96,23,21,-4.538,0.4102],
 [-202,-119,28,15,1.92,0.4417],
 [-222,-67,16,16,1.658,0.4451],
 [-181,-33,20,9,-0.524,0.4783],
 [-156,-80,9,9,-3.054,0.4945],
 [-150,-41,15,12,-1.484,0.4992],
 [-150,-105,37,9,0.087,0.5003],
 [-143,-81,9,9,-3.142,0.5058],
 [-132,-81,10,9,0.0,0.5144],
 [-128,-37,12,12,0.087,0.5171],
 [-111,-45,12,7,-1.571,0.5306],
 [-112,-110,37,9,0.087,0.5312],
 [-110,-89,13,9,-1.484,0.5325],
 [-104,-45,12,7,-1.571,0.5363],
 [-93,-47,12,7,-1.571,0.5459],
 [-93,-88,16,8,-1.571,0.5462],
 [-85,-47,12,7,1.571,0.5516],
 [-72,-48,12,7,-1.571,0.5618],
 [-65,-48,12,7,1.571,0.5675],
 [-63,-92,11,8,0.262,0.5715],
 [-55,-48,12,7,-4.712,0.5762],
 [-50,-95,12,9,-1.309,0.5818],
 [-48,-49,12,7,-1.571,0.5819],
 [-37,-98,9,9,1.833,0.5927],
 [-29,-52,15,9,-3.054,0.5974],
 [-19,-84,11,6,0.0,0.6067],
 [-14,-53,8,6,-3.142,0.6097],
 [-6,-86,10,7,0.0,0.6178],
 [1,-53,8,6,-3.142,0.6214],
 [9,-84,8,8,-3.142,0.6295],
 [13,-55,8,6,0.0,0.6316],
 [25,-105,11,11,-1.571,0.6436],
 [28,-56,8,6,0.0,0.6437],
 [30,-86,10,8,-1.484,0.6468],
 [41,-56,8,8,0.087,0.6546],
 [54,-57,8,8,0.0,0.6647],
 [54,-94,9,9,0.0,0.6667],
 [65,-95,9,8,-1.571,0.6734],
 [79,-90,15,10,3.142,0.6851],
 [87,-58,13,9,0.175,0.6942],
 [95,-94,11,9,-1.571,0.6975],
 [103,-110,10,8,1.309,0.7028],
 [118,-47,11,10,0.175,0.721],
 [125,-89,8,6,2.88,0.7224],
 [127,-95,8,6,-0.262,0.723],
 [130,-110,8,6,2.88,0.7239],
 [133,-46,11,9,-2.967,0.7337],
 [144,-51,9,9,-1.396,0.7426],
 [155,-80,8,6,-0.262,0.7463],
 [157,-87,8,6,-0.262,0.7464],
 [161,-103,8,6,2.88,0.7468],
 [163,-43,13,10,0.262,0.7588],
 [183,-77,14,9,-3.142,0.7693],
 [183,-44,11,7,-0.087,0.7746],
 [220,-74,36,28,-1.833,0.7971],
 [255,-84,9,8,-2.094,0.8253],
 [252,-68,9,9,1.309,0.8256],
 [250,-49,17,10,-2.007,0.8275],
 [258,-5,12,12,1.658,0.8575],
 [256,18,10,9,-2.88,0.8605],
 [242,4,15,9,0.087,0.8666],
 [236,-29,19,13,0.0,0.8722],
 [225,1,17,7,-1.484,0.8815],
 [208,11,9,8,1.745,0.8975],
 [200,-34,10,9,0.087,0.8996],
 [194,10,9,5,1.745,0.9087],
 [185,12,10,7,1.745,0.9155],
 [177,-25,14,7,-1.484,0.918],
 [173,10,9,9,1.745,0.9262],
 [161,12,9,9,1.745,0.936],
 [154,-18,11,10,-1.396,0.9376],
 [151,13,9,9,1.745,0.9445],
 [138,-21,12,9,0.175,0.95],
 [132,17,22,11,1.658,0.9607],
 [124,-17,11,8,0.175,0.9617],
 [119,18,12,7,1.745,0.9714],
 [99,-17,22,20,-2.88,0.9813],
 [107,23,10,6,1.745,0.9819],
 [94,22,13,8,-2.967,0.9925]
];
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
// Compact, original sign faces based on the observed white direction boards,
 // blue no-through-road plate and bus stop flags; no Street View pixels used.
function junctionSignTexture(THREE,kind){return tile(THREE,'junction-'+kind,256,(c,n)=>{
 c.fillStyle='#e8e8df';c.fillRect(0,0,n,n);c.strokeStyle='#333a3c';c.lineWidth=7;c.strokeRect(5,5,246,246);
 c.textBaseline='middle';c.textAlign='left';c.fillStyle='#182326';
 function label(text,x,y,size=23){c.font='bold '+size+'px Arial,sans-serif';c.fillText(text,x,y)}
 function arrow(x,y,right){c.strokeStyle='#192124';c.lineWidth=11;c.lineJoin='round';c.beginPath();c.moveTo(x+(right?-16:16),y-29);c.lineTo(x+(right?16:-16),y);c.lineTo(x+(right?-16:16),y+29);c.stroke()}
 if(kind==='directionsEast'){
  for(const y of [83,164]){c.beginPath();c.moveTo(7,y);c.lineTo(249,y);c.lineWidth=4;c.stroke()}
  label('MARKLYE LANE',16,27,20);label('Local access',16,55,21);arrow(222,43,true);
  label('TOWN CENTRE',16,109,23);label('A265',16,140,24);arrow(222,125,false);
  label('TOWER STREET',16,190,21);label('B2203',16,222,24);arrow(222,207,false);
 }else if(kind==='directionsSouth'){
  label('EASTBOURNE',14,32,25);label('HAILSHAM',14,77,25);label('HORAM',14,122,25);label('B2203',14,185,28);arrow(222,184,false);
  c.fillStyle='#775033';c.fillRect(7,213,242,36);c.fillStyle='#fff';label('LOCAL ROUTES',21,232,18);
 }else if(kind==='deadEnd'){
  c.fillStyle='#265ca7';c.fillRect(8,8,240,240);c.fillStyle='#f1f0ec';c.fillRect(110,57,36,152);c.fillStyle='#b93631';c.fillRect(68,48,120,45);
 }else if(kind==='busFlag'){
  c.fillStyle='#345d44';c.fillRect(5,5,246,72);c.fillStyle='#fff';label('BUS STOP',22,40,34);
  c.fillStyle='#202b31';c.fillRect(30,94,95,62);c.fillStyle='#dbe5db';c.fillRect(39,103,77,27);c.fillStyle='#202b31';c.beginPath();c.arc(48,158,12,0,TAU);c.arc(107,158,12,0,TAU);c.fill();
  label('HEATHFIELD',16,190,25);label('Local services',16,224,22);
 }else{
  const names={marklye:['MARKLYE','LANE'],tower:['TOWER','STREET'],burwash:['BURWASH','ROAD'],mutton:['MUTTON HALL','HILL']};
  const words=names[kind]||['HEATHFIELD',''];c.textAlign='center';
  label(words[0],128,94,30);label(words[1],128,162,35);
 }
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
function junctionBranches(){
 // The actual non-racing street arms have their own surveyed-map centreline
 // direction, not the tangent of the rounded racing corner.
 return HEATHFIELD_JUNCTIONS.flatMap(j=>j.arms.flatMap(a=>a.points.slice(1).map((end,i)=>{
  const [x,z]=a.points[i],dx=end[0]-x,dz=end[1]-z,length=Math.hypot(dx,dz);
  return {junction:j.id,name:a.name,x,z,tx:dx/length,tz:dz/length,w:a.width,length};
 })));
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
 const hks=HEATHFIELD_JUNCTIONS.find(j=>j.id==='hks'),junction=hks.t,[jx,jz]=hks.point;
 // The showroom fronts the crossroad from the corner and the distinctive
 // welcome sign looks back at it from the opposite verge.
 const showroom={t:junction,side:1,x:jx-19,z:jz+20,yaw:-Math.PI/2,radius:7.3};
 const tx=jx+14,tz=jz+14;
 const townSign={x:tx,z:tz,yaw:Math.atan2(showroom.x-tx,showroom.z-tz),t:junction};
 const shopClear=(x,z,rad=0)=>Math.hypot(x-showroom.x,z-showroom.z)>showroom.radius+rad+1&&Math.hypot(x-townSign.x,z-townSign.z)>rad+1.5;
 const metreIndex=[0];for(let i=1;i<samples.length;i++)metreIndex.push(metreIndex[i-1]+Math.hypot(samples[i].x-samples[i-1].x,samples[i].z-samples[i-1].z));
 const length=metreIndex.at(-1)+Math.hypot(samples.at(-1).x-samples[0].x,samples.at(-1).z-samples[0].z);
 function sampleAtDistance(m){const d=wrap(m/length)*length;let lo=0,hi=samples.length;while(hi-lo>1){const mid=(lo+hi)>>1;if(metreIndex[mid]<=d)lo=mid;else hi=mid}return samples[lo];}
 // Use anonymous map-derived building silhouettes at their real relative
 // setbacks. Only move a footprint if necessary for the widened racing road.
 const boxDistance=(x,z,h)=>{const dx=x-h.x,dz=z-h.z,c=Math.cos(h.yaw),s=Math.sin(h.yaw);return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-h.width/2),Math.max(0,Math.abs(dx*s+dz*c)-h.depth/2));};
 const buildingClear=h=>samples.every(s=>boxDistance(s.x,s.z,h)>s.w/2+.95)&&branches.every(b=>{
  const n=Math.ceil(b.length/2.6);for(let i=0;i<=n;i++){const d=b.length*i/n;if(boxDistance(b.x+b.tx*d,b.z+b.tz*d,h)<b.w/2+.8)return false;}return true;
 });
 for(const [x,z,width,depth,yaw,t] of BUILDING_FOOTPRINTS){
  const q=samples[Math.round(t*samples.length)%samples.length],side=Math.sign((x-q.x)*q.nx+(z-q.z)*q.nz)||1;
  // The mapped corner footprint itself is already represented by our
  // detailed HKS landmark. Retain other nearby buildings, including homes
  // set back behind the wooded path: only clearance is decisive.
  if(Math.hypot(x-258,z+5)<4)continue;
  const a=(Math.sin(yaw)*(x-q.x)+Math.cos(yaw)*(z-q.z))<0?yaw+Math.PI:yaw;
  const h={x,z,t,side,yaw:a,width:clamp(width,4,36),depth:clamp(depth,4,22),radius:Math.hypot(width,depth)/2+.45};
  let fit=false;for(let d=0;d<=14;d+=2){
   h.x=x+q.nx*side*d;h.z=z+q.nz*side*d;
   if(buildingClear(h)&&shopClear(h.x,h.z,Math.min(h.width,h.depth)/2)&&!houses.some(v=>boxDistance(h.x,h.z,v)<.6||boxDistance(v.x,v.z,h)<.6)){fit=true;break;}
  }
  if(!fit){
   // At tight junctions a setback normal to just one road may point toward
   // another. Try a small diagonal adjustment and slightly compact footprint
   // before omitting a mapped building from the playable scene.
   h.width*=.84;h.depth*=.84;h.radius=Math.hypot(h.width,h.depth)/2+.45;
   outer:for(let d=10;d<=18;d+=2)for(const k of [-1,1,-.5,.5,0]){
    const dx=q.nx*side*d+q.tx*d*k,dz=q.nz*side*d+q.tz*d*k;
    h.x=x+dx;h.z=z+dz;
    if(buildingClear(h)&&shopClear(h.x,h.z,Math.min(h.width,h.depth)/2)&&!houses.some(v=>boxDistance(h.x,h.z,v)<.6||boxDistance(v.x,v.z,h)<.6)){fit=true;break outer;}
   }
  }
  if(!fit)continue;
  const shade=r(),big=h.width>13||h.depth>11;
  houses.push({...h,floors:big?2:r()<.76?2:1,style:r()<.80?'brick':'render',roof:r(),garage:!big&&r()<.58,shade,mapped:true});
 }
 // Connect visible homes to the nearest plausible public street edge. The
 // building centres and dimensions remain map-derived; entrance surfacing
 // is illustrative, not a claim about individual private properties.
 const frontages=[];
 const streetSamples=[...samples,...branches.flatMap(b=>Array.from({length:Math.ceil(b.length/1.2)+1},(_,i)=>{
  const d=Math.min(b.length,i*1.2);return {x:b.x+b.tx*d,z:b.z+b.tz*d,w:b.w,tx:b.tx,tz:b.tz,nx:-b.tz,nz:b.tx,wood:0}
 }))];
 function distanceToAccess(x,z,a){const dx=a.ex-a.sx,dz=a.ez-a.sz,u=clamp(((x-a.sx)*dx+(z-a.sz)*dz)/(dx*dx+dz*dz||1));return Math.hypot(x-a.sx-u*dx,z-a.sz-u*dz)}
 const accessClear=(x,z,radius=0)=>frontages.every(a=>distanceToAccess(x,z,a)>a.width/2+radius+.18);
 for(const h of houses){
  const c=Math.cos(h.yaw),s=Math.sin(h.yaw),doorX=h.shade>.5?-h.width*.28:h.width*.28;
  const build=(lx,width,drive)=>{
   const sx=h.x+lx*c-(h.depth/2+.18)*s,sz=h.z-lx*s-(h.depth/2+.18)*c;
   const picks=streetSamples.map(v=>{
    const dx=sx-v.x,dz=sz-v.z,side=Math.sign(dx*v.nx+dz*v.nz)||1,ex=v.x+v.nx*side*(v.w/2+.32),ez=v.z+v.nz*side*(v.w/2+.32),distance=Math.hypot(ex-sx,ez-sz);
    return {v,ex,ez,distance,side,score:distance+Math.max(0,(ex-sx)*s+(ez-sz)*c)*5};
   }).filter(a=>a.v.wood<.08&&a.distance>1.2&&a.distance<35&&(a.ex-sx)*s+(a.ez-sz)*c<-a.distance*.22).sort((a,b)=>a.score-b.score);
   for(const a of picks.slice(0,12)){
    if(drive&&a.distance<5.4)continue;
    const dx=a.ex-sx,dz=a.ez-sz,L=Math.hypot(dx,dz),nx=-dz/L,nz=dx/L;
    // Surface follows grade with no clipping through another house, road,
    // existing entrance or narrow wooded passage. Use both strip edges.
    let ok=true;
    for(let i=0;i<=Math.ceil(L/.85)&&ok;i++){
     const u=i/Math.ceil(L/.85),x=sx+dx*u,z=sz+dz*u;
     for(const off of [-width/2,0,width/2]){
      const flip=nx*a.v.tx+nz*a.v.tz<0?-1:1,px=x+nx*off*(1-u)+a.v.tx*flip*off*u,pz=z+nz*off*(1-u)+a.v.tz*flip*off*u;
      if(houses.some(v=>v!==h&&boxDistance(px,pz,v)<.24)||!shopClear(px,pz,.15)||!accessClear(px,pz,.18)||!clear(px,pz,0,-.12)){ok=false;break;}
     }
    }
    if(!ok)continue;
    const t={h,sx,sz,ex:a.ex,ez:a.ez,nx,nz,tx:a.v.tx,tz:a.v.tz,width,length:L,drive,shade:h.shade};
    frontages.push(t);return t;
   }
   return null;
  };
  if(h.width>=5.5&&h.garage)h.driveway=build(-doorX,2.65,true);
  h.walkway=build(doorX,.95,false);
  // Some narrower homes only have a shared/private path; do not invent
  // access through the wooded race corridor or neighbouring footprints.
  if(!h.walkway&&!h.driveway)h.walkway=build(0,.8,false);
 }
 for(let side of [-1,1]){
  for(let d=3;d<length;d+=sSpacing(d)){
   const s=sampleAtDistance(d),inside=s.wood>.17;
   const size=inside?.76+r()*1.0:.62+r()*.84;
   const dist=inside?s.w/2+1.6+r()*3.8:s.w/2+3.6+r()*10;
   const tr=p(s,side,dist),radius=inside?1.2:2*size;
   if(!clear(tr.x,tr.z,radius,inside?.1:1.2)||!shopClear(tr.x,tr.z,radius)||!accessClear(tr.x,tr.z,radius+.3)||houses.some(h=>boxDistance(tr.x,tr.z,h)<radius+.7)||trees.some(h=>Math.hypot(h.x-tr.x,h.z-tr.z)<1.6*(size+h.size)))continue;
   trees.push({...tr,size,inside,shade:r()});
  }
  // Dense trimmed hedges and shrubs at varying setbacks; keep entrances open.
  for(let d=3+r()*3;d<length;d+=5+r()*3){
   const s=sampleAtDistance(d);if(s.wood>.12||r()<(s.w>=12?.26:.10))continue;
   const v=p(s,side,s.w/2+2.0+r()*1.8),radius=1.15;
   if(!clear(v.x,v.z,radius,.30)||!shopClear(v.x,v.z,radius)||!accessClear(v.x,v.z,radius+.65)||houses.some(h=>boxDistance(v.x,v.z,h)<radius))continue;
   hedges.push({...v,radius,height:.85+r()*.85,length:1.5+r()*2.5,shade:r()});
  }
  // Wheelie bins and little gate entrances give the residential approach
  // the July street scene's character without copying identifiable properties.
  for(let d=18+side*9;d<length;d+=29+r()*22){
   const q=sampleAtDistance(d);if(q.wood>.02||q.w>=13)continue;
   const v=p(q,side,q.w/2+1.65);
   if(clear(v.x,v.z,.36,.15)&&shopClear(v.x,v.z,.36)&&accessClear(v.x,v.z,.55)&&!houses.some(h=>boxDistance(v.x,v.z,h)<.5))furniture.push({...v,kind:'bin',shade:r()});
  }
  // Lamps on public tarmac sections, telegraph poles on narrower streets.
  for(let d=11+side*5;d<length;d+=27+r()*17){
   const s=sampleAtDistance(d);if(s.wood>.01)continue;
   const v=p(s,side,s.w/2+1.35);
   if(clear(v.x,v.z,.2,.35)&&shopClear(v.x,v.z,.2)&&accessClear(v.x,v.z,.45))furniture.push({...v,kind:s.w>=13||r()<.33?'lamp':'pole'});
  }
 }
 function sSpacing(d){return sampleAtDistance(d).wood>.05?2.8+r()*3.2:11+r()*7.0}
 // Public junction-side context: houses line the additional approaches,
 // avoiding blank fields immediately behind the Fiveways traffic lights.
 // Map locations already supply the roadside building pattern. Any more
 // distant context is represented by restrained generic background blocks.
 // One small UK bus stop and traffic lights near the transition from broad
 // main road to residential lanes (all generic, no precise address/labels).
 // Four heads at the Fiveways corner, two directional phases. Move
 // a head outwards only if another leg of the course would intersect it.
 const approaches=[{dx:-.985,dz:.17,w:17,group:0},{dx:.997,dz:-.073,w:17,group:0},{dx:.065,dz:.998,w:10.5,group:1},{dx:-.20,dz:-.98,w:10.5,group:1}];
 for(const a of approaches){
  let placed=false;
  for(const side of [-1,1]){for(let d=13;d<=22&&!placed;d+=2){for(let gap=1;gap<5;gap+=.75){
   const dist=a.w/2+gap,x=jx+a.dx*d-a.dz*side*dist,z=jz+a.dz*d+a.dx*side*dist;
   if(clear(x,z,.22,.12)&&shopClear(x,z,.22)){
     furniture.push({x,z,t:junction,kind:'signal',group:a.group,yaw:Math.atan2(-a.dx,-a.dz)});placed=true;break;
   }
  }}if(placed)break;}
 }
 // Telegraph/utility details and the public footpath's entrance shelter.
 const mouth=sampleAtDistance(length*HEATHFIELD_SECTIONS.alleyExit),offset=mouth.w/2+2.5;
 for(const side of [-1,1]){
  const v=p(mouth,side,offset);
  if(clear(v.x,v.z,.35,.15)&&shopClear(v.x,v.z,.35))furniture.push({...v,kind:side===1?'pole':'utility'});
 }
 // Preserve the distinctive tight wedge frontage between the playable
 // Mutton Hall Lane approach and A265. This is a stylised streetscape
 // landmark, compacted to the racing widths, not a marked private address.
 const cottage={x:244.5,z:-31.7,width:8.4,depth:6.0,yaw:0,radius:5.2};
 const cottageDist=(x,z)=>boxDistance(x,z,cottage);
 if(!buildingClear(cottage)||houses.some(h=>boxDistance(cottage.x,cottage.z,h)<cottage.radius))throw new Error('Fiveways cottage clearance');
 function reserveCottage(items,rad){for(let i=items.length-1;i>=0;i--)if(cottageDist(items[i].x,items[i].z)<rad(items[i]))items.splice(i,1)}
 reserveCottage(trees,o=>o.size*2+.65);reserveCottage(hedges,o=>o.radius+.35);
 reserveCottage(furniture,o=>o.kind==='signal'?0:.9);
 // Purposeful frontages and roadside props: the July imagery shows a bench
 // and blue litter bin on the northern Burwash verge, another bench near
 // the welcome sign, direction boards flanking the junction and utility
 // cabinets. The two flag positions are based on recorded public stops.
 const landmarks=[];
 function landmark(kind,x,z,radius,yaw,extra={}){
  const candidates=[];for(let dx=-5;dx<=5;dx++)for(let dz=-5;dz<=5;dz++)candidates.push({x:x+dx,z:z+dz,score:dx*dx+dz*dz});
  candidates.sort((a,b)=>a.score-b.score);
  for(const q of candidates){
   if(!clear(q.x,q.z,radius,.12)||!shopClear(q.x,q.z,radius)||!accessClear(q.x,q.z,radius+.05)||cottageDist(q.x,q.z)<radius+.15||houses.some(h=>boxDistance(q.x,q.z,h)<radius+.1)||landmarks.some(h=>!(h.kind==='hedgeBank'&&kind==='hedgeBank')&&Math.hypot(h.x-q.x,h.z-q.z)<h.radius+radius+.22)||furniture.some(h=>h.kind==='signal'&&Math.hypot(h.x-q.x,h.z-q.z)<radius+.6))continue;
   landmarks.push({kind,x:q.x,z:q.z,yaw,radius,...extra});return true;
  }return false;
 }
 landmark('bench',316,-37,1.30,Math.PI,{side:'burwash'});landmark('litter',319,-36,.43,0,{blue:true});
 landmark('busFlag',321,-35,.43,-Math.PI/2,{stop:'Tower Street'});
 landmark('bench',288,8,1.30,0,{side:'welcome'});
 landmark('litter',291,8,.43,0,{blue:false});
 landmark('busFlag',147,5,.43,Math.PI/2,{stop:'St Catherine’s Court'});
 landmark('directionsEast',287,-34,1.40,-Math.PI/2);
 landmark('directionsSouth',282,-1,1.30,Math.PI/2);
 landmark('deadEnd',250,-30,.43,-Math.PI/2);
 landmark('streetName',287,-32,.65,-Math.PI/2,{label:'burwash'});
 landmark('streetName',279,3,.65,-Math.PI/2,{label:'tower'});
 landmark('streetName',267,-35,.65,-Math.PI/2,{label:'marklye'});
 landmark('streetName',238,-7,.65,Math.PI/2,{label:'mutton'});
 landmark('cabinet',286,5,.65,-Math.PI/2);landmark('cabinet',284,4,.65,-Math.PI/2);
 landmark('curvedLamp',292,-34,.22,Math.PI,{side:'burwash'});
 landmark('curvedLamp',280,9,.22,Math.PI/2,{side:'welcome'});
 landmark('curvedLamp',250,-7,.22,0,{side:'showroom'});
 // The tall evergreen hedge behind the east-side bench is a particularly
 // recognizable silhouette. Sparse trunks and layered conifer crowns are
 // static and stay behind the verge, not in the driving envelope.
 landmark('conifer',318,-43,3.2,0);landmark('conifer',335,-43,3.0,.3);
 landmark('conifer',297,7,3.0,0);
 for(let x=300;x<=352;x+=2.2)landmark('hedgeBank',x,-39.4-(x-300)*.055,1.8,0);
 const propDistance=(x,z,r)=>landmarks.some(o=>Math.hypot(o.x-x,o.z-z)<o.radius+r+.15);
 for(let i=trees.length-1;i>=0;i--)if(propDistance(trees[i].x,trees[i].z,trees[i].size*2))trees.splice(i,1);
 for(let i=hedges.length-1;i>=0;i--)if(propDistance(hedges[i].x,hedges[i].z,hedges[i].radius+.4))hedges.splice(i,1);
 for(let i=furniture.length-1;i>=0;i--)if(furniture[i].kind!=='signal'&&propDistance(furniture[i].x,furniture[i].z,.75))furniture.splice(i,1);
 return {samples,houses,trees,hedges,furniture,length,showroom,townSign,branches,frontages,cottage,landmarks};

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
 for(const kind of ['directionsEast','directionsSouth','deadEnd','busFlag','marklye','tower','burwash','mutton'])materials[kind]=mat('junction sign '+kind,0xffffff,junctionSignTexture(THREE,kind));
 // Low triangles, few spatially partitioned instanced batches, color tint
 // per instance rather than extra materials or a scene object per window.
 const geos={box:new THREE.BoxGeometry(1,1,1),townSign:townSignGeo(THREE),roof:pitchedRoof(THREE),hipped:hippedRoof(THREE),gable:gables(THREE),trunk:new THREE.CylinderGeometry(.32,.5,1,6),leaf:new THREE.DodecahedronGeometry(1,0),softleaf:new THREE.IcosahedronGeometry(1,1),sphere:new THREE.IcosahedronGeometry(1,0)};
 materials.townSign.side=THREE.DoubleSide;
 const batches=new Map(),color=new THREE.Color(),dummy=new THREE.Object3D();
 const row=(g,m,x,y,z,sx,sy,sz,yaw=0,tint=0xffffff,tilt=0)=>{
  const key=[g,m,Math.floor(x/145),Math.floor(z/145)].join('/');
  if(!batches.has(key))batches.set(key,{g,m,rows:[]});
  batches.get(key).rows.push([x,y,z,sx,sy,sz,yaw,tint,tilt]);
 };
 const parkedCarSlots=[];
 const parkedTypes=['fiesta','focus','mini','galaxy','tiguan','a1'];const parkedColors=['#607183','#a6a7a5','#375b6b','#a84c45','#e2e1db','#41464e'];
 function house(h){
  const {x,z,width:w,depth:d,yaw:a}=h,by=elevation(x,z),height=h.floors===2?5.5:3.2,c=Math.cos(a),s=Math.sin(a),body=h.style==='brick'?'brick':'wall';
  const tint=h.style==='brick'?(h.shade<.35?0xa88b84:h.shade>.7?0xdac3aa:0xffffff):(h.shade<.35?0xc7bca9:h.shade>.7?0xf0e6ce:0xe5e2d7);
  function local(g,m,lx,y,lz,wx,hy,dz,t=0xffffff,rot=0){row(g,m,x+lx*c+lz*s,by+y,z-lx*s+lz*c,wx,hy,dz,a+rot,t);}
  const corners=[[-w/2,-d/2],[-w/2,d/2],[w/2,-d/2],[w/2,d/2]].map(([lx,lz])=>elevation(x+lx*c+lz*s,z-lx*s+lz*c));
  const foundationDepth=Math.max(.8,by-Math.min(...corners)+.5);
  local('box','pave',0,-foundationDepth/2+.02,0,w+.26,foundationDepth,d+.26,0x99938c);
  local('box',body,0,height/2-.08,0,w,height+.16,d,tint);
  const roofHeight=1.3+h.roof*.7;
  local(h.roof>.48?'hipped':'roof','roof',0,height-.05,0,w+.55,roofHeight,d+.6,h.roof<.5?0xbca38f:0x9d8985);
  if(h.roof<=.48)local('gable',body,0,height-.035,0,w,roofHeight,d,tint);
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
  if(h.floors===2){window(-w*.28,4.04,1.14,1.13);window(w*.28,4.04,1.14,1.13);if(w>12)for(const x of [-w*.40,0,w*.40]){window(x,4.04,1.25,1.13);if(Math.abs(x)>1)window(x,1.48,1.25,1.13);}}
  // Side window creates readable side elevations while cornering.
  for(const side of [-1,1])if(r()<.86){
   for(const z0 of d>9?[-d*.24,d*.24]:[.1]){
    local('box','sash',side*(w/2+.035),1.58,z0,.13,1.03,1.0,0xffffff);
    if(h.floors===2)local('box','sash',side*(w/2+.035),4.1,z0,.13,.99,.97,0xffffff);
   }
  }
  // A modest rear elevation so mapped houses remain convincing when the
  // race comes back past them from a different public road.
  local('box','sash',-w*.23,1.5,d/2+.043,1.21,1.17,.13,0xffffff);
  if(h.floors===2)local('box','sash',w*.23,4.02,d/2+.043,1.12,1.18,.13,0xffffff);

  // Frontage boundaries only where there is room, leaving the actual
  // generated path or drive unobstructed.
  const access=h.walkway||h.driveway;
  if(access&&h.shade<.65){
   const dx=access.ex-access.sx,dz=access.ez-access.sz,L=access.length;
   const shift=Math.min(2.0,L*.36),fx=access.ex-dx/L*shift,fz=access.ez-dz/L*shift;
   for(const side of [-1,1]){
    const gap=access.width/2+1.0,sx=fx+access.tx*side*gap,sz=fz+access.tz*side*gap;
    if(samples.every(v=>Math.hypot(v.x-sx,v.z-sz)>v.w/2+1.3)&&plan.frontages.every(v=>{const dx=v.ex-v.sx,dz=v.ez-v.sz,u=clamp(((sx-v.sx)*dx+(sz-v.sz)*dz)/(v.length*v.length));return Math.hypot(sx-v.sx-u*dx,sz-v.sz-u*dz)>v.width/2+.90;})){
     row('box',h.shade<.28?'brick':'wood',sx,elevation(sx,sz)+.04,sz,1.55,.88,.12,Math.atan2(-access.tz,access.tx),h.shade<.28?0xa39183:0xa6a397);
    }
   }
  }
  const drive=h.driveway;
  if(drive&&drive.length>=6.5&&parkedCarSlots.length<12){
   const u=3.0/drive.length,xp=drive.sx+(drive.ex-drive.sx)*u,zp=drive.sz+(drive.ez-drive.sz)*u;
   if(samples.every(v=>Math.hypot(v.x-xp,v.z-zp)>v.w/2+2.4)&&plan.branches.every(b=>{const u=clamp((xp-b.x)*b.tx+(zp-b.z)*b.tz,0,b.length);return Math.hypot(xp-b.x-u*b.tx,zp-b.z-u*b.tz)>b.w/2+2.6;})&&parkedCarSlots.every(v=>Math.hypot(v.x-xp,v.z-zp)>5)){
    const ix=parkedCarSlots.length;parkedCarSlots.push({x:xp,z:zp,yaw:Math.atan2(drive.ex-drive.sx,drive.ez-drive.sz),car:parkedTypes[ix%parkedTypes.length],color:parkedColors[ix%parkedColors.length]});
   }
  }

 }
 // Merge frontage strips by surface into two low-cost, terrain-following
 // meshes. Every drive has an uninterrupted approach from the roadside.
 const frontageParts={drive:{p:[],u:[],i:[],material:mat('worn driveway asphalt',0xb9b7b2,heathfieldAsphaltTexture(THREE))},path:{p:[],u:[],i:[],material:materials.pave}};
 for(const a of plan.frontages){
  const batch=frontageParts[a.drive?'drive':'path'],n=Math.ceil(a.length/1.4),base=batch.p.length/3;
  // Ensure consistent sign of both perpendiculars at the street mouth.
  const flip=a.nx*a.tx+a.nz*a.tz<0?-1:1;
  for(let k=0;k<=n;k++){
   const t=k/n,x=a.sx+(a.ex-a.sx)*t,z=a.sz+(a.ez-a.sz)*t;
   for(const side of [-1,1]){
    const off=side*a.width/2,px=x+off*(a.nx*(1-t)+a.tx*flip*t),pz=z+off*(a.nz*(1-t)+a.tz*flip*t);
    batch.p.push(px,elevation(px,pz)-.055,pz);batch.u.push(px/4,pz/4);
   }
   if(k){const j=base+k*2;batch.i.push(j-2,j-1,j,j-1,j+1,j);}
  }
 }
 for(const [name,b] of Object.entries(frontageParts))if(b.i.length){
  b.material.side=THREE.DoubleSide;const m=mesh(lineGeometry(THREE,b.p,b.u,b.i),b.material,0,0,0);m.name='Heathfield connected '+name+' frontages';
 }
 for(const h of plan.houses)house(h);
 // Cream gabled wedge landmark with tile-hung side, small dormer, weathered
 // timber screen and low masonry wall, matching the public street view.
 {
  const {x,z,width:d,depth:w}=plan.cottage,y=elevation(x,z),h=5.05;
  const local=(g,m,lx,ly,lz,wx,hy,dz,t=0xffffff,rot=0)=>row(g,m,x+lz,y+ly,z-lx,wx,hy,dz,Math.PI/2+rot,t);
  local('box','pave',0,-.33,0,w+.18,.76,d+.22,0xb9b3a4);
  local('box','wall',0,h/2,0,w,h,d,0xe6ddc8);
  local('roof','roof',0,h,0,w+.28,2.13,d+.35,0x7b7671);
  local('gable','brick',0,h,0,w,2.13,d,0xc8aa98);
  // Clay tile-hung gable above the lower cream body.
  local('box','brick',w/2+.025,3.50,0,.07,2.05,d,0xc9a28e);
  local('box','sash',w/2+.065,3.23,0,.10,1.16,1.0);
  for(const lx of [-2.35,2.05]){local('box','sash',lx,3.28,d/2+.04,1.05,1.15,.11);local('box','sash',lx,1.30,d/2+.04,1.00,1.12,.10)}
  local('box','door',-1.45,1.05,d/2+.045,1.0,2.0,.13);
  local('box','wall',.35,h+.7,d*.34,1.22,1.12,.83,0xd0c6b8);
  local('box','sash',.35,h+.74,d*.34+.43,.99,1.0,.10);
  local('box','roof',.35,h+1.33,d*.34,1.46,.14,1.05,0x77726e);
  local('box','brick',-1.5,h+1.98,0,.48,1.2,.55,0xbfa28d);
  local('box','dark',-1.5,h+2.56,0,.60,.12,.68);
  // Timber privacy screen attached to the visible side of the cream cottage.
  local('box','wall',w*.25,1.10,d/2+.35,w*.48,2.22,.70,0xd8d1bd);
  for(let i=0;i<6;i++)local('box','wood',w*.25,2.05+i*.23,d/2+.75,w*.48,.24,.10,0xc1ae93);
  local('box','wall',.1,.34,d/2+1.0,w*.88,.70,.22,0xd4c8ae);
  local('box','pave',.1,.73,d/2+1.0,w*.90,.12,.30,0xc9c5b9);
 }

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
    local('box','metal',lx+ext*.14,3.38,lz,.15,.62,ww+.25,0x243b51);
    // Box UV on outer face gives an actual readable HKS mark.
    local('box','hks',lx+ext*.225,3.38,lz,.04,.81,1.20);
   }else{
    box('wall',0,1.57,-.04,ww+.30,2.9,.12,0xece7df);
    box('glass',0,1.57,-.125,ww-.09,2.54,.07,0xa8bbb4);
    for(const f of [-.32,0,.32])box('wall',f*ww,1.57,-.18,.06,2.54,.038,0xf3eee5);
    for(const y of [1.10,2.18])box('wall',0,y,-.18,ww,.06,.038,0xf3eee5);
    box('metal',0,3.38,-.10,ww+.28,.66,.17,0x243b51);
    box('hks',0,3.38,-.205,1.25,.82,.05,0xffffff);
   }
  }
  glazedBay(-2.8,-d/2,3.3);glazedBay(2.8,-d/2,3.3);
  glazedBay(-w/2,-2,3.0,Math.PI/2);glazedBay(-w/2,2,3.0,Math.PI/2);glazedBay(w/2,-2,3.0,Math.PI/2);glazedBay(w/2,2,3.0,Math.PI/2);
  // Small skylight and clean white quoins distinguish the real showroom.
  local('box','glass',w*.12,H+1.06,-d*.28,1.45,.08,.75,0xb2ccd0);
  for(const side of [-1,1])for(const lz of [-d/2-.05,d/2+.05])local('box','wall',side*(w/2-.2),H/2,lz,.36,H,.10,0xf4eee0);
  // Dark navy entrance and cream vertical details, upper sash windows.
  local('box','wall',0,1.3,-d/2-.09,1.32,2.75,.21,0xf1eee4);
  local('box','metal',0,1.22,-d/2-.22,1.09,2.48,.09,0x1b4267);
  local('box','glass',0,1.55,-d/2-.285,.85,1.63,.055,0x93a8b5);
  for(const lx of [-3.2,0,3.2]){local('box','wall',lx,4.72,-d/2-.035,1.20,1.53,.08,0xf1ede2);local('box','glass',lx,4.72,-d/2-.085,1.02,1.34,.045);local('box','wall',lx,4.72,-d/2-.12,1.02,.06,.03,0xf1ede2);local('box','wall',lx,4.72,-d/2-.12,.05,1.34,.03,0xf1ede2);}
  for(const lz of [-2.8,0,2.8]){local('box','wall',-w/2-.035,4.72,lz,.08,1.53,1.20,0xf1ede2);local('box','glass',-w/2-.085,4.72,lz,.045,1.34,1.02);local('box','wall',-w/2-.12,4.72,lz,.03,.06,1.02,0xf1ede2);}
 }

 for(const tree of plan.trees){
  const base=elevation(tree.x,tree.z)-.38,s=tree.size,tint=tree.shade<.34?0x648650:tree.shade>.67?0x9ab469:0x486c3d,ht=tree.inside?4.1+s*3.0:3.8+s*2.0;
  row('trunk','bark',tree.x,base+ht*.43,tree.z,s*.64,ht*.85,s*.65,tree.yaw,0x82765f);
  const crown=tree.inside?'softleaf':'leaf';
  row(crown,'foliage',tree.x,base+ht*.92,tree.z,2.45*s,2.25*s,2.25*s,tree.yaw,tint);
  row(crown,'foliage',tree.x+.8*s,base+ht*.8,tree.z-.3*s,1.62*s,1.7*s,1.56*s,tree.yaw+.4,tint);
  row(crown,'foliage',tree.x-.8*s,base+ht*.77,tree.z+.6*s,1.7*s,1.61*s,1.58*s,tree.yaw-.5,tint);
  if(tree.inside||tree.shade<.36)row(crown,'foliage',tree.x+.30*s,base+ht*1.15,tree.z+.20*s,1.35*s,1.55*s,1.40*s,tree.yaw+.8,0x91b46a);
 }
 for(const h of plan.hedges){
  const base=elevation(h.x,h.z)-.4,tint=h.shade<.5?0x759a53:0x6b8f4c;
  // Hedge front faces softly varied, rectangular trimming holds the
  // Sussex residential silhouette rather than uniform conifer rows.
  row('leaf','foliage',h.x,base+h.height*.50,h.z,h.length*.60,h.height*.66,.77,h.yaw,tint);
  if(h.length>2.85)row('leaf','foliage',h.x+Math.cos(h.yaw)*h.length*.24,base+h.height*.55,h.z-Math.sin(h.yaw)*h.length*.24,h.length*.40,h.height*.61,.73,h.yaw+.05,tint);
 }
 for(const f of plan.landmarks){
  const y=elevation(f.x,f.z)-.33,c=Math.cos(f.yaw),s=Math.sin(f.yaw);
  const local=(g,m,lx,ly,lz,wx,hy,dz,t=0xffffff,rot=0,tilt=0)=>row(g,m,f.x+lx*c+lz*s,y+ly,f.z-lx*s+lz*c,wx,hy,dz,f.yaw+rot,t,tilt);
  if(f.kind==='bench'){
   local('box','pave',0,.12,0,2.7,.10,1.10,0xb8b4ac);
   // Cast metal arms and wooden seat/back slats.
   for(const side of [-1,1]){local('box','metal',side*.86,.47,0,.10,.85,.57,0x292d30);local('box','metal',side*.86,.76,-.03,.13,.11,.62,0x292d30);}
   for(let i=0;i<4;i++)local('box','wood',0,.57,-.24+i*.15,2.05,.095,.13,0x77664f);
   for(let i=0;i<3;i++)local('box','wood',0,.86+i*.16,.30,2.04,.13,.075,0x675d50);
  }else if(f.kind==='litter'){
   local('trunk','metal',0,.52,0,.62,.92,.62,f.blue?0x6b9eb8:0x394945);
   local('box','metal',0,.95,0,.58,.11,.54,f.blue?0x7aaec7:0x394945);
   local('box','dark',0,1.04,-.17,.37,.046,.18,0x242d30);
  }else if(f.kind==='cabinet'){
   local('box','pave',0,.11,0,1.12,.18,.72,0xa2a79c);
   local('box','metal',0,.66,0,.92,1.18,.55,0x425d42);
   local('box','metal',0,1.28,0,.98,.10,.59,0x536d4d);
   local('box','dark',.32,.70,-.29,.045,.14,.03,0x363f38);
  }else if(f.kind==='hedgeBank'){
   local('softleaf','foliage',0,1.45,0,2.1,1.9,1.2,0x466a3c);
   local('leaf','foliage',.8,2.18,-.30,1.5,1.3,.85,0x527c3e,.4);
  }else if(f.kind==='conifer'){
   local('trunk','bark',0,4.2,0,.94,8.4,.88,0x65604e);
   // Uneven horizontal evergreen tiers with an exposed trunk.
   for(let i=0;i<6;i++){const k=1-i*.115,cy=3.5+i*1.05;
    local('leaf','foliage',0,cy,0,3.1*k,1.0*k,2.5*k,i%2?0x3c5d3f:0x52714b,i*.60);
    local('leaf','foliage',-.6*k,cy-.1,.78*k,2.0*k,.8*k,1.5*k,0x496544,i*.20);
   }
  }else if(f.kind==='curvedLamp'){
   local('trunk','metal',0,3.92,0,.15,7.84,.15,0x898f8b);
   for(let i=0;i<4;i++){const t=(i+.5)/4*Math.PI/2,lz=-.46*(1-Math.cos(t)),ly=7.8+.46*Math.sin(t);local('box','metal',0,ly,lz,.12,.16,.25,0x898f8b,0,t)}
   local('box','metal',0,8.25,-.96,.11,.11,1.15,0x8c9391);
   local('box','metal',0,8.23,-1.58,.34,.14,.63,0x70766e);
  }else if(f.kind==='busFlag'){
   local('trunk','metal',0,1.50,0,.10,3.0,.10,0x83918e);
   local('box','busFlag',0,2.75,0,.65,.56,.058);
   local('box','metal',0,1.66,-.03,.36,.53,.075,0xe0ded4);
   // Printed timetable ruled lines.
   for(let i=0;i<6;i++)local('box','dark',0,1.49+i*.063,-.071,.29,.015,.008,0x7b8278);
  }else if(f.kind==='streetName'){
   for(const side of [-1,1])local('trunk','metal',side*.48,.43,0,.08,.85,.08,0x343d3a);
   local('box',f.label,0,.82,0,1.15,.36,.06);
  }else if(f.kind==='deadEnd'){
   local('trunk','metal',0,1.08,0,.09,2.16,.09,0x87918b);
   local('box','deadEnd',0,2.09,0,.55,.55,.065);
  }else{
   for(const side of [-1,1])local('trunk','metal',side*.68,1.30,0,.09,2.6,.09,0x8c9290);
   local('box',f.kind,0,2.02,0,1.78,f.kind==='directionsEast'?1.90:1.48,.075);
  }
 }
 // The HKS is not a lawn-fronted house: paved shop approaches are
 // close to the two road edges. These strips end outside both traffic arms.
 {
  const v=[],uv=[],idx=[];const tiles=[[252.6,-4.6,259.0,6.0],[244.7,-8.9,252.8,-4.3]];
  for(const [x0,z0,x1,z1] of tiles){const base=v.length/3;for(const [x,z] of [[x0,z0],[x0,z1],[x1,z0],[x1,z1]]){v.push(x,elevation(x,z)-.065,z);uv.push(x/5,z/5)}idx.push(base,base+1,base+2,base+1,base+3,base+2)}
  const o=mesh(lineGeometry(THREE,v,uv,idx),materials.pave,0,0,0);o.name='Heathfield HKS paved forecourt';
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
  }else if(f.kind==='bin'){
   const tint=f.shade<.40?0x3c4040:f.shade<.65?0x526b49:0x4b4c50;
   row('box','metal',f.x,y+.52,f.z,.57,.98,.62,f.yaw,tint);
   row('box','metal',f.x,y+1.02,f.z,.62,.09,.66,f.yaw,tint);
  }else if(f.kind==='utility'){
   row('box','metal',f.x,y+.48,f.z,.52,.96,.38,f.yaw,0x4e7965);
   row('box','dark',f.x,y+.90,f.z,.55,.06,.41,f.yaw,0x384f40);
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
   const fenceOffset=w/2+.28+.28*(.5+.5*Math.sin(s.t*132+side*2.3));
   const x=s.x+s.nx*side*fenceOffset,z=s.z+s.nz*side*fenceOffset;
   // Non-local branch checks in addition to matching the own road boundary.
   const safe=samples.every(b=>cyclicGap(b.t,s.t)<.018||Math.hypot(b.x-x,b.z-z)>b.w/2+.03);
   if(!safe){last.skip=true;continue;}
   const b=fp.length/3,y=Math.min(s.y-.48,elevation(x,z)-.60),height=s.y-y+1.65+.56*clamp(s.wood)+.13*Math.sin(s.t*360+side*3);
   const u=arc/1.65;
   fp.push(x,y,z,x,y+height,z);fu.push(u,0,u,1);
   if(i>0&&b>=2&&!samples[(i-1+samples.length)%samples.length].skip){fi.push(b-2,b-1,b,b,b-1,b+1);fencePanels++;}
   if(i%8===0)row('box','wood',x+s.nx*side*.08,y+height/2,z+s.nz*side*.08,.11,height+.08,.11,0,0x9a8b74);
  }
  // Double sides are necessary as the corridor is viewed from both the
  // road and outer cameras; no transparent material or dynamic geometry.
  if(fi.length){const fm=mat('tall weathered timber alley fence',0xbab7a8,heathfieldWoodTexture(THREE));fm.side=THREE.DoubleSide;const f=mesh(lineGeometry(THREE,fp,fu,fi),fm,0,0,0);f.name='Heathfield wooded alley timber fence '+side;}
  for(const s of samples)delete s.skip;
 }
 // A densely wooded verge behind both alley fences. Place bushes and
 // crowns above the visible fencing, leaving the asphalt corridor open.
 for(let i=0;i<samples.length;i+=4){const q=samples[i];if(q.wood<.22)continue;
  for(const side of [-1,1]){
   const dx=q.nx*side,dz=q.nz*side,dist=q.w/2+1.35,x=q.x+dx*dist,z=q.z+dz*dist;
   if(samples.some(b=>cyclicGap(b.t,q.t)>.025&&Math.hypot(x-b.x,z-b.z)<b.w/2+1.1))continue;
   const base=elevation(x,z),size=.8+r()*.55,h=1.4+r()*1.1,tint=r()<.45?0x638747:0x486c3a;
   row('leaf','foliage',x,base+h*.65,z,size,h,size,Math.atan2(dx,dz),tint);
   if(i%8===0)row('softleaf','foliage',x+dx*.3,base+h*1.35,z+dz*.3,.8+r()*.45,h*.75,.9,Math.atan2(dx,dz),0x789b4a);
   if(i%8===0){
    const setback=3.1+r()*2.5,gx=q.x+dx*(q.w/2+setback),gz=q.z+dz*(q.w/2+setback);
    if(samples.every(v=>cyclicGap(v.t,q.t)<.024||Math.hypot(gx-v.x,gz-v.z)>v.w/2+1.8)){
      const gy=elevation(gx,gz);row('softleaf','foliage',gx,gy+1.16,gz,1.25+r()*.8,1.2+r()*.45,1.35+r()*.8,q.t*34,0x4b6f38);
    }
   }
   // Irregular climbing ivy/bramble around the grey planks at a few points;
   // visible fence remains exposed between clusters.
   if(i%12===0&&r()<.74){const d=q.w/2+.47,ix=q.x+dx*d,iz=q.z+dz*d,iy=elevation(ix,iz);
    row('leaf','foliage',ix,iy+1.12+r()*.5,iz,.75+r()*.4,.58+r()*.65,.22,Math.atan2(dx,dz),0x4f7138);
   }
  }
 }
 // Rough packed grit and leaf litter just beyond the path edge.
 // Thin strips are a single static mesh, not individual ground decals.
 {
  const pos=[],uv=[],idx=[];
  for(const side of [-1,1]){let last=-1;for(const q of samples){
    if(q.wood<.24){last=-1;continue;}const i=pos.length/3;
    for(const d of [q.w/2-.035,q.w/2+.40]){const x=q.x+q.nx*side*d,z=q.z+q.nz*side*d;pos.push(x,elevation(x,z)-.11,z);uv.push(x/4,z/4);}
    if(last>=0){const k=last;if(side>0)idx.push(k,k+1,i,k+1,i+1,i);else idx.push(k+1,k,i,k+1,i,i+1);}
    last=i;
  }}
  if(idx.length){const g=mesh(lineGeometry(THREE,pos,uv,idx),mat('woodland path earthy verges',0x81765e,grassTexture(THREE)),0,0,0);g.name='Heathfield wooded path leaf litter';}
 }
 // The photographed town sign sits opposite the showroom at the junction.
 // The sign's face points towards the HKS frontage.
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
  const asphalt=mat('Connected street asphalt',0xffffff,heathfieldAsphaltTexture(THREE)),pave=materials.pave,white=mat('side road faded white markings',0xe6e3d8);
  const strips={road:{p:[],u:[],i:[],m:asphalt},pavement:{p:[],u:[],i:[],m:pave},markings:{p:[],u:[],i:[],m:white}};
  for(const j of HEATHFIELD_JUNCTIONS)for(const arm of j.arms){
   const pts=arm.points,w=arm.width;
   // Continuous common vertices at branch corners, no geometric gaps.
   const strip=(offsetA,offsetB,key,dy,points=pts)=>{
    const {p,u,i}=strips[key],begin=p.length/3;let idx=0;
    for(let k=0;k<points.length;k++){
     const a=points[Math.max(0,k-1)],b=points[Math.min(points.length-1,k+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;
     for(const off of [offsetA,offsetB]){const x=points[k][0]+nx*off,z=points[k][1]+nz*off;p.push(x,elevation(x,z)+dy,z);u.push(x/14,z/14);}
     if(k){const o=begin+idx;i.push(o-2,o-1,o,o-1,o+1,o);}idx+=2;
    }
   };
   const dense=[];for(let k=1;k<pts.length;k++){const a=pts[k-1],b=pts[k],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3);for(let i=0;i<n;i++)dense.push([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]);}dense.push(pts.at(-1));
   strip(-w/2,w/2,'road',-.14,dense);
   // Pavement starts beyond a clear mouth at larger intersections.
   const walks=dense.filter((_,i)=>i>=4);
   if(walks.length>1){strip(-w/2-1.1,-w/2,'pavement',-.16,walks);strip(w/2,w/2+1.1,'pavement',-.16,walks);}
   if(w>11)for(let i=4;i<dense.length-1;i+=3)strip(-.07,.07,'markings',-.12,[dense[i],dense[i+1]]);
  }
  for(const s of Object.values(strips)){if(s.i.length){const m=mesh(lineGeometry(THREE,s.p,s.u,s.i),s.m,0,0,0);m.name='Heathfield scenery road extension';}}
 }
 // Authentic little markings on the Burwash approach: double yellow
 // kerb lines and the bus stop dashed yellow edge. Conform to the
 // non-racing branch geometry; keep the playable route and arrows unchanged.
 {
  const pos=[],uv=[],idx=[],arm=HEATHFIELD_JUNCTIONS.find(j=>j.id==='hks').arms.find(a=>a.name==='Burwash Road');
  const [ax,az]=arm.points[0],[bx,bz]=arm.points.at(-1),len=Math.hypot(bx-ax,bz-az),tx=(bx-ax)/len,tz=(bz-az)/len,nx=-tz,nz=tx;
  function dash(from,to,off,w){const base=pos.length/3;for(const [d,o] of [[from,off],[from,off+w],[to,off],[to,off+w]]){const x=ax+d*tx+o*nx,z=az+d*tz+o*nz;pos.push(x,elevation(x,z)-.115,z);uv.push(x/5,z/5)}idx.push(base,base+1,base+2,base+1,base+3,base+2);}
  for(const side of [-1,1])for(const offset of [.25,.50])for(let d=16;d<65;d+=3)dash(d,d+2.96,side*(8.5-offset)-.045,.09);
  for(let d=37;d<70;d+=4.5)dash(d,d+2.6,-6.3,.11);
  const m=mat('faded UK yellow curb markings',0xb8a058);m.side=THREE.DoubleSide;const o=mesh(lineGeometry(THREE,pos,uv,idx),m,0,0,0);o.name='Heathfield Burwash yellow kerb and bus markings';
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
 // Background crowns must also clear the *non-racing* junction arms.
 // Otherwise a large low-poly tree can appear to sit directly on Burwash
 // Road even though the race's progress path doesn't go there.
 const backdropClear=(x,z,r)=>plan.branches.every(b=>{const t=clamp((x-b.x)*b.tx+(z-b.z)*b.tz,0,b.length);return Math.hypot(x-b.x-t*b.tx,z-b.z-t*b.tz)>b.w/2+r+2;})&&Math.hypot(x-plan.cottage.x,z-plan.cottage.z)>plan.cottage.radius+r+3&&plan.landmarks.every(o=>Math.hypot(x-o.x,z-o.z)>o.radius+r+2);
 // Distant woodland framing the horizon: a few irregular dark silhouettes
 // beyond the populated route with long-range frustum culling.
 for(let i=0;i<80;i++){
  const s=samples[Math.floor(r()*samples.length)],side=r()<.5?-1:1,dist=30+r()*45,x=s.x+s.nx*side*dist,z=s.z+s.nz*side*dist;
  if(samples.some(v=>Math.hypot(x-v.x,z-v.z)<v.w/2+13)||!backdropClear(x,z,8))continue;
  const y=elevation(x,z)-.45,sz=4+r()*3;
  row('leaf','foliage',x,y+sz*.75,z,sz,sz*.9,sz,0,0x7d9a61);
 }
 // Broad, irregular canopy banks at the edge of the local landscape.
 for(let i=0;i<44;i++){const t=i/44*TAU,x=(minX+maxX)/2+Math.cos(t)*(maxX-minX)*.43,z=(minZ+maxZ)/2+Math.sin(t)*(maxZ-minZ)*.45;
  if(samples.some(v=>Math.hypot(x-v.x,z-v.z)<v.w/2+19)||!backdropClear(x,z,12))continue;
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
 return {tick,houses:plan.houses.length,trees:plan.trees.length,hedges:plan.hedges.length,furniture:plan.furniture.length,fencePanels,draws:objects.length,instances,triangles:staticTriangles,signalHeads:signalLenses.length,parkedCarSlots,junctionLandmarks:plan.landmarks.length,driveways:plan.frontages.filter(a=>a.drive).length,footpaths:plan.frontages.filter(a=>!a.drive).length};
}
