// Standard Car Football race kit, inspired by classic two-tone club racers.
// Original graphic: broad central white panel, swept white tail quarters, and
// bold black squad numbers on conformal door roundels. Cosmetic only.
export const FOOTBALL_WHITE='#fffdf1';
export const FOOTBALL_INK='#171c22';
export const FOOTBALL_TEAM_KIT='football-team';
export const validTeamPaint=(v,fallback='#e82032')=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
export const footballNumber=(value,fallback=1)=>value===2?2:value===1?1:fallback===2?2:1;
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
function numberedRoundel(faces,axes,sign,center,radius,number,flip=1){
 const project=surfaceProjector(faces,axes,sign,center,radius),out=[];
 const map=(x,y,offset)=>project(center[0]+x*radius*flip,center[1]+y*radius,offset);
 function tri(a,b,c,color,offset){const p=[a,b,c].map(q=>map(q[0],q[1],offset));if(p.every(Boolean))out.push({p,c:color,unlit:true,group:null,footballNumber:number,footballSurface:axes[2]===1?'roof':sign>0?'left':'right'})}
 function quad(a,b,c,d,color,offset){tri(a,b,c,color,offset);tri(a,c,d,color,offset)}
 const N=32,R=4,polar=(r,i)=>[r*Math.cos(i*2*Math.PI/N),r*Math.sin(i*2*Math.PI/N)];
 for(let j=0;j<R;j++)for(let i=0;i<N;i++){const a=polar(j/R,i),b=polar(j/R,i+1),c=polar((j+1)/R,i+1),d=polar((j+1)/R,i);if(j===0)tri(a,c,d,FOOTBALL_WHITE,.006);else quad(a,b,c,d,FOOTBALL_WHITE,.006)}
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
export function applyFootballTeamLivery(faces,def,paint,number=1){
 number=footballNumber(number);
 const panels=kitPanels(faces,def,paint);
 const doorRadius=Math.min(.29,Math.max(.205,def.h*.30)),doorY=Math.max(.43,def.h*.54),doorX=def.len*.085;
 const left=numberedRoundel(faces,[0,1,2],1,[doorX,doorY],doorRadius,number,1);
 const right=numberedRoundel(faces,[0,1,2],-1,[doorX,doorY],doorRadius,number,-1);
 // A small roof/bonnet roundel improves player identification in the chase
 // camera without reducing the strong visible team colour on the body sides.
 const open=def.style==='mx5'||def.style==='midget',roofRadius=Math.min(.27,def.w*.17);
 const roof=numberedRoundel(faces,[2,0,1],1,[0,open?def.len*.26:-def.len*.076],roofRadius,number,1);
 return panels.concat(left,right,roof);
}
