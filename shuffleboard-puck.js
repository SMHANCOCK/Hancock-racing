// Three shared meshes per puck, identical physics radius and height to the
// original. Lathed steel rim and a moulded coloured cap with brushed detail.
export function createShufflePuckAssets(T,radius){
 const r=radius,v=(x,y)=>new T.Vector2(x,y);
 const profile=[[0,.013],[r-.06,.013],[r-.025,.025],[r-.008,.043],[r,.064],[r,.176],[r-.009,.197],[r-.028,.212],[r-.055,.219],[0,.219]];
 const baseGeometry=new T.LatheGeometry(profile.map(([x,y])=>v(x,y)),48);
 // Baked warm overhead light glints: no reflection pass or dynamic texture.
 const brushed=document.createElement('canvas');brushed.width=256;brushed.height=128;
 const g=brushed.getContext('2d'),grad=g.createLinearGradient(0,0,0,128);
 grad.addColorStop(0,'#34373b');grad.addColorStop(.10,'#afb7be');grad.addColorStop(.25,'#f2f3f1');grad.addColorStop(.38,'#7e858e');grad.addColorStop(.58,'#aeb6be');grad.addColorStop(.78,'#dadfdc');grad.addColorStop(1,'#73777c');g.fillStyle=grad;g.fillRect(0,0,256,128);
 let seed=22;const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
 for(let i=0;i<550;i++){g.fillStyle=rand()>.5?'rgba(255,255,255,.13)':'rgba(10,12,15,.09)';g.fillRect(rand()*256,rand()*128,10+rand()*100,.5)}
 const glint=g.createLinearGradient(0,0,256,0);for(const [p,c] of [[0,'#ffffff00'],[.16,'#ffffff38'],[.24,'#ffffff87'],[.38,'#00000028'],[.55,'#ffffff00'],[.72,'#ffffff58'],[.83,'#00000033'],[1,'#ffffff00']])glint.addColorStop(p,c);g.fillStyle=glint;g.fillRect(0,0,256,128);
 const brushedTex=new T.CanvasTexture(brushed);brushedTex.colorSpace=T.SRGBColorSpace;
 const baseMaterial=new T.MeshStandardMaterial({map:brushedTex,color:0xffffff,roughness:.27,metalness:.32});
 const capR=r*.88,capGeometry=new T.LatheGeometry([[0,.201],[capR-.015,.201],[capR,.213],[capR,.232],[capR-.015,.247],[capR-.037,.253],[0,.253]].map(([x,y])=>v(x,y)),48);
 const discGeometry=new T.CircleGeometry(capR-.027,48);discGeometry.rotateX(-Math.PI/2);discGeometry.translate(0,.254,0);
 const caps={};
 for(const [team,colour,light,dark] of [['red','#bc2335','#f15c58','#670e23'],['blue','#1665ac','#57aeee','#12335f']]){
  const art=document.createElement('canvas');art.width=art.height=256;const c=art.getContext('2d'),rad=c.createRadialGradient(95,76,8,128,128,139);
  rad.addColorStop(0,light);rad.addColorStop(.52,colour);rad.addColorStop(1,dark);c.fillStyle=rad;c.fillRect(0,0,256,256);
  for(const [radius,stroke,width] of [[109,'#ffffff85',2],[102,'#230d264d',5],[92,'#ffffff35',2],[73,'#ffffff24',1]]){c.beginPath();c.arc(128,128,radius,0,Math.PI*2);c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
  c.fillStyle='#fff9ec';c.globalAlpha=.84;c.beginPath();c.roundRect(120,26,16,34,6);c.fill();c.globalAlpha=1;
  c.font='bold 22px Arial';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff9ecaf';c.fillText('HRC',128,129);
  const texture=new T.CanvasTexture(art);texture.colorSpace=T.SRGBColorSpace;
  caps[team]={rim:new T.MeshStandardMaterial({color:colour,roughness:.33,metalness:.12}),disc:new T.MeshStandardMaterial({map:texture,roughness:.28,metalness:.10})};
 }
 return {baseGeometry,baseMaterial,capGeometry,discGeometry,caps};
}
export function makeShufflePuck(T,assets,team){
 const root=new T.Group(),cap=assets.caps[team]||assets.caps.red;
 root.add(new T.Mesh(assets.baseGeometry,assets.baseMaterial),new T.Mesh(assets.capGeometry,cap.rim),new T.Mesh(assets.discGeometry,cap.disc));return root;
}
