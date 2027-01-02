// A static Event Cup awards venue, using the actual Car Bowling Colour Pop
// art and recognisable four lanes, but no bowling simulation or renderer.
// The existing podium remains at the origin. Lanes begin behind the apron
// and recede towards -z, so the usual podium camera still looks straight at
// all winners; the near floor, gold confetti and labels remain unobstructed.
import {RETRO_MURAL_HEIGHT,RETRO_MURAL_Y,RETRO_TV_Y,RETRO_CEILING_Y,RETRO_ART_WIDTH,RETRO_ART_HEIGHT,paintRetroMural,paintRetroFascia} from './bowling-retro-art.js?v=2';
import {MONITOR_WIDTH,MONITOR_HEIGHT,bowlingMonitorModel,paintBowlingScoreboard} from './bowling-monitor.js?v=3';

export const EVENT_PODIUM_LANE_X=Object.freeze([-14.7,-4.9,4.9,14.7]);
export const EVENT_PODIUM_HALL=Object.freeze({width:42.2,laneStart:-8.4,pinHead:-34,pinHouseFront:-31.55,laneEnd:-39.5});
const H=EVENT_PODIUM_HALL;

export function createEventCupPodiumArena(T,scene,manager){
 scene.background=new T.Color(0x342a3c);scene.fog=new T.Fog(0x53434a,94,165);
 // Rebalance the existing ceremony lights to the exact warm indoor colours.
 // They are not duplicated: the caller's camera and render loop are unchanged.
 const hemi=scene.children.find(o=>o.isHemisphereLight);
 if(hemi){hemi.color.setHex(0xffeed6);hemi.groundColor.setHex(0x9696ae);hemi.intensity=1.60}
 const [key,rim]=scene.children.filter(o=>o.isDirectionalLight);
 if(key){key.color.setHex(0xffefd8);key.intensity=1.88;key.position.set(-8,16,8)}
 if(rim){rim.color.setHex(0xd1e7f8);rim.intensity=.65;rim.position.set(10,8,-35)}
 const venue=new T.Group();venue.name='Event Cup · Car Bowling venue';scene.add(venue);
 const mat=(color,roughness=.72)=>new T.MeshStandardMaterial({color,roughness,metalness:roughness<.35?.12:0});
 const basic=(color)=>new T.MeshBasicMaterial({color});
 function mesh(g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);venue.add(o);return o}
 function floor(w,d,m,x=0,y=0,z=0){const o=mesh(new T.PlaneGeometry(w,d),m,x,y,z);o.rotation.x=-Math.PI/2;return o}
 const batches=new Map();
 function box(w,h,d,x,y,z,color,emissive=false,rough=.72){
  const k=[color,emissive,rough].join(':');if(!batches.has(k))batches.set(k,{color,emissive,rough,items:[]});
  batches.get(k).items.push({w,h,d,x,y,z});
 }
 const dummy=new T.Object3D();
 function instanced(g,m,items,name){const o=new T.InstancedMesh(g,m,items.length);o.name=name;
  items.forEach((v,i)=>{dummy.position.set(v.x,v.y,v.z);dummy.rotation.set(0,0,0);dummy.scale.set(v.w??1,v.h??1,v.d??1);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix)});
  o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();venue.add(o);return o;
 }
 const cvs=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const tex=canvas=>{const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;return t};
 function picture(canvas,w,h,x,y,z){const t=tex(canvas),m=new T.MeshBasicMaterial({map:t,toneMapped:false});mesh(new T.PlaneGeometry(w,h),m,x,y,z);return t}
 // Same warm wood, teal panelling, brass/checker trim and burgundy columns
 // as the live Car Bowling hall. The front is left open for the ceremony.
 const hallWidth=H.width,wallLength=50,wallZ=-16;
 box(hallWidth+.9,.26,126,0,-.94,25,0xcac6ba);
 box(hallWidth+.4,11.2,.34,0,5.4,H.laneEnd-1.0,0x56364d);
 for(const side of [-1,1]){
  const x=side*hallWidth/2;
  box(.32,11.2,wallLength,x,5.4,wallZ,0x9d6350);
  box(.4,1.9,wallLength,x-side*.12,.70,wallZ,0x285b65);
  box(.42,.18,wallLength,x-side*.12,1.8,wallZ,0x773b68);
  box(.44,.1,wallLength,x-side*.15,2.02,wallZ,0xd2a46e,false,.42);
  box(.37,1.18,wallLength,x-side*.13,.31,wallZ,0x493a32,false,.47);
  for(let z=-39.5;z<=8;z+=2.5){
   box(.03,1.05,.055,x-side*.34,.32,z,0x9d7b55);
   box(.10,3.55,1.75,x-side*.21,4.18,z,0x77474e);
   box(.11,3.4,1.58,x-side*.27,4.18,z,0x985f59);
  }
  for(const z of [-38,-30,-20,-10,0,8]){
   box(.7,11.2,.65,x-side*.35,5.4,z,0x754355);box(.76,.32,.72,x-side*.35,10.66,z,0x412e46);
  }
  for(const z of [-35,-25,-15,-5,5]){
   box(.22,.68,.42,x-side*.45,4.9,z,0x9d7146,false,.28);
   box(.08,.47,.33,x-side*.60,4.9,z,0xffce83,true);
   box(.15,.055,.43,x-side*.61,4.9,z,0x69472f,false,.32);
  }
 }
 const check=cvs(256,32),ch=check.getContext('2d');
 for(let row=0;row<2;row++)for(let col=0;col<16;col++){ch.fillStyle=(row+col)%2?'#25222f':'#f6dfab';ch.fillRect(col*16,row*16,16,16)}
 const checkTex=tex(check);checkTex.wrapS=T.RepeatWrapping;checkTex.repeat.set(18,1);
 const checkMat=new T.MeshBasicMaterial({map:checkTex,toneMapped:false});
 for(const side of [-1,1]){const strip=mesh(new T.PlaneGeometry(wallLength,.32),checkMat,side*(hallWidth/2-.38),2.03,wallZ);strip.rotation.y=-side*Math.PI/2}
 // Wood apron beneath the podium is exactly y=0, matching the shared
 // confetti height. Texture is baked, one lightweight repeated canvas.
 const wood=cvs(256,1024),wg=wood.getContext('2d');wg.fillStyle='#be9157';wg.fillRect(0,0,256,1024);
 let seed=325;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let n=0;n<16;n++){
  wg.fillStyle=n%3?'#f5deb225':'#9b6d3923';wg.fillRect(n*16,0,16,1024);
  wg.fillStyle='#a57d4b55';wg.fillRect(n*16,0,1,1024);
  for(let j=0;j<4;j++){wg.fillStyle='#9c733d38';wg.fillRect(n*16,random()*1024,16,1)}
 }
 for(let i=0;i<520;i++){const x=random()*256,y=random()*1024,len=10+random()*96;wg.strokeStyle=random()>.4?'#ad8a4722':'#fff8d332';wg.lineWidth=.5+random();wg.beginPath();wg.moveTo(x,y);wg.bezierCurveTo(x+random()*2-1,y+len*.3,x+random()*2-1,y+len*.7,x,y+len);wg.stroke()}
 for(const y of [108,370,632,894]){wg.save();wg.translate(128,y);wg.scale(1,.65);const shine=wg.createRadialGradient(0,0,5,0,0,117);shine.addColorStop(0,'#fff9e85a');shine.addColorStop(.45,'#fff7e338');shine.addColorStop(1,'#fff6df00');wg.fillStyle=shine;wg.fillRect(-117,-117,234,234);wg.restore()}
 const laneTex=tex(wood),apronTex=laneTex.clone();apronTex.wrapS=apronTex.wrapT=T.RepeatWrapping;apronTex.repeat.set(7,3);apronTex.needsUpdate=true;
 const laneMaterial=new T.MeshStandardMaterial({map:laneTex,roughness:.34,metalness:.07});
 const apronMaterial=new T.MeshStandardMaterial({map:apronTex,roughness:.43,metalness:.025});
 floor(hallWidth,86.6,apronMaterial,0,0,34.9).name='Opening maple ceremony apron'; // z:-8.4 to +78.2
 const laneDepth=H.laneStart-H.laneEnd,laneMid=(H.laneEnd+H.laneStart)/2;
 const gutterVertices=[],gutterIndices=[],sections=12,gw=1.7;
 for(let i=0;i<=sections;i++){const x=(i/sections-.5)*gw,y=-.60+.55*Math.pow(Math.abs(x)/(gw/2),2);gutterVertices.push(x,y,-laneDepth/2,x,y,laneDepth/2);if(i<sections){const a=i*2;gutterIndices.push(a,a+1,a+2,a+1,a+3,a+2)}}
 const gutterGeo=new T.BufferGeometry();gutterGeo.setAttribute('position',new T.Float32BufferAttribute(gutterVertices,3));gutterGeo.setIndex(gutterIndices);gutterGeo.computeVertexNormals();
 const gutters=[],pins=[],rings=[],arrows=[];
 for(const [i,x] of EVENT_PODIUM_LANE_X.entries()){
  box(6,.28,laneDepth,x,-.14,laneMid,0xd8bd89);floor(6,laneDepth,laneMaterial,x,.008,laneMid).name='Bowling lane '+(i+1);
  for(const side of [-1,1]){
   gutters.push({x:x+side*3.85,y:0,z:laneMid});
   box(.13,.15,laneDepth,x+side*4.76,.04,laneMid,0xd3dce0,false,.30);
   box(.045,.06,laneDepth,x+side*3.0,.01,laneMid,0x8699a4,false,.25);
   box(.16,.8,laneDepth,x+side*4.82,-.4,laneMid,0x8ea1a8);
   box(.42,2.8,.65,x+side*4.68,1.32,H.pinHouseFront,0x637d89);
   box(.38,4.75,Math.abs(H.pinHouseFront-H.laneEnd),x+side*4.69,2.25,(H.pinHouseFront+H.laneEnd)/2,0x243441);
  }
  box(6,.02,.075,x,.018,H.laneStart-.035,0x5e5747);
  box(9.8,7.95,.46,x,6.69,H.pinHouseFront,0x4c294f);
  box(9.8,.14,.55,x,2.77,H.pinHouseFront+.04,0x455963,false,.30);
  box(9.4,.11,.16,x,2.63,H.pinHouseFront-.21,0xfff7d9,true);
  box(9.35,4.6,.28,x,2.40,H.laneEnd-.25,0x17252e);
  for(let j=-3;j<=3;j++)arrows.push({x:x+j*.58,y:.023,z:H.laneStart-5.7-Math.abs(j)*.3});
  // The pin rack uses two static batches even with all forty pins visible.
  for(let row=0;row<4;row++)for(let col=0;col<=row;col++){
   const px=x+(col-row/2)*.95,pz=H.pinHead-row*.82;
   pins.push({x:px,y:.015,z:pz});rings.push({x:px,y:1.22,z:pz},{x:px,y:1.39,z:pz});
  }
 }
 instanced(gutterGeo,new T.MeshStandardMaterial({color:0x354959,metalness:.18,roughness:.38,side:T.DoubleSide}),gutters,'Recessed bowling gutters');
 const marker=new T.Shape();marker.moveTo(-.075,-.18);marker.lineTo(.075,-.18);marker.lineTo(0,.16);marker.closePath();
 const markerGeo=new T.ShapeGeometry(marker);markerGeo.rotateX(-Math.PI/2);
 instanced(markerGeo,new T.MeshBasicMaterial({color:0x67543e,side:T.DoubleSide}),arrows,'Lane aim markers');
 const pinShape=[[0,0],[.20,0],[.22,.09],[.30,.38],[.32,.62],[.25,.87],[.14,1.08],[.13,1.30],[.20,1.47],[.18,1.63],[.08,1.72],[0,1.74]].map(v=>new T.Vector2(...v));
 instanced(new T.LatheGeometry(pinShape,12),mat(0xfbf6e9,.30),pins,'Forty bowling pins');
 instanced(new T.CylinderGeometry(.148,.148,.075,10),mat(0xba2334,.42),rings,'Red pin neck rings');
 // The original, exact game artwork is drawn in the same proportions. The
 // stage camera points along -z so these screens face +z (no mirroring).
 const mural=cvs(RETRO_ART_WIDTH,RETRO_ART_HEIGHT),mg=mural.getContext('2d');
 paintRetroMural(mg,null);
 const muralTex=picture(mural,39.2,RETRO_MURAL_HEIGHT,0,RETRO_MURAL_Y,H.pinHouseFront+.25);
 const fascia=cvs(2048,48);paintRetroFascia(fascia.getContext('2d'),fascia.width,fascia.height);
 picture(fascia,39.2,.65,0,2.99,H.pinHouseFront+.30);
 // LoadingManager receives a tracked real asset as normal. If the badge
 // cannot load, keep the branded text fallback rather than leaving no venue.
 const badgeLoader=new T.ImageLoader(manager);
 badgeLoader.load('menu-assets/hancock-logo.webp',img=>{paintRetroMural(mg,img);muralTex.needsUpdate=true});
 for(const [i,x] of EVENT_PODIUM_LANE_X.entries()){
  const screen=cvs(MONITOR_WIDTH,MONITOR_HEIGHT);
  paintBowlingScoreboard(screen.getContext('2d'),bowlingMonitorModel({name:'EVENT CUP',lane:i+1}));
  box(5.40,3.06,.18,x,RETRO_TV_Y,H.pinHouseFront+.25,0x20242d,false,.28);
  box(.20,.60,.22,x,RETRO_TV_Y+1.75,H.pinHouseFront+.30,0x25232b);
  picture(screen,5.12,2.88,x,RETRO_TV_Y,H.pinHouseFront+.36);
 }
 // Ceiling fixtures are entirely behind the ceremony camera's foreground;
 // single-sided roof is also invisible from above in portrait mode.
 const ceiling=cvs(256,256),cg=ceiling.getContext('2d');cg.fillStyle='#38313a';cg.fillRect(0,0,256,256);cg.strokeStyle='#59454b';cg.lineWidth=3;
 for(let i=0;i<=256;i+=64){cg.beginPath();cg.moveTo(i,0);cg.lineTo(i,256);cg.moveTo(0,i);cg.lineTo(256,i);cg.stroke()}
 const ct=tex(ceiling);ct.wrapS=ct.wrapT=T.RepeatWrapping;ct.repeat.set(4,4);
 const roof=mesh(new T.PlaneGeometry(42,33.6),new T.MeshBasicMaterial({map:ct,side:T.FrontSide}),0,RETRO_CEILING_Y,-23.8);roof.rotation.x=Math.PI/2;
 for(const z of [-37,-29,-21,-13,-7.3]){
  box(42,.25,.32,0,10.66,z,0x573950);box(42,.065,.18,0,10.50,z,0x3b3341);
  for(const x of EVENT_PODIUM_LANE_X){
   box(3.4,.12,.55,x,10.37,z,0x69586b);box(3.2,.04,.43,x,10.29,z,0xffebc3,true);
   box(3.35,.05,.10,x,10.27,z-.27,0x433d45);box(3.35,.05,.10,x,10.27,z+.27,0x433d45);
  }
 }
 for(const b of batches.values())instanced(new T.BoxGeometry(1,1,1),b.emissive?basic(b.color):mat(b.color,b.rough),b.items,'Batched alley architecture');
 return scene;
}
