// One shared 3D clubhouse for gameplay and team selection.
import {BOARD} from './shuffleboard-engine.js?v=9';
import {createVehicleVisual} from './vehicle-roster.js?v=43';
export function buildShuffleArena(THREE,scene,renderer,{onTextureReady=()=>{}}={}){
 scene.background=new THREE.Color(0x332b25);scene.fog=new THREE.Fog(0x332b25,78,135);
 scene.add(new THREE.HemisphereLight(0xffe4b9,0x4c3527,2.0));const light=new THREE.DirectionalLight(0xfff1d6,2.3);light.position.set(-11,20,-3);scene.add(light);
 const materials=new Map(),mat=(col,metal=0,rough=.75)=>{const key=col+':'+metal+':'+rough;if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color:col,metalness:metal,roughness:rough}));return materials.get(key)};
 const box=(w,h,l,x,y,z,col)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,l),mat(col));o.position.set(x,y,z);scene.add(o);return o};
 box(70,.3,105,0,-.47,10,0x4d4840);
 // Polished hardwood clubhouse floor. A single baked texture provides
 // staggered planks, fine grain and soft overhead highlights; no reflection pass.
 const floorArt=document.createElement('canvas');floorArt.width=1024;floorArt.height=2048;
 const fc=floorArt.getContext('2d');fc.fillStyle='#8b5932';fc.fillRect(0,0,1024,2048);
 let floorSeed=719;const fr=()=>{floorSeed=(Math.imul(floorSeed,1664525)+1013904223)>>>0;return floorSeed/4294967296};
 const floorPalette=['#9b693d','#ac7849','#946038','#b4804e','#a16d40','#885832','#b47c4c'];
 for(let row=0;row<40;row++){
  const x=row*25.6;let y=-fr()*180;
  while(y<2048){const len=95+fr()*120;fc.fillStyle=floorPalette[Math.floor(fr()*floorPalette.length)];fc.fillRect(x,y,25.6,len);
   fc.fillStyle='#442c1a55';fc.fillRect(x,y,1.3,len);fc.fillRect(x,y,25.6,1.5);
   fc.fillStyle='#e6b77a33';fc.fillRect(x+1.7,y+1.8,1.2,len-2);
   for(let k=0;k<9;k++){const gx=x+2+fr()*21,gy=y+fr()*len,gl=9+fr()*55;fc.strokeStyle=fr()<.5?'#5e381829':'#e6b77929';fc.lineWidth=.5+fr()*.6;fc.beginPath();fc.moveTo(gx,gy);fc.bezierCurveTo(gx+fr()*2-1,gy+gl*.3,gx+fr()*2-1,gy+gl*.7,gx,Math.min(y+len,gy+gl));fc.stroke()}
   y+=len;
  }
 }
 for(const x of [180,355,669,844])for(let y=120;y<2048;y+=320){
  fc.save();fc.translate(x,y);fc.scale(1,2.7);const gloss=fc.createRadialGradient(0,0,1,0,0,58);gloss.addColorStop(0,'#fff3d37a');gloss.addColorStop(.3,'#ffe9bc43');gloss.addColorStop(1,'#ffeac100');fc.fillStyle=gloss;fc.fillRect(-58,-58,116,116);fc.restore();
 }
 const floorMap=new THREE.CanvasTexture(floorArt);floorMap.colorSpace=THREE.SRGBColorSpace;floorMap.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
 const hardwood=new THREE.Mesh(new THREE.PlaneGeometry(28,91),new THREE.MeshStandardMaterial({map:floorMap,roughness:.31,metalness:.02}));hardwood.rotation.x=-Math.PI/2;hardwood.position.set(0,-.25,8);scene.add(hardwood);
 // Warm indoor racing-club venue: enclosed timber walls, cream dado,
 // dark steel ribs, warm ceiling strips and red/cream track banners.
 box(28,8,.35,0,3.5,49,0x63442e);box(28,1.6,.39,0,.7,48.7,0xd0b591);
 for(const side of [-1,1]){
  box(.28,.35,84,side*10.7,8.15,9,0x313435);box(.32,8,84,side*13,3.5,9,0x63442e);box(.38,1.55,84,side*12.76,.7,9,0xd0b591);
  for(const z of [-20,-10,2,14,26,38,48]){box(.34,8.7,.24,side*12.55,4,z,0x2b3335);box(.2,1.2,.2,side*11.7,6.6,z,0x292a26);const lamp=box(.7,.12,1.8,side*11.1,6.0,z,0xf0ca79);lamp.material=new THREE.MeshBasicMaterial({color:0xffe4a4});box(.95,.12,2,side*11.1,6.18,z,0x2c2b28)}
  for(const z of [5,23,40]){box(.10,2.3,4.5,side*12.5,4.35,z,0x9d2530);box(.12,.12,4.5,side*12.42,4.35,z,0xe7d5b3)}
 }
 const grain=document.createElement('canvas');grain.width=256;grain.height=256;const gc=grain.getContext('2d');gc.fillStyle='#735033';gc.fillRect(0,0,256,256);for(let i=0;i<8;i++){gc.fillStyle=i%2?'#5d3d26':'#6c482d';gc.fillRect(i*32,0,31,256);gc.fillStyle='#332419';gc.fillRect(i*32,0,1,256);for(let j=0;j<7;j++){gc.strokeStyle='#a4774432';gc.beginPath();gc.moveTo(i*32+4+j*3,0);gc.lineTo(i*32+3+j*3,256);gc.stroke()}}
 const timber=new THREE.CanvasTexture(grain);timber.colorSpace=THREE.SRGBColorSpace;timber.wrapS=timber.wrapT=THREE.RepeatWrapping;timber.repeat.set(5,1);for(const o of scene.children)if(o.material?.color?.getHex()===0x63442e){o.material=new THREE.MeshStandardMaterial({map:timber,roughness:.9})}
 const logoCanvas=document.createElement('canvas');logoCanvas.width=logoCanvas.height=256;const logoCtx=logoCanvas.getContext('2d'),wallLogo=new THREE.CanvasTexture(logoCanvas);wallLogo.colorSpace=THREE.SRGBColorSpace;const branded=new Image();branded.onload=()=>{logoCtx.save();logoCtx.beginPath();logoCtx.arc(128,128,126,0,Math.PI*2);logoCtx.clip();logoCtx.drawImage(branded,0,0,256,256);logoCtx.restore();wallLogo.needsUpdate=true;onTextureReady()};branded.src='menu-assets/hancock-logo.webp';
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(5.2,5.2),new THREE.MeshBasicMaterial({map:wallLogo,transparent:true}));sign.position.set(0,4.3,48.42);sign.rotation.y=Math.PI;scene.add(sign);
 const banner=document.createElement('canvas');banner.width=512;banner.height=128;const bc=banner.getContext('2d');bc.fillStyle='#982631';bc.fillRect(0,0,512,128);bc.fillStyle='#efe2c3';bc.fillRect(0,0,512,8);bc.fillRect(0,120,512,8);bc.font='italic 800 42px Arial';bc.textAlign='center';bc.fillText('HANCOCK RACING CO.',256,78);
 const bannerMap=new THREE.CanvasTexture(banner);bannerMap.colorSpace=THREE.SRGBColorSpace;
 for(const side of [-1,1]){const b=new THREE.Mesh(new THREE.PlaneGeometry(7,1.75),new THREE.MeshBasicMaterial({map:bannerMap}));b.rotation.y=-side*Math.PI/2;b.position.set(side*12.31,4.3,15);scene.add(b)}
 // Parked garage silhouettes rendered from the existing real roster, not boxes.
 for(const [id,x,z,yaw,color] of [['sport',-9.6,41,-.18,'#344a59'],['mini',9.6,39,.16,'#b52432']]){const o=createVehicleVisual(THREE,id,color,{});if(o){o.position.set(x,-.22,z);o.rotation.y=yaw;scene.add(o)}}

 const laneLength=BOARD.length-BOARD.launchMin,playLength=BOARD.length-BOARD.start,laneMid=(BOARD.length+BOARD.launchMin)/2,playMid=(BOARD.length+BOARD.start)/2;
 box(7.4,.6,laneLength+1,0,-.05,laneMid,0xb68b55);box(6,.12,playLength,0,.27,playMid,0xe4c68e);box(6,.12,BOARD.start-BOARD.launchMin,0,.27,(BOARD.start+BOARD.launchMin)/2,0xd9b980);
 for(let z=BOARD.launchMin+1;z<BOARD.start;z+=.65)box(.036,.009,.27,0,.338,z,0xe5cfab);
 // One baked maple surface: fine grain, subtle plank seams, bold scoring lines,
 // and Hancock's central printed mark. No extra frame-by-frame geometry.
 const wood=document.createElement('canvas');wood.width=384;wood.height=2048;const ctx=wood.getContext('2d');ctx.fillStyle='#e7ca92';ctx.fillRect(0,0,384,2048);
 let rng=325;const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 for(let n=0;n<12;n++){ctx.fillStyle=n%2?'#f1d6a22c':'#ad81431b';ctx.fillRect(n*32,0,32,2048);ctx.fillStyle='#b18a573c';ctx.fillRect(n*32,0,1,2048)}
 for(let i=0;i<620;i++){const x=random()*384,y=random()*2048,len=12+random()*190;ctx.strokeStyle=random()>.4?'#a97d3320':'#fff8d22d';ctx.lineWidth=.5+random();ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+random()*2-1,y+len*.3,x+random()*2-1,y+len*.7,x,y+len);ctx.stroke()}
 // Baked reflected overhead strips: broad soft bright cores taper into
 // the maple grain, mimicking polished varnish without reflection renders.
 for(let n=0;n<6;n++){
  const y=120+n*310;
  for(const x of [84,300]){ctx.save();ctx.translate(x,y);ctx.scale(1,3.7);const shine=ctx.createRadialGradient(0,0,1,0,0,40);shine.addColorStop(0,'rgba(255,250,224,.68)');shine.addColorStop(.18,'rgba(255,248,215,.53)');shine.addColorStop(.52,'rgba(255,238,187,.22)');shine.addColorStop(1,'rgba(255,245,214,0)');ctx.fillStyle=shine;ctx.fillRect(-40,-40,80,80);ctx.restore()}
 }
 const satin=ctx.createLinearGradient(0,0,384,0);satin.addColorStop(0,'#fff5d400');satin.addColorStop(.18,'#fff9e43b');satin.addColorStop(.33,'#fff5d400');satin.addColorStop(.75,'#fff8dc30');satin.addColorStop(1,'#fff5d400');ctx.fillStyle=satin;ctx.fillRect(0,0,384,2048);
 const mark=new THREE.CanvasTexture(wood);mark.colorSpace=THREE.SRGBColorSpace;mark.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());const boardSurface=new THREE.Mesh(new THREE.PlaneGeometry(6,playLength),new THREE.MeshStandardMaterial({map:mark,roughness:.29,metalness:.04}));boardSurface.rotation.x=-Math.PI/2;boardSurface.position.set(0,.337,playMid);scene.add(boardSurface);
 const logo=new Image();logo.onload=()=>{ctx.save();ctx.globalAlpha=.85;ctx.beginPath();ctx.ellipse(192,940,72.5,58,0,0,Math.PI*2);ctx.clip();ctx.drawImage(logo,119.5,882,145,116);ctx.restore();mark.needsUpdate=true;onTextureReady()};logo.src='menu-assets/hancock-logo.webp';
 // Outer gullies catch invalid shots. The board itself has no colliding rails.
 for(const x of [-3.32,3.32]){box(.56,.055,laneLength,x,.19,laneMid,0x151817);box(.15,.18,laneLength+1,x*1.12,.25,laneMid,0xe3c38c)}
 box(7.3,.10,.8,0,.19,40.4,0x171a19);box(7.4,.18,.14,0,.25,40.86,0xe3c38c);
 for(const z of [BOARD.one,BOARD.two,BOARD.three])box(6,.007,z===BOARD.one?.13:.075,0,.345,z,0x343028);
 // Gold scoring overlays and painted edge identifiers.
 for(const [z,n] of [[(BOARD.one+BOARD.two)/2,1],[(BOARD.two+BOARD.three)/2,2],[(BOARD.three+BOARD.length)/2,3]]){
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#442b25';x.textAlign='center';x.textBaseline='middle';x.font='italic bold 94px Arial';x.fillText(String(n),64,64);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;for(const side of [-1,1]){const n=new THREE.Mesh(new THREE.PlaneGeometry(.85,.85),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));n.rotation.x=-Math.PI/2;n.position.set(side*2.35,.365,z);scene.add(n)}
 }
 const tableLegs=[-16,-8,0,10,20,30,40];for(const z of tableLegs)for(const x of [-3,3])box(.32,.6,.4,x,-.3,z,0x3c2920);
 // Arena barriers and flags are static and inexpensive; freestanding lamps removed.
 for(const side of [-1,1]){
  box(.16,.75,laneLength+2,side*8,.15,laneMid,0x342f25);
  for(const z of [3,24,41]){box(.12,1.9,.12,side*5.4,.75,z,0x43473e);box(.06,.8,1.8,side*5.4,1.5,z,side<0?0x9e2431:0x205ea1)}
 }
}
