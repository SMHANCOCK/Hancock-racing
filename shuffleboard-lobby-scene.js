import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import {buildShuffleArena} from './shuffleboard-arena.js?v=1';
// Render the actual court only when needed. No per-frame loop or extra
// network traffic; release the preview context as soon as the lobby closes.
export function createShuffleLobbyCourt(canvas){
 let disposed=false,frame=0,renderer,scene,camera,observer,lifeObserver;
 function schedule(){
  if(disposed||frame)return;
  frame=requestAnimationFrame(()=>{frame=0;if(disposed||!canvas.isConnected){dispose();return}
   const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
   renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.render(scene,camera);
  });
 }
 function dispose(){
  if(disposed)return;disposed=true;if(frame)cancelAnimationFrame(frame);observer?.disconnect();lifeObserver?.disconnect();
  const geometries=new Set(),materials=new Set(),textures=new Set();
  scene?.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])if(m){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v)}});
  for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();renderer?.dispose();renderer?.forceContextLoss();
 }
 try{
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(1,devicePixelRatio||1));renderer.outputColorSpace=THREE.SRGBColorSpace;
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(49,1,.1,160);
  // A wide, symmetrical elevated view from the start of the actual court.
  camera.position.set(0,6.25,-19.5);camera.lookAt(0,.35,15);
  buildShuffleArena(THREE,scene,renderer,{onTextureReady:schedule});
  // The lobby camera stays indoors. Cap the preview with a dark timber
  // ceiling so the high/wide composition never exposes the model's top.
  const ceiling=new THREE.Mesh(new THREE.PlaneGeometry(26,84),new THREE.MeshStandardMaterial({color:0x433425,roughness:.9,side:THREE.DoubleSide}));
  ceiling.rotation.x=Math.PI/2;ceiling.position.set(0,8.25,9);scene.add(ceiling);
  observer=new ResizeObserver(schedule);observer.observe(canvas);
  lifeObserver=new MutationObserver(()=>{if(!canvas.isConnected||!canvas.closest('#lanDialog.shuffleTeamScreen')||canvas.closest('#lanDialog').hidden)dispose()});
  lifeObserver.observe(document.getElementById('lanDialog'),{attributes:true,childList:true,subtree:true});
  schedule();
 }catch{dispose();canvas.hidden=true}
 return {dispose};
}
