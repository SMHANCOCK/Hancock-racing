import {roadSurfacePixels} from './circuit-road-texture.js?v=1';
// Heathfield street scenery: an original, game-scaled interpretation of the
// public road character. No photographs, addresses, house numbers, identifying
// private buildings or third-party map tiles are embedded in this track.
import {HEATHFIELD_GUIDE_TURNS,HEATHFIELD_JUNCTIONS,HEATHFIELD_SECTIONS,HEATHFIELD_SCENIC_SIDE_ROADS,heathfieldCornerRunoff,heathfieldFirwoodWeight,heathfieldMainRoad,HEATHFIELD_LENGTH} from './heathfield-route.js?v=11';
import {addHeathfieldClosures} from './heathfield-closures.js?v=4';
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
 // Shared grade-specific aggregate, tar repairs and worn seams, retaining
 // world UVs for side streets, junctions, driveways and the twitten mud.
 const im=c.createImageData(n,n);im.data.set(roadSurfacePixels('heathfield',n));c.putImageData(im,0,0);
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
function gravelTexture(THREE){return tile(THREE,'hks-gravel',256,(c,n)=>{
 const r=rng(772),im=c.createImageData(n,n),m=pattern(n,20,r);
 for(let i=0;i<n*n;i++){const v=155+(m[i]-.5)*42+(r()-.5)*62,k=i*4;im.data[k]=v+25;im.data[k+1]=v+15;im.data[k+2]=v-7;im.data[k+3]=255}
 c.putImageData(im,0,0);
 for(let i=0;i<3800;i++){const x=r()*n,y=r()*n,a=.4+r()*1.4,v=110+r()*95;c.fillStyle='rgb('+Math.round(v+23)+','+Math.round(v+16)+','+Math.round(v)+')';c.fillRect(x,y,a,a*.65);}
});}
function whiteCladdingTexture(THREE){return tile(THREE,'white-gable-cladding',128,(c,n)=>{
 c.fillStyle='#dcdad0';c.fillRect(0,0,n,n);for(let y=0;y<n;y+=12){c.fillStyle='#bfbdb3';c.fillRect(0,y,n,1.3);c.fillStyle='#f3f1e7';c.fillRect(0,y+1.3,n,.8);}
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
function privetTexture(THREE){return tile(THREE,'clipped-privet',512,(c,n)=>{
 const r=rng(18321),shade=pattern(n,22,r),im=c.createImageData(n,n);
 for(let i=0;i<n*n;i++){const v=47+(shade[i]-.5)*23+(r()-.5)*15,k=i*4;im.data[k]=v*.69;im.data[k+1]=v*1.14;im.data[k+2]=v*.51;im.data[k+3]=255;}c.putImageData(im,0,0);
 for(let i=0;i<24500;i++){const x=r()*n,y=r()*n,a=1+r()*4.2,b=.7+r()*2.0,l=45+r()*87;const k=Math.floor(y)*n+Math.floor(x),v=l*(.75+shade[k]*.40);
  c.fillStyle='rgb('+Math.round(v*.75)+','+Math.round(v*1.16)+','+Math.round(v*.37)+')';c.beginPath();c.ellipse(x,y,a,b,r()*TAU,0,TAU);c.fill();
 }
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
function mansardLowerRoof(THREE){
 // A steep, truncated four-sided roof, not a shallow hip running to a ridge.
 const p=[-.5,0,-.5,.5,0,-.5,.5,0,.5,-.5,0,.5,-.41,1,-.35,.41,1,-.35,.41,1,.35,-.41,1,.35],uv=[0,0,1,0,1,1,0,1,.09,.15,.91,.15,.91,.85,.09,.85];
 return lineGeometry(THREE,p,uv,[0,4,1,1,4,5,1,5,2,2,5,6,2,6,3,3,6,7,3,7,0,0,7,4]);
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
 }else if(kind==='firwood'||kind==='marshlands'||kind==='windmill'){
  c.fillStyle='#29453a';c.fillRect(7,7,242,242);c.strokeStyle='#e3dfd1';c.lineWidth=3;c.strokeRect(10,10,236,236);c.fillStyle='#f2efe3';c.textAlign='center';
  label(kind==='firwood'?'FIRWOOD':kind==='windmill'?'WINDMILL':'MARSHLANDS',128,82,kind==='firwood'?40:32);label(kind==='firwood'?'RISE':kind==='windmill'?'CLOSE':'LANE',128,170,45);
 }else if(kind==='busFlag'){
  c.fillStyle='#345d44';c.fillRect(5,5,246,72);c.fillStyle='#fff';label('BUS STOP',22,40,34);
  c.fillStyle='#202b31';c.fillRect(30,94,95,62);c.fillStyle='#dbe5db';c.fillRect(39,103,77,27);c.fillStyle='#202b31';c.beginPath();c.arc(48,158,12,0,TAU);c.arc(107,158,12,0,TAU);c.fill();
  label('HEATHFIELD',16,190,25);label('Local services',16,224,22);
 }else{
  const names={marklye:['MARKLYE','LANE'],tower:['TOWER','STREET'],burwash:['BURWASH','ROAD'],mutton:['MUTTON HALL','HILL'],downsview:['DOWNS','VIEW'],stonegate:['STONEGATE','WAY'],ridgeway:['RIDGEWAY','CLOSE']};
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
// Anonymous generalized OSM roadside footprints on the scenic B2203 extension.
const TOWER_FOOTPRINTS=[[301.9,29.8,9.8,9.0,-1.513,0],[252.9,36.5,10.3,9.1,0.373,0],[238.6,41.7,9.6,7.1,-2.709,0],[299.0,43.7,10.2,9.5,-1.478,0],[228.4,45.4,9.4,8.3,-2.773,0],[216.1,53.1,10.2,7.1,1.916,0],[209.4,55.5,10.2,7.1,1.916,0],[196.4,61.4,9.3,8.8,0.328,0],[298.9,62.8,10.0,10.5,-1.458,0],[257.1,72.0,9.8,8.4,-1.513,0],[188.1,78.7,12.7,8.2,-1.872,0],[298.6,79.3,10.9,10.2,-3.047,0],[258.4,85.8,8.9,5.5,-3.048,0],[259.0,91.3,8.9,5.5,-3.048,0],[300.9,95.3,14.3,10.6,-3.03,0],[183.7,95.4,10.0,8.3,-0.093,0],[218.8,96.4,11.9,7.9,-1.539,0],[259.7,98.8,8.5,5.7,-3.042,0],[260.3,104.5,8.5,5.7,0.099,0],[182.0,105.6,8.7,8.3,-1.701,0],[216.1,110.5,8.8,9.9,1.56,0],[299.1,110.7,10.8,9.0,-1.457,0],[262.4,118.9,19.2,6.0,-1.478,0],[216.0,119.3,9.9,8.8,-0.01,0],[178.2,120.2,9.1,8.2,2.692,0],[300.7,125.6,8.7,11.8,0.112,0],[301.1,139.9,10.0,8.2,-1.487,0],[264.6,143.9,28.8,6.2,-1.499,0],[302.2,158.2,8.6,8.5,-1.494,0],[210.3,160.8,10.4,7.6,-2.293,0],[267.7,166.8,12.6,7.6,-1.564,0],[198.6,166.9,9.4,9.2,0.454,0],[184.2,169.6,9.8,9.1,-1.19,0],[303.7,171.4,9.9,8.4,1.703,0],[304.3,189.3,10.0,9.4,1.693,0],[262.0,189.8,8.8,6.0,1.745,0],[256.2,190.8,8.8,6.0,-1.397,0],[249.3,191.6,8.7,5.9,-1.395,0],[243.5,192.7,8.7,5.9,1.747,0],[185.8,197.1,8.8,9.6,1.743,0],[226.7,203.4,9.5,5.6,-3.0,0],[303.4,205.7,13.4,10.3,1.669,0],[187.8,207.2,9.6,8.8,-2.97,0],[227.5,208.9,9.5,5.6,-3.0,0],[228.6,216.3,6.1,8.9,1.695,0],[229.4,222.3,8.9,6.1,0.125,0],[204.8,230.1,8.6,5.8,1.865,0],[199.2,231.8,8.6,5.8,1.865,0],[188.4,237.7,8.5,6.3,1.888,0],[182.4,239.6,6.3,8.5,0.317,0]];
// Anonymous generalized public OSM footprints alongside the A265 west extension.
const WEST_FOOTPRINTS=[[-242.3,84.2,11.8,9.4,-2.739,0],[-245.9,127.6,10.6,8.7,-2.77,0],[-252.2,88.4,9.8,9.7,0.389,0],[-264.2,135.9,10.0,9.8,-1.179,0],[-279.0,146.9,16.8,14.4,-1.162,0],[-297.0,154.4,15.9,13.7,1.958,0],[-313.1,161.2,17.0,13.9,1.996,0],[-327.9,170.7,16.2,13.8,-1.109,0],[-343.0,178.0,19.2,7.1,2.017,0],[-360.5,180.4,14.2,10.7,-2.726,0],[-366.8,131.9,31.1,19.5,-1.124,0],[-373.1,190.8,22.2,8.4,-1.135,0],[-373.8,146.1,11.3,5.4,-1.123,0],[-378.7,148.5,11.3,5.6,-1.124,0],[-381.3,198.4,29.8,8.1,-1.112,0],[-383.8,150.9,11.3,5.7,2.018,0],[-388.9,153.4,11.4,5.6,-1.124,0],[-391.8,194.6,13.6,7.5,-1.122,0],[-394.2,155.9,11.4,6.2,-1.124,0],[-399.8,158.6,11.5,6.2,2.018,0],[-402.0,208.0,30.5,17.3,2.015,0],[-423.0,208.1,11.7,7.1,-1.157,0],[-423.4,177.5,14.4,6.2,2.021,1],[-429.2,231.0,19.1,7.9,2.98,0],[-429.2,180.3,14.4,6.7,-1.121,0],[-431.5,212.4,12.6,11.9,1.985,0],[-432.2,221.3,10.7,10.5,2.996,0],[-435.2,183.2,14.4,6.6,2.021,0],[-440.9,186.0,14.4,6.0,-1.121,1],[-452.9,193.2,17.0,10.8,0.438,0],[-460.9,183.2,11.0,10.7,1.999,0],[-462.3,231.7,24.3,19.3,0.458,0],[-462.8,249.0,16.0,8.0,-0.124,0],[-477.0,200.0,21.4,7.0,2.015,0],[-478.6,237.7,15.2,6.0,-1.127,0],[-483.7,240.2,15.2,5.3,2.016,0],[-485.4,185.9,10.1,4.8,-2.729,0],[-487.1,209.4,13.0,6.1,-1.127,0],[-488.6,242.4,15.1,5.3,-1.125,0],[-492.8,212.1,13.0,6.4,2.015,0],[-493.7,244.8,15.0,6.0,-1.126,0],[-499.1,247.3,15.0,6.0,-1.126,0],[-502.3,261.4,8.0,6.7,-2.667,0],[-512.6,254.1,13.1,4.5,-1.125,0],[-516.3,214.1,19.2,18.9,-1.147,0],[-516.6,256.0,13.1,4.5,2.016,0],[-522.7,260.2,15.2,4.7,-1.116,0],[-526.3,222.7,12.1,6.9,2.016,0],[-527.0,262.2,15.1,4.7,-1.12,0],[-532.7,225.8,12.1,7.4,-1.125,0],[-540.7,230.0,12.5,9.2,2.044,1],[-546.4,273.3,19.0,5.9,2.017,0],[-547.9,221.4,9.9,9.4,0.472,0],[-548.8,234.1,12.5,8.9,-1.098,1],[-549.7,280.1,28.6,5.9,-1.124,0],[-558.6,275.3,12.3,6.0,-1.124,0],[-564.6,241.4,12.9,5.1,2.038,0],[-569.2,243.8,12.9,5.2,2.038,0],[-569.7,281.1,13.3,7.2,-1.138,0],[-573.8,246.1,12.9,5.1,2.038,0],[-576.5,282.1,9.3,6.0,-1.135,0],[-578.4,292.6,26.8,6.3,2.006,0],[-580.7,248.7,15.3,5.9,2.05,0],[-585.7,291.5,18.7,6.0,-1.135,0],[-586.1,251.5,15.3,6.4,2.05,0],[-594.7,292.4,12.8,6.7,2.046,0],[-595.8,257.9,12.7,12.7,-2.692,0],[-602.1,296.2,13.0,9.9,-1.096,0],[-613.1,265.4,13.0,15.0,-2.673,0],[-617.8,303.5,11.1,6.2,-1.077,0]];
function junctionBranches(){
 // The actual non-racing street arms have their own surveyed-map centreline
 // direction, not the tangent of the rounded racing corner.
 return [...HEATHFIELD_JUNCTIONS,{id:'hks',arms:HEATHFIELD_SCENIC_SIDE_ROADS}].flatMap(j=>j.arms.flatMap(a=>a.points.slice(1).map((end,i)=>{
  const [x,z]=a.points[i],dx=end[0]-x,dz=end[1]-z,length=Math.hypot(dx,dz);
  return {junction:j.id,name:a.name,x,z,tx:dx/length,tz:dz/length,w:a.width,length};
 })));
}
function routeSamples(frame,widthAt,alleyWeight){
 const N=1100;
 return Array.from({length:N},(_,i)=>{const t=i/N,f=frame(t);return {t,x:f.p.x,z:f.p.z,y:f.p.y,tx:f.tan.x,tz:f.tan.z,nx:f.normal.x,nz:f.normal.z,w:widthAt(t),wood:alleyWeight(t),runoff:heathfieldCornerRunoff(t)}});
}
const cyclicGap=(a,b)=>Math.abs(wrap(a-b+.5)-.5);
// Independent geometry selection for tests and no private map data.
// We conservatively reserve a circle containing each visible house, tree,
// or street furniture object and test against the whole road, not just
// adjacent samples. This keeps scenery out of two nearby branches.
// Visual classification follows UK road-marking guidance and the mapped
// public road hierarchy. A minor-road give-way mouth does not imply a
// continuous centreline. The short connectors share playable asphalt.
export function heathfieldRoadSurfaceSampler(objects){
 const cell=8,bins=new Map(),key=(x,z)=>x+','+z;
 for(const o of objects)if(o.userData.heathfieldRoadSurface){
  const g=o.geometry,p=g.attributes.position,ii=g.index.array;
  for(let i=0;i<ii.length;i+=3){
   const a=ii[i],b=ii[i+1],c=ii[i+2],x=p.getX(a),y=p.getY(a),z=p.getZ(a),dx=p.getX(b)-x,dz=p.getZ(b)-z,ex=p.getX(c)-x,ez=p.getZ(c)-z,det=dx*ez-dz*ex;
   if(Math.abs(det)<1e-7)continue;
   const t={x,y,z,dx,dz,ex,ez,det,dy:p.getY(b)-y,ey:p.getY(c)-y};
   for(let u=Math.floor(Math.min(x,x+dx,x+ex)/cell);u<=Math.floor(Math.max(x,x+dx,x+ex)/cell);u++)for(let v=Math.floor(Math.min(z,z+dz,z+ez)/cell);v<=Math.floor(Math.max(z,z+dz,z+ez)/cell);v++){const k=key(u,v);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(t);}
  }
 }
 return (x,z)=>{let y=-Infinity;for(const t of bins.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[]){
  const a=((x-t.x)*t.ez-(z-t.z)*t.ex)/t.det,b=(t.dx*(z-t.z)-t.dz*(x-t.x))/t.det;
  if(a>=-.0001&&b>=-.0001&&a+b<=1.0001)y=Math.max(y,t.y+a*t.dy+b*t.ey);
 }return y;};
}
function projectHeathfieldPaint(objects){
 const sample=heathfieldRoadSurfaceSampler(objects);
 for(const o of objects)if(o.userData.heathfieldRoadPaint){
  const g=o.geometry,p=g.attributes.position;for(let i=0;i<p.count;i++){const y=sample(p.getX(i),p.getZ(i));if(Number.isFinite(y))p.setY(i,y+.035);}
  p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
 }
}
export function heathfieldRoadMarkingPolicy(name){
 const main=['A265 west','Burwash Road','Tower Street'].includes(name);
 const signal=['Burwash Road','A265 west connector','Tower Street','Marklye Lane'].includes(name);
 const mouth=({'Marshlands Lane':10.5,'Firwood mouth connector':10.5,'Firwood estate':7.5,'Downsview':6.6,'Beeches Close':6.6,'Stonegate Way':6.6,'Windmill Close':6.6,'Ridgeway Close':6.6,'Willow Close':10.3})[name];
 return {centre:main,signal,giveWay:mouth!==undefined,mouth};
}
export function planHeathfieldScenery(frame,widthAt,alleyWeight){
 const samples=routeSamples(frame,widthAt,alleyWeight),branches=junctionBranches(frame,widthAt),r=rng(73713),houses=[],trees=[],furniture=[],hedges=[];
 const p=(s,side,dist)=>({x:s.x+s.nx*side*dist,z:s.z+s.nz*side*dist,y:s.y,t:s.t,side,yaw:Math.atan2(s.nx*side,s.nz*side)});
 function clear(x,z,radius,margin=0){return samples.every(s=>Math.hypot(x-s.x,z-s.z)>s.w/2+radius+margin)&&branches.every(b=>{const u=clamp((x-b.x)*b.tx+(z-b.z)*b.tz,0,b.length);return Math.hypot(x-b.x-u*b.tx,z-b.z-u*b.tz)>b.w/2+radius+margin;})}
 const cornerClear=(x,z,radius=0)=>samples.every(v=>!v.runoff||Math.hypot(x-v.x,z-v.z)>v.w/2+v.runoff+radius+.35);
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
  // Compact the large mapped footprint beside Stonegate Way to preserve its
  // silhouette without placing any wall across the newly restored mouth.
  const stonegateBuilding=x===220&&z===-74;
  if(stonegateBuilding)Object.assign(h,{x:225.5,z:-76.5,width:19.0,depth:13.4,yaw:0,radius:12.1});
  let fit=stonegateBuilding&&buildingClear(h)&&shopClear(h.x,h.z,Math.min(h.width,h.depth)/2)&&!houses.some(v=>boxDistance(h.x,h.z,v)<.6||boxDistance(v.x,v.z,h)<.6);for(let d=0;!fit&&d<=14;d+=2){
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
  const hillStyle=({"39,-8":"mansard","16,-6":"mansard","-10,6":"mansard","-41,6":"redDormer","99,-17":"crossGable","75,26":"willow","50,31":"hipFlats","0,49":"hipFlats"})[x+","+z];
  houses.push({...h,...(hillStyle?{hillStyle}:{}),floors:big?2:r()<.76?2:1,style:r()<.80?'brick':'render',roof:r(),garage:!big&&r()<.58,shade,mapped:true});
 }
 // Render the mapped B2203 frontage as scenery with mixed bungalows,
 // semi-detached houses and deep lawns. Preserve existing route houses.
 const towerRand=rng(820345);
 const towerBranches=branches.filter(b=>['Tower Street','Downsview','Beeches Close'].includes(b.name));
 for(const [x,z,width,depth,yaw,bungalow] of TOWER_FOOTPRINTS){
  const nearest=towerBranches.map(b=>{const u=clamp((x-b.x)*b.tx+(z-b.z)*b.tz,0,b.length),px=b.x+b.tx*u,pz=b.z+b.tz*u;return {b,px,pz,dist:Math.hypot(x-px,z-pz)}}).sort((a,b)=>a.dist-b.dist)[0];
  if(!nearest||nearest.dist<1||houses.some(h=>Math.hypot(x-h.x,z-h.z)<4.5))continue;
  let a=yaw,w=width,d=depth;
  // Prefer the wall facing a public road; rotating a rectangle 90 degrees
  // together with swapping dimensions preserves the mapped footprint shape.
  const dx=x-nearest.px,dz=z-nearest.pz;
  if(Math.abs(Math.cos(a)*dx-Math.sin(a)*dz)>Math.abs(Math.sin(a)*dx+Math.cos(a)*dz)){a+=Math.PI/2;[w,d]=[d,w]}
  if(Math.sin(a)*dx+Math.cos(a)*dz<0)a+=Math.PI;
  const h={x,z,t:junction,side:1,yaw:a,width:clamp(w,4,30),depth:clamp(d,4,20),radius:Math.hypot(w,d)/2+.4};
  // Shift only constrained footprints away from the widened scenery road.
  for(let offset=0;offset<=4;offset++){
   h.x=x+dx/nearest.dist*offset;h.z=z+dz/nearest.dist*offset;
   if(buildingClear(h)&&shopClear(h.x,h.z,Math.min(h.width,h.depth)/2)&&!houses.some(v=>boxDistance(h.x,h.z,v)<.30||boxDistance(v.x,v.z,h)<.30)){
    const low=bungalow||h.z<95&&h.x>280||towerRand()<.48;
    houses.push({...h,floors:low?1:2,style:towerRand()<.85?'brick':'render',roof:low?.77:towerRand(),garage:true,shade:towerRand(),mapped:true,tower:true});break;
   }
  }
 }
 // The public dead-end view closes on a pair of brick semis. Merge
 // the adjacent anonymous footprints into a simple period-faithful facade
 // with matched doors, pitched roof and a tiny turning forecourt.
 const windmillEnd={x:149.5,z:-126.1,t:.73,side:-1,yaw:Math.PI+.20,width:12.0,depth:7.7,radius:7.55,floors:2,style:'brick',roof:.22,shade:.46,garage:false,mapped:true,windmillEnd:true};
 if(buildingClear(windmillEnd)&&houses.every(h=>boxDistance(windmillEnd.x,windmillEnd.z,h)>windmillEnd.radius*.65))houses.push(windmillEnd);
 // Give the publicly visible cul-de-sac edge a variety of traditional
 // semi-detached roof silhouettes instead of plain generic boxes.
 for(const h of houses)if(h.x>115&&h.x<175&&h.z<-78&&h.z>-106&&!h.windmillEnd){h.floors=2;h.roof=.28;h.style='brick';h.closeStyle=true;}
 for(const h of houses)if(h.x<-95&&h.x>-179&&h.z<-75&&h.z>-96&&Math.abs(Math.cos(h.yaw))>.8){
  const original=h.z;h.z-=5.35;
  if(!buildingClear(h)||houses.some(v=>v!==h&&boxDistance(h.x,h.z,v)<h.radius*.78))h.z=original;
  h.floors=1;h.roof=.24;h.style='brick';h.laneBungalow=true;h.garage=true;
 }
 // Firwood Rise aerial views show detached, deeply set-back houses
 // with irregular pitched or hipped roofs, garages and broad drive
 // entrances. Orient the existing anonymous footprints towards the lane,
 // not towards the main road around the loop.
 for(const h of houses)if(h.t>.265&&h.t<HEATHFIELD_SECTIONS.alleyEntry-.003){
  const choices=samples.filter(q=>q.t>.258&&q.t<HEATHFIELD_SECTIONS.alleyEntry);
  const near=choices.reduce((a,b)=>Math.hypot(h.x-a.x,h.z-a.z)<Math.hypot(h.x-b.x,h.z-b.z)?a:b);
  const dx=near.x-h.x,dz=near.z-h.z,opts=[h.yaw,h.yaw+Math.PI,h.yaw+Math.PI/2,h.yaw-Math.PI/2],score=a=>-dx*Math.sin(a)-dz*Math.cos(a);
  let best=0;for(let j=1;j<opts.length;j++)if(score(opts[j])>score(opts[best]))best=j;
  if(best>=2)[h.width,h.depth]=[h.depth,h.width];
  h.yaw=opts[best];h.garage=true;h.firwoodEstate=true;
  h.roof=h.width>12?.76:.28+(Math.abs(Math.sin(h.x*.11+h.z*.09))*.50);
  h.style=h.z%3===0?'render':'brick';h.floors=h.width*h.depth>100?2:(h.shade<.5?1:2);
 }
 // The detached brick house directly south of the showroom is a recognisable
 // public-facing silhouette. Reuse its anonymous footprint and restore the
 // mapped angle, with a modest extra setback for the wider game carriageway.
 const hksNeighbour=houses.find(h=>Math.hypot(h.x-256,h.z-18)<.2);
 const hksAnnex=houses.find(h=>Math.hypot(h.x-242,h.z-12)<1);
 if(hksNeighbour)Object.assign(hksNeighbour,{x:251.5,z:20.8,yaw:-1.30,width:8.6,depth:9.4,radius:6.82,floors:2,style:'brick',roof:.2,shade:.45,garage:false,hksNeighbour:true});
 if(hksAnnex)Object.assign(hksAnnex,{x:239.3,z:3.9,yaw:-1.50,width:7.4,depth:9.0,radius:6.23,floors:1,style:'render',roof:.3,shade:.45,garage:false,hksAnnex:true});
 if(!hksNeighbour||!hksAnnex||!buildingClear(hksNeighbour)||!buildingClear(hksAnnex))throw new Error('HKS frontage clearance');
 // Original public-view landscaping, using the mapped service-lane
 // alignment but not reproducing private access data or property markers.
 const hksDrive=[[264.7,4.9],[262,5.1],[247,12],[232,18.9],[219,24.9]];
 const hksPlotClear=(x,z,r=0)=>!(x>232-r&&x<264+r&&z>7-r&&z<30+r);
 const exitGarage={x:-144.5,z:-54.2,width:6.7,depth:5.6,yaw:.03};
 const garagePlotClear=(x,z,r=0)=>!(x>exitGarage.x-4.6-r&&x<exitGarage.x+4.8+r&&z>-65.4-r&&z<-49.9+r)&&!(x>-165.7-r&&x<-156.4+r&&z>-65.4-r&&z<-51.6+r);

 // The public Mutton Hall Hill apartment frontage has a proper raised
 // lawn and a shared parking area. Preserve the relative mapped alignment
 // while allowing the enlarged racing carriageway enough green setback.
 const apartments=houses.filter(h=>h.hillStyle==='mansard');
 for(const h of apartments){
  const x=h.x,z=h.z,shift=h.x>25?3.2:h.x>0?1.2:4.0;
  for(let d=shift;d>=0;d-=.4){
   h.x=x+Math.sin(h.yaw)*d;h.z=z+Math.cos(h.yaw)*d;
   const corners=[[-1,-1],[-1,1],[1,-1],[1,1]].map(([u,v])=>({x:h.x+u*h.width/2*Math.cos(h.yaw)+v*h.depth/2*Math.sin(h.yaw),z:h.z-u*h.width/2*Math.sin(h.yaw)+v*h.depth/2*Math.cos(h.yaw)}));
   if(buildingClear(h)&&houses.every(o=>o===h||corners.every(q=>boxDistance(q.x,q.z,o)>.4)&&boxDistance(o.x,o.z,h)>.75)){h.hillSetback=d;break;}
   h.x=x;h.z=z;
  }
 }
 // Connect visible homes to the nearest plausible public street edge. The
 // building centres and dimensions remain map-derived; entrance surfacing
 // is illustrative, not a claim about individual private properties.
 const frontages=[];
 const streetSamples=[...samples,...branches.flatMap(b=>Array.from({length:Math.ceil(b.length/1.2)+1},(_,i)=>{
  const d=Math.min(b.length,i*1.2);return {x:b.x+b.tx*d,z:b.z+b.tz*d,w:b.w,tx:b.tx,tz:b.tz,nx:-b.tz,nz:b.tx,wood:0}
 }))];
 function distanceToAccess(x,z,a){const dx=a.ex-a.sx,dz=a.ez-a.sz,u=clamp(((x-a.sx)*dx+(z-a.sz)*dz)/(dx*dx+dz*dz||1));return Math.hypot(x-a.sx-u*dx,z-a.sz-u*dz)}
 const accessClear=(x,z,radius=0)=>hksPlotClear(x,z,radius)&&garagePlotClear(x,z,radius)&&frontages.every(a=>distanceToAccess(x,z,a)>(a.visualWidth||a.width)/2+radius+.18);
 for(const h of houses){
  if(h.hksNeighbour||h.hksAnnex)continue;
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
  if(h.firwoodEstate&&!h.driveway)for(const off of [0,-h.width*.22,h.width*.22]){h.driveway=build(off,2.65,true);if(h.driveway)break;}
  if(h.firwoodEstate&&h.driveway){
   const a=h.driveway,dx=a.ex-a.sx,dz=a.ez-a.sz;
   // Broaden the off-road end into a small forecourt only where its
   // whole taper remains clear of the road and all other buildings.
   let safe=true;for(let u=0;u<.75;u+=.13)for(const side of [-1,1]){
    const w=a.width/2+.64*(1-u)*(1-u),x=a.sx+dx*u+a.nx*side*w,z=a.sz+dz*u+a.nz*side*w;
    if(!clear(x,z,0,.06)||houses.some(v=>v!==h&&boxDistance(x,z,v)<.22)||!hksPlotClear(x,z,.1)||!garagePlotClear(x,z,.1))safe=false;
   }if(safe)a.visualWidth=a.width+1.28;
  }
  h.walkway=build(doorX,.95,false);
  // Some narrower homes only have a shared/private path; do not invent
  // access through the wooded race corridor or neighbouring footprints.
  if(!h.walkway&&!h.driveway)h.walkway=build(0,.8,false);
 }
 // Keep the existing anonymous mapped villa footprint and identify its
 // publicly visible gated frontage between the left road and right twitten.
 const villa=houses.find(h=>h.x===-202&&h.z===-119);
 let villaGate=null;const villaWalls=[];
 if(villa&&villa.walkway){
  villa.villa=true;villa.style='render';villa.roof=.8;villa.floors=2;
  const a=villa.walkway,dx=(a.sx-a.ex)/a.length,dz=(a.sz-a.ez)/a.length;
  // Reuse the front connection, widening to the usual driveway width.
  const safe=[...Array(12)].every((_,i)=>{const u=i/11,x=a.sx+(a.ex-a.sx)*u,z=a.sz+(a.ez-a.sz)*u;return [-1,1].every(sign=>{const xx=x+a.nx*sign*1.325,zz=z+a.nz*sign*1.325;return houses.every(h=>h===villa||boxDistance(xx,zz,h)>.24)&&clear(xx,zz,0,-.14)})});
  if(safe){a.drive=true;a.width=2.65;a.visualWidth=3.2;}
  const gx=a.ex+dx*2.45,gz=a.ez+dz*2.45,tx=a.tx,tz=a.tz,yaw=Math.atan2(-tz,tx);
  const at=(n)=>({x:gx+tx*n,z:gz+tz*n});
  const wallSafe=q=>clear(q.x,q.z,.16,.12)&&cornerClear(q.x,q.z,.16)&&houses.every(h=>boxDistance(q.x,q.z,h)>.40);
  if([-1.95,0,1.95].every(n=>wallSafe(at(n)))){
   villaGate={x:gx,z:gz,tx,tz,yaw,width:3.6};
   for(const side of [-1,1])for(let d=2.1;d<11.2;d+=1.8){
    const u=at(side*d),v=at(side*(d+1.8)),m=at(side*(d+.9));
    if([u,v,m].every(wallSafe))villaWalls.push({a:u,b:v,m,height:1.55+.1*Math.cos(d*.5)});
   }
  }
 }
 // Along the wooded side, the garden boundary returns behind the
 // weathered path fence. Leave a clear visual opening at the fork.
 if(villa)for(let d=9;d<40;d+=2.7){
  const at=n=>{const t=HEATHFIELD_SECTIONS.alleyEntry+n/length,q=frame(t),off=widthAt(t)/2+3.15;return {x:q.p.x-q.normal.x*off,z:q.p.z-q.normal.z*off};};
  const a=at(d),m=at(d+1.35),b=at(d+2.7);
  if([a,m,b].every(q=>clear(q.x,q.z,.18,.12)&&cornerClear(q.x,q.z,.18)&&houses.every(h=>boxDistance(q.x,q.z,h)>.45)))villaWalls.push({a,m,b,height:1.48+.08*Math.sin(d)});
 }
 const villaBoundaryClear=(x,z,r=0)=>!villaGate||(!villaWalls.some(w=>Math.hypot(x-w.m.x,z-w.m.z)<r+1.1)&&Math.hypot(x-villaGate.x,z-villaGate.z)>r+2.3);
 // Two illustrative paths originally pierced the continuous privet.
 // Public reference shows an unbroken garden boundary here; omit only
 // these generic paths, never a real mapped street or driveway.
 for(let i=frontages.length-1;i>=0;i--){const a=frontages[i];if(!a.drive&&a.ex>-150&&a.ex<-123&&a.ez>-67&&a.ez<-61&&a.h.z>-65){if(a.h.walkway===a)a.h.walkway=null;frontages.splice(i,1);}}
 for(let side of [-1,1]){
  for(let d=3;d<length;d+=sSpacing(d)){
   const s=sampleAtDistance(d),inside=s.wood>.17;
   const size=inside?.76+r()*1.0:.62+r()*.84;
   const dist=inside?s.w/2+1.6+r()*3.8:s.w/2+3.6+r()*10;
   const tr=p(s,side,dist),radius=inside?1.2:2*size;
   if(!clear(tr.x,tr.z,radius,inside?.1:1.2)||!cornerClear(tr.x,tr.z,radius)||!shopClear(tr.x,tr.z,radius)||!accessClear(tr.x,tr.z,radius+.3)||houses.some(h=>boxDistance(tr.x,tr.z,h)<radius+.7)||trees.some(h=>Math.hypot(h.x-tr.x,h.z-tr.z)<1.6*(size+h.size)))continue;
   trees.push({...tr,size,inside,shade:r()});
  }
  // Dense trimmed hedges and shrubs at varying setbacks; keep entrances open.
  for(let d=3+r()*3;d<length;d+=5+r()*3){
   const s=sampleAtDistance(d);if(s.wood>.12||r()<(s.w>=12?.26:.10))continue;
   const v=p(s,side,s.w/2+2.0+r()*1.8),radius=1.15;
   if(!clear(v.x,v.z,radius,.30)||!cornerClear(v.x,v.z,radius)||!shopClear(v.x,v.z,radius)||!accessClear(v.x,v.z,radius+.65)||houses.some(h=>boxDistance(v.x,v.z,h)<radius))continue;
   hedges.push({...v,radius,height:.85+r()*.85,length:1.5+r()*2.5,shade:r()});
  }
  // Wheelie bins and little gate entrances give the residential approach
  // the July street scene's character without copying identifiable properties.
  for(let d=18+side*9;d<length;d+=29+r()*22){
   const q=sampleAtDistance(d);if(q.wood>.02||q.w>=13)continue;
   const v=p(q,side,q.w/2+1.65);
   if(clear(v.x,v.z,.36,.15)&&cornerClear(v.x,v.z,.36)&&shopClear(v.x,v.z,.36)&&accessClear(v.x,v.z,.55)&&!houses.some(h=>boxDistance(v.x,v.z,h)<.5))furniture.push({...v,kind:'bin',shade:r()});
  }
  // Lamps on public tarmac sections, telegraph poles on narrower streets.
  for(let d=11+side*5;d<length;d+=27+r()*17){
   const s=sampleAtDistance(d);if(s.wood>.01)continue;
   const v=p(s,side,s.w/2+1.35);
   if(clear(v.x,v.z,.2,.35)&&cornerClear(v.x,v.z,.2)&&shopClear(v.x,v.z,.2)&&accessClear(v.x,v.z,.45))furniture.push({...v,kind:s.w>=13||r()<.33?'lamp':'pole'});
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
   if(clear(x,z,.22,.12)&&cornerClear(x,z,.22)&&shopClear(x,z,.22)){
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
 // A red-brick gabled house sits behind shrubs on the western entrance.
 // Reuse the original generalized mapped footprint, with a more readable
 // roof silhouette and public-facing dormer rather than identifying details.
 const firwoodJ=HEATHFIELD_JUNCTIONS.find(j=>j.id==='firwood'),[fx,fz]=firwoodJ.point;
 const signature=houses.filter(h=>h.x<fx-8&&h.z<fz-5&&h.z>fz-30).sort((a,b)=>Math.hypot(a.x-(fx-24),a.z-(fz-16))-Math.hypot(b.x-(fx-24),b.z-(fz-16)))[0];
 if(signature){signature.firwoodSignature=true;signature.floors=2;signature.style='brick';signature.roof=.25;signature.shade=.48}
 const landmarks=[];
 function landmark(kind,x,z,radius,yaw,extra={}){
  const candidates=[];for(let dx=-5;dx<=5;dx++)for(let dz=-5;dz<=5;dz++)candidates.push({x:x+dx,z:z+dz,score:dx*dx+dz*dz});
  candidates.sort((a,b)=>a.score-b.score);
  for(const q of candidates){
   if(!clear(q.x,q.z,radius,.12)||!cornerClear(q.x,q.z,radius)||!shopClear(q.x,q.z,radius)||!accessClear(q.x,q.z,radius+.05)||cottageDist(q.x,q.z)<radius+.15||houses.some(h=>boxDistance(q.x,q.z,h)<radius+.1)||landmarks.some(h=>!(h.kind===kind&&['hedgeBank','towerFence','firwoodHedge','firwoodFence','firwoodRetaining'].includes(kind))&&!(kind==='firwoodOverhang'&&['firwoodHedge','firwoodFence','firwoodRetaining'].includes(h.kind))&&Math.hypot(h.x-q.x,h.z-q.z)<h.radius+radius+.22)||furniture.some(h=>h.kind==='signal'&&Math.hypot(h.x-q.x,h.z-q.z)<radius+.6))continue;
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
 // B2203 visible southbound: east-side green shelter and wide grass verge,
 // west-side narrow footpath/bollards, the observed Downsview sign.
 landmark('busShelter',284,55.5,2.05,-Math.PI/2,{stop:'Downsview opposite'});
 landmark('busFlag',261,80,.43,0,{stop:'Downsview adjacent'});
 landmark('streetName',263,58,.65,0,{label:'downsview'});
 for(let z=31;z<53;z+=4)landmark('bollard',262,z,.22,0);
 for(let z=20;z<=75;z+=24){landmark('curvedLamp',279,z,.22,Math.PI/2,{side:'tower'});landmark('curvedLamp',263,z+9,.22,-Math.PI/2,{side:'tower'});}
 // Original timber garden fences, tall golden privet along the broad
 // east verge, and further streetlights follow the mapped street.
 for(let z=25;z<=64;z+=2.2)landmark('towerFence',291,z,1.05,Math.PI/2);
 for(let z=89;z<=217;z+=22){landmark('curvedLamp',281,z,.22,Math.PI/2,{side:'tower'});landmark('curvedLamp',265,z+8,.22,-Math.PI/2,{side:'tower'});}
 // The tall evergreen hedge behind the east-side bench is a particularly
 // recognizable silhouette. Sparse trunks and layered conifer crowns are
 // static and stay behind the verge, not in the driving envelope.
 landmark('conifer',318,-43,3.2,0);landmark('conifer',335,-43,3.0,.3);
 landmark('conifer',297,7,3.0,0);
 for(let x=300;x<=352;x+=2.2)landmark('hedgeBank',x,-39.4-(x-300)*.055,1.8,0);
 // Firwood Rise entrance: the west flank has a copper beech and
 // glimpses of red brick, the east side is enclosed by a tall hedge and a
 // low retaining timber edge. Keep all trunks and panels beyond the
 // widened corner envelope; reserve entrances using actual access paths.
 const fj=firwoodJ.t;
 // The signage and street furniture are based on the reference views.
 landmark('streetName',fx+5,fz-18,.78,-.18,{label:'firwood',side:'firwood'});
 landmark('streetName',fx+19,fz+15,.78,Math.PI+.35,{label:'marshlands',side:'marshlands'});
 landmark('bench',fx+27,fz+8,1.3,-.35,{side:'marshlands'});
 landmark('litter',fx+30,fz+8,.43,0,{blue:true,side:'marshlands'});
 landmark('cabinet',fx+18,fz+17,.65,.35,{side:'marshlands'});
 landmark('curvedLamp',fx+24,fz+9,.22,.35,{side:'firwood'});
 landmark('curvedLamp',fx-24,fz-8,.22,Math.PI+.35,{side:'firwood'});
 // Both public bus stops near Marshlands Lane are represented by flags.
 landmark('busFlag',fx-20,fz-2,.43,-1.2,{stop:'Marshlands Lane opposite'});
 landmark('busFlag',fx+44,fz-8,.43,1.9,{stop:'Marshlands Lane adjacent'});
 const qAt=d=>samples[Math.round(wrap(fj+d/length)*samples.length)%samples.length];
 for(let d=10;d<=67;d+=2.5){
  const q=qAt(d),yaw=Math.atan2(-q.tz,q.tx);
  for(const side of [-1,1]){
   const dist=q.w/2+q.runoff+1.7,v=p(q,side,dist);
   landmark('firwoodHedge',v.x,v.z,1.16,yaw,{side:'firwood',height:(side===1?2.8:2.4)+(d<32?.55:0),shade:side===1?0x52753b:0x6a8449});
  }
 }
 // Broadleaf canopies and taller narrow conifers rise *behind* the verge.
 for(const [d,side,kind,dist] of [[20,1,'firwoodBroadleaf',5.3],[28,-1,'firwoodCopperBeech',5.3],[43,1,'firwoodBroadleaf',6],[53,-1,'firwoodPine',6.2],[65,1,'firwoodBroadleaf',5.8],[13,-1,'firwoodCopperBeech',5.8]]){
  const q=qAt(d),v=p(q,side,q.w/2+q.runoff+dist);landmark(kind,v.x,v.z,2.4,Math.atan2(-q.tz,q.tx),{side:'firwood'});
 }
 // Additional taller broadleaf canopy with its trunk recessed behind the
 // clipped hedge, adding the leafy enclosed feel without blocking cars.
 for(const [d,side] of [[14,1],[24,1],[35,1],[15,-1],[31,-1],[46,-1]]){
  const q=qAt(d),v=p(q,side,q.w/2+q.runoff+3.35);
  landmark('firwoodOverhang',v.x,v.z,.98,Math.atan2(-q.tz,q.tx),{side:'firwood',copper:side<0&&d<25});
 }
 // Wrap the tall green boundary around the east corner of Firwood
 // and back along the A265, matching the prominent hedge in the photo.
 for(let d=6;d<=32;d+=2.9){
  const q=qAt(-d),v=p(q,1,q.w/2+q.runoff+2.0);
  landmark('firwoodHedge',v.x,v.z,1.18,Math.atan2(-q.tz,q.tx),{side:'firwood',height:2.85,shade:0x52723e});
 }
 const westFirwood=branches.find(b=>b.name==='A265 west');
 if(westFirwood)for(let d=13;d<=32;d+=3.0){
  const b=westFirwood,off=b.w/2+2.1,x=b.x+b.tx*d-b.tz*off,z=b.z+b.tz*d+b.tx*off;
  landmark('firwoodHedge',x,z,1.18,Math.atan2(-b.tz,b.tx),{side:'firwood',height:2.4,shade:0x647744});
 }
 // Along the A265 approach the photographs show the long garden fence
 // and dense foliage behind the bench, rather than a bare brick wall.
 for(let d=15;d<=43;d+=3.1){
  const q=qAt(-d),v=p(q,-1,q.w/2+q.runoff+2.5);
  landmark('firwoodFence',v.x,v.z,1.05,Math.atan2(-q.tz,q.tx),{side:'marshlands'});
 }
 // The opposite Marshlands entrance has a curved road, long wooden
 // fences and mixed trees. A few carefully located low-poly groups avoid
 // the previous sparse, exposed-looking junction.
 const mb=branches.filter(b=>b.name==='Marshlands Lane');
 if(mb.length){const b=mb[0];for(let d=13;d<48;d+=3){
  for(const side of [-1,1]){const off=side*(b.w/2+2.0),x=b.x+b.tx*d-b.tz*off,z=b.z+b.tz*d+b.tx*off;landmark('firwoodFence',x,z,1.05,Math.atan2(-b.tz,b.tx),{side:'marshlands'});}
 }}
 landmark('firwoodPine',fx+24,fz+24,2.5,0,{side:'marshlands'});
 landmark('firwoodPine',fx+5,fz+32,2.5,.4,{side:'marshlands'});
 landmark('firwoodBroadleaf',fx+33,fz+25,2.4,0,{side:'marshlands'});
 // Mutton Hall Lane: the reference shows close-set vertical timber
 // fencing, a low brick plinth, sections of high brick wall with coping,
 // bins and dense deciduous trees behind rather than widely scattered props.
 const laneFences=[],laneTrees=[],laneBins=[];
 // Place name plates and the two pale entrance posts outside each
 // mapped road mouth; no private labels, addresses or map pins.
 landmark('streetName',129.5,-76.8,.62,.18,{label:'windmill'});
 landmark('streetName',199.4,-65.9,.62,.17,{label:'stonegate'});
 landmark('streetName',-86.5,-79.4,.62,.12,{label:'ridgeway'});
 // Soft green entrance banks and a large mature canopy on the alley side.
 // The alley mouth's south verge is a single tall clipped hedge, not
 // widely spaced individual shrubs. Planned below against the driveways.
 for(const [name,pier] of [['Stonegate Way',true],['Windmill Close',false]]){
  const a=HEATHFIELD_SCENIC_SIDE_ROADS.find(a=>a.name===name),[x,z]=a.points[0],dx=a.points[1][0]-x,dz=a.points[1][1]-z,l=Math.hypot(dx,dz),tx=dx/l,tz=dz/l;
  for(const side of [-1,1]){
   const d=pier?10:12,off=side*(a.width/2+.72);
   if(pier)landmark('stonegatePier',x+tx*d-tz*off,z+tz*d+tx*off,.26,.0);
   else for(let k=0;k<3;k++)landmark('closeHedge',x+tx*(d+k*3.0)-tz*(off+side*.50),z+tz*(d+k*3.0)+tx*(off+side*.50),.94,.0);
  }
 }

 const alleyHedgeRuns=[],bungalowGardens=[],bungalowWalls=[],mouthProps=[];
 // A tall, thick hedge follows the actual roadside for roughly the first
 // 60m of Mutton Hall Lane. Keep the mouth round and leave clear existing
 // driveway openings; all clearance measured against the true game road.
 const hgClear=(x,z,radius)=>clear(x,z,radius,.14)&&cornerClear(x,z,radius)&&accessClear(x,z,radius+.04)&&houses.every(h=>boxDistance(x,z,h)>radius+.12)&&landmarks.every(h=>Math.hypot(x-h.x,z-h.z)>radius+h.radius+.04);
 let hedgeRun=[];
 function pushHedge(q){if(hgClear(q.x,q.z,q.half+.08)){hedgeRun.push(q);}else{if(hedgeRun.length>=2)alleyHedgeRuns.push(hedgeRun);hedgeRun=[];}}
 for(let d=.497*length;d<=.548*length;d+=1.65){
  const t=d/length,q=frame(t),half=.88+.10*Math.sin(d*.52),off=widthAt(t)/2+1.25*(1-alleyWeight(t))+half+.14,x=q.p.x+q.normal.x*off,z=q.p.z+q.normal.z*off;
  pushHedge({x,z,half,height:2.68+.32*Math.sin(d*.19)+.17*Math.cos(d*.42),t,nx:q.normal.x,nz:q.normal.z});
 }
 if(hedgeRun.length>=2)alleyHedgeRuns.push(hedgeRun);
 // Add a return running away from the racing surface, echoing the deep
 // rounded privet at the junction. This is landscape, not a new road.
 const f=frame(.4976),bX=f.p.x+f.normal.x*(widthAt(.4976)/2+2.4),bZ=f.p.z+f.normal.z*(widthAt(.4976)/2+2.4);
 let ret=[];for(let k=0;k<=5;k++){const x=bX-1.4*Math.sin(k/5*Math.PI*.75)+.18*k,z=bZ+k*1.15;
  if(hgClear(x,z,.91)){ret.push({x,z,half:.84,height:2.6+.12*Math.sin(k),nx:1,nz:0,t:.4976});}else{if(ret.length>1)alleyHedgeRuns.push(ret);ret=[];}
 }if(ret.length>1)alleyHedgeRuns.push(ret);
 // Bungalow gardens use low retaining walls, compact manicured shrubs
 // and mixed flowers along the grass above the roadside, not the tarmac.
 for(const h of houses.filter(v=>v.laneBungalow)){
  const c=Math.cos(h.yaw),s=Math.sin(h.yaw),front=-h.depth/2;
  let count=0;
  for(const dist of [4.2,3.3,2.5,1.5])for(let lx=-h.width*.42;lx<=h.width*.42;lx+=1.0){
   if(count>=8)break;
   const lz=front-dist,size=.38+.14*(.5+.5*Math.sin(lx*2+dist*4)),x=h.x+lx*c+lz*s,z=h.z-lx*s+lz*c;
   if(hgClear(x,z,size*.48)&&bungalowGardens.every(o=>Math.hypot(o.x-x,o.z-z)>.75)){bungalowGardens.push({x,z,size,tint:lx<0?0x819c44:0x638c39});count++;}
  }
  const lz=front-4.65;
  for(let lx=-h.width*.4;lx<h.width*.42;lx+=1.45){
   const coords=[lx,lx+.70,lx+1.4].map(a=>({x:h.x+a*c+lz*s,z:h.z-a*s+lz*c}));
   if(coords.every(q=>hgClear(q.x,q.z,.12))){bungalowWalls.push({a:coords[0],m:coords[1],b:coords[2],height:.38,brick:true,lowWall:true,t:h.t});}
  }
 }
 // Distinctive tall deciduous tree at the hedge line near the mouth,
 // and the small timber utility screen alongside the public footway.
 for(const [x,z,kind,r] of [[-151.6,-57.7,'mouthTree',1.25],[-155.2,-61.4,'mouthScreen',.5]]){
  if(hgClear(x,z,r))mouthProps.push({x,z,kind});
 }
 const firwoodHedges=[],firwoodGroves=[],muttonHedges=[];
 for(const side of [-1,1]){
  let run=[];
  for(let d=70;d<(HEATHFIELD_SECTIONS.alleyEntry-HEATHFIELD_SECTIONS.firwood)*length-5;d+=2.0){
   const t=HEATHFIELD_SECTIONS.firwood+d/length,q=frame(t),half=.84+.14*Math.sin(d*.31),walk=1.25*(1-heathfieldFirwoodWeight(t))*(1-alleyWeight(t)),off=widthAt(t)/2+walk+half+.23,x=q.p.x+q.normal.x*side*off,z=q.p.z+q.normal.z*side*off;
   if(hgClear(x,z,half+.06)&&villaBoundaryClear(x,z,half+.35)){run.push({x,z,half,height:2.50+.39*Math.sin(d*.15+side),t,nx:q.normal.x,nz:q.normal.z});}
   else{if(run.length>1)firwoodHedges.push(run);run=[];}
  }
  if(run.length>1)firwoodHedges.push(run);
  // Mature broadleaf and evergreen crowns form an avenue behind the
  // hedges, especially at the bend and just before the wooded fork.
  for(let d=75+(side>0?6:0);d<202;d+=13.5){
   const t=HEATHFIELD_SECTIONS.firwood+d/length,q=frame(t),off=widthAt(t)/2+3.55+(Math.abs(Math.sin(d*.1))*1.7),x=q.p.x+q.normal.x*side*off,z=q.p.z+q.normal.z*side*off;
   if(!hgClear(x,z,1.15)||!villaBoundaryClear(x,z,1.15)||firwoodGroves.some(o=>Math.hypot(o.x-x,o.z-z)<5.5))continue;
   firwoodGroves.push({x,z,t,size:1.12+Math.abs(Math.sin(d*.4))*.32,copper:Math.floor(d/15)%5===0});
  }
 }
 // The owner's recollection is of a substantially enclosed, tall-tree
 // avenue past the houses, continuing up the non-racing road beside the
 // villa. Keep all trunks behind verges/driveways, not in the racing lane.
 const woodlandApproachTrees=[];
 const addTall=(x,z,t,sz,copper=false)=>{
  if(!hgClear(x,z,sz*.80)||!villaBoundaryClear(x,z,sz)||firwoodGroves.some(o=>Math.hypot(o.x-x,o.z-z)<5.2))return;
  const g={x,z,t,size:sz,copper,woodlandApproach:true};firwoodGroves.push(g);woodlandApproachTrees.push(g);
 };
 for(const side of [-1,1])for(let d=50+(side>0?4:0);d<(HEATHFIELD_SECTIONS.alleyEntry-HEATHFIELD_SECTIONS.firwood)*length-3;d+=9.5){
  const t=HEATHFIELD_SECTIONS.firwood+d/length,q=frame(t);
  for(const back of [3.9,5.7,7.4]){
   const off=widthAt(t)/2+back,x=q.p.x+q.normal.x*side*off,z=q.p.z+q.normal.z*side*off,sz=1.65+.23*Math.sin(d*.22+side);
   const n=woodlandApproachTrees.length;addTall(x,z,t,sz,Math.sin(d*.13)>.90);if(woodlandApproachTrees.length>n)break;
  }
 }
 for(const branch of branches.filter(b=>b.name==='Firwood Rise north'))for(let d=7;d<branch.length-2;d+=10.5)for(const side of [-1,1]){
  const dist=side*(branch.w/2+4.0),x=branch.x+branch.tx*d-branch.tz*dist,z=branch.z+branch.tz*d+branch.tx*dist;
  addTall(x,z,HEATHFIELD_SECTIONS.alleyEntry,1.78+.14*Math.sin(x*.2+z*.1),side<0&&Math.sin(d)>.8);
 }
 const laneStart=.4995*length,laneEnd=(junction-.013)*length;
 const stonegate=HEATHFIELD_SCENIC_SIDE_ROADS.find(a=>a.name==='Stonegate Way').points[0];
 const fenceClear=(x,z,r)=>clear(x,z,r,.05)&&cornerClear(x,z,r)&&shopClear(x,z,r)&&accessClear(x,z,r+.08)&&cottageDist(x,z)>r+.15&&houses.every(h=>boxDistance(x,z,h)>r+.18)&&landmarks.every(h=>Math.hypot(x-h.x,z-h.z)>r+h.radius+.12);
 for(const side of [-1,1]){
  for(let d=laneStart;d<laneEnd-3.0;d+=3.4){
   // Fence starts just behind the narrow footway. Sample both ends and
   // centres so neither panels nor masonry can cross a path or side road.
   const coords=[d,d+1.7,d+3.4].map(m=>{const q=frame(wrap(m/length)),off=widthAt(wrap(m/length))/2+1.55;return {x:q.p.x+q.normal.x*side*off,z:q.p.z+q.normal.z*side*off};});
   if(coords.some(q=>!fenceClear(q.x,q.z,.18)||alleyHedgeRuns.some(run=>run.some(h=>Math.hypot(q.x-h.x,q.z-h.z)<h.half+.25))))continue;
   const lowWall=(side<0&&d/length<.558)||(d/length>.686&&d/length<.751&&Math.floor(d/13)%3===0);const brick=lowWall||side<0&&d/length>.756&&d/length<.809;
   const slat=side<0&&d/length>=.809;
   const [a,m,b]=coords;
   laneFences.push({a,b,m,side,brick,slat,lowWall,height:lowWall?.53:brick?1.64:1.50+(Math.floor(d/12)%3)*.09,t:d/length});
  }
  for(let d=laneStart+13+(side>0?7:0);d<laneEnd-5;d+=21.7){
   const t=d/length,q=frame(wrap(t)),off=widthAt(t)/2+3.5+(side===-1?1.0:0),x=q.p.x+q.normal.x*side*off,z=q.p.z+q.normal.z*side*off;
   if(!fenceClear(x,z,1.15)||Math.hypot(x-stonegate[0],z-stonegate[1])<10||laneTrees.some(a=>Math.hypot(x-a.x,z-a.z)<8))continue;
   laneTrees.push({x,z,size:1.0+(Math.floor(d/7)%5)*.13,t,side});
  }
 }
 // A few roadside wheelie bins sit on widened verge entrances, not in the
 // actual racing lane, with no private house signs or identifying details.
 for(const side of [-1,1])for(const t of [.789,.818,.827]){
  const q=frame(t),off=widthAt(t)/2+1.1,x=q.p.x+q.normal.x*side*off,z=q.p.z+q.normal.z*side*off;
  if(fenceClear(x,z,.38))laneBins.push({x,z,yaw:Math.atan2(q.normal.x*side,q.normal.z*side)});
 }
 // Tall clipped hedges visible in the lane references principally
 // alternate with open gravel/asphalt entrances and timber fencing. The
 // repeated 2.4–3m sections rise above the game's full vehicle roster.
 for(const side of [-1,1]){
  let run=[],lastT=-Infinity;
  for(const f of laneFences.filter(f=>f.side===side).sort((a,b)=>a.t-b.t)){
   const t=f.t,selected=!f.brick&&((t>.554&&t<.609)||(t>.622&&t<.682)||(t>.687&&t<.751&&side>0)||(t>.724&&t<.765&&side<0));
   if(!selected||t-lastT>4.0/length){if(run.length>1)muttonHedges.push(run);run=[];}
   if(!selected){lastT=-Infinity;continue;}
   const q=frame(t),half=.82,points=[f.a,f.b].map(z=>({x:z.x+q.normal.x*side*.63,z:z.z+q.normal.z*side*.63,half,height:2.63+.28*Math.sin(t*370+side),t,nx:q.normal.x,nz:q.normal.z}));
   if(points.every(h=>hgClear(h.x,h.z,h.half+.05))){
    if(!run.length)run.push(points[0]);run.push(points[1]);f.hedged=true;lastT=t;
   }else{if(run.length>1)muttonHedges.push(run);run=[];lastT=-Infinity;}
  }
  if(run.length>1)muttonHedges.push(run);
 }
 // Replace a few random tree/hedge groups with the more deliberate avenue.
 const nearAlley=(o,r)=>[...alleyHedgeRuns,...firwoodHedges,...muttonHedges].some(run=>run.some(q=>Math.hypot(q.x-o.x,q.z-o.z)<r+q.half+.4));
 const nearLane=(o,r)=>laneTrees.some(q=>Math.hypot(q.x-o.x,q.z-o.z)<r+5.5)||laneFences.some(q=>Math.hypot(q.m.x-o.x,q.m.z-o.z)<r+.75);
 for(let i=trees.length-1;i>=0;i--)if(!hksPlotClear(trees[i].x,trees[i].z,trees[i].size*1.5)||nearLane(trees[i],trees[i].size*1.9)||nearAlley(trees[i],trees[i].size*.65)||!garagePlotClear(trees[i].x,trees[i].z,trees[i].size*1.2)||firwoodGroves.some(g=>Math.hypot(g.x-trees[i].x,g.z-trees[i].z)<4.5))trees.splice(i,1);
 for(let i=hedges.length-1;i>=0;i--)if(!hksPlotClear(hedges[i].x,hedges[i].z,hedges[i].radius)||nearLane(hedges[i],Math.max(0,hedges[i].radius-.46))||nearAlley(hedges[i],hedges[i].radius)||!garagePlotClear(hedges[i].x,hedges[i].z,hedges[i].radius))hedges.splice(i,1);
 for(let i=furniture.length-1;i>=0;i--)if(furniture[i].kind!=='signal'&&(!hksPlotClear(furniture[i].x,furniture[i].z,.7)||!garagePlotClear(furniture[i].x,furniture[i].z,.55)))furniture.splice(i,1);
 // Original street-view inspired forecourts and verge details. Only the
 // street-facing generalized silhouettes are differentiated.
 const hillAprons=[],hillParking=[],hillTrees=[],hillFences=[],hillBins=[],hillVerge=[];
 const worldHill=(h,u,w)=>({x:h.x+u*Math.cos(h.yaw)+w*Math.sin(h.yaw),z:h.z-u*Math.sin(h.yaw)+w*Math.cos(h.yaw)});
 const hillClear=(q,r,h)=>clear(q.x,q.z,r,.12)&&houses.every(o=>o===h||boxDistance(q.x,q.z,o)>r+.22);
 for(const h of houses.filter(h=>h.hillStyle)){
  if(h.hillStyle==='mansard'||h.hillStyle==='redDormer'){
   const left=-h.width*.44,right=h.width*.44,front=-h.depth/2-.35,depth=h.hillStyle==='mansard'?5.5:3.6;
   for(let u=left;u<right-.05;u+=1.6)for(let z=front-depth;z<front-.05;z+=1.4){
    const corners=[[u,z],[Math.min(u+1.6,right),z],[u,Math.min(z+1.4,front)],[Math.min(u+1.6,right),Math.min(z+1.4,front)]].map(([x,y])=>worldHill(h,x,y));
    if(corners.every(q=>hillClear(q,.35,h)))hillAprons.push(corners);
   }
   if(h.hillStyle==='mansard'){
    const slots=h.x>25?[[-5.0,'focus','#414951'],[0,'mini','#b9bfc0'],[5.0,'focus','#a83e39']]:h.x>0?[[1.5,'a1','#e5e4df']]:[];
    for(const [u,car,color] of slots){
     const q=worldHill(h,u,front-2.75);
     if(hillClear(q,2,h)&&samples.every(v=>Math.hypot(v.x-q.x,v.z-q.z)>v.w/2+2.6)&&branches.every(b=>{const k=clamp((q.x-b.x)*b.tx+(q.z-b.z)*b.tz,0,b.length);return Math.hypot(q.x-b.x-k*b.tx,q.z-b.z-k*b.tz)>b.w/2+2.7;})&&hillParking.every(o=>Math.hypot(o.x-q.x,o.z-q.z)>3.9))hillParking.push({...q,yaw:h.yaw+Math.PI,car,color,hillApartment:true});
    }
    // A finely tessellated lawn rolls down from the asphalt to the road,
    // leaving the door paths and carriageway unaltered.
    for(let u=left;u<right-.05;u+=2.3)for(let v=front-depth-5;v<front-depth-.05;v+=1.25){
     const corners=[[u,v],[Math.min(u+2.3,right),v],[u,Math.min(v+1.25,front-depth)],[Math.min(u+2.3,right),Math.min(v+1.25,front-depth)]].map(([x,y])=>worldHill(h,x,y));
     if(corners.every(q=>hillClear(q,.78,h)&&accessClear(q.x,q.z,.14)))hillVerge.push(corners);
    }
   }else{
    for(let i=0;i<4;i++){const q=worldHill(h,h.width*.39,-h.depth/2-1.1-i*.67);if(hillClear(q,.38,h))hillBins.push({...q,yaw:h.yaw});}
   }
  }
  if(h.hillStyle==='willow'){
   for(let x=-h.width*.48;x<h.width*.48;x+=.45){const q=worldHill(h,x,-h.depth/2-1.35);if(hillClear(q,.22,h)&&accessClear(q.x,q.z,.12))hillFences.push({...q,yaw:h.yaw});}
   for(let z=-h.depth*.48;z<h.depth*.5;z+=.45){const q=worldHill(h,h.width/2+1.1,z);if(hillClear(q,.22,h)&&accessClear(q.x,q.z,.12))hillFences.push({...q,yaw:h.yaw+Math.PI/2});}
  }
 }
 for(const [x,z,cone] of [[55,0,true],[49,4,false],[-24,16,false],[89,-7,true]]){
  const q={x,z};if(hillClear(q,1.15,null)&&accessClear(x,z,.8))hillTrees.push({...q,cone});
 }
 const hillPaved=o=>[...hillAprons,...hillVerge].some(a=>{const q=a.reduce((q,v)=>({x:q.x+v.x/4,z:q.z+v.z/4}),{x:0,z:0});return Math.hypot(q.x-o.x,q.z-o.z)<1.5;});
 const apartmentOpen=o=>apartments.some(h=>{const dx=o.x-h.x,dz=o.z-h.z,c=Math.cos(h.yaw),s=Math.sin(h.yaw),u=dx*c-dz*s,v=dx*s+dz*c;return Math.abs(u)<h.width/2+4&&v<-h.depth/2+.25&&v>-h.depth/2-15});
 for(let i=trees.length-1;i>=0;i--)if(apartmentOpen(trees[i])||hillPaved(trees[i])||hillTrees.some(q=>Math.hypot(q.x-trees[i].x,q.z-trees[i].z)<4))trees.splice(i,1);
 for(let i=hedges.length-1;i>=0;i--)if(apartmentOpen(hedges[i])||hillPaved(hedges[i])||hillFences.some(q=>Math.hypot(q.x-hedges[i].x,q.z-hedges[i].z)<1.2))hedges.splice(i,1);
 // Continue the actual A265 beyond the visible diversion. The nearest
 // frontages are layered behind tall hedges as in the street references;
 // distant public footprints form a leafy town silhouette in the fog.
 const westHomes=[],westTrees=[],westHedges=[],westLamps=[],westGates=[],westDrives=[],westCrossing=[];
 const westBranches=branches.filter(b=>b.name==='A265 west'),westLength=westBranches.reduce((a,b)=>a+b.length,0);
 function westAt(d){for(const b of westBranches){if(d<=b.length)return {x:b.x+b.tx*d,z:b.z+b.tz*d,nx:-b.tz,nz:b.tx,tx:b.tx,tz:b.tz};d-=b.length}const b=westBranches.at(-1);return {x:b.x+b.tx*b.length,z:b.z+b.tz*b.length,nx:-b.tz,nz:b.tx,tx:b.tx,tz:b.tz};}
 const westRand=rng(53844);
 for(const [x,z,width,depth,yaw,big] of WEST_FOOTPRINTS){
  if(houses.some(h=>Math.hypot(x-h.x,z-h.z)<4.5))continue;
  const near=westBranches.map(b=>{const u=clamp((x-b.x)*b.tx+(z-b.z)*b.tz,0,b.length),px=b.x+b.tx*u,pz=b.z+b.tz*u;return {px,pz,dist:Math.hypot(x-px,z-pz)}}).sort((a,b)=>a.dist-b.dist)[0];
  if(!near||near.dist<12)continue;
  let a=yaw,w=width,d=depth,dx=x-near.px,dz=z-near.pz;
  if(Math.abs(Math.cos(a)*dx-Math.sin(a)*dz)>Math.abs(Math.sin(a)*dx+Math.cos(a)*dz)){a+=Math.PI/2;[w,d]=[d,w]}
  if(Math.sin(a)*dx+Math.cos(a)*dz<0)a+=Math.PI;
  const h={x,z,yaw:a,width:w,depth:d,radius:Math.hypot(w,d)/2+.4,mapped:true,west:true,near:near.dist,far:x<-380,style:westRand()<.67?'brick':'render',floors:big||westRand()<.76?2:1,roof:westRand(),shade:westRand()};
  // Avoid newly widened asphalt, established houses and neighboring plots.
  let fit=false;for(let o=0;o<=4;o++){h.x=x+dx/near.dist*o;h.z=z+dz/near.dist*o;if(buildingClear(h)&&[...houses,...westHomes].every(v=>boxDistance(h.x,h.z,v)>.22&&boxDistance(v.x,v.z,h)>.22)){fit=true;break}}
  if(!fit)continue;
  westHomes.push(h);
  if(!h.far&&near.dist>h.depth/2+12){
   const nx=dx/near.dist,nz=dz/near.dist,ex=near.px+nx*8.65,ez=near.pz+nz*8.65,sx=h.x-Math.sin(a)*(h.depth/2+.15),sz=h.z-Math.cos(a)*(h.depth/2+.15);
   if(Math.hypot(sx-ex,sz-ez)>2&&Math.hypot(sx-ex,sz-ez)<28&&[...houses,...westHomes].filter(v=>v!==h).every(v=>boxDistance(ex,ez,v)>1.5&&boxDistance((sx+ex)/2,(sz+ez)/2,v)>1.4)){
    westDrives.push({sx,sz,ex,ez,nx:-nz,nz:nx,width:3.2});
    if(westGates.length<3)westGates.push({x:ex+nx*4.8,z:ez+nz*4.8,yaw:Math.atan2(nx,nz),white:westGates.length!==1});
   }
  }
 }
 const driveClear=(x,z,r)=>westDrives.every(q=>distanceToAccess(x,z,q)>q.width/2+r+.35);
 const scenicClear=(x,z,r)=>clear(x,z,r,.2)&&driveClear(x,z,r)&&[...houses,...westHomes].every(h=>boxDistance(x,z,h)>r+.3)&&landmarks.every(o=>Math.hypot(x-o.x,z-o.z)>r+o.radius+.25);
 // Low/high hedges and mature trees continue along both verges, with
 // heavier tree cover near the junction, varied and open through the town.
 for(const side of [-1,1]){
  let run=[];
  for(let d=25;d<Math.min(250,westLength-6);d+=3.0){
   const q=westAt(d),off=side*(11.05+.50*Math.sin(d*.23)),x=q.x+q.nx*off,z=q.z+q.nz*off,half=.98;
   if(scenicClear(x,z,half)&&d%27>3&&d%43>5){run.push({x,z,half,height:2.3+.58*Math.sin(d*.16+side),nx:q.nx,nz:q.nz});}
   else{if(run.length>1)westHedges.push(run);run=[];}
  }if(run.length>1)westHedges.push(run);
  for(let d=27;d<westLength-12;d+=side===1?12:15){
   const q=westAt(d),off=side*(14.3+westRand()*5.2),x=q.x+q.nx*off,z=q.z+q.nz*off,size=1.7+westRand()*1.1;
   if(scenicClear(x,z,size*1.55))westTrees.push({x,z,size,shade:westRand(),pine:d<85&&side===1&&westRand()<.4});
  }
  for(let d=26;d<280;d+=40){
   const q=westAt(d),off=side*9.3,x=q.x+q.nx*off,z=q.z+q.nz*off;
   if(scenicClear(x,z,.16))westLamps.push({x,z,yaw:Math.atan2(-q.tx,-q.tz),side});
  }
 }
 // Two small signal heads flank the A265 pedestrian crossing before
 // Firwood. They are decorative green lights, not a new race stop.
 for(const side of [-1,1]){for(let d=-23;d>=-32;d-=2){
  const q=qAt(d),v=p(q,side,q.w/2+q.runoff+1.1);
  if(clear(v.x,v.z,.23,.12)&&cornerClear(v.x,v.z,.23)&&[...houses,...westHomes].every(h=>boxDistance(v.x,v.z,h)>.5)){
   westCrossing.push({x:v.x,z:v.z,yaw:Math.atan2(q.tx,q.tz)});break;
  }
 }}
 for(let i=trees.length-1;i>=0;i--)if(!villaBoundaryClear(trees[i].x,trees[i].z,trees[i].size*1.25))trees.splice(i,1);
 for(let i=hedges.length-1;i>=0;i--)if(!villaBoundaryClear(hedges[i].x,hedges[i].z,hedges[i].radius))hedges.splice(i,1);
 for(let i=furniture.length-1;i>=0;i--)if(furniture[i].kind!=='signal'&&!villaBoundaryClear(furniture[i].x,furniture[i].z,.45))furniture.splice(i,1);
 // Burwash Road towards Old Heathfield: continue the real public vista
 // beyond the closure. Anonymous OSM building footprints (ODbL); original
 // generalized roofs, facades, hedges, gardens, and driveway surfacing.
 const eastHomes=[],eastTrees=[],eastHedges=[],eastLamps=[],eastDrives=[];
 const eastBranches=branches.filter(b=>b.name==='Burwash Road'),eastLength=eastBranches.reduce((a,b)=>a+b.length,0);
 function eastAt(d){for(const b of eastBranches){if(d<=b.length)return {x:b.x+b.tx*d,z:b.z+b.tz*d,nx:-b.tz,nz:b.tx,tx:b.tx,tz:b.tz};d-=b.length}const b=eastBranches.at(-1);return {x:b.x+b.tx*b.length,z:b.z+b.tz*b.length,nx:-b.tz,nz:b.tx,tx:b.tx,tz:b.tz};}
 const eastRand=rng(5837);
 const eastFootprints=[[309.4,-4,9.7,9.4,-1.464],[308.6,11,15.6,9,-1.481],[356.4,-4.7,14.6,7.7,.033],[368.5,-4.7,12.1,6.4,1.625],[473.4,-65.6,9.6,8.6,0],[486,-67.6,15.7,12.7,-3.142],[505.1,-78.8,17.5,14.9,-1.265],[516.5,-60.5,12.2,11.6,-1.259]];
 for(const [x,z,width,depth,yaw] of eastFootprints){
  if(houses.some(h=>Math.hypot(x-h.x,z-h.z)<4.5))continue;
  const near=eastBranches.map(b=>{const u=clamp((x-b.x)*b.tx+(z-b.z)*b.tz,0,b.length),px=b.x+b.tx*u,pz=b.z+b.tz*u;return {px,pz,dist:Math.hypot(x-px,z-pz)}}).sort((a,b)=>a.dist-b.dist)[0];
  let a=yaw,w=width,d=depth,dx=x-near.px,dz=z-near.pz;
  if(Math.abs(Math.cos(a)*dx-Math.sin(a)*dz)>Math.abs(Math.sin(a)*dx+Math.cos(a)*dz)){a+=Math.PI/2;[w,d]=[d,w]}
  if(Math.sin(a)*dx+Math.cos(a)*dz<0)a+=Math.PI;
  const h={x,z,yaw:a,width:w,depth:d,radius:Math.hypot(w,d)/2+.4,mapped:true,east:true,far:x>425,style:eastRand()<.70?'brick':'render',floors:w>11||eastRand()>.32?2:1,roof:eastRand(),shade:eastRand()};
  let fit=false;for(let k=0;k<=4;k++){h.x=x+dx/near.dist*k;h.z=z+dz/near.dist*k;if(buildingClear(h)&&[...houses,...westHomes,...eastHomes].every(v=>boxDistance(h.x,h.z,v)>.22&&boxDistance(v.x,v.z,h)>.22)){fit=true;break}}
  if(!fit)continue;eastHomes.push(h);
  const nx=dx/near.dist,nz=dz/near.dist,ex=near.px+nx*8.7,ez=near.pz+nz*8.7,sx=h.x-Math.sin(a)*(h.depth/2+.15),sz=h.z-Math.cos(a)*(h.depth/2+.15),L=Math.hypot(sx-ex,sz-ez);
  if(L>2&&L<34&&[...houses,...eastHomes].filter(v=>v!==h).every(v=>boxDistance(ex,ez,v)>1.5&&boxDistance((sx+ex)/2,(sz+ez)/2,v)>1.4))eastDrives.push({sx,sz,ex,ez,nx:-nz,nz:nx,width:2.8});
 }
 const eastClear=(x,z,r)=>clear(x,z,r,.25)&&eastDrives.every(q=>distanceToAccess(x,z,q)>q.width/2+r+.35)&&accessClear(x,z,r)&&[...houses,...eastHomes].every(h=>boxDistance(x,z,h)>r+.35)&&landmarks.every(o=>Math.hypot(x-o.x,z-o.z)>r+o.radius+.28)&&furniture.every(o=>Math.hypot(x-o.x,z-o.z)>r+.45)&&Math.hypot(x-townSign.x,z-townSign.z)>r+2;
 for(const side of [-1,1]){
  let run=[];
  for(let d=17;d<Math.min(175,eastLength-10);d+=6.0){
   const q=eastAt(d),off=side*(11.8+.75*Math.sin(d*.19)),x=q.x+q.nx*off,z=q.z+q.nz*off,half=.85;
   if(eastClear(x,z,half)&&d%41>4){run.push({x,z,half,height:1.65+.68*Math.sin(d*.17+side),nx:q.nx,nz:q.nz});}
   else{if(run.length>1)eastHedges.push(run);run=[];}
  }if(run.length>1)eastHedges.push(run);
  // Tall trees close to the junction, denser layered canopy behind the
  // north-side open grass. Keep the existing HKS signage and pavement visible.
  for(let d=20+side*2;d<Math.min(eastLength-18,195);d+=side===-1?13:17){
   const q=eastAt(d),off=side*(side<0?15.5+eastRand()*7:14+eastRand()*4),x=q.x+q.nx*off,z=q.z+q.nz*off,size=1.8+eastRand()*1.0;
   if(eastClear(x,z,size*1.45))eastTrees.push({x,z,size,shade:eastRand(),pine:side===-1&&eastRand()<.25,east:true});
  }
  for(let d=37;d<205;d+=43){const q=eastAt(d),off=side*9.6,x=q.x+q.nx*off,z=q.z+q.nz*off;if(eastClear(x,z,.17))eastLamps.push({x,z,yaw:Math.atan2(-q.tx,-q.tz),side});}
 }
 // Supplemental woodland backstop follows the public verge, deliberately
 // sparse at the actual crossroads and away from the closed road.
 for(let d=35;d<174;d+=18){const q=eastAt(d),x=q.x-q.nx*29,z=q.z-q.nz*29,size=2.2+eastRand();if(eastClear(x,z,size*1.3))eastTrees.push({x,z,size,shade:eastRand(),pine:false,east:true});}
 const propDistance=(x,z,r)=>landmarks.some(o=>Math.hypot(o.x-x,o.z-z)<o.radius+r+.15);
 for(let i=trees.length-1;i>=0;i--)if(propDistance(trees[i].x,trees[i].z,trees[i].size*2))trees.splice(i,1);
 for(let i=hedges.length-1;i>=0;i--)if(propDistance(hedges[i].x,hedges[i].z,hedges[i].radius+.4))hedges.splice(i,1);
 for(let i=furniture.length-1;i>=0;i--)if(furniture[i].kind!=='signal'&&propDistance(furniture[i].x,furniture[i].z,.75))furniture.splice(i,1);
 return {woodlandApproachTrees,villa,villaGate,villaWalls,eastHomes,eastTrees,eastHedges,eastLamps,eastDrives,eastLength,westCrossing,westHomes,westTrees,westHedges,westLamps,westGates,westDrives,westLength,hillAprons,hillParking,hillTrees,hillFences,hillBins,hillVerge,samples,houses,trees,hedges,furniture,length,showroom,townSign,branches,frontages,cottage,landmarks,hksNeighbour,hksAnnex,hksDrive,laneFences,laneTrees,laneBins,alleyHedgeRuns,bungalowGardens,bungalowWalls,mouthProps,exitGarage,firwoodHedges,firwoodGroves,muttonHedges};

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
 materials.cladding=mat('white horizontal gable cladding',0xffffff,whiteCladdingTexture(THREE));
 materials.shelterGlass=new THREE.MeshStandardMaterial({color:0x9fcbba,transparent:true,opacity:.34,depthWrite:false,roughness:.24,side:THREE.DoubleSide});
 for(const kind of ['directionsEast','directionsSouth','deadEnd','busFlag','marklye','tower','burwash','mutton','downsview','firwood','marshlands','stonegate','windmill','ridgeway'])materials[kind]=mat('junction sign '+kind,0xffffff,junctionSignTexture(THREE,kind));
 // Low triangles, few spatially partitioned instanced batches, color tint
 // per instance rather than extra materials or a scene object per window.
 const geos={box:new THREE.BoxGeometry(1,1,1),townSign:townSignGeo(THREE),roof:pitchedRoof(THREE),hipped:hippedRoof(THREE),mansard:mansardLowerRoof(THREE),gable:gables(THREE),trunk:new THREE.CylinderGeometry(.32,.5,1,6),leaf:new THREE.DodecahedronGeometry(1,0),softleaf:new THREE.IcosahedronGeometry(1,1),sphere:new THREE.IcosahedronGeometry(1,0)};
 materials.townSign.side=THREE.DoubleSide;
 // Sash/door textures are shallow facade panels. Keep both broad faces
 // at their original depth; the four paper-thin edges add no detail.
 const panelGeometry=new THREE.BoxGeometry(1,1,1);
 panelGeometry.setIndex(Array.from(panelGeometry.index.array).slice(24));panelGeometry.clearGroups();
 geos.facade=panelGeometry;

 const batches=new Map(),color=new THREE.Color(),dummy=new THREE.Object3D();
 const row=(g,m,x,y,z,sx,sy,sz,yaw=0,tint=0xffffff,tilt=0)=>{
  // Keep the woodland-end forecourt genuinely open, including the
  // independent woodland foliage batches (not just planned street trees).
  if((m==='foliage'||g==='trunk')&&x+sx*.55>plan.exitGarage.x-4.45&&x-sx*.55<plan.exitGarage.x+4.65&&z+sz*.55>-65.45&&z-sz*.55<-56.85)return;

  // The tightly grouped alley-mouth houses/hedges straddle an arbitrary
  // tile edge. Keep the whole 16m frontage seam in the adjacent batch
  // rather than submit duplicate material draws for the same corner.
  const tileX=g==='mansard'?0:x>-161&&x<-145&&z>-95&&z<-46?-1:Math.floor(x/145);
  if(g==='box'&&(m==='sash'||m==='door')){
   if(sx<sz){[sx,sz]=[sz,sx];yaw+=Math.PI/2;}
   g='facade';
  }
  const key=[g,m,tileX,g==='mansard'?-1:Math.floor(z/145)].join('/');
  if(!batches.has(key))batches.set(key,{g,m,rows:[]});
  batches.get(key).rows.push([x,y,z,sx,sy,sz,yaw,tint,tilt]);
 };
 const parkedCarSlots=plan.hillParking.map(q=>({...q}));
 const parkedTypes=['fiesta','focus','mini','galaxy','tiguan','a1'];const parkedColors=['#607183','#a6a7a5','#375b6b','#a84c45','#e2e1db','#41464e'];
 function house(h){
  const {x,z,width:w,depth:d,yaw:a}=h,by=elevation(x,z),height=h.floors===2?5.5:3.2,c=Math.cos(a),s=Math.sin(a),body=h.style==='brick'?'brick':'wall';
  const tint=h.style==='brick'?(h.shade<.35?0xa88b84:h.shade>.7?0xdac3aa:0xffffff):(h.shade<.35?0xc7bca9:h.shade>.7?0xf0e6ce:0xe5e2d7);
  function local(g,m,lx,y,lz,wx,hy,dz,t=0xffffff,rot=0){row(g,m,x+lx*c+lz*s,by+y,z-lx*s+lz*c,wx,hy,dz,a+rot,t);}
  if(h.villa){
   const H=5.65,white=0xf7f2e5,cream=0xe8dcc7,tile=0xd28d70,F=-d*.43;
   local('box','pave',0,-.45,0,w*.92,.95,d*.88,0xb8aa92);
   // Central white stucco volume, low enclosing wings and genuine roof
   // geometry (not floating tiles). Clay roof and broad pale eaves.
   local('box','wall',-w*.075,H/2,d*.015,w*.72,H,d*.88,white);
   local('hipped','roof',-w*.075,H,d*.015,w*.72+.55,2.25,d*.88+.50,tile);
   local('box','wall',-w*.075,H-.03,d*.015,w*.72+.45,.18,d*.88+.4,cream);
   const lx=w*.355,lh=3.25,lz=-d*.10;
   local('box','wall',lx,lh/2,lz,w*.27,lh,d*.66,white);
   local('hipped','roof',lx,lh,lz,w*.27+.45,1.65,d*.66+.4,0xcf8969);
   local('box','wall',lx,lh-.05,lz,w*.27+.43,.14,d*.66+.36,cream);
   // Tall French-style casements, cream window surrounds and terracotta sills.
   for(const xw of [-w*.32,-w*.075,w*.16])for(const y of [1.56,4.08]){
    local('box','wall',xw,y,F-.05,1.88,1.72,.11,cream);
    local('box','sash',xw,y,F-.135,1.66,1.47,.12,0xf8f3e8);
    local('box','roof',xw,y-.81,F-.26,1.98,.15,.32,tile);
   }
   local('box','door',w*.355,1.15,lz-d*.33-.07,2.4,2.3,.15,0xede4d5);
   local('box','wall',w*.355,2.64,lz-d*.33-.19,2.72,.16,.4,cream);
   // Distinct shaded arched entrance loggia. The semicircle is made
   // from a dark narrow wall-facing panel and a white arch surround.
   const px=-w*.075,pz=F-.30;
   local('box','dark',px,1.38,pz,2.55,2.55,.17,0x4b4438);
   for(let k=0;k<9;k++){const ang=k*Math.PI/8,xx=px+1.26*Math.cos(ang),yy=2.55+.75*Math.sin(ang);local('box','wall',xx,yy,pz-.095,.33,.33,.24,white);}
   for(const sign of [-1,1])local('box','wall',px+sign*1.34,1.37,pz-.1,.29,2.70,.26,white);
   local('box','door',px,1.09,pz-.12,1.04,2.05,.09,0x655042);
   // Narrow balcony with dark iron rails above the main entrance.
   local('box','wall',px,3.08,F-.71,4.35,.18,1.42,cream);
   for(let k=0;k<11;k++)local('box','metal',px-1.95+k*.39,3.64,F-1.38,.055,.98,.055,0x333b34);
   local('box','metal',px,4.12,F-1.38,4.16,.065,.08,0x333b34);
   for(const side of [-1,1])for(const z0 of [-d*.19,d*.24]){
    local('box','sash',-w*.075+side*w*.36,1.58,z0,.12,1.4,1.6,white);
   }
   return;
  }
  if(h.hillStyle){
   const style=h.hillStyle,H=5.65,F=-d/2-.045,white=0xe9e7df,brick=style==='mansard'?0x9d8e76:0xa8998d;
   local('box','pave',0,-.35,0,w+.12,.75,d+.12,0x9d9a91);
   local('box','brick',0,H/2,0,w,H,d,brick);
   const win=(lx,y,lz,wx,hy)=>local('box','sash',lx,y,lz,wx,hy,.10,white);
   const fascia=(lx,y,lz,wx,hy)=>local('box','wall',lx,y,lz,wx,hy,.16,white);
   const door=(lx,z=F)=>local('box','door',lx,1.07,z,1.05,2.13,.13,white);
   const bay=(lx,wide=2.6)=>{local('box','wall',lx,H*.49,F-.21,wide,H*.86,.42,white);for(const y of [1.54,4.24]){win(lx,y,F-.45,wide-.40,1.65);fascia(lx,y-1.0,F-.46,wide-.25,.32);}};
   if(style==='mansard'){
    // A two-stage mansard profile, shallow upper ridge and steep lower hips.
    local('mansard','roof',0,H,0,w+.32,2.38,d+.34,0x625f58);
    local('hipped','roof',0,H+2.36,0,(w+.32)*.82,.82,(d+.34)*.70,0x625f58);
    local('box','wall',0,H-.03,F,w+.12,.17,.20,white);
    const count=Math.max(3,Math.round(w/4.5));
    for(let i=0;i<count;i++){
     const u=(i-(count-1)/2)*w/(count+.25),dw=Math.min(2.0,w/count*.63),zz=F+d*.095;
     local('box','wall',u,H+.91,zz,dw,1.72,1.67,white);
     win(u,H+.99,zz-.88,dw-.31,1.19);
     local('roof','roof',u,H+1.70,zz,dw+.20,.18,1.86,0x69645d);
    }
    bay(-w*.32,Math.min(2.85,w*.16));bay(w*.32,Math.min(2.85,w*.16));
    for(const u of [-w*.16,w*.16])for(const y of [1.62,4.24])win(u,y,F-.04,1.33,1.47);
    door(0);win(0,3.91,F-.04,1.38,2.30);
   }else if(style==='redDormer'){
    local('box','brick',0,H*.77,F+.08,w,2.57,.16,0xa56a53);
    local('hipped','roof',0,H,0,w+.38,2.28,d+.36,0x7b6862);
    for(const u of [-w*.24,w*.24]){
     local('box','wall',u,H+.63,F+.62,1.62,1.25,1.52,white);
     local('roof','roof',u,H+1.25,F+.62,1.62,.72,1.85,0x7a6560,Math.PI/2);
     local('gable','wall',u,H+1.25,F+.62,1.62,.72,1.52,white,Math.PI/2);
     win(u,H+.64,F-.16,1.22,.94);
    }
    for(const u of [-w*.33,-w*.12,w*.14,w*.34])for(const y of [1.53,4.23])win(u,y,F-.03,1.28,1.39);
    door(0);local('roof','roof',0,2.28,F-0.43,1.55,.72,1.34,0x80685c,Math.PI/2);
   }else if(style==='crossGable'){
    local('roof','roof',0,H,0,w+.34,2.55,d+.32,0x69645e);
    const u=-w*.33;
    local('box','brick',u,H/2,F+.55,w*.30,H,1.38,brick);
    local('roof','roof',u,H,F+1.10,3.4,2.26,w*.32,0x70635e,Math.PI/2);
    local('gable','brick',u,H,F+1.10,3.35,2.26,w*.30,0xa4775f,Math.PI/2);
    for(const y of [1.62,4.28])win(u,y,F-.15,w*.22,1.9);
    for(const lx of [w*.12,w*.32])for(const y of [1.53,4.22])win(lx,y,F-.03,1.61,1.54);
    door(-w*.055);win(-w*.055,3.9,F-.04,1.27,2.46);
   }else if(style==='willow'){
    local('roof','roof',0,H,0,w+.31,2.26,d+.31,0x69615d);
    local('gable','cladding',0,H,0,w,2.25,d,white);
    local('box','cladding',w/2+.015,H/2,0,.09,H,d,white);
    bay(-w*.28,2.0);bay(w*.28,2.0);door(0);
    local('box','sash',w/2+.08,4.1,-d*.21,1.34,1.52,.09,white,Math.PI/2);
    local('box','sash',w/2+.08,1.48,d*.20,1.56,1.52,.09,white,Math.PI/2);
   }else{
    local('hipped','roof',0,H,0,w+.38,2.10,d+.39,0x6b655e);
    const n=Math.max(2,Math.floor(w/3.0));for(let i=0;i<n;i++){const u=(i-(n-1)/2)*w/(n+.2);for(const y of [1.55,4.25])win(u,y,F-.03,Math.min(2.2,w/n*.66),1.47);}
    door(w*.05);
   }
   for(const side of [-1,1])for(const u of [-d*.25,d*.22])if(style!=='willow'||side<0)for(const y of [1.52,4.23])local('box','sash',side*(w/2+.055),y,u,1.35,1.50,.10,white,Math.PI/2);
   return;
  }
  if(h.laneBungalow){
   const H=3.03,front=-d/2-.055,cream=0xf1efe6;
   local('box','pave',0,-.40,0,w+.22,.86,d+.20,0xbbb5a8);
   local('box','brick',0,H/2,0,w,H,d,0xb49a85);
   local('roof','roof',0,H,0,d+.48,1.84,w+.52,0x9d8982,Math.PI/2);
   local('gable','cladding',0,H,0,d,1.81,w,cream,Math.PI/2);
   local('box','wall',0,H-.03,front-.13,w+.39,.17,.28,cream);
   // Pair of white framed, projecting multi-pane windows across the
   // traditional brick frontage, separated by the central door.
   for(const sign of [-1,1]){
    const lx=sign*w*.265,ww=w*.39;
    local('box','wall',lx,1.68,front-.075,ww+.16,1.39,.20,cream);
    local('box','glass',lx,1.68,front-.19,ww,1.19,.05,0xaabcbf);
    for(const i of [-.25,0,.25])local('box','wall',lx+i*ww,1.68,front-.225,.063,1.19,.045,cream);
    local('box','wall',lx,1.95,front-.225,ww,.046,.04,cream);
    local('box','wall',lx,1.02,front-.21,ww+.24,.10,.25,cream);
   }
   local('box','wall',0,1.16,front-.055,1.33,2.19,.13,cream);
   local('box','door',0,1.12,front-.15,1.07,2.07,.14,0xffffff);
   local('box','pave',0,.08,front-.34,1.50,.19,.72,0xc0b9aa);
   local('box','brick',w*.32,H+1.29,.33,.66,1.45,.64,0x9d8574);
   local('box','dark',w*.32,H+2.06,.33,.76,.10,.74,0x60564d);
   local('box','sash',w/2+.035,1.63,d*.12,.13,1.05,1.2);
   local('box','sash',-w/2-.035,1.63,-d*.12,.13,1.05,1.2);
   return;
  }
  if(h.windmillEnd){
   const H=5.05,front=-d/2-.04;
   local('box','pave',0,-.38,0,w+.18,.80,d+.18,0xb5ada0);
   local('box','brick',0,H/2,0,w,H,d,0xc1a18c);
   local('roof','roof',0,H,0,w+.5,1.95,d+.50,0xb09a84);
   local('gable','brick',0,H,0,w,1.95,d,0xc1a18c);
   for(const side of [-1,1]){
    const base=side*w*.25;
    local('box','brick',side*1.6,H+1.44,0,.64,1.3,.58,0xad8c7b);
    local('box','door',base+side*1.65,1.03,front,1.04,2.03,.13,0xf0eee1);
    local('box','sash',base-side*.62,1.45,front,1.84,1.15,.13);
    local('box','sash',base-side*.70,3.78,front,1.72,1.12,.13);
    local('box','sash',base+side*1.58,3.78,front,.94,1.05,.13);
    local('roof','roof',base+side*1.65,2.24,front-.26,1.25,.43,.95,0xaa907d);
   }
   return;
  }
  if(h.hksNeighbour){
   const H=5.55,front=-d/2-.03,brick=0xab948a,cream=0xe7e5da;
   local('box','pave',0,-.48,0,w+.26,1.0,d+.26,0x9a9585);
   local('box','brick',0,H/2,0,w,H,d,brick);
   local('roof','roof',0,H,0,w+.45,2.02,d+.40,0x93817b);
   local('gable','brick',0,H,0,w,2.02,d,brick);
   // Prominent front-facing pale weatherboarded cross gable, with a
   // separate projecting tiled pitch and wide white fascia on both sides.
   local('box','brick',0,H-.84,front+.28,w*.63,1.69,.68,brick);
   local('roof','roof',0,H-.02,front+.49,2.85,1.70,w*.68,0x9d8980,Math.PI/2);
   local('gable','cladding',0,H-.015,front+.49,2.84,1.64,w*.62,cream,Math.PI/2);
   for(const side of [-1,1]){
    local('box','wall',side*w*.33,H-.06,front-.63,.26,.14,.16,cream);
    local('box','dark',side*w*.5,H-.055,.0,.10,.11,d+.5,0x66625d);
    local('box','metal',side*w*.5-.02,2.7,front-.14,.07,5.3,.08,0x726b66);
   }
   local('box','metal',0,H-.075,front-.20,w+.36,.11,.10,0x6a6861);
   local('box','brick',-w*.29,H+1.55,.15,.66,1.52,.62,0xa68e7e);
   local('box','dark',-w*.29,H+2.32,.15,.77,.13,.73,0x6e6258);
   // Tall, separate white casements instead of generic sash textures.
   function casement(lx,y,ww,hh,panes=2){
    local('box','wall',lx,y,front-.06,ww+.13,hh+.15,.12,cream);
    local('box','glass',lx,y,front-.135,ww-.035,hh-.045,.045,0x9baeb0);
    for(let i=1;i<panes;i++)local('box','wall',lx-ww/2+i*ww/panes,y,front-.17,.06,hh,.035,cream);
    local('box','wall',lx,y-hh/2-.045,front-.16,ww+.24,.085,.19,cream);
   }
   casement(-2.55,4.20,1.56,1.25,3);casement(-.77,4.20,.54,1.24,1);casement(1.86,4.20,1.80,1.29,2);
   casement(-2.55,1.50,1.50,1.08,2);casement(1.86,1.50,1.65,1.13,2);
   local('box','wall',-.48,1.10,front-.025,1.18,2.11,.14,0x978b7d);
   local('box','metal',-.48,1.08,front-.15,.91,2.02,.12,0x36404a);
   local('box','glass',-.48,1.66,front-.22,.45,.62,.035,0x88999b);
   local('box','dark',-.48,2.34,front-.46,2.12,.15,.92,0x5d5852);
   local('box','wood',-.48-.92,1.17,front-.81,.11,2.20,.11,0x736762);
   local('box','metal',.0,3.96,front-.19,.23,.25,.06,0xe7bc74);
   // The side elevation has small high horizontal windows and a low
   // pale glazed extension, visible when driving past the junction.
   for(const z0 of [-1.8,2.3]){
    local('box','wall',-w/2-.03,4.28,z0,.10,.43,1.04,cream);
    local('box','glass',-w/2-.091,4.28,z0,.035,.29,.88,0x89a3a6);
   }
   local('box','wall',-w/2-.32,1.12,1.05,.60,2.23,3.44,0xe5dfce);
   local('box','glass',-w/2-.65,1.59,1.02,.05,.92,2.94,0x91a8aa);
   for(let z0=-.1;z0<2.6;z0+=.68)local('box','wall',-w/2-.69,1.59,z0,.05,.94,.07,cream);
   local('box','roof',-w/2-.35,2.25,1.05,.85,.15,3.64,0xa7a29b);
   local('box','sash',w*.22,4.0,d/2+.04,1.38,1.15,.12,cream);
   return;
  }
  if(h.hksAnnex){
   const H=2.95;
   local('box','pave',0,-.44,0,w+.2,.95,d+.2,0x95938a);
   local('box','wall',0,H/2,0,w,H,d,0xe4e2d8);
   local('hipped','roof',0,H,0,w+.45,1.65,d+.45,0xaf9381);
   for(const lx of [-w*.24,w*.24]){
    local('box','wall',lx,1.40,-d/2-.03,w*.43,2.29,.12,0xe6e4d9);
    local('box','glass',lx,1.40,-d/2-.125,w*.39,2.13,.05,0x7e999a);
    for(const a of [-.125,0,.125])local('box','wall',lx+a*w,1.40,-d/2-.17,.046,2.12,.042,0xe7e6df);
    for(const y of [.70,1.43,2.11])local('box','wall',lx,y,-d/2-.17,w*.39,.056,.045,0xe7e6df);
   }
   return;
  }
  const corners=[[-w/2,-d/2],[-w/2,d/2],[w/2,-d/2],[w/2,d/2]].map(([lx,lz])=>elevation(x+lx*c+lz*s,z-lx*s+lz*c));
  const foundationDepth=Math.max(.8,by-Math.min(...corners)+.5);
  local('box','pave',0,-foundationDepth/2+.02,0,w+.26,foundationDepth,d+.26,0x99938c);
  local('box',body,0,height/2-.08,0,w,height+.16,d,tint);
  const roofHeight=h.closeStyle?2.20:1.3+h.roof*.7;
  local(h.roof>.48?'hipped':'roof','roof',0,height-.05,0,w+.55,roofHeight,d+.6,h.roof<.5?0xbca38f:0x9d8985);
  if(h.roof<=.48)local('gable',body,0,height-.035,0,w,roofHeight,d,tint);
  local('box','dark',0,height-.04,-d*.5-.22,w+.40,.09,.12,0xaaa7a0);
  if((!h.tower||h.z<=155)&&(h.floors===2||r()<.45)){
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
  if(!h.tower||h.z<=105)local('box','pave',doorX,.05,front-.28,1.1,.22,.58);
  window(-doorX,1.47,Math.min(1.75,w*.28),1.17);
  if(h.floors===2){window(-w*.28,4.04,1.14,1.13);window(w*.28,4.04,1.14,1.13);if(w>12&&(!h.tower||h.z<=105))for(const x of [-w*.40,0,w*.40]){window(x,4.04,1.25,1.13);if(Math.abs(x)>1)window(x,1.48,1.25,1.13);}}
  // Tower Street is scenery-only. Beyond the first visible block the
  // camera never drives up beside these houses, so front elevations and
  // roof silhouettes are enough. Trim low-value rear and side geometry.
  if(h.tower&&h.z>105)return;
  if(h.firwoodEstate&&!h.firwoodSignature){
   const gw=Math.min(w*.31,3.25),gx=w*.29;
   local('box','wall',gx,1.24,front-.08,gw+.14,2.45,.13,0xd5d1c9);
   local('box','metal',gx,1.15,front-.17,gw,2.25,.055,h.shade>.53?0xbfc2b6:0x8c8176);
   for(const y of [.48,1.08,1.68])local('box','wall',gx,y,front-.22,gw,.035,.04,0xb9b5ac);
   if(h.width>12&&h.floors===2&&!(h.x===-277&&h.z===-96)){
    local('roof','roof',-w*.22,height-.04,front+.7,d*.44,1.38,w*.40,0xa38b7a,Math.PI/2);
    local('gable','brick',-w*.22,height-.04,front+.7,d*.43,1.37,w*.38,tint,Math.PI/2);
   }
  }
  if(h.firwoodSignature){
   local('box','wall',0,height+.68,-d*.31,1.26,1.00,.78,0xe0dcd1);
   local('box','sash',0,height+.69,-d*.31-.40,.84,.81,.055,0xffffff);
   local('roof','roof',0,height+1.17,-d*.31,1.45,.56,1.02,0x8b817c);
   local('box','brick',w*.30,height+1.45,-.1,.66,1.55,.65,0xb98977);
  }
  if(h.closeStyle){
   local('box','wall',w*.22,1.18,front-.075,w*.34,2.24,.13,0xe0ddd3);
   for(let y=.40;y<2.16;y+=.48)local('box','metal',w*.22,y,front-.146,w*.33,.024,.045,0xc6c3b9);
   local('roof','roof',0,2.35,front-.40,w*.95,.45,1.05,0x99857a);
  }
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
    if(samples.every(v=>Math.hypot(v.x-sx,v.z-sz) >v.w/2+v.runoff+1.3)&&plan.frontages.every(v=>{const dx=v.ex-v.sx,dz=v.ez-v.sz,u=clamp(((sx-v.sx)*dx+(sz-v.sz)*dz)/(v.length*v.length));return Math.hypot(sx-v.sx-u*dx,sz-v.sz-u*dz)>v.width/2+.90;})){
     row('box',h.shade<.28?'brick':'wood',sx,elevation(sx,sz)+.04,sz,1.55,.88,.12,Math.atan2(-access.tz,access.tx),h.shade<.28?0xa39183:0xa6a397);
    }
   }
  }
  const drive=h.driveway;
  if(drive&&drive.length>=6.5&&parkedCarSlots.length<(h.tower?11:9)){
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
    const off=side*(a.width/2+((a.visualWidth||a.width)-a.width)*.5*(1-t)*(1-t)),px=x+off*(a.nx*(1-t)+a.tx*flip*t),pz=z+off*(a.nz*(1-t)+a.tz*flip*t);
    batch.p.push(px,elevation(px,pz)-.055,pz);batch.u.push(px/4,pz/4);
   }
   if(k){const j=base+k*2;batch.i.push(j-2,j-1,j,j-1,j+1,j);}
  }
 }
 // Part of the view from the woodland exit opens onto a small
 // forecourt and dark timber double garage. This entrance is scenery
 // only, with a rounded pavement lip outside the driveable road strip.
 {
  const b=frontageParts.drive,rows=[[-63.65,3.5],[-62.9,4.35],[-60.5,4.35],[-58.0,4.05],[-56.9,3.9]];
  let prev=-1;for(const [z,w] of rows){const j=b.p.length/3;for(const x of [plan.exitGarage.x-w,plan.exitGarage.x+w]){b.p.push(x,elevation(x,z)-.044,z);b.u.push(x/4,z/4);}if(prev>=0)b.i.push(prev,prev+1,j,prev+1,j+1,j);prev=j;}
 }
 // West A265 connected forecourts and access drives share the existing
 // surface batch; no extra draw and no new playable lane.
 for(const q of [...plan.westDrives,...plan.eastDrives]){const b=frontageParts.drive,n=Math.ceil(Math.hypot(q.sx-q.ex,q.sz-q.ez)/2),o=b.p.length/3;for(let i=0;i<=n;i++){const u=i/n,x=q.sx+(q.ex-q.sx)*u,z=q.sz+(q.ez-q.sz)*u;for(const side of [-1,1]){const xx=x+q.nx*q.width*.5*side,zz=z+q.nz*q.width*.5*side;b.p.push(xx,elevation(xx,zz)-.04,zz);b.u.push(xx/4,zz/4)}if(i){const j=o+i*2;b.i.push(j-2,j-1,j,j-1,j+1,j);}}}
 // Sloping asphalt forecourts: reuse the continuous driveway mesh.
 for(const quad of plan.hillAprons){const b=frontageParts.drive,o=b.p.length/3;for(const q of quad){b.p.push(q.x,elevation(q.x,q.z)-.048,q.z);b.u.push(q.x/4,q.z/4);}b.i.push(o,o+1,o+2,o+1,o+3,o+2);}
 for(const [i,q] of plan.hillFences.entries()){
  const y=elevation(q.x,q.z),t=0xedece3;
  row('box','wall',q.x,y+.47,q.z,.085,.94,.065,q.yaw,t);
  if(i%3===1){row('box','wall',q.x,y+.25,q.z,1.22,.065,.06,q.yaw,t);row('box','wall',q.x,y+.72,q.z,1.22,.065,.06,q.yaw,t);}
 }
 for(const q of plan.hillBins){const y=elevation(q.x,q.z);row('box','metal',q.x,y+.44,q.z,.53,.88,.55,q.yaw,0x3e5340);row('box','metal',q.x,y+.91,q.z,.59,.09,.60,q.yaw,0x313c31);}
 for(const q of plan.hillTrees){const y=elevation(q.x,q.z);row('trunk','bark',q.x,y+5.1,q.z,.52,10.2,.52,0,0x97816c);
  if(q.cone){for(const [h,w] of [[7.9,2.75],[9.7,2.18],[11.4,1.7],[12.8,.88]])row('leaf','foliage',q.x,y+h,q.z,w,2.4,w,.23,0x4c6945);}
  else for(const [dx,dz,h,w] of [[0,0,9.9,3.5],[-1.3,.9,9.6,2.9],[1.5,-.5,10.3,3.1],[.2,1.6,11.5,3]])row('leaf','foliage',q.x+dx,y+h,q.z+dz,w,2.4,w,.7,0x779555);
 }
 for(const [name,b] of Object.entries(frontageParts))if(b.i.length){
  b.material.side=THREE.DoubleSide;const m=mesh(lineGeometry(THREE,b.p,b.u,b.i),b.material,0,0,0);m.name='Heathfield connected '+name+' frontages';
 }
 for(const h of plan.houses)house(h);
 for(const w of plan.villaWalls){
  const {a,b,m,height}=w,L=Math.hypot(b.x-a.x,b.z-a.z),yaw=Math.atan2(-(b.z-a.z),b.x-a.x),y=elevation(m.x,m.z);
  row('box','wall',m.x,y+height/2-.18,m.z,L+.06,height+.36,.25,yaw,0xf6f1e7);
  row('box','pave',m.x,y+height+.02,m.z,L+.08,.11,.37,yaw,0xd5c7b2);
 }
 if(plan.villaGate){const q=plan.villaGate,y=elevation(q.x,q.z),at=n=>({x:q.x+q.tx*n,z:q.z+q.tz*n});
  for(const side of [-1,1]){const v=at(side*1.98),z=elevation(v.x,v.z);row('box','wall',v.x,z+.98,v.z,.42,1.96,.46,q.yaw,0xf9f4ea);row('box','pave',v.x,z+1.99,v.z,.53,.13,.55,q.yaw,0xcdc0aa);}
  for(let i=0;i<17;i++){const v=at(-1.78+i*.223),h=1.62+.16*Math.sin(i*Math.PI/16);row('box','metal',v.x,y+h/2,v.z,.046,h,.050,q.yaw,0x353d35);}
  for(const yy of [.28,1.42])row('box','metal',q.x,y+yy,q.z,3.56,.065,.080,q.yaw,0x343c35);
  row('box','metal',q.x,y+.91,q.z,.065,1.80,.085,q.yaw,0x252f2a);
 }

 for(const h of [...plan.westHomes,...plan.eastHomes]){
  const {x,z,width:w,depth:d,yaw:a}=h,y=elevation(x,z),H=h.floors===2?5.35:3.1,front=-d/2-.07,body=h.style==='brick'?'brick':'wall',tint=body==='brick'?0xbba197:0xdddaca;
  const local=(g,m,lx,ly,lz,sx,sy,sz,t=0xffffff,rot=0)=>row(g,m,x+lx*Math.cos(a)+lz*Math.sin(a),y+ly,z-lx*Math.sin(a)+lz*Math.cos(a),sx,sy,sz,a+rot,t);
  local('box','pave',0,-.55,0,w+.15,1.16,d+.16,0xa69e91);local('box',body,0,H/2,0,w,H,d,tint);
  local(h.roof>.4?'hipped':'roof','roof',0,H,0,w+.36,1.7+h.roof*.6,d+.36,0x958780);
  if(h.roof<=.4)local('gable',body,0,H,0,w,1.7+h.roof*.6,d,tint);
  local('box','door',w*.18,1.05,front,1.06,2.1,.11);
  for(const u of [-w*.28,w*.28]){local('box','sash',u,1.55,front,Math.min(1.85,w*.26),1.35,.11);if(h.floors===2)local('box','sash',u,3.9,front,Math.min(1.85,w*.26),1.25,.11);}
  if(!h.far){local('box','sash',w/2+.06,1.55,0,.11,1.25,1.35);if(h.floors===2)local('box','sash',-w/2-.06,3.9,0,.11,1.25,1.35);local('box','brick',-w*.2,H+1.5,0,.60,1.55,.62,0xbe9c90);}
 }
 for(const q of [...plan.westTrees,...plan.eastTrees]){const y=elevation(q.x,q.z)-.3,s=q.size,H=5.6+s*2.3;
  if(q.east){row('box','wood',q.x,y+H*.40,q.z,.42*s,H*.78,.42*s,0,0x766d57);row('sphere','foliage',q.x,y+H*.78,q.z,s*2.25,s*(q.pine?2.15:1.9),s*2.05,.45,q.pine?0x466747:0x648348);continue;}
  row('trunk','bark',q.x,y+H*.42,q.z,.52*s,H*.84,.5*s,0,0x7b745f);
  if(q.pine){for(let i=0;i<4;i++){const k=1-i*.20;row('leaf','foliage',q.x,y+H*(.43+i*.15),q.z,s*1.7*k,s*1.1,s*1.5*k,.35*i,0x486749);}}
  else{row('leaf','foliage',q.x,y+H*.80,q.z,s*2.0,s*1.7,s*1.9,.3,0x527742);row('leaf','foliage',q.x+s*.55,y+H*.92,q.z-s*.45,s*1.65,s*1.4,s*1.6,.9,0x6f8d4a);}
 }
 for(const q of [...plan.westLamps,...plan.eastLamps]){const y=elevation(q.x,q.z);
  row('trunk','metal',q.x,y+3.4,q.z,.13,6.8,.13,0,0x69777a);
  row('box','metal',q.x+.45*Math.cos(q.yaw),y+6.7,q.z-.45*Math.sin(q.yaw),1.15,.17,.22,q.yaw,0x526064);
 }
 for(const q of plan.westCrossing){const y=elevation(q.x,q.z),dx=-Math.sin(q.yaw)*.20,dz=-Math.cos(q.yaw)*.20;
  row('trunk','metal',q.x,y+1.76,q.z,.14,3.55,.14,0,0x606a6a);
  row('box','metal',q.x,y+3.28,q.z,.42,1.04,.28,q.yaw,0x242d31);
  for(let i=0;i<3;i++){const yy=y+3.6-i*.32;row('sphere','metal',q.x+dx,yy,q.z+dz,.12,.12,.065,q.yaw,i===2?0x57ff78:0x283334);row('box','metal',q.x+dx,yy+.11,q.z+dz,.25,.055,.15,q.yaw,0x2b3336);}
 }
 for(const q of plan.westGates){
  const y=elevation(q.x,q.z),c=Math.cos(q.yaw),z=-Math.sin(q.yaw);
  row('box','wood',q.x,y+.9,q.z,3.1,1.8,.12,q.yaw,0xb5a18c);
  for(const side of [-1,1]){row('box','wall',q.x+c*side*1.77,y+.9,q.z+z*side*1.77,.34,1.87,.38,q.yaw,0xe4e0d6);row('box','wall',q.x+c*side*2.95,y+.74,q.z+z*side*2.95,2.1,1.48,.18,q.yaw,0xe1dfd5);}
 }

 {
  const {x,z,width:w,depth:d,yaw:a}=plan.exitGarage,y=elevation(x,z),H=2.75;
  const local=(g,m,lx,ly,lz,wx,hy,dz,t=0xffffff,rot=0)=>row(g,m,x+lx*Math.cos(a)+lz*Math.sin(a),y+ly,z-lx*Math.sin(a)+lz*Math.cos(a),wx,hy,dz,a+rot,t);
  local('box','wood',0,H/2,0,w,H,d,0x615747);
  local('roof','roof',0,H,0,d+.35,1.78,w+.32,0x786e60,Math.PI/2);
  local('gable','wood',0,H,0,d,1.78,w,0x6b5e4d,Math.PI/2);
  local('box','metal',0,H-.045,-d/2-.1,w+.34,.14,.28,0x384b40);
  for(const side of [-1,1]){
   const lx=side*w*.25;
   local('box','wood',lx,1.12,-d/2-.07,w*.46,2.21,.14,0x605548);
   local('box','dark',lx,2.14,-d/2-.145,w*.44,.10,.06,0x393b35);
   local('box','metal',lx-side*.36,1.16,-d/2-.2,.13,.08,.05,0x3f433c);
  }
  local('box','wood',0,1.34,-d/2-.19,.11,2.67,.12,0x897e67);
  for(let zz=-62.9;zz<-55.5;zz+=1.8){const x2=x-4.4,by=elevation(x2,zz);row('box','wood',x2,by+.75,zz,1.82,1.68,.08,Math.PI/2,0xa2957f);}
  // A tall clipped hedge frames the curved driveway mouth, opposite the
  // deeper gardens on the other side of Mutton Hall Lane.
  for(let zz=-62.4;zz<-56.1;zz+=1.8){const x2=x+5.25,by=elevation(x2,zz);row('box','foliage',x2,by+1.15,zz,.95,2.3,1.9,0,0x6d8c4b);}

  // Reserve one of the existing 12 static car slots for a generic dark SUV
  // rather than generating a new identifiable vehicle or registration.
  const px=x+.12,pz=-60.7;
  if(parkedCarSlots.length>=10)parkedCarSlots.splice(8,1);
  if(samples.every(v=>Math.hypot(v.x-px,v.z-pz)>v.w/2+2.4)&&plan.branches.every(b=>{const d=clamp((px-b.x)*b.tx+(pz-b.z)*b.tz,0,b.length);return Math.hypot(px-b.x-b.tx*d,pz-b.z-b.tz*d)>b.w/2+2.6;}))parkedCarSlots.push({x:px,z:pz,yaw:Math.PI,car:'tiguan',color:'#394146',exitGarage:true});
 }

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

 let hksTimberBoundary=null;
 // Bespoke local frontage: continuous worn service-lane asphalt and
 // textured pale gravel, short front fences with a clear entrance, long
 // boundary fence down the lane, and original low-poly greenery.
 {
  const drive={p:[],u:[],i:[]},gravel={p:[],u:[],i:[]};
  function vertex(b,x,z){const k=b.p.length/3;b.p.push(x,elevation(x,z)-.028,z);b.u.push(x/3,z/3);return k;}
  function surface(b,points,width){
   let prev=null;
   for(let k=1;k<points.length;k++){
    const a=points[k-1],c=points[k],dx=c[0]-a[0],dz=c[1]-a[1],l=Math.hypot(dx,dz),n=Math.ceil(l/1.1);
    for(let j=0;j<=n;j++){
     if(j===0&&prev)continue;
     const t=j/n,x=a[0]+dx*t,z=a[1]+dz*t,nx=-dz/l,nz=dx/l,left=vertex(b,x+nx*width/2,z+nz*width/2),right=vertex(b,x-nx*width/2,z-nz*width/2);
     if(prev)b.i.push(prev[0],prev[1],left,prev[1],right,left);prev=[left,right];
    }
   }
  }
  surface(drive,plan.hksDrive,4.65);
  // Use the house-facing gravel forecourt with enough depth to park cars;
  // the taper meets the public pavement without paving the adjacent road.
  surface(gravel,[[255.1,20.0],[259.5,19.5],[264.9,19.5]],8.4);
  for(const [b,name,m] of [[drive,'long service driveway',mat('worn courtyard asphalt',0xc3beb0,heathfieldAsphaltTexture(THREE))],[gravel,'gravel forecourt',mat('pale compacted gravel',0xffffff,gravelTexture(THREE))]]){
   m.side=THREE.DoubleSide;const o=mesh(lineGeometry(THREE,b.p,b.u,b.i),m,0,0,0);o.name='Heathfield HKS neighbour '+name;
  }
  // Surface-scale slats follow the slope. Keep the two car entrances
  // visually distinct: the long service road and the gravel forecourt.
  const fence={p:[],u:[],i:[]},fenceMat=mat('weathered vertical garden fence',0x9b9485,heathfieldWoodTexture(THREE));fenceMat.side=THREE.DoubleSide;
  function fenceRun(a,b,height){
   const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),n=Math.ceil(L/1.65);let prev=-1;
   for(let k=0;k<=n;k++){
    const t=k/n,x=a[0]+dx*t,z=a[1]+dz*t,y=elevation(x,z)-.26,i=fence.p.length/3;fence.p.push(x,y,z,x,y+height,z);fence.u.push(L*t/1.65,0,L*t/1.65,1);
    if(prev>=0)fence.i.push(prev,prev+1,i,prev+1,i+1,i);prev=i;
    if(k%2===0||k===n)row('box','wood',x,y+height*.50,z,.12,height+.10,.12,0,0x999384);
   }
  }
  fenceRun([233.0,22.2],[257.7,10.9],1.68);
  fenceRun([257.7,10.9],[263.0,8.5],1.68);
  fenceRun([263.0,8.5],[262.5,12.8],1.64);
  fenceRun([262.5,12.8],[262.7,16.2],1.62);
  fenceRun([262.9,24.1],[262.9,28.5],1.60);
  fenceRun([262.9,28.5],[245,30.0],1.62);
  hksTimberBoundary=fence;
  for(let x=245.8;x<261;x+=2.25){
   const z=30.4-(x-245.8)*.080;row('sphere','foliage',x,elevation(x,z)+.63,z,2.35,2.3,1.8,.4,0x68874c);
  }

  // Two existing game meshes parked on the property, not on the race lane.
  while(parkedCarSlots.length>10){const ix=parkedCarSlots.findIndex((c,i)=>i>=4&&!c.exitGarage);if(ix<0)break;parkedCarSlots.splice(ix,1);}
  for(const [x,z,car,colour] of [[259.1,18.2,'fiesta','#deded6'],[258.3,22.3,'focus','#495152']]){
   if(parkedCarSlots.length>=12)break;
   if(samples.every(v=>Math.hypot(v.x-x,v.z-z)>v.w/2+2.4)&&plan.branches.every(b=>{const d=clamp((x-b.x)*b.tx+(z-b.z)*b.tz,0,b.length);return Math.hypot(x-b.x-d*b.tx,z-b.z-d*b.tz)>b.w/2+2.6;})&&parkedCarSlots.every(o=>Math.hypot(o.x-x,o.z-z)>3.5))parkedCarSlots.push({x,z,car,color:colour,yaw:-1.3});
  }
 }
 // Long, terrain-following panels and brick garden walls on Mutton Hall
 // Lane. Rendered in two batches, with only occasional posts and trim.
 {
  const parts={wood:{p:[],u:[],i:[],m:mat('Mutton Hall Lane weathered timber',0x9b9586,heathfieldWoodTexture(THREE))},brick:{p:[],u:[],i:[],m:mat('Mutton Hall Lane garden masonry',0xb29a87,brickTexture(THREE))}};
  function panel(part,a,b,low,high){
   const begin=part.p.length/3,l=Math.hypot(b.x-a.x,b.z-a.z);
   for(const [p,d] of [[a,0],[b,l]]){const y=elevation(p.x,p.z)-.28;part.p.push(p.x,y+low,p.z,p.x,y+high,p.z);part.u.push(d/2,0,d/2,(high-low)/1.5);}
   part.i.push(begin,begin+1,begin+2,begin+1,begin+3,begin+2);
  }
  for(const f of [...plan.laneFences,...plan.bungalowWalls]){
   if(f.hedged)continue;
   const {a,b,m,height,brick,slat}=f;
   if(brick){panel(parts.brick,a,b,0,height);const yaw=Math.atan2(-(b.z-a.z),b.x-a.x);row('box','roof',m.x,elevation(m.x,m.z)-.28+height,m.z,Math.hypot(b.x-a.x,b.z-a.z)+.06,.11,.27,yaw,0xbda38f);}
   else{panel(parts.brick,a,b,0,.19);panel(parts.wood,a,b,.19,height);if(slat){const yaw=Math.atan2(-(b.z-a.z),b.x-a.x);for(let h=height-.23;h<height+.10;h+=.135)row('box','wood',m.x,elevation(m.x,m.z)-.28+h,m.z,Math.hypot(b.x-a.x,b.z-a.z),.085,.10,yaw,0xa9a396);}}
   if(Math.floor(f.t*plan.length/3.4)%3===0)row('box',brick?'brick':'wood',a.x,elevation(a.x,a.z)-.28+height*.5,a.z,.14,height+.14,.14,0,0x8d887c);
  }
  if(hksTimberBoundary){const b=parts.wood,k=b.p.length/3;b.p.push(...hksTimberBoundary.p);b.u.push(...hksTimberBoundary.u);b.i.push(...hksTimberBoundary.i.map(i=>i+k));}
  for(const [name,b] of Object.entries(parts))if(b.i.length){b.m.side=THREE.DoubleSide;const o=mesh(lineGeometry(THREE,b.p,b.u,b.i),b.m,0,0,0);o.name='Heathfield Mutton Hall Lane '+name+' boundaries';}
 }
 // The long privet boundary has a textured, continuous closed profile,
 // locally varying height and bevels, without the gaps between individual
 // low-poly bushes. One batch for all runs and the rounded corner return.
 {
  const p=[],u=[],i=[],profile=[[-.78,0],[-1,.24],[-.98,.84],[-.54,1],[.54,1],[.98,.84],[1,.24],[.78,0]];
  for(const run of [...plan.alleyHedgeRuns,...plan.muttonHedges,...plan.firwoodHedges,...plan.westHedges,...plan.eastHedges]){
   let prev=-1,dist=0;
   for(let k=0;k<run.length;k++){
    const q=run[k],base=p.length/3;if(k)dist+=Math.hypot(q.x-run[k-1].x,q.z-run[k-1].z);
    for(const [x,y] of profile){const endScale=k===0||k===run.length-1?.84:1,xx=q.x+q.nx*x*q.half*endScale,zz=q.z+q.nz*x*q.half*endScale;p.push(xx,elevation(xx,zz)-.36+q.height*y,zz);u.push(dist/1.7,y*q.height/1.6+x*.25);}
    if(prev>=0)for(let j=0;j<profile.length-1;j++){const n=j+1;i.push(prev+j,prev+n,base+j,prev+n,base+n,base+j);}
    if(k===0||k===run.length-1){
     const cap=p.length/3;
     for(let j=0;j<profile.length;j++){const [x,y]=profile[j],v=(base+j)*3;p.push(p[v],p[v+1],p[v+2]);u.push((x+1)*q.half/1.7,y*q.height/1.6);}
     for(let j=1;j<profile.length-1;j++)i.push(cap,cap+j,cap+j+1);
    }
    prev=base;
   }
  }
  if(i.length){const m=mat('dense textured clipped privet',0xffffff,privetTexture(THREE));m.side=THREE.DoubleSide;const o=mesh(lineGeometry(THREE,p,u,i),m,0,0,0);o.name='Heathfield Mutton Hall Lane continuous tall hedge';}
 }
 for(const g of plan.bungalowGardens){
  const s=g.size,y=elevation(g.x,g.z)-.25;
  row('sphere','foliage',g.x,y+s*.49,g.z,s*1.45,s*1.25,s*1.4,.4,g.tint);
  // Restrained flower colour along the low wall, not an object per petal.
  if(g.size<.60&&Math.floor(Math.abs(g.x)*2)%3===0){row('sphere','foliage',g.x-.13,y+s*.58,g.z+.22,.21,.16,.21,.1,0xd68d8f);}
 }
 for(const q of plan.mouthProps){
  const y=elevation(q.x,q.z)-.27;
  if(q.kind==='mouthTree'){
   row('trunk','bark',q.x,y+3.3,q.z,.59,6.6,.58,0,0x756b50);
   row('leaf','foliage',q.x,y+6.8,q.z,4.3,3.9,3.8,.4,0x5d803f);
   row('sphere','foliage',q.x+.50,y+5.35,q.z-.65,3.3,3.15,3.4,.5,0x6e9148);
  }else{
   row('box','wood',q.x,y+.77,q.z,1.15,1.55,.67,0,0xbab7a8);
   row('box','metal',q.x+.16,y+.42,q.z-.62,.30,.84,.24,0,0x577245);
  }
 }
 for(const g of plan.firwoodGroves){
  const y=elevation(g.x,g.z)-.25,s=g.size,H=5.5+s*2.3;
  row('trunk','bark',g.x,y+H*.44,g.z,.59*s,H*.88,.56*s,g.t,0x766b53);
  row('leaf','foliage',g.x,y+H,g.z,3.25*s,2.55*s,3.30*s,.35,g.copper?0x73564d:0x526f37);
  row(g.woodlandApproach?'sphere':'leaf','foliage',g.x-1.05*s,y+H-.65,g.z+.55*s,2.6*s,2.15*s,2.62*s,1.2,g.copper?0x845d4f:0x76974c);
 }
 for(const t of plan.laneTrees){
  const y=elevation(t.x,t.z)-.30,s=t.size,c=0x66884a,h=5.0+s*1.8;
  row('trunk','bark',t.x,y+h*.43,t.z,.52*s,h*.86,.50*s,0,0x827159);
  // Layered irregular mature canopies, using existing low-cost leaf meshes.
  row('leaf','foliage',t.x,y+h,t.z,s*3.2,s*2.25,s*3.0,.5,c);
  row('sphere','foliage',t.x-1.15*s,y+h-.55,t.z+.65*s,s*2.5,s*1.9,s*2.8,1.05,0x799c57);
  if(t.t<.57||Math.floor(t.t*1000)%3===0)row('sphere','foliage',t.x+1.15*s,y+h-.38,t.z-.55*s,s*2.45,s*2.05,s*2.65,2.8,0x52753d);
 }
 for(const b of plan.laneBins){
  const y=elevation(b.x,b.z)-.25;
  row('box','metal',b.x,y+.52,b.z,.48,1.02,.56,b.yaw,0x435e39);row('box','metal',b.x,y+1.04,b.z,.53,.085,.60,b.yaw,0x293d2a);
 }
 for(const tree of plan.trees){
  const base=elevation(tree.x,tree.z)-.38,s=tree.size,tint=tree.shade<.34?0x648650:tree.shade>.67?0x9ab469:0x486c3d,ht=tree.inside?4.1+s*3.0:3.8+s*2.0;
  row('trunk','bark',tree.x,base+ht*.43,tree.z,s*.64,ht*.85,s*.65,tree.yaw,0x82765f);
  const crown=tree.inside?'softleaf':'leaf';
  row(crown,'foliage',tree.x,base+ht*.92,tree.z,2.45*s,2.25*s,2.25*s,tree.yaw,tint);
  row(crown,'foliage',tree.x+.8*s,base+ht*.8,tree.z-.3*s,1.62*s,1.7*s,1.56*s,tree.yaw+.4,tint);
  if(tree.inside)row(crown,'foliage',tree.x-.8*s,base+ht*.77,tree.z+.6*s,1.7*s,1.61*s,1.58*s,tree.yaw-.5,tint);
  if(tree.inside)row('leaf','foliage',tree.x+.30*s,base+ht*1.15,tree.z+.20*s,1.35*s,1.55*s,1.40*s,tree.yaw+.8,0x91b46a);
 }
 for(const h of plan.hedges){
  const base=elevation(h.x,h.z)-.4,tint=h.shade<.5?0x759a53:0x6b8f4c;
  // Hedge front faces softly varied, rectangular trimming holds the
  // Sussex residential silhouette rather than uniform conifer rows.
  row('leaf','foliage',h.x,base+h.height*.52,h.z,h.length*.97,h.height*.73,.86,h.yaw,tint);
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
  }else if(f.kind==='busShelter'){
   local('box','pave',0,.10,0,3.6,.10,1.75,0xbdb8ac);
   for(const side of [-1,1])for(const depth of [-.62,.62])local('box','metal',side*1.55,1.35,depth,.10,2.58,.10,0x447954);
   local('box','metal',0,2.67,0,3.35,.15,1.60,0x466e50);
   local('box','shelterGlass',0,1.47,.64,3.0,1.74,.035,0x99baa9);
   for(const side of [-1,1])local('box','shelterGlass',side*1.55,1.47,0,.035,1.74,1.10,0xa3c4b4);
   local('box','wood',0,.70,.35,2.6,.10,.49,0x715a47);
   local('box','busFlag',1.26,2.31,-.66,.51,.38,.06);
  }else if(f.kind==='bollard'){
   local('box','dark',0,.47,0,.14,.94,.14,0x303637);
   local('box','metal',0,.74,0,.17,.23,.17,0xe8e6de);
  }else if(f.kind==='towerFence'){
   local('box','wood',0,.69,0,2.24,1.42,.12,0xb3a792);
   local('box','wood',-.99,.72,0,.13,1.46,.20,0x9e9482);
   local('softleaf','foliage',0,1.92,.55,1.23,1.0,.8,0x87974b);
  }else if(f.kind==='litter'){
  }else if(f.kind==='litter'){
   local('trunk','metal',0,.52,0,.62,.92,.62,f.blue?0x6b9eb8:0x394945);
   local('box','metal',0,.95,0,.58,.11,.54,f.blue?0x7aaec7:0x394945);
   local('box','dark',0,1.04,-.17,.37,.046,.18,0x242d30);
  }else if(f.kind==='cabinet'){
   local('box','pave',0,.11,0,1.12,.18,.72,0xa2a79c);
   local('box','metal',0,.66,0,.92,1.18,.55,0x425d42);
   local('box','metal',0,1.28,0,.98,.10,.59,0x536d4d);
   local('box','dark',.32,.70,-.29,.045,.14,.03,0x363f38);
  }else if(f.kind==='firwoodHedge'){
   const h=f.height||2.2,col=f.shade||0x476a42;
   local('leaf','foliage',0,h*.57,0,1.68,h*.74,.94,col);
   local('leaf','foliage',.56,h*.83,-.16,.91,h*.55,.72,0x678347,.25);
   local('leaf','foliage',-.52,h*.43,.11,.88,h*.47,.84,0x49683c,-.26);
  }else if(f.kind==='firwoodOverhang'){
   const tint=f.copper?0x694c47:0x507340;
   local('trunk','bark',0,4.0,0,.5,8,.53,0x7f7567);
   local('softleaf','foliage',0,7.15,0,3.0,3.2,2.55,tint);
   for(const [lx,ly,lz,sz] of [[-1.4,6.2,.35,1.74],[1.4,6.6,-.45,1.83],[.3,9.1,.3,1.45],[-.25,5.7,-.6,1.48]])local('leaf','foliage',lx,ly,lz,sz,sz*.95,sz,f.copper?0x75534d:0x60844a,lx*.21);
  }else if(f.kind==='firwoodFence'){
   local('box','wood',0,.79,0,3.04,1.6,.13,0xa39a86);
   local('box','wood',-1.38,.85,0,.14,1.72,.19,0x8f8572);
   local('leaf','foliage',0,2.0,.7,1.55,1.45,.85,0x48693b);
  }else if(f.kind==='firwoodRetaining'){
   local('box','wood',0,.28,0,2.65,.57,.16,0xc3bbab);
   local('box','wood',0,.58,0,2.65,.13,.19,0xb9ae99);
   for(const x of [-1.18,1.18])local('box','wood',x,.39,0,.13,.78,.25,0x9d9687);
  }else if(f.kind==='firwoodBroadleaf'||f.kind==='firwoodCopperBeech'||f.kind==='firwoodPine'){
   const pine=f.kind==='firwoodPine',copper=f.kind==='firwoodCopperBeech',col=copper?0x654a43:pine?0x405e46:0x557842;
   const height=pine?10.8:8.9;
   local('trunk','bark',0,height*.39,0,.62,height*.79,.63,0x7a7367);
   if(pine){
    for(let i=0;i<6;i++){const k=1-i*.13;local('leaf','foliage',0,3.2+i*1.18,0,2.60*k,1.27*k,2.1*k,i%2?0x47674b:0x3d5742,i*.22);}
    local('softleaf','foliage',0,height-.5,0,.65,1.31,.68,0x49674b);
   }else{
    local('softleaf','foliage',0,6.9,0,2.65,2.68,2.2,col);
    for(const [lx,ly,lz,sz] of [[-1.08,6.15,.50,1.48],[1.1,6.75,-.42,1.45],[.35,8.15,.48,1.35],[-.22,5.65,-.64,1.2]])local('softleaf','foliage',lx,ly,lz,sz,sz*.92,sz,copper?0x704d45:0x66874c,lx*.24);
   }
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
  }else if(f.kind==='stonegatePier'){
   local('trunk','wall',0,.94,0,.28,1.88,.28,0xe7e5df);
  }else if(f.kind==='closeHedge'){
   local('sphere','foliage',0,.88,0,1.95,2.05,1.85,0x6d8e46);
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
 const bounds=[...samples,...plan.branches.filter(b=>(b.name!=='A265 west'||b.x>-400)&&(b.name!=='Burwash Road'||b.x<399)).flatMap(b=>[{x:b.x,z:b.z},{x:b.x+b.tx*b.length,z:b.z+b.tz*b.length}])];
 const minX=Math.min(...bounds.map(s=>s.x))-85,maxX=Math.max(...bounds.map(s=>s.x))+85,minZ=Math.min(...bounds.map(s=>s.z))-85,maxZ=Math.max(...bounds.map(s=>s.z))+85;
 const NX=Math.min(110,Math.max(48,Math.ceil((maxX-minX)/9))),NZ=Math.min(110,Math.max(48,Math.ceil((maxZ-minZ)/9))),tp=[],tu=[],ti=[];
 for(let j=0;j<=NZ;j++)for(let i=0;i<=NX;i++){
  const x=minX+(maxX-minX)*i/NX,z=minZ+(maxZ-minZ)*j/NZ;tp.push(x,elevation(x,z)-.58,z);tu.push(x/13,z/13);
 }
 for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const k=j*(NX+1)+i;ti.push(k,k+NX+1,k+1,k+1,k+NX+1,k+NX+2);}
 // Additional western terrain shares the original z sampling and seam:
 // the old road/grass mesh retains its exact established tessellation.
 const westMin=Math.min(...plan.branches.filter(b=>b.name==='A265 west').flatMap(b=>[b.x,b.x+b.tx*b.length]))-85;
 const westN=Math.ceil((minX-westMin)/18),base=tp.length/3;
 for(let j=0;j<=NZ;j++)for(let i=0;i<=westN;i++){const x=westMin+(minX-westMin)*i/westN,z=minZ+(maxZ-minZ)*j/NZ;tp.push(x,elevation(x,z)-.58,z);tu.push(x/13,z/13);}
 for(let j=0;j<NZ;j++)for(let i=0;i<westN;i++){const k=base+j*(westN+1)+i;ti.push(k,k+westN+1,k+1,k+1,k+westN+1,k+2);}
 const eastMax=Math.max(...plan.branches.filter(b=>b.name==='Burwash Road').flatMap(b=>[b.x,b.x+b.tx*b.length]))+35,eastN=Math.max(1,Math.ceil((eastMax-maxX)/23)),eastBase=tp.length/3;
 for(let j=0;j<=NZ;j++)for(let i=0;i<=eastN;i++){const x=maxX+(eastMax-maxX)*i/eastN,z=minZ+(maxZ-minZ)*j/NZ;tp.push(x,elevation(x,z)-.58,z);tu.push(x/13,z/13);}
 for(let j=0;j<NZ;j++)for(let i=0;i<eastN;i++){const k=eastBase+j*(eastN+1)+i;ti.push(k,k+eastN+1,k+1,k+1,k+eastN+1,k+2);}
 const terrain=mesh(lineGeometry(THREE,tp,tu,ti),mat('textured grassy terrain',0xa3bd7e,grassTexture(THREE)),0,0,0);terrain.name='Heathfield undulating terrain';
 if(plan.hillVerge.length){
  const p=[],u=[],i=[];
  for(const q of plan.hillVerge){const o=p.length/3;for(const v of q){p.push(v.x,elevation(v.x,v.z)-.15,v.z);u.push(v.x/13,v.z/13)}i.push(o,o+2,o+1,o+1,o+2,o+3)}
  const verge=mesh(lineGeometry(THREE,p,u,i),terrain.material,0,0,0);verge.name='Heathfield apartment grass bank';
 }

 // A continuous scenic, solid-looking plank fence on both sides of the
 // wooded alley. Match every road section width and grade; no intersection
 // with the drivable surface. The collision rules use the same widthAt.
 let fencePanels=0;
 for(const side of [-1,1]){
  const fp=[],fu=[],fi=[];let last=null,arc=0;
  for(let i=0;i<=samples.length;i++){
   const s=samples[i%samples.length],w=s.w;
   if(last)arc+=Math.hypot(s.x-last.x,s.z-last.z);last=s;
   if(s.wood<.22||(side>0&&s.t>.486&&s.t<.4974)){last.skip=true;continue;}
   const fenceOffset=w/2+.28+.28*(.5+.5*Math.sin(s.t*132+side*2.3));
   const x=s.x+s.nx*side*fenceOffset,z=s.z+s.nz*side*fenceOffset;
   // Non-local branch checks in addition to matching the own road boundary.
   const safe=samples.every(b=>cyclicGap(b.t,s.t)<.018||Math.hypot(b.x-x,b.z-z)>b.w/2+.03)&&plan.branches.every(b=>{const u=clamp((x-b.x)*b.tx+(z-b.z)*b.tz,0,b.length);return Math.hypot(x-b.x-b.tx*u,z-b.z-b.tz*u)>b.w/2+.18;});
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
   if(samples.some(b=>cyclicGap(b.t,q.t)>.025&&Math.hypot(x-b.x,z-b.z)<b.w/2+1.1)||plan.branches.some(b=>{const u=clamp((x-b.x)*b.tx+(z-b.z)*b.tz,0,b.length);return Math.hypot(x-b.x-b.tx*u,z-b.z-b.tz*u)<b.w/2+1.2;}))continue;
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
  const strips={road:{p:[],u:[],i:[],m:asphalt},pavement:{p:[],u:[],i:[],m:pave},markings:{p:[],u:[],i:[],m:white},yellow:{p:[],u:[],i:[],m:mat('worn Tower Street yellow kerb lines',0xc2a958)}};
  function nearestArmTangent(q,points){let best=null;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,u=clamp(((q[0]-a[0])*dx+(q[1]-a[1])*dz)/(l*l)),d=Math.hypot(q[0]-a[0]-u*dx,q[1]-a[1]-u*dz);if(!best||d<best.d)best={d,nx:-dz/l,nz:dx/l}}return best;}
  for(const j of [...HEATHFIELD_JUNCTIONS,{id: 'tower-side',arms:HEATHFIELD_SCENIC_SIDE_ROADS}])for(const arm of j.arms){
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
   const softened=[pts[0]];
   for(let k=1;k<pts.length-1;k++){
    const a=pts[k-1],b=pts[k],c=pts[k+1],l1=Math.hypot(a[0]-b[0],a[1]-b[1]),l2=Math.hypot(c[0]-b[0],c[1]-b[1]),d=Math.min(4,l1*.22,l2*.22);
    const start=[b[0]+(a[0]-b[0])*d/l1,b[1]+(a[1]-b[1])*d/l1],end=[b[0]+(c[0]-b[0])*d/l2,b[1]+(c[1]-b[1])*d/l2];
    for(let i=0;i<=5;i++){const u=i/5,r=1-u;softened.push([r*r*start[0]+2*r*u*b[0]+u*u*end[0],r*r*start[1]+2*r*u*b[1]+u*u*end[1]])}
   }softened.push(pts.at(-1));
   const dense=[];for(let k=1;k<softened.length;k++){const a=softened[k-1],b=softened[k],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(arm.name==='A265 west'&&a[0]<-350&&b[0]<-350?3.2:1.6));for(let i=0;i<n;i++)dense.push([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]);}dense.push(softened.at(-1));
   if(arm.name==='A265 west'){strip(-w/2,0,'road',-.14,dense);strip(0,w/2,'road',-.14,dense);}else strip(-w/2,w/2,'road',-.14,dense);
   // Pavement starts beyond a clear mouth at larger intersections.
   const walks=arm.name==='Firwood mouth connector'?[]:dense.filter((_,i)=>i>=4);
   // Do not pave over junction mouths: split the footpath by the actual
   // other road geometry, taper the ends at public corner connections.
   function safeWalk(q,side){
    const p=nearestArmTangent(q,pts),x=q[0]+p.nx*side*(w/2+.55),z=q[1]+p.nz*side*(w/2+.55);
    return samples.every(v=>Math.hypot(x-v.x,z-v.z)>v.w/2+.68)&&plan.branches.every(b=>{if(b.name===arm.name)return true;const u=clamp((x-b.x)*b.tx+(z-b.z)*b.tz,0,b.length);return Math.hypot(x-b.x-b.tx*u,z-b.z-b.tz*u)>b.w/2+.55});
   }
   for(const side of [-1,1]){let run=[];for(const q of walks){if(safeWalk(q,side))run.push(q);else{if(run.length>1)strip(side>0?w/2:-w/2-1.1,side>0?w/2+1.1:-w/2,'pavement',-.045,run);run=[];}}if(run.length>1)strip(side>0?w/2:-w/2-1.1,side>0?w/2+1.1:-w/2,'pavement',-.045,run);}
   // Markings follow the same rounded sampling as the actual road surface.
   // Keep their distances in metres: each dash has a constant real size even
   // when the source map vertices are unevenly spaced.
   const metre=[0];for(let k=1;k<dense.length;k++)metre.push(metre[k-1]+Math.hypot(dense[k][0]-dense[k-1][0],dense[k][1]-dense[k-1][1]));
   const len=metre.at(-1),at=d=>{d=Math.max(0,Math.min(len,d));let i=1;while(i<metre.length-1&&metre[i]<d)i++;const a=dense[i-1],b=dense[i],u=(d-metre[i-1])/Math.max(.00001,metre[i]-metre[i-1]);return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];};
   const portion=(from,to)=>{const out=[at(from)];for(let k=1;k<metre.length-1;k++)if(metre[k]>from+.001&&metre[k]<to-.001)out.push(dense[k]);out.push(at(to));return out;};
   const policy=heathfieldRoadMarkingPolicy(arm.name);
   // Never paint through any connecting side-road mouth or the preserved
   // Firwood crossing zigzags; minor streets have no full-length centreline.
   const otherMouths=HEATHFIELD_SCENIC_SIDE_ROADS.filter(a=>a.name!==arm.name&&['Downsview','Beeches Close','Stonegate Way','Windmill Close','Ridgeway Close','Willow Close'].includes(a.name)).map(a=>a.points[0]);
   const clearCentre=(from,to)=>portion(from,to).every(q=>otherMouths.every(b=>Math.hypot(q[0]-b[0],q[1]-b[1])>7));
   if(policy.centre){const stop=policy.signal?15:13;for(let d=stop;d<len-1;){
    const hazard=d<39||otherMouths.some(b=>Math.hypot(at(d)[0]-b[0],at(d)[1]-b[1])<28);
    const dash=hazard?5.4:3.2,gap=hazard?2.7:6.4,end=Math.min(len-.65,d+dash);
    if(end>d+.4&&clearCentre(d,end))strip(-.105,.105,'markings',-.066,portion(d,end));
    d+=dash+gap;
   }}
   if(policy.signal||policy.giveWay){
    // Outbound tangent: positive normal is the LEFT lane for inbound
    // traffic. UK signal stops are solid; minor roads have paired dashes.
    const d=policy.signal?12.2:policy.mouth;
    const cross=(offsetA,offsetB,depth,thick)=>strip(offsetA,offsetB,'markings',-.065,[at(depth-thick/2),at(depth+thick/2)]);
    const near=w/2-.33;
    if(policy.signal)cross(.15,near,d,.38);
    else for(const row of [d,d+.48])for(let off=.14;off<near-.15;off+=1.12)cross(off,Math.min(off+.72,near),row,.22);
    // A few hazard dashes separate opposing cars only on marked
    // signal approaches, rather than painting a narrow residential lane.
    if(policy.signal&&!policy.centre)for(let a=d+.8;a<Math.min(len-1,d+21);a+=7.2)strip(-.10,.10,'markings',-.066,portion(a,Math.min(a+4.7,len-.65)));
   }
   if(arm.name==='Tower Street')for(const side of [-1,1])for(const inset of [.20,.43]){
    const a=side*(w/2-inset),b=a+.067;
    let run=[];for(const q of dense.slice(6)){if(safeWalk(q,side))run.push(q);else{if(run.length>1)strip(Math.min(a,b),Math.max(a,b),'yellow',-.116,run);run=[];}}if(run.length>1)strip(Math.min(a,b),Math.max(a,b),'yellow',-.116,run);
   }

  }
  // Windmill Close's compact turning head shares the existing
  // scenic asphalt batch; no separate draw or alternate race path.
  {const b=strips.road,cx=144.2,cz=-110.8,k=b.p.length/3;b.p.push(cx,elevation(cx,cz)-.133,cz);b.u.push(cx/14,cz/14);
   for(let i=0;i<=24;i++){const a=i/24*TAU,x=cx+Math.cos(a)*7.0,z=cz+Math.sin(a)*3.6;b.p.push(x,elevation(x,z)-.133,z);b.u.push(x/14,z/14);if(i)b.i.push(k,k+i,k+i+1);}
  }
  for(const [kind,s] of Object.entries(strips)){if(s.i.length){if(kind==='markings'||kind==='yellow')s.m.side=THREE.DoubleSide;const m=mesh(lineGeometry(THREE,s.p,s.u,s.i),s.m,0,0,0);m.name=kind==='markings'?'Heathfield side street junction and centre markings':'Heathfield scenery road extension';if(kind==='road')m.userData.heathfieldRoadSurface=true;else if(kind==='markings'||kind==='yellow')m.userData.heathfieldRoadPaint=true;}}
 }
 // Mark the actual A265 race road in measured dashes. Keep the
 // straight-through crossing clear of the rounded racing path, including
 // the reference zig-zags; don't paint through residential or wooded lanes.
 {
  const parts={p:[],u:[],i:[]};
  const length=HEATHFIELD_LENGTH,js=HEATHFIELD_JUNCTIONS;
  const nearest=t=>Math.min(...js.map(j=>cyclicGap(t,j.t)*length));
  const clear=t=>heathfieldMainRoad(t)&&nearest(t)>16&&!((js[0].t-t)*length>8&&(js[0].t-t)*length<35);
  for(let d=0;d<length;){
   const hazard=nearest(d/length)<46,dash=hazard?5.4:3.2,gap=hazard?2.7:6.4,end=Math.min(length,d+dash);
   const n=Math.ceil((end-d)/.65),ts=Array.from({length:n+1},(_,i)=>(d+(end-d)*i/Math.max(n,1))/length);
   if(n>0&&ts.every(clear)){
    const begin=parts.p.length/3;
    for(let i=0;i<ts.length;i++){
     const q=frame(ts[i]);for(const off of [-.105,.105]){const x=q.p.x+q.normal.x*off,z=q.p.z+q.normal.z*off;parts.p.push(x,elevation(x,z)-.066,z);parts.u.push(x/10,z/10);}
     if(i){const k=begin+i*2;parts.i.push(k-2,k-1,k,k-1,k+1,k);}
    }
   }
   d+=dash+gap;
  }
  const m=mat('weathered A265 white centre and hazard lines',0xe5e1d5);m.side=THREE.DoubleSide;
  const o=mesh(lineGeometry(THREE,parts.p,parts.u,parts.i),m,0,0,0);o.name='Heathfield A265 measured centre markings';o.userData.heathfieldRoadPaint=true;
 }
 // Rounded asphalt and footway returns at the public intersections. The
 // actual lap spline, checkpoints and side-road exclusion stay separate.
 {
  const sets=[...HEATHFIELD_JUNCTIONS.filter(j=>j.id==='hks'||j.id==='firwood'||j.id==='estate').map(j=>{
   const rays=j.arms.map(a=>({x:a.points[1][0]-j.point[0],z:a.points[1][1]-j.point[1],w:a.width/2}));
   if(j.id!=='hks')for(const dt of [-.017,.017]){const q=frame(wrap(j.t+dt));rays.push({x:q.p.x-j.point[0],z:q.p.z-j.point[1],w:widthAt(wrap(j.t+dt))/2});}
   return {point:j.point,rays};
  }),{point:HEATHFIELD_SCENIC_SIDE_ROADS[0].points[0],rays:[{x:0,z:-1,w:5.25},{x:.07,z:1,w:5.25},{x:-1,z:.16,w:3.75}]}];
  const parts={road:{p:[],u:[],i:[],material:mat('rounded corner asphalt',0xffffff,heathfieldAsphaltTexture(THREE))},kerb:{p:[],u:[],i:[],material:mat('rounded grey kerb',0xa19e94)},walk:{p:[],u:[],i:[],material:materials.pave}};
  const vertex=(part,x,z,dy)=>{const i=part.p.length/3;part.p.push(x,elevation(x,z)+dy,z);part.u.push(x/11,z/11);return i};
  for(const set of sets){
   const rays=set.rays.map(o=>{const l=Math.hypot(o.x,o.z)||1;return {...o,x:o.x/l,z:o.z/l,a:Math.atan2(o.z,o.x)}}).sort((a,b)=>a.a-b.a);
   for(let i=0;i<rays.length;i++){
    const a=rays[i],b=rays[(i+1)%rays.length],angle=((b.a-a.a+TAU)%TAU);
    if(angle<Math.PI*.23||angle>Math.PI*.77)continue;
    // Intersect the two inner edge rays. A quadratic tangent arc gives
    // a smooth, small kerb radius instead of a square pavement corner.
    const [jx,jz]=set.point,ax=jx-a.z*a.w,az=jz+a.x*a.w,bx=jx+b.z*b.w,bz=jz-b.x*b.w,det=a.x*b.z-a.z*b.x;
    if(Math.abs(det)<.35)continue;const ad=((bx-ax)*b.z-(bz-az)*b.x)/det;
    const px=ax+a.x*ad,pz=az+a.z*ad;if(Math.hypot(px-jx,pz-jz)>20)continue;
    const R=2.35,start=[px+a.x*R,pz+a.z*R],end=[px+b.x*R,pz+b.z*R];
    const arc=[];
    for(let k=0;k<=12;k++){
     const t=k/12,u=1-t,x=u*u*start[0]+2*u*t*px+t*t*end[0],z=u*u*start[1]+2*u*t*pz+t*t*end[1];
     const dx=2*u*(px-start[0])+2*t*(end[0]-px),dz=2*u*(pz-start[1])+2*t*(end[1]-pz),l=Math.hypot(dx,dz)||1;
     let nx=-dz/l,nz=dx/l;if(nx*(x-px)+nz*(z-pz)<0){nx=-nx;nz=-nz;}arc.push({x,z,nx,nz});
    }
    // The game line rounds inside some true road junctions. Do not paste a
    // pavement arc through that already paved racing surface. Reject the
    // entire return rather than leaving a disconnected sliver of sidewalk.
    const safeArc=arc.every(({x,z,nx,nz})=>[0,.14,.64,1.15].every(d=>samples.every(q=>Math.hypot(x+nx*d-q.x,z+nz*d-q.z)>q.w/2-.035)));
    if(!safeArc)continue;
    let last=null,fan=vertex(parts.road,px,pz,-.106);
    for(const {x,z,nx,nz} of arc){
     const q=vertex(parts.road,x,z,-.106),k0=vertex(parts.kerb,x,z,-.027),k1=vertex(parts.kerb,x+nx*.14,z+nz*.14,-.027),w0=vertex(parts.walk,x+nx*.14,z+nz*.14,-.045),w1=vertex(parts.walk,x+nx*1.15,z+nz*1.15,-.045);
     if(last){parts.road.i.push(fan,last.q,q);parts.kerb.i.push(last.k0,last.k1,k0,last.k1,k1,k0);parts.walk.i.push(last.w0,last.w1,w0,last.w1,w1,w0)}
     last={q,k0,k1,w0,w1};
    }
   }
  }
  for(const [name,m] of Object.entries(parts))if(m.i.length){m.material.side=THREE.DoubleSide;const o=mesh(lineGeometry(THREE,m.p,m.u,m.i),m.material,0,0,0);o.name='Heathfield rounded junction '+name;if(name==='road')o.userData.heathfieldRoadSurface=true;}
 }
 // Low timber retaining boards under the dense hedge, following the
 // curving paved edge instead of independent fence panels on the lawn.
 {
  const j=HEATHFIELD_JUNCTIONS.find(j=>j.id==='firwood'),points=[],uv=[],idx=[];let prev=-1;
  const frontClear=(x,z)=>plan.frontages.every(a=>{const dx=a.ex-a.sx,dz=a.ez-a.sz,u=clamp(((x-a.sx)*dx+(z-a.sz)*dz)/(a.length*a.length));return Math.hypot(x-a.sx-u*dx,z-a.sz-u*dz)>a.width*.5+.32});
  for(let d=13;d<=32;d+=.8){
   const t=j.t+d/plan.length,q=frame(t),off=widthAt(t)/2+heathfieldCornerRunoff(t)+.86,x=q.p.x+q.normal.x*off,z=q.p.z+q.normal.z*off;
   const safe=samples.every(v=>Math.hypot(x-v.x,z-v.z)>v.w/2+v.runoff+.20)&&plan.branches.every(b=>{const u=clamp((x-b.x)*b.tx+(z-b.z)*b.tz,0,b.length);return Math.hypot(x-b.x-b.tx*u,z-b.z-b.tz*u)>b.w/2+.20;})&&frontClear(x,z);
   if(!safe){prev=-1;continue;}
   const k=points.length/3,y=elevation(x,z)-.42;points.push(x,y,z,x,y+.82,z);uv.push(d/2.7,0,d/2.7,1);
   if(prev>=0)idx.push(prev,prev+1,k,prev+1,k+1,k);prev=k;
  }
  if(idx.length){const m=mat('weathered Firwood retaining boards',0xc9c1b1,heathfieldWoodTexture(THREE));m.side=THREE.DoubleSide;const o=mesh(lineGeometry(THREE,points,uv,idx),m,0,0,0);o.name='Heathfield Firwood continuous retaining boards';}
 }
 // Original painted road details from the user's A265 junction photos.
 // Zig-zag approach lines, a broken give-way mouth and paired drain covers
 // sit on the real straight-through road, not on the wooded lane.
 {
  const j=HEATHFIELD_JUNCTIONS.find(j=>j.id==='firwood'),[x,z]=j.point;
  const tx=.940,tz=-.341,nx=-tz,nz=tx;
  const paint={p:[],u:[],i:[]},metal={p:[],u:[],i:[]};
  function quad(b,a0,b0,a1,b1,width,dy){const x0=x+tx*a0+nx*b0,z0=z+tz*a0+nz*b0,x1=x+tx*a1+nx*b1,z1=z+tz*a1+nz*b1,l=Math.hypot(x1-x0,z1-z0)||1,sx=-(z1-z0)/l*width/2,sz=(x1-x0)/l*width/2,base=b.p.length/3;for(const [xx,zz] of [[x0+sx,z0+sz],[x0-sx,z0-sz],[x1+sx,z1+sz],[x1-sx,z1-sz]]){b.p.push(xx,elevation(xx,zz)+dy,zz);b.u.push(xx/4,zz/4)}b.i.push(base,base+1,base+2,base+1,base+3,base+2);}
  for(let i=0;i<8;i++){
   const a=9+i*3.1,b=a+3.1;
   quad(paint,a,i%2?.49:-.49,b,i%2?-.49:.49,.13,-.075);for(const side of [-1,1])quad(paint,a,side*(6.85+(i%2?.49:-.49)),b,side*(6.85+(i%2?-.49:.49)),.13,-.075);
  }
  // Paired give-way markings now use the actual minor-road tangent above.
  quad(metal,9.1,4.9,9.95,4.9,.56,-.070);quad(metal,3.9,-4.9,4.65,-4.9,.56,-.070);
  for(const [name,b,m] of [['paint',paint,mat('faded A265 white approach markings',0xbcbcb1)],['drains',metal,mat('weathered drain covers',0x65665f)]]){m.side=THREE.DoubleSide;const o=mesh(lineGeometry(THREE,b.p,b.u,b.i),m,0,0,0);o.name='Heathfield Firwood junction '+name;o.userData.heathfieldRoadPaint=true;}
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
  // Double yellow lines follow the actual apartment-side kerb on Mutton Hall
  // Hill, as shown in the public view, using the same existing paint batch.
  for(const inset of [.27,.51])for(let i=1;i<samples.length;i++){
   const a=samples[i-1],b=samples[i];
   if([a,b].some(q=>q.t>.10||q.x<-45||q.x>61||q.w<14))continue;
   const base=pos.length/3;
   for(const q of [a,b])for(const w of [-.055,.055]){
    const side=q.nz<0?1:-1,off=side*(q.w*.5-inset+w),x=q.x+q.nx*off,z=q.z+q.nz*off;
    pos.push(x,elevation(x,z)-.115,z);uv.push(x/5,z/5)
   }
   idx.push(base,base+1,base+2,base+1,base+3,base+2);
  }
  const m=mat('faded UK yellow curb markings',0xb8a058);m.side=THREE.DoubleSide;const o=mesh(lineGeometry(THREE,pos,uv,idx),m,0,0,0);o.name='Heathfield Burwash yellow kerb and bus markings';o.userData.heathfieldRoadPaint=true;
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
  row(dist>51?'sphere':'leaf','foliage',x,y+sz*.75,z,sz,sz*.9,sz,0,0x7d9a61);
 }
 // Broad, irregular canopy banks at the edge of the local landscape.
 for(let i=0;i<44;i++){const t=i/44*TAU,x=(minX+maxX)/2+Math.cos(t)*(maxX-minX)*.43,z=(minZ+maxZ)/2+Math.sin(t)*(maxZ-minZ)*.45;
  if(samples.some(v=>Math.hypot(x-v.x,z-v.z)<v.w/2+19)||!backdropClear(x,z,12))continue;
  const y=elevation(x,z),sz=6+r()*5;row('sphere','foliage',x,y+sz*.64,z,sz*1.4,sz,sz,0,0x819d67);
 }
 // Tiny corner batches are cheaper to submit alongside neighboring
 // identical geometry/material, keeping the major 145m tiles culled.
 for(const [key,b] of Array.from(batches.entries())){
  if(!batches.has(key)||b.rows.length>12)continue;
  const [,,tx,tz]=key.split('/').map((v,i)=>i<2?v:Number(v));
  const peer=Array.from(batches.entries()).filter(([k,c])=>k!==key&&c.g===b.g&&c.m===b.m&&c.rows.length>12).map(([k,c])=>{const p=k.split('/');return {c,d:Math.abs(+p[2]-tx)+Math.abs(+p[3]-tz)}}).filter(o=>o.d===1).sort((a,b)=>b.c.rows.length-a.c.rows.length)[0];
  if(peer){peer.c.rows.push(...b.rows);batches.delete(key);}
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
 const closures=addHeathfieldClosures(THREE,scene,samples,elevation);
 projectHeathfieldPaint(scene.children);
 const objects=scene.children.slice(childrenBefore),staticTriangles=objects.reduce((n,o)=>{const g=o.geometry;if(!g)return n;return n+(g.index?.count||g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);},0);
 // Ground-darkening stamps are supplied separately so the race can submit
 // a single baked visual batch without duplicating the scenery or collision plan.
 const contactRows=[...plan.houses,...plan.westHomes,...plan.eastHomes].map(h=>[h.x,h.z,h.width+3,h.depth+3,h.yaw||0]);
 for(const t of [...plan.trees,...plan.hillTrees,...plan.westTrees,...plan.eastTrees,...plan.laneTrees,...plan.woodlandApproachTrees]){
  if(Number.isFinite(t.size)&&Number.isFinite(t.x)&&Number.isFinite(t.z))contactRows.push([t.x,t.z,t.size*2.6,t.size*2.5,0]);
 }
 return {contactRows,tick,westHomes:plan.westHomes.length,westLength:plan.westLength,closures:closures.length,houses:plan.houses.length,trees:plan.trees.length,hedges:plan.hedges.length,furniture:plan.furniture.length,fencePanels,draws:objects.length,instances,triangles:staticTriangles,signalHeads:signalLenses.length,parkedCarSlots,junctionLandmarks:plan.landmarks.length,towerBuildings:plan.houses.filter(h=>h.tower).length,firwoodLandmarks:plan.landmarks.filter(h=>['firwood','marshlands'].includes(h.side)).length,driveways:plan.frontages.filter(a=>a.drive).length,footpaths:plan.frontages.filter(a=>!a.drive).length};
}
