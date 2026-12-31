// Original Sunset Raceway backdrop for the Cup podium. Reuses the actual
// exported Sunset track panorama (part 1, 17002.png, carved Puffin Cliff)
// and infield cutout (part 2, 17031.png) as compact alpha-preserving WebPs.
// No extra camera animation, network simulation, or full-track 45 MB loading.
export const PODIUM_SUNSET_ART=Object.freeze({
 cliff:'menu-assets/podium-puffin-cliff.webp',
 infield:'menu-assets/podium-sunset-infield.webp',
 surrounding:'menu-assets/podium-sunset-panorama.webp'
});
export function createPodiumSunset(T,scene,manager){
 scene.background=new T.Color('#f7ae76');scene.fog=new T.Fog('#d5a48e',100,200);
 const mat=(color)=>new T.MeshStandardMaterial({color,roughness:1,flatShading:true});
 function add(g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o}
 const grass=mat(0x538642),road=mat(0x343d45),shoulder=mat(0xf1db9c),white=mat(0xfff2d5),red=mat(0xe86753),dark=mat(0x30343b),rock=mat(0xb87548),wood=mat(0x8b6241);
 const sky=new T.Mesh(new T.SphereGeometry(200,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying vec3 vSky; void main(){vSky=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying vec3 vSky;void main(){float h=normalize(vSky).y;vec3 horizon=vec3(1.0,.67,.43);vec3 pink=vec3(.84,.49,.59);vec3 upper=vec3(.43,.48,.72);vec3 c=mix(horizon,pink,smoothstep(-.08,.33,h));c=mix(c,upper,smoothstep(.28,.95,h));float glow=pow(max(dot(normalize(vSky),normalize(vec3(-.74,.20,-.56))),0.0),18.0);c+=vec3(1.0,.55,.20)*glow*.38;gl_FragColor=vec4(c,1.0);}'
 }));sky.frustumCulled=false;sky.renderOrder=-1000;scene.add(sky);
 const sun=add(new T.SphereGeometry(7,24,12),new T.MeshBasicMaterial({color:0xffe6a1,toneMapped:false,fog:false}),-49,23,-90);
 function plane(w,h,material,x,y,z){const o=add(new T.PlaneGeometry(w,h),material,x,y,z);o.rotation.x=-Math.PI/2;return o}
 // Same 28-world-unit raceway width and palette as the actual circuit. The
 // ceremony sits across the finish straight; the checkered stripe is visible
 // under and in front of the centre stage, with red/cream kerbs both sides.
 plane(350,350,grass,0,-.06,-45);
 plane(150,33,shoulder,0,-.025,0);
 plane(150,28,road,0,0,0);
 const dummy=new T.Object3D();
 function instances(geo,material,data){const mesh=new T.InstancedMesh(geo,material,data.length);data.forEach((v,i)=>{dummy.position.set(...v.p);dummy.rotation.set(...(v.r||[0,0,0]));dummy.scale.set(...(v.s||[1,1,1]));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)});mesh.instanceMatrix.needsUpdate=true;scene.add(mesh);return mesh}
 const r=[],w=[];
 for(const side of [-1,1])for(let i=-37;i<38;i++){const item={p:[i*2,.045,side*14.35]};(i%2?r:w).push(item)}
 instances(new T.BoxGeometry(2,.09,.75),red,r);instances(new T.BoxGeometry(2,.09,.75),white,w);
 const blackChecks=[],whiteChecks=[];
 for(let i=0;i<28;i++)for(let j=0;j<2;j++){const item={p:[j-.5,.012,i-13.5]};((i+j)%2?blackChecks:whiteChecks).push(item)}
 instances(new T.BoxGeometry(1,.018,1),white,whiteChecks);instances(new T.BoxGeometry(1,.018,1),dark,blackChecks);
 // Marshal fence and rock clusters beyond the kerb, all static instancing.
 const posts=[],rails=[],rocks=[];
 for(let i=-16;i<=16;i++){posts.push({p:[i*3.5,.78,-18.4]});if(i<16)for(const y of [.46,1.2])rails.push({p:[i*3.5+1.75,y,-18.4]});if(i%2===0)rocks.push({p:[i*3.7,.55,-21.4-Math.abs(Math.sin(i*22))*3],r:[.1,i*.8,.2],s:[1.3+Math.abs(Math.sin(i))*.9,.7,1]})}
 instances(new T.BoxGeometry(.22,1.56,.22),wood,posts);instances(new T.BoxGeometry(3.52,.16,.18),wood,rails);instances(new T.DodecahedronGeometry(1,0),rock,rocks);
 const loader=new T.TextureLoader(manager),textures=new Map();
 function cutout(src,w,h,x,y,z){let tex=textures.get(src);if(!tex){tex=loader.load(src);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;textures.set(src,tex)}const material=new T.MeshBasicMaterial({map:tex,alphaTest:.02,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false,toneMapped:false});const obj=add(new T.PlaneGeometry(w,h),material,x,y+h/2,z);obj.renderOrder=z===-85?2:z<-50?1:z===-36?4:3;return obj}
 // The carved puffin is right of centre in the existing 3:1 panorama;
 // translation centres the familiar cliff behind the winners, not a new
 // invented monument. Separate midground has genuine cactus/rock artwork.
 cutout(PODIUM_SUNSET_ART.surrounding,116,38.67,-126,-9,-88);
 cutout(PODIUM_SUNSET_ART.surrounding,116,38.67,72,-9,-88);
 cutout(PODIUM_SUNSET_ART.cliff,105,35,-26,-9,-85);
 cutout(PODIUM_SUNSET_ART.infield,70,23.33,-62,-3.7,-37);
 cutout(PODIUM_SUNSET_ART.infield,70,23.33,62,-3.7,-37);
 cutout(PODIUM_SUNSET_ART.infield,70,23.33,0,-3.7,-36);
 return scene;
}
export const GOLD_CONFETTI_TONES=Object.freeze([0xffd85b,0xfff0a4,0xe8ae26,0xffca34,0xf9e17d,0xcd8d16]);
export function groundConfettiLayout(slots){
 const pieces=[],n=slots.length,rand=(i,k)=>{const v=Math.sin(i*91.23+k*21.73)*43758.5453;return v-Math.floor(v)};
 for(let i=0;i<180;i++){const x=(rand(i,1)-.5)*(n*5.1+8),z=(rand(i,2)-.5)*16;if(slots.some(p=>Math.hypot(x-p.x,z)<2.65))continue;pieces.push({x,y:.035,z,angle:rand(i,3)*Math.PI*2})}
 for(let j=0;j<n;j++)for(let i=0;i<22;i++){const p=slots[j],angle=rand(i+j*29,5)*Math.PI*2,r=2.03+rand(i+j*29,6)*.28;pieces.push({x:p.x+Math.cos(angle)*r,y:p.height+.284,z:Math.sin(angle)*r,angle:rand(i+j*29,7)*Math.PI*2})}
 return pieces;
}
export function addPodiumGroundConfetti(T,scene,slots){
 const pieces=groundConfettiLayout(slots),mesh=new T.InstancedMesh(new T.PlaneGeometry(.12,.22),new T.MeshBasicMaterial({side:T.DoubleSide}),pieces.length),dummy=new T.Object3D();
 pieces.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(-Math.PI/2,0,p.angle);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new T.Color(GOLD_CONFETTI_TONES[i%GOLD_CONFETTI_TONES.length]))});
 mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;scene.add(mesh);return mesh;
}
