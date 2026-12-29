// Original photo-guided low-poly generator, matching Hancock's blueprint space:
// [+X front, +Y up, +Z side], ground at y=0, metres. Polygon faces p,c,group.
export const PRESETS={
 hatch:{title:'Hatchback',length:4.05,width:1.73,height:1.45,wheelbase:.63,wheel:.30,belt:.64,roof:[.62,.76,.94,.99,1,.98,.85,.65,.58],front:'swept',rear:'vertical',doors:4},
 saloon:{title:'Saloon',length:4.65,width:1.83,height:1.45,wheelbase:.62,wheel:.32,belt:.64,roof:[.62,.64,.78,.97,1,.96,.76,.64,.58],front:'wide',rear:'horizontal',doors:4},
 estate:{title:'Estate',length:4.75,width:1.84,height:1.49,wheelbase:.60,wheel:.32,belt:.63,roof:[.65,.91,.99,1,1,.95,.79,.63,.59],front:'wide',rear:'vertical',doors:4},
 suv:{title:'SUV',length:4.45,width:1.84,height:1.69,wheelbase:.60,wheel:.35,belt:.63,roof:[.67,.91,.97,1,1,.98,.83,.66,.61],front:'wide',rear:'horizontal',doors:4},
 coupe:{title:'Coupé',length:4.37,width:1.77,height:1.32,wheelbase:.59,wheel:.31,belt:.67,roof:[.58,.69,.81,.96,1,.93,.74,.66,.55],front:'swept',rear:'horizontal',doors:2},
 mpv:{title:'MPV',length:4.65,width:1.85,height:1.78,wheelbase:.62,wheel:.32,belt:.61,roof:[.63,.92,.98,1,1,.97,.88,.72,.60],front:'wide',rear:'vertical',doors:4},
 classic:{title:'Classic compact',length:3.35,width:1.48,height:1.40,wheelbase:.66,wheel:.26,belt:.64,roof:[.59,.87,.98,1,1,.97,.77,.63,.59],front:'round',rear:'horizontal',doors:2}
};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), round=v=>Math.round(v*10000)/10000, lerp=(a,b,t)=>a+(b-a)*t;
const hex=s=>/^#[0-9a-f]{6}$/i.test(s)?s:'#bfc5c9';
const rgb=s=>hex(s).slice(1).match(/../g).map(x=>parseInt(x,16));
export function mix(a,b,t){const x=rgb(a),y=rgb(b);return '#'+x.map((v,i)=>Math.round(lerp(v,y[i],t)).toString(16).padStart(2,'0')).join('')}
const sample=(arr,t)=>{const k=clamp(t,0,1)*(arr.length-1),i=Math.min(arr.length-2,Math.floor(k));return lerp(arr[i],arr[i+1],k-i)};
export function preset(key='hatch'){const p=PRESETS[key]||PRESETS.hatch;return {...p,roof:[...p.roof],name:'My new car',paint:'#bfc5c9',preset:key,rails:key==='suv'||key==='estate',spokes:8,flip:false}}
export function normalize(input={}){
 const p=preset(Object.hasOwn(PRESETS,input.preset)?input.preset:'hatch');const cfg={...p,...input,preset:p.preset};
 for(const [k,min,max] of [['length',2.7,5.6],['width',1.25,2.25],['height',1.05,2.1],['wheelbase',.48,.75],['wheel',.22,.42],['belt',.48,.76],['spokes',4,12]])cfg[k]=clamp(Number.isFinite(+cfg[k])?+cfg[k]:p[k],min,max);
 cfg.wheel=Math.min(cfg.wheel,cfg.height*.26);cfg.spokes=Math.round(cfg.spokes);
 cfg.paint=hex(cfg.paint);cfg.name=String(cfg.name||'Custom car').slice(0,64);
 if(!Array.isArray(cfg.roof)||cfg.roof.length!==9||cfg.roof.some(x=>!Number.isFinite(+x)))cfg.roof=p.roof;
 cfg.roof=cfg.roof.map(x=>clamp(+x,.40,1.04));cfg.front=['round','wide','swept'].includes(cfg.front)?cfg.front:p.front;cfg.rear=['vertical','horizontal'].includes(cfg.rear)?cfg.rear:p.rear;cfg.doors=+cfg.doors===2?2:4;
 return cfg;
}
export function generate(input={}){
 const d=normalize(input),L=d.length,W=d.width/2,H=d.height,r=d.wheel,ax=[-d.wheelbase*L/2,d.wheelbase*L/2],paint=d.paint,faces=[];
 let group=null;
 // Mark paint faces explicitly, preserving glass, tyres, trim and lamps on repaint.
 function face(p,c,role=null,amount=0){if(p.length<3)return;faces.push({p:p.map(v=>v.map(round)),c,unlit:false,group, ...(role?{paint:{mix:role,amount}}:{})})}
 const body=(p,t=0)=>face(p,mix(paint,t<0?'#141a20':'#ffffff',Math.abs(t)),t<0?'#141a20':'#ffffff',Math.abs(t));
 function box(x,y,z,l,h,w,c,painted=false){const v=[[x-l/2,y-h/2,z-w/2],[x-l/2,y-h/2,z+w/2],[x-l/2,y+h/2,z+w/2],[x-l/2,y+h/2,z-w/2],[x+l/2,y-h/2,z-w/2],[x+l/2,y-h/2,z+w/2],[x+l/2,y+h/2,z+w/2],[x+l/2,y+h/2,z-w/2]];for(const ids of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]])painted?body(ids.map(i=>v[i])):face(ids.map(i=>v[i]),c)}
 const top=x=>H*sample(d.roof,x/L+.5), belt=x=>Math.min(top(x)-.015,H*d.belt*(1-.05*Math.pow(Math.abs(2*x/L),6)));
 const bw=x=>W*(1-.14*Math.pow(Math.abs(2*x/L),7));
 const bottom=x=>{let y=.13;for(const c of ax){const dx=x-c,a=r+.038;if(Math.abs(dx)<a)y=Math.max(y,r+Math.sqrt(a*a-dx*dx))}return Math.min(y,belt(x)-.07)};
 const ring=x=>{const y=belt(x),b=bottom(x),z=bw(x);return [[x,b,-z*.87],[x,b,z*.87],[x,b+(y-b)*.16,z],[x,b+(y-b)*.82,z],[x,y,z*.84],[x,y+.018,0],[x,y,-z*.84],[x,b+(y-b)*.82,-z],[x,b+(y-b)*.16,-z]]};
 const xs=[...new Set([...Array.from({length:41},(_,i)=>L*(i/40-.5)),...ax.flatMap(c=>Array.from({length:17},(_,j)=>c+(r+.038)*Math.cos(j*Math.PI/16)))].map(x=>round(clamp(x,-L/2,L/2))))].sort((a,b)=>a-b);
 for(let i=0;i<xs.length-1;i++){const a=ring(xs[i]),b=ring(xs[i+1]);for(let j=0;j<a.length;j++){let k=(j+1)%a.length;body([a[j],a[k],b[k],b[j]],j===0?-.18:j===1||j===8?-.07:j===3||j===6?.04:0)}}
 body(ring(-L/2));body(ring(L/2).reverse());
 // Dark underbody linking the wheel wells.
 box(0,.20,0,L*.60,.10,W*1.50,'#1b2025');
 const cabin=xs.filter(x=>top(x)-belt(x)>.055 && Math.abs(x)<L*.49);
 const cabX=[...new Set([...cabin,...Array.from({length:33},(_,i)=>L*(i/32-.5)).filter(x=>top(x)-belt(x)>.055)])].sort((a,b)=>a-b);
 const roofW=x=>bw(x)*(d.preset==='suv'||d.preset==='mpv'?.76:d.preset==='classic'?.78:.65);
 const cabpt=(x,t,s)=>[x,lerp(belt(x)-.006,Math.max(belt(x)+.025,top(x)-.025),t),s*lerp(bw(x)*.86,roofW(x),t)];
 for(let i=0;i<cabX.length-1;i++){
  let a=cabX[i],b=cabX[i+1];if(b-a>L*.13)continue;let mid=(a+b)/2;
  const end=Math.max(.001,b-a), sl=Math.abs(top(b)-top(a))/end, glass=top(mid)-belt(mid)>H*.11;
  const pillar= Math.min(...(d.doors===2?[-.035]:[-.19,-.018,.145]).map(k=>Math.abs(mid-L*k)))<L*.015;
  const rwA=roofW(a),rwB=roofW(b),rA=top(a),rB=top(b);
  const capA=[[a,rA-.025,-rwA],[a,rA,-rwA*.78],[a,rA+.008,0],[a,rA,rwA*.78],[a,rA-.025,rwA]];
  const capB=[[b,rB-.025,-rwB],[b,rB,-rwB*.78],[b,rB+.008,0],[b,rB,rwB*.78],[b,rB-.025,rwB]];
  for(let j=0;j<4;j++){const pts=[capA[j],capA[j+1],capB[j+1],capB[j]];if(sl>.30&&glass&&(mid>0.12*L||mid<-.22*L))face(pts,'#4e6977');else body(pts,.04)}
  for(const s of [-1,1]){const levels=[0,.12,.18,.86,.93,1];for(let j=0;j<levels.length-1;j++){const pts=[cabpt(a,levels[j],s),cabpt(b,levels[j],s),cabpt(b,levels[j+1],s),cabpt(a,levels[j+1],s)];if(glass&&!pillar&&j===2)face(pts,'#57717f');else if(glass&&!pillar&&(j===1||j===3))face(pts,'#28333a');else body(pts,j===4?.025:0)}}
 }
 for(const x of [cabX[0],cabX.at(-1)].filter(Number.isFinite)){face([cabpt(x,0,-1),cabpt(x,0,1),cabpt(x,1,1),[x,top(x),0],cabpt(x,1,-1)],'#4d6876')}
 // Wheel construction: real cylinders, side walls, dish, hub and spokes.
 const disc=(x,y,z,radius,c,steps=24)=>face(Array.from({length:steps},(_,i)=>[x+radius*Math.cos(i*2*Math.PI/steps),y+radius*Math.sin(i*2*Math.PI/steps),z]),c);
 for(let ai=0;ai<ax.length;ai++){const x=ax[ai];for(const s of [-1,1]){
  group='wheel'+ai+(s<0?'L':'R');const z=s*(W-.075),inner=z-s*.10,outer=z+s*.10;
  for(let j=0;j<24;j++){const t=j*Math.PI/12,u=(j+1)*Math.PI/12,point=(a,z)=>[x+r*Math.cos(a),r+r*Math.sin(a),z];face([point(t,inner),point(u,inner),point(u,outer),point(t,outer)],'#191e23')}
  disc(x,r,inner,r,'#252a2f');disc(x,r,outer,r,'#252a2f');disc(x,r,outer+s*.004,r*.71,'#9da8ad');disc(x,r,outer+s*.006,r*.61,'#30383d');
  for(let j=0;j<d.spokes;j++){const t=j*2*Math.PI/d.spokes,a=t-.10,b=t+.10,pt=(u,k)=>[x+r*k*Math.cos(u),r+r*k*Math.sin(u),outer+s*.011];face([pt(a,.13),pt(a,.58),pt(b,.58),pt(b,.13)],'#d1d7da')}disc(x,r,outer+s*.014,r*.19,'#a5afb4',16)
 }} group=null;
 // Side door lines, mirrors and trim along the belt. All details are symmetric.
 for(const s of [-1,1]){
  for(const t of (d.doors===2?[-.13]:[-.24,.02,.22])){const x=L*t,z=s*(bw(x)+.006),y=belt(x);face([[x-.006,y-.04,z],[x+.006,y-.04,z],[x+.006,Math.max(y-.34,bottom(x)+.03),z],[x-.006,Math.max(y-.34,bottom(x)+.03),z]],mix(paint,'#172029',.55));box(x-.095,y-.10,z,.13,.027,.022,'#363e43')}
  let x=L*.19,y=belt(x)+.035;box(x,y,s*W*.94,.12,.08,.15,'#20272d');box(x,y+.035,s*(W+.06),.18,.105,.20,paint,true);
  for(let j=0;j<34;j++){const a=L*(j/34-.5),b=L*((j+1)/34-.5);if(Math.min(...ax.map(c=>Math.abs((a+b)/2-c)))<r+.04)continue;const z1=s*(bw(a)+.007),z2=s*(bw(b)+.007);face([[a,.235,z1],[b,.235,z2],[b,.255,z2],[a,.255,z1]],'#343b42')}
  if(d.rails){for(let j=0;j<9;j++){let x=L*(-.26+j*.046);if(top(x)-belt(x)>.12)box(x,top(x)+.034,s*W*.50,L*.049,.045,.043,'#bfc7ca')}}
 }
 const fx=L/2+.008,rx=-fx,F=bw(L/2),fy=belt(L/2),ry=belt(-L/2),front=(x,points,c)=>face(points.map(([y,z])=>[x,y,z]),c);
 const rect=(x,y,z,h,w,c)=>front(x,[[y-h/2,z-w/2],[y-h/2,z+w/2],[y+h/2,z+w/2],[y+h/2,z-w/2]],c);
 const ellipse=(x,y,z,hy,hz,c)=>front(x,Array.from({length:24},(_,i)=>[y+hy*Math.sin(i*Math.PI/12),z+hz*Math.cos(i*Math.PI/12)]),c);
 for(const s of [-1,1]){if(d.front==='round')ellipse(fx+.019,fy-.13,s*F*.68,.11,.13,'#e8e6d9');else front(fx+.016,[[fy-.20,s*F*.39],[fy-.19,s*F*.94],[fy-.045,s*F*.92],[fy-.055,s*F*.62]],'#d9e4e7');
  if(d.rear==='vertical')rect(rx-.016,ry-.15,s*F*.78,.22,.18,'#a92836');else front(rx-.016,[[ry-.22,s*F*.44],[ry-.20,s*F*.94],[ry-.08,s*F*.93],[ry-.06,s*F*.43]],'#aa2838');rect(rx-.021,ry-.16,s*F*.72,.035,.16,'#e7d8c8')}
 if(d.front==='wide'){front(fx+.02,[[fy-.21,-F*.39],[fy-.21,F*.39],[fy-.39,F*.63],[fy-.42,-F*.63]],'#242e36');for(let j=0;j<4;j++)rect(fx+.026,fy-.25-j*.05,0,.012,F*(.85+j*.10),'#a9b4b8')}
 else{rect(fx+.02,fy-.22,0,.09,F*.78,'#243039');rect(fx+.023,fy-.36,0,.11,F*1.2,'#20282e')}
 rect(fx+.03,.33,0,.075,.30,'#e8e5dc');rect(rx-.025,.34,0,.075,.33,'#e3b843');
 rect(fx+.011,.20,0,.075,F*1.65,'#252e35');rect(rx-.012,.20,0,.075,F*1.65,'#252e35');
 return {config:d,faces};
}
export function recolor(faces,paint){return faces.map(f=>f.paint?{...f,c:mix(paint,f.paint.mix,f.paint.amount)}:f)}
export function toGameGeometry(faces){
 const positions=[],colors=[];
 for(const f of faces){for(let i=1;i<f.p.length-1;i++){const [a,b,c]=[f.p[0],f.p[i],f.p[i+1]],u=b.map((v,j)=>v-a[j]),v=c.map((q,j)=>q-a[j]);if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<1e-7)continue;for(const p of [a,b,c]){positions.push(-p[2]*.89,p[1]*.89,p[0]*.89);colors.push(f.c)}}}
 return {positions,colors,triangles:positions.length/9};
}
export function createVisual(THREE,faces){
 const {positions,colors,triangles}=toGameGeometry(faces),cs=[];for(const hex of colors){const c=new THREE.Color(hex);cs.push(c.r,c.g,c.b)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cs,3));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.62,metalness:.05,flatShading:true}));m.castShadow=true;m.userData.triangleCount=triangles;return m
}
export function pack(input,faces){const d=normalize(input),id=d.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'custom-car';return {schema:'hancock.vehicle.v1',id,vehicle:{name:d.name,color:d.paint,length:d.length,width:d.width,height:d.height,description:'Reference-guided original low-poly model.'},config:d,coordinateSystem:'blueprint +X front, +Y up, +Z side; game (-z,y,x)*0.89',triangles:toGameGeometry(faces).triangles,faces}}
export function toOBJ(faces){let out=['# Hancock Racing car; game heading +Z; vertex colours RGB'],k=1;const geom=toGameGeometry(faces);for(let i=0;i<geom.positions.length;i+=3){const c=rgb(geom.colors[i/3]).map(x=>(x/255).toFixed(4));out.push('v '+geom.positions.slice(i,i+3).map(round).join(' ')+' '+c.join(' '))}for(let i=0;i<geom.triangles;i++,k+=3)out.push('f '+k+' '+(k+1)+' '+(k+2));return out.join('\n')+'\n'}
// Simple background-aware silhouette extraction for clear, near-orthographic photos.
// It deliberately rejects uncertain images instead of fabricating an exact fit.
export function silhouette(data,w,h,{flip=false}={}){
 if(w<30||h<20)return null;
 let opaque=0;for(let i=3;i<data.length;i+=4)if(data[i]>200)opaque++;
 const transparent=opaque<w*h*.90, border=[];for(let i=0;i<w;i+=Math.max(1,Math.floor(w/20)))for(const y of [0,h-1])border.push((y*w+i)*4);for(let i=0;i<h;i+=Math.max(1,Math.floor(h/12)))for(const x of [0,w-1])border.push((i*w+x)*4);
 const bg=[0,1,2].map(c=>border.map(i=>data[i+c]).sort((a,b)=>a-b)[Math.floor(border.length/2)]);
 const dist=i=>Math.hypot(data[i]-bg[0],data[i+1]-bg[1],data[i+2]-bg[2]);const noise=border.map(dist).sort((a,b)=>a-b)[Math.floor(border.length*.8)];if(!transparent&&noise>46)return null;
 const mask=new Uint8Array(w*h),visit=new Uint8Array(w*h),cut=clamp(noise+38,38,75);for(let i=0;i<mask.length;i++)mask[i]=transparent?+(data[i*4+3]>100):+(dist(i*4)>cut);
 let best=[];const q=new Int32Array(w*h);
 for(let i=0;i<mask.length;i++){if(!mask[i]||visit[i])continue;let tail=1,head=0;q[0]=i;visit[i]=1;while(head<tail){const a=q[head++],x=a%w,y=Math.floor(a/w);for(const b of [x>0?a-1:-1,x<w-1?a+1:-1,y>0?a-w:-1,y<h-1?a+w:-1])if(b>=0&&mask[b]&&!visit[b]){visit[b]=1;q[tail++]=b}}if(tail>best.length)best=Array.from(q.subarray(0,tail))}
 if(best.length<w*h*.055||best.length>w*h*.76)return null;let left=w,right=0,top=h,bottom=0;const ys=new Int16Array(w).fill(h);for(const p of best){let x=p%w,y=Math.floor(p/w);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);ys[x]=Math.min(ys[x],y)}
 const bw=right-left+1,bh=bottom-top+1;if(bw<.24*w||bh<.14*h||left<2||right>w-3||top<2||bottom>h-3)return null;
 const profile=Array.from({length:9},(_,i)=>{const t=i/8,mid=Math.round(left+(flip?1-t:t)*(bw-1)),samples=[];for(let x=Math.max(left,mid-Math.round(bw*.035));x<=Math.min(right,mid+Math.round(bw*.035));x++)if(ys[x]<h)samples.push((bottom-ys[x])/bh);samples.sort((a,b)=>a-b);return round(clamp(samples[Math.floor(samples.length*.66)]||.52,.40,1.01))});
 // The lowest slice should contain the two tyre silhouettes, not the body.
 const low=new Uint8Array(w);for(const p of best)if(Math.floor(p/w)>bottom-bh*.14)low[p%w]=1;
 const runs=[];for(let i=left;i<=right;){if(!low[i]){i++;continue}let a=i;while(i<=right&&low[i])i++;if(i-a>bw*.035)runs.push({center:(i+a-1)/2,width:i-a})}
 const wheelRuns=runs.filter(r=>r.width<bw*.35).sort((a,b)=>b.width-a.width).slice(0,2);
 const wheels=wheelRuns.length===2&&Math.abs(wheelRuns[0].center-wheelRuns[1].center)/bw>.4?{
   base:round(Math.abs(wheelRuns[0].center-wheelRuns[1].center)/bw),
   radiusRatio:round((wheelRuns[0].width+wheelRuns[1].width)*.30/bw)
 }:null;
 return {bbox:[left,top,bw,bh],aspect:bw/bh,profile,wheels,confidence:transparent?'transparent cutout':'clean background'};
}
export function fitReference(input,sides,front){
 const d=normalize(input),res=sides?{...d,height:clamp(d.length/sides.aspect,1.05,2.1),roof:sides.profile}:d;
 if(sides?.wheels){res.wheelbase=clamp(sides.wheels.base,.48,.75);res.wheel=clamp(res.length*sides.wheels.radiusRatio,.22,.42)}
 if(front&&front.aspect>.65&&front.aspect<2.1)res.width=clamp(res.height*front.aspect,1.25,2.25);
 return normalize(res);
}
