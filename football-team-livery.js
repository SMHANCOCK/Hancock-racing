// Standard Car Football race kit, inspired by classic two-tone club racers.
// Original graphic: broad central white panel, swept white tail quarters, and
// bold black squad numbers on conformal door roundels. Cosmetic only.
export const FOOTBALL_WHITE='#fffdf1';
export const FOOTBALL_INK='#171c22';
export const FOOTBALL_TEAM_KIT='football-team';
export const validTeamPaint=(v,fallback='#e82032')=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
export const ENGLAND_RED='#cf142b';
export const ENGLAND_WHITE='#ffffff';
export const ARGENTINA_BLUE='#69b9e9';
export const ENGLAND_BUILD_PAINT='#ce1fc7'; // colour provenance marker, never rendered
export function footballKitStyle(paint,style){
 if(style==='england'||style==='argentina')return style;
 const c=typeof paint==='string'?paint.toLowerCase():'';
 return c===ENGLAND_WHITE?'england':c===ARGENTINA_BLUE?'argentina':'standard';
}
export const footballNumber=(value,fallback=1)=>value===2?2:value===1?1:fallback===2?2:1;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rgb=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)?[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)):null;
function isPaint(col,paint){
 const a=rgb(col),b=rgb(paint);if(!a||!b)return false;
 const range=x=>Math.max(...x)-Math.min(...x);if(range(a)<25||range(b)<25)return false;
 const norm=x=>{const n=Math.max(...x);return x.map(v=>v/n)};
 const x=norm(a),y=norm(b);
 return Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])<.28;
}
function normal(p){
 const a=p[0];for(let i=1;i<p.length-1;i++){
  const b=p[i],c=p[i+1],u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);
  if(l>1e-8)return n.map(v=>Math.abs(v)/l);
 }return [0,0,0];
}
function split(poly,value,cut,high){
 const out=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],aa=value(a),bb=value(b),inside=high?aa>=cut-1e-8:aa<=cut+1e-8,next=high?bb>=cut-1e-8:bb<=cut+1e-8;
  if(inside)out.push(a);
  if(inside!==next){const t=(cut-aa)/(bb-aa);out.push(a.map((v,j)=>v+(b[j]-v)*t))}
 }return out;
}
function kitPanels(faces,d,paint){
 const out=[],half=d.w*.5,band=half*.44,lateral=p=>p[2],sweep=p=>p[0]+.80*(p[1]-.52);
 const emit=(f,p,color)=>{if(p.length>=3)out.push({...f,p,c:color,footballPanel:color===FOOTBALL_WHITE})};
 for(const f of faces){
  const p=f.p;if(!p||p.length<3||f.group||!isPaint(f.c,paint)||p.every(v=>v[1]<.24)){out.push(f);continue}
  const n=normal(p),rear=p.every(v=>v[0]<-d.len*.39);
  // White tail bumper and diagonal rear-quarter wedge, leaving the primary
  // team paint on both doors and the front/mid body.
  if(rear&&p.every(v=>v[1]<d.h*.72)&&n[0]>.45){emit(f,p,FOOTBALL_WHITE);continue}
  if(n[2]>.48&&n[1]<.68){
   const cut=-d.len*.29;
   emit(f,split(p,sweep,cut,false),FOOTBALL_WHITE);
   emit(f,split(p,sweep,cut,true),f.c);continue;
  }
  // A single broad, clean longitudinal white panel across bonnet, roof,
  // boot lid, and painted nose. Do not recolor glass or wheel materials.
  if(n[1]>.38||n[0]>.60){
   emit(f,split(p,lateral,-band,false),f.c);
   emit(f,split(split(p,lateral,-band,true),lateral,band,false),FOOTBALL_WHITE);
   emit(f,split(p,lateral,band,true),f.c);continue;
  }
  out.push(f);
 }return out;
}
// National kits are native face cuts rather than floating images. England
// needs a chromatic build marker to identify its white body separately from
// silver wheels, glass and headlamps. Metallic provenance also works here.
function nationalPanels(faces,d,paint,style){
 const out=[],half=d.w*.5,lateral=p=>p[2],length=p=>p[0],vertical=p=>p[1];
 const isEngland=style==='england';
 const emit=(f,p,c,graphic=false)=>{if(p.length>=3)out.push({...f,p,c,...(graphic?{footballPanel:true,footballKitStyle:style}:{})})};
 const band=(poly,value,lo,hi)=>split(split(poly,value,lo,true),value,hi,false);
 const whiteBody=c=>{
  const a=rgb(c),b=rgb(paint);if(!a||!b)return ENGLAND_WHITE;
  const t=clamp(Math.max(...a)/Math.max(...b),.18,1),v=Math.round(255*t).toString(16).padStart(2,'0');
  return '#'+v+v+v;
 };
 for(const f of faces){
  const p=f.p;if(!p||p.length<3||f.group||f.unlit||!(f.metallicPaint||f.c===paint||(isEngland&&isPaint(f.c,paint)))){out.push(f);continue}
  const base=isEngland?whiteBody(f.c):f.c;
  // On the sill underside recolor the marker but avoid decorative cuts.
  if(p.every(v=>v[1]<.24)){emit(f,p,base);continue}
  if(!isEngland){
   // Alternating slanted sky-blue / snow-white strips across the entire
   // painted shell, continuing over bonnet, roof, rear quarters and doors.
   // Cut coordinates are normalized to vehicle length so small Aygo and
   // larger MPVs receive the same visual rhythm.
   const q=v=>v[0]/d.len+.65*(v[1]-.61)/d.len;
   const edges=[-.43,-.31,-.14,.00,.17,.31,.48,.62];
   for(let i=0;i<=edges.length;i++){
    const lo=i===0?-Infinity:edges[i-1],hi=i===edges.length?Infinity:edges[i];
    let poly=p;if(Number.isFinite(lo))poly=split(poly,q,lo,true);if(Number.isFinite(hi))poly=split(poly,q,hi,false);
    emit(f,poly,i%2===1?FOOTBALL_WHITE:base,i%2===1);
   }continue;
  }
  // St George's cross: white shell, continuous longitudinal red stripe,
  // plus crossbars on the bonnet and roof; red door cross follows the
  // same central pillar location. All geometry stays on the original face.
  const n=normal(p),red=ENGLAND_RED;
  if(n[2]>.48&&n[1]<.68){
   const x0=-.08*d.len,xw=.047*d.len,y0=Math.max(.40,d.h*.56),yw=.050*d.h;
   emit(f,band(p,length,x0-xw,x0+xw),red,true);
   for(const poly of [split(p,length,x0-xw,false),split(p,length,x0+xw,true)]){
    emit(f,split(poly,vertical,y0-yw,false),base);
    emit(f,band(poly,vertical,y0-yw,y0+yw),red,true);
    emit(f,split(poly,vertical,y0+yw,true),base);
   }continue;
  }
  if(n[1]>.33||n[0]>.6){
   const w=half*.18;emit(f,band(p,lateral,-w,w),red,true);
   for(const poly of [split(p,lateral,-w,false),split(p,lateral,w,true)]){
    const edges=[-.13*d.len,-.035*d.len,.292*d.len,.395*d.len];
    for(let i=0;i<=edges.length;i++){
     const lo=i===0?-Infinity:edges[i-1],hi=i===edges.length?Infinity:edges[i];let part=poly;
     if(Number.isFinite(lo))part=split(part,length,lo,true);if(Number.isFinite(hi))part=split(part,length,hi,false);
     emit(f,part,i%2===1?red:base,i%2===1);
    }
   }continue;
  }
  emit(f,p,base);
 }
 return out;
}
// Project onto real side/roof triangles (including curvature, rather than
// flat floating badges). This preserves the car's longitudinal/lateral bounds.
function surfaceProjector(faces,axes,sign,center,radius){
 const [uAxis,vAxis,wAxis]=axes,triangles=[];
 for(const f of faces){const p=f.p;if(!p||p.length<3)continue;for(let i=1;i<p.length-1;i++){
  const a=p[0],b=p[i],c=p[i+1],u=[a[uAxis],b[uAxis],c[uAxis]],v=[a[vAxis],b[vAxis],c[vAxis]];
  if(Math.max(...u)<center[0]-radius||Math.min(...u)>center[0]+radius||Math.max(...v)<center[1]-radius||Math.min(...v)>center[1]+radius)continue;
  const du=b[uAxis]-a[uAxis],dv=b[vAxis]-a[vAxis],eu=c[uAxis]-a[uAxis],ev=c[vAxis]-a[vAxis],det=du*ev-dv*eu;
  if(Math.abs(det)>1e-9)triangles.push({a,b,c,du,dv,eu,ev,det});
 }}
 return (u,v,offset)=>{
  let best=-Infinity;for(const t of triangles){const x=u-t.a[uAxis],y=v-t.a[vAxis],k=(x*t.ev-y*t.eu)/t.det,m=(t.du*y-t.dv*x)/t.det;
   if(k<-.0001||m<-.0001||k+m>1.0001)continue;
   best=Math.max(best,sign*(t.a[wAxis]+(t.b[wAxis]-t.a[wAxis])*k+(t.c[wAxis]-t.a[wAxis])*m))}
  if(!Number.isFinite(best))return null;
  const p=[0,0,0];p[uAxis]=u;p[vAxis]=v;p[wAxis]=sign*(best+offset);return p;
 };
}
function numberedRoundel(faces,axes,sign,center,radius,number,flip=1,roundel=true){
 const project=surfaceProjector(faces,axes,sign,center,radius),out=[];
 const map=(x,y,offset)=>project(center[0]+x*radius*flip,center[1]+y*radius,offset);
 function tri(a,b,c,color,offset){const p=[a,b,c].map(q=>map(q[0],q[1],offset));if(p.every(Boolean))out.push({p,c:color,unlit:true,group:null,footballNumber:number,footballSurface:axes[2]===1?'roof':sign>0?'left':'right'})}
 function quad(a,b,c,d,color,offset){tri(a,b,c,color,offset);tri(a,c,d,color,offset)}
 const N=32,R=4,polar=(r,i)=>[r*Math.cos(i*2*Math.PI/N),r*Math.sin(i*2*Math.PI/N)];
 if(roundel)for(let j=0;j<R;j++)for(let i=0;i<N;i++){const a=polar(j/R,i),b=polar(j/R,i+1),c=polar((j+1)/R,i+1),d=polar((j+1)/R,i);if(j===0)tri(a,c,d,FOOTBALL_WHITE,.006);else quad(a,b,c,d,FOOTBALL_WHITE,.006)}
 const ink=FOOTBALL_INK,z=.011;
 const rect=(x,y,w,h)=>quad([x,y],[x+w,y],[x+w,y+h],[x,y+h],ink,z);
 if(number===1){
  quad([-.49,.28],[-.13,.65],[.15,.65],[.15,.42],ink,z);
  rect(-.13,-.60,.28,1.25);rect(-.47,-.62,.92,.23);
 }else{
  // Bold angular racing numeral 2, slanted centre and broad base.
  quad([-.45,.32],[-.34,.63],[.36,.63],[.49,.38],ink,z);
  rect(.22,.04,.27,.46);
  quad([.24,.20],[.48,.04],[-.25,-.43],[-.49,-.30],ink,z);
  rect(-.49,-.62,.98,.23);rect(-.49,-.43,.26,.17);
 }
 return out;
}
export function applyFootballTeamLivery(faces,def,paint,number=1,kitStyle){
 number=footballNumber(number);const style=footballKitStyle(paint,kitStyle),national=style!=='standard';
 const panels=national?nationalPanels(faces,def,paint,style):kitPanels(faces,def,paint);
 const doorRadius=Math.min(.29,Math.max(.205,def.h*.30)),doorY=Math.max(.43,def.h*.54),doorX=def.len*.085;
 const left=numberedRoundel(faces,[0,1,2],1,[doorX,doorY],doorRadius,number,1,!national);
 const right=numberedRoundel(faces,[0,1,2],-1,[doorX,doorY],doorRadius,number,-1,!national);
 // A small roof/bonnet roundel improves player identification in the chase
 // camera without reducing the strong visible team colour on the body sides.
 const open=def.style==='mx5'||def.style==='midget',roofRadius=Math.min(.27,def.w*.17);
 const roof=numberedRoundel(faces,[2,0,1],1,[0,open?def.len*.26:-def.len*.076],roofRadius,number,1,!national);
 return panels.concat(left,right,roof);
}

// The original circuit kart has no roof: the kit wraps its deck and side
// panels, with the same white stripe and number 1 as the road car designs.
const kartFootballNumbers=new Map();
export function addKartFootballKit(THREE,group,style='standard'){
 const white=new THREE.MeshStandardMaterial({color:FOOTBALL_WHITE,roughness:.60}),red=new THREE.MeshStandardMaterial({color:ENGLAND_RED,roughness:.60});
 function plate(w,h,x,y,z,rx=0,ry=0,material=white){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);m.position.set(x,y,z);m.rotation.set(rx,ry,0);group.add(m)}
 if(style==='england'){
  for(const [z,l] of [[1.31,.47],[-1.36,.36]]){
   plate(.24,l,0,.903,z,-Math.PI/2,0,red);
   plate(.88,.15,0,.904,z,-Math.PI/2,0,red);
  }
  plate(.24,.18,0,.651,-1.778,0,Math.PI,red);
  for(const side of [-1,1]){plate(.74,.07,side*1.108,.65,0,0,side*Math.PI/2,red);plate(.12,.28,side*1.109,.65,0,0,side*Math.PI/2,red)}
 }else if(style==='argentina'){
  for(const z of [1.16,1.46,-1.48,-1.24])plate(.88,.14,0,.903,z,-Math.PI/2);
  plate(.26,.18,-.25,.651,-1.778,0,Math.PI);plate(.26,.18,.25,.651,-1.778,0,Math.PI);
  for(const side of [-1,1])for(const z of [-.29,.21])plate(.19,.27,side*1.108,.65,z,0,side*Math.PI/2);
 }else{
  plate(.88,.47,0,.903,1.31,-Math.PI/2);plate(.88,.36,0,.903,-1.36,-Math.PI/2);
  plate(.88,.18,0,.651,-1.778,0,Math.PI);
 }
 const key=style==='standard'?'roundel':'number';
 if(!kartFootballNumbers.has(key)){const canvas=document.createElement('canvas');canvas.width=canvas.height=96;const c=canvas.getContext('2d');if(key==='roundel'){c.fillStyle=FOOTBALL_WHITE;c.beginPath();c.arc(48,48,46,0,Math.PI*2);c.fill()}c.fillStyle=FOOTBALL_INK;c.font='900 56px Arial';c.textBaseline='middle';c.textAlign='center';c.fillText('1',48,51);const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;kartFootballNumbers.set(key,tex)}
 for(const side of [0,-1,1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(side===0?.43:.35,side===0?.43:.35),new THREE.MeshBasicMaterial({map:kartFootballNumbers.get(key),transparent:true,depthWrite:false,side:THREE.DoubleSide}));if(!side){m.position.set(0,.909,1.31);m.rotation.x=-Math.PI/2}else{m.position.set(side*1.112,.65,0);m.rotation.y=side*Math.PI/2}group.add(m)}
}
