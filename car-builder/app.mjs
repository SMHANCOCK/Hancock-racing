import {PRESETS,preset,normalize,generate,toGameGeometry,pack,toOBJ,silhouette,fitReference} from './model.mjs';
const $=id=>document.getElementById(id), root=$('uploads'), stage=$('stage'), canvas=$('previewCanvas'), ctx=canvas.getContext('2d'), side=$('sideCompare');
const slots=[['side','Side view','Most useful'],['front','Front view','Optional'],['rear','Rear view','Optional'],['angle','3/4 view','Optional']];
const photos={};let cfg=preset('hatch'),model,fitResult=null;let yaw=.73,pitch=.24,zoom=1,active='three',pending=false;
const views={three:[.73,.24],side:[Math.PI/2,.035],front:[0,.035],rear:[Math.PI,.035],top:[0,Math.PI/2-.02]};
const dimFields=[['length','Length (m)',2.7,5.6,.01],['width','Width (m)',1.25,2.25,.01],['height','Height (m)',1.05,2.1,.01],['wheelbase','Wheelbase / length',.48,.75,.005],['wheel','Wheel radius (m)',.22,.42,.005],['belt','Body / roof split',.48,.76,.005]];
const colors=['#bfc5c9','#45494c','#c42128','#142b44','#c9ad16','#f0e8d8','#2a5147','#17191e'];
for(const [key,label,tag] of slots){
 const d=document.createElement('div');d.className='upload';d.innerHTML='<label><span class="plus">＋</span><span>'+tag+'</span><img hidden alt="'+label+' reference"><input type="file" accept="image/*" aria-label="Upload '+label+'" id="file-'+key+'"></label><div class="caption">'+label+'<button type="button" hidden aria-label="Remove '+label+'">Remove</button></div>';root.append(d);
 // Ensure hidden image cannot cover the dropzone placeholder.
 d.querySelector('img').style.display='none';
 d.querySelector('input').addEventListener('change',async e=>{const f=e.target.files?.[0];if(f)await readPhoto(key,f);e.target.value=''});
 d.querySelector('button').addEventListener('click',()=>{delete photos[key];if(key==='side')fitResult=null;showPhoto(key);drawCompare();setStatus('Reference removed. Your current model is unchanged.')});
 d.querySelector('label').addEventListener('dragover',e=>e.preventDefault());d.querySelector('label').addEventListener('drop',async e=>{e.preventDefault();const f=e.dataTransfer.files?.[0];if(f)await readPhoto(key,f)});
}
function setStatus(s){$('fitStatus').textContent=s}
function setExport(s){$('exportStatus').textContent=s}
function showPhoto(key){const d=$('file-'+key).closest('.upload'),p=photos[key],im=d.querySelector('img');im.hidden=!p;im.style.display=p?'block':'none';if(p)im.src=p.data;else im.removeAttribute('src');d.querySelector('button').hidden=!p}
async function loadImage(src){return await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Image cannot be read'));im.src=src})}
async function readPhoto(key,file){
 if(!file.type.startsWith('image/')){setStatus('Choose a JPG, PNG or WebP image.');return}if(file.size>35*1024*1024){setStatus('This image is too large. Use one under 35 MB.');return}
 const url=URL.createObjectURL(file);
 try{const im=await loadImage(url);const s=Math.min(1,1280/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*s));c.height=Math.max(1,Math.round(im.height*s));c.getContext('2d').drawImage(im,0,0,c.width,c.height);const data=c.toDataURL('image/webp',.88);await addPhoto(key,data,file.name);setStatus(key==='side'?'Side photo loaded. Tap Fit photo & build model.':key+' photo loaded for comparison.');if(key==='side')fitResult=null;drawCompare()}
 catch(err){setStatus('Could not open that image. Try converting it to JPG or PNG.')}finally{URL.revokeObjectURL(url)}
}
async function addPhoto(key,data,name){const im=await loadImage(data);photos[key]={data,name,im};showPhoto(key)}
function analyze(key){const p=photos[key];if(!p)return null;const c=document.createElement('canvas'),s=Math.min(1,360/Math.max(p.im.width,p.im.height));c.width=Math.max(1,Math.round(p.im.width*s));c.height=Math.max(1,Math.round(p.im.height*s));const ct=c.getContext('2d',{willReadFrequently:true});ct.drawImage(p.im,0,0,c.width,c.height);const result=silhouette(ct.getImageData(0,0,c.width,c.height).data,c.width,c.height,{flip:key==='side'&&$('flip').checked});if(result)result.imageBox=result.bbox.map((v,i)=>v/(i%2===0?c.width:c.height));return result}
for(const [key,p] of Object.entries(PRESETS))$('preset').add(new Option(p.title,key));
for(let i=4;i<=12;i++)$('spokes').add(new Option(i+' spokes',String(i)));
for(const color of colors){const b=document.createElement('button');b.type='button';b.style.background=color;b.setAttribute('aria-label','Paint '+color);b.addEventListener('click',()=>{cfg.paint=color;$('paint').value=color;build()});$('swatches').append(b)}
for(const [key,label,min,max,step] of dimFields){const d=document.createElement('label');d.innerHTML='<span class="sliderhead">'+label+' <output id="value-'+key+'"></output></span><input type="range" id="dim-'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" aria-label="'+label+'">';$('dimensions').append(d);d.querySelector('input').addEventListener('input',e=>{cfg[key]=+e.target.value;rebuildSoon()})}
for(let i=0;i<9;i++){const d=document.createElement('label');d.innerHTML='<span>'+String(i+1).padStart(2,'0')+'</span><input type="range" min=".4" max="1.04" step=".01" id="roof-'+i+'" aria-label="Roof station '+(i+1)+'"><output id="roofOutput-'+i+'"></output>'; $('profile').append(d);d.querySelector('input').addEventListener('input',e=>{cfg.roof[i]=+e.target.value;rebuildSoon()})}
$('carName').addEventListener('input',e=>{cfg.name=e.target.value;updateLabels()});
$('paint').addEventListener('input',e=>{cfg.paint=e.target.value;rebuildSoon()});
$('preset').addEventListener('change',e=>{const name=cfg.name,paint=cfg.paint;cfg={...preset(e.target.value),name,paint};sync();build();setStatus('Body-style preset applied. Fit a side photo again to refine its shape.')});
for(const key of ['front','rear','doors','spokes'])$(key).addEventListener('change',e=>{cfg[key]=e.target.value;build()});
$('rails').addEventListener('change',e=>{cfg.rails=e.target.checked;build()});
$('flip').addEventListener('change',()=>{cfg.flip=$('flip').checked;if(photos.side)fitPhoto();else drawCompare()});
$('resetProfile').addEventListener('click',()=>{cfg.roof=[...PRESETS[cfg.preset].roof];sync();build()});
$('fit').addEventListener('click',fitPhoto);
function fitPhoto(){
 if(!photos.side){fitResult=null;setStatus('No side photo yet. A model has been built from your chosen preset.');build();return}
 const sc=analyze('side'),fc=analyze('front');
 if(!sc||sc.aspect<1.65||sc.aspect>5){fitResult=null;setStatus('This photo has a busy background or is not side-on. Keep it as a reference, adjust the controls, or try a clean cutout.');drawCompare();return}
 fitResult=sc;cfg=fitReference({...cfg,flip:$('flip').checked},sc,fc);sync();build();
 setStatus('Shape fitted from '+sc.confidence+'. '+(fc?'Front width estimated from the front photo. ':'Width comes from the preset. ')+'Check wheelbase, details and paint before exporting.');
}
function sync(){cfg=normalize(cfg);$('carName').value=cfg.name;$('preset').value=cfg.preset;$('paint').value=cfg.paint;$('front').value=cfg.front;$('rear').value=cfg.rear;$('doors').value=String(cfg.doors);$('spokes').value=String(cfg.spokes);$('rails').checked=cfg.rails;$('flip').checked=!!cfg.flip;for(const [key] of dimFields)$('dim-'+key).value=cfg[key];for(let i=0;i<9;i++)$('roof-'+i).value=cfg.roof[i];updateLabels()}
function updateLabels(){
 $('previewName').textContent=cfg.name||'Custom car';$('metaLength').textContent=cfg.length.toFixed(2)+' m';$('metaWidth').textContent=cfg.width.toFixed(2)+' m';$('metaHeight').textContent=cfg.height.toFixed(2)+' m';$('metaPaint').textContent=cfg.paint.toUpperCase();
 for(const [key] of dimFields)$('value-'+key).value=key==='belt'||key==='wheelbase'?Math.round(cfg[key]*100)+'%':cfg[key].toFixed(2);
 for(let i=0;i<9;i++)$('roofOutput-'+i).value=Math.round(cfg.roof[i]*100)+'%';
}
function rebuildSoon(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;build()})}
function build(){model=generate(cfg);cfg={...model.config,flip:$('flip').checked};updateLabels();$('triangles').textContent=toGameGeometry(model.faces).triangles.toLocaleString()+' TRIS';render();drawCompare()}
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b)),hexRGB=c=>c.slice(1).match(/../g).map(x=>parseInt(x,16));
function imageRender(c,w,h,angleY=yaw,angleP=pitch,scale=zoom,showFloor=true){
 const cc=c.getContext('2d');cc.clearRect(0,0,w,h);if(!model)return;
 const ca=Math.cos(angleY),sa=Math.sin(angleY),cp=Math.cos(angleP),sp=Math.sin(angleP),v=[ca*cp,sp,sa*cp],center=cfg.height*.43;
 const cam=p=>{const x=p[0],y=p[1]-center,z=p[2],depth=x*ca+z*sa;return [x*sa-z*ca,y*cp-depth*sp,depth*cp+y*sp]};
 const distance=cfg.length*2.75/scale,unit=Math.min(w/(cfg.length*1.42),h/(cfg.height*1.72))*scale;
 const project=p=>{const q=cam(p),f=distance/(distance-q[2]);return [w*.50+q[0]*unit*f,h*.50-q[1]*unit*f,q[2]]};
 const drawPoly=(pts,col)=>{cc.beginPath();cc.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)cc.lineTo(pts[i][0],pts[i][1]);cc.closePath();cc.fillStyle=col;cc.fill()};
 if(showFloor){let a=project([0,0,0]);const shadow=cc.createRadialGradient(a[0],a[1],1,a[0],a[1],unit*cfg.length*.65);shadow.addColorStop(0,'#000a');shadow.addColorStop(1,'#0000');cc.save();cc.translate(a[0],a[1]);cc.scale(1,.26);cc.translate(-a[0],-a[1]);cc.fillStyle=shadow;cc.fillRect(a[0]-unit*cfg.length,a[1]-unit*cfg.length,unit*cfg.length*2,unit*cfg.length*2);cc.restore();
 cc.strokeStyle='#7f8a9826';cc.lineWidth=1;for(let i=-5;i<=5;i++){for(const line of [[[-5,-.015,i],[5,-.015,i]],[[i,-.015,-5],[i,-.015,5]]]){const p=project(line[0]),q=project(line[1]);cc.beginPath();cc.moveTo(p[0],p[1]);cc.lineTo(q[0],q[1]);cc.stroke()}}}
 const entries=[];for(const f of model.faces){const pp=f.p.map(project),avg=pp.reduce((a,p)=>a+p[2],0)/pp.length;const [a,b,c]=f.p,u=b.map((x,j)=>x-a[j]),t=c.map((x,j)=>x-a[j]),n=[u[1]*t[2]-u[2]*t[1],u[2]*t[0]-u[0]*t[2],u[0]*t[1]-u[1]*t[0]],len=Math.hypot(...n)||1;const diffuse=Math.abs((n[0]*.25+n[1]*.87+n[2]*.42)/len),shade=.62+.43*diffuse;const rgb=hexRGB(f.c).map(x=>Math.round(clamp(x*shade,0,255)));entries.push({pp,avg,col:'rgb('+rgb.join(',')+')'})}
 entries.sort((a,b)=>a.avg-b.avg);for(const e of entries)drawPoly(e.pp,e.col);
}
function render(){const rect=stage.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}imageRender(canvas,w,h)}
function drawCompare(){const ct=side.getContext('2d'),w=720,h=240;side.width=w;side.height=h;ct.clearRect(0,0,w,h);const p=photos.side;let bx=[60,38,600,160],photo=false;
 if(p){const s=Math.min(w/p.im.width,h/p.im.height),dw=p.im.width*s,dh=p.im.height*s,x=(w-dw)/2,y=(h-dh)/2;ct.drawImage(p.im,x,y,dw,dh);photo=true;if(fitResult){const [u,v,b,c]=fitResult.imageBox;bx=[x+u*dw,y+v*dh,b*dw,c*dh]}else bx=[x+dw*.08,y+dh*.10,dw*.84,dh*.84]}
 const [x,y,b,c]=bx;ct.strokeStyle=photo?'#ffdf51':'#f04450';ct.lineWidth=3;ct.beginPath();for(let i=0;i<9;i++){const k=$('flip').checked?8-i:i,xx=x+i*b/8,yy=y+c-c*cfg.roof[k];if(i===0)ct.moveTo(xx,yy);else ct.lineTo(xx,yy)}ct.stroke();ct.strokeStyle='#ed5a64';ct.setLineDash([5,5]);ct.beginPath();ct.moveTo(x,y+c*(1-cfg.belt));ct.lineTo(x+b,y+c*(1-cfg.belt));ct.stroke();ct.setLineDash([]);ct.strokeStyle='#c5c8d0';ct.lineWidth=2;const r=c*cfg.wheel/cfg.height;for(const o of [-1,1]){const cx=x+b/2+o*b*cfg.wheelbase/2;ct.beginPath();ct.arc(cx,y+c-r,r,0,2*Math.PI);ct.stroke()}
 $('comparisonCaption').textContent=p?(fitResult?'Yellow = fitted outline; red = body split; circles = wheel positions.':'Photo shown with preset guides. Adjust the model or use a clean side cutout.'):'Model silhouette and wheel guides. Add a side photo to compare.';
}
let drag=null;
canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.012;pitch=clamp(pitch+(e.clientY-drag[1])*.009,-.10,1.55);drag=[e.clientX,e.clientY];active='';viewState();render()});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>drag=null);
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*(e.deltaY>0?.94:1.06),.64,1.6);render()},{passive:false});
canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft')yaw-=.1;else if(e.key==='ArrowRight')yaw+=.1;else if(e.key==='ArrowUp')pitch=clamp(pitch+.08,-.1,1.55);else if(e.key==='ArrowDown')pitch=clamp(pitch-.08,-.1,1.55);else zoom=clamp(zoom+(e.key==='+'?.08:-.08),.64,1.6);active='';viewState();render()});
function viewState(){document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===active)))}
function changeView(name){active=name;[yaw,pitch]=views[name];viewState();render()}
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>changeView(b.dataset.view)));
$('resetView').addEventListener('click',()=>{zoom=1;changeView('three')});new ResizeObserver(render).observe(stage);
function download(name,blob){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)}
function json(name,value){download(name,new Blob([JSON.stringify(value)],{type:'application/json'}))}
function gamePack(){const p=pack(cfg,model.faces);p.thumbnail=thumbnail().toDataURL('image/png');p.vehicle={...p.vehicle,id:p.id,thumb:p.thumbnail};return p}
function thumbnail(){const c=document.createElement('canvas');c.width=640;c.height=320;imageRender(c,640,320,Math.PI/2,.035,.88,false);return c}
$('exportGame').addEventListener('click',()=>{const p=gamePack();json(p.id+'.hancock-car.json',p);setExport('Game model exported: '+p.triangles.toLocaleString()+' triangles, materials, paint layers and transparent thumbnail. Send it to Dot to install.')});
$('exportProject').addEventListener('click',()=>{const p=gamePack();json(p.id+'.hancock-project.json',{schema:'hancock.car-project.v1',config:{...cfg,flip:$('flip').checked},model:p,photos:Object.fromEntries(Object.entries(photos).map(([k,v])=>[k,{name:v.name,data:v.data}]))});setExport('Project exported with your reference photos and settings. Reopen it here or attach it to Dot for a bespoke revision.')});
$('exportObj').addEventListener('click',()=>{download(pack(cfg,model.faces).id+'.obj',new Blob([toOBJ(model.faces)],{type:'text/plain'}));setExport('OBJ exported in game world orientation, with RGB vertex colours.')});
$('exportThumb').addEventListener('click',()=>{thumbnail().toBlob(blob=>download(pack(cfg,model.faces).id+'-preview.png',blob),'image/png');setExport('Transparent garage preview exported.')});
$('importFile').addEventListener('change',async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;try{if(f.size>40*1024*1024)throw Error('File exceeds 40 MB');const p=JSON.parse(await f.text());if(!['hancock.car-project.v1','hancock.vehicle.v1'].includes(p.schema)||!p.config)throw Error('Choose a Hancock project or game-model JSON');cfg=normalize(p.config);$('flip').checked=!!cfg.flip;for(const [key] of slots){delete photos[key];showPhoto(key);const photo=p.photos?.[key];if(photo&&typeof photo.data==='string'&&/^data:image\/(?:webp|jpeg|png);base64,/.test(photo.data)){await addPhoto(key,photo.data,String(photo.name||key))}}fitResult=photos.side?analyze('side'):null;sync();build();setExport('Project reopened. Your edits and reference images are ready.')}catch(err){setExport('Unable to reopen project: '+err.message)}});
$('demo').addEventListener('click',async()=>{
 cfg={...preset('suv'),name:'Sample crossover',paint:'#c3c9cc'};$('flip').checked=false;sync();const svg='<svg xmlns="http://www.w3.org/2000/svg" width="900" height="420" viewBox="0 0 900 420"><rect width="900" height="420" fill="#f4f4f0"/><path d="M125 290 Q120 255 140 224 L165 174 236 125 Q290 98 429 98 L575 104 666 183 745 205 Q783 212 789 267 L780 292 125 292Z" fill="#71818f" stroke="#25323c" stroke-width="5"/><path d="M220 175 L254 132 Q328 111 420 111 L560 116 633 177Z" fill="#233643"/><path d="M371 118V176M495 117L510 176" stroke="#a0a8af" stroke-width="8"/><path d="M140 240H185M680 228H767" stroke="#e6e9e5" stroke-width="15"/><circle cx="243" cy="282" r="59" fill="#20272f" stroke="#11161b" stroke-width="4"/><circle cx="243" cy="282" r="34" fill="#aebbc3"/><circle cx="663" cy="282" r="59" fill="#20272f" stroke="#11161b" stroke-width="4"/><circle cx="663" cy="282" r="34" fill="#aebbc3"/></svg>';
 const im=await loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));const c=document.createElement('canvas');c.width=900;c.height=420;c.getContext('2d').drawImage(im,0,0);await addPhoto('side',c.toDataURL('image/png'),'sample-side.png');fitPhoto();setExport('Sample is an original illustration, not a real vehicle photograph. Try the controls or export the model.');
});
sync();build();
