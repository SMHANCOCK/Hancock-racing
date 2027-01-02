// Colour Pop masking-unit mural, drawn as a single static texture.
// Exact Hancock badge remains the existing game asset, not regenerated art.
export const RETRO_MURAL_HEIGHT=4.35,RETRO_MURAL_Y=5.10,RETRO_TV_Y=8.90,RETRO_CEILING_Y=10.84;
export const RETRO_ART_WIDTH=2048,RETRO_ART_HEIGHT=228;
const outline='#241c36';
function path(g,colour,commands,stroke=true){
 g.beginPath();commands(g);g.closePath();g.fillStyle=colour;g.fill();if(stroke){g.strokeStyle=outline;g.lineWidth=4.1;g.stroke()}
}
export function paintRetroMural(g,logo){
 const w=RETRO_ART_WIDTH,h=RETRO_ART_HEIGHT;g.clearRect(0,0,w,h);g.lineJoin='round';g.lineCap='round';
 g.fillStyle='#fc653b';g.fillRect(0,0,w,h);
 // Large hand-inked stained-glass partitions, with the same warm pop-art
 // palette and continuous shapes as the approved retro concept.
 const panels=[
  ['#f8c337',[[0,0],[250,0],[125,128],[0,78]]],
  ['#25a6ab',[[250,0],[440,0],[535,134],[125,128]]],
  ['#b5d727',[[440,0],[660,0],[555,77],[535,134]]],
  ['#e53777',[[660,0],[830,0],[730,145],[555,77]]],
  ['#ff8d35',[[830,0],[1045,0],[1045,138],[730,145]]],
  ['#eb4f63',[[1045,0],[1235,0],[1340,136],[1045,138]]],
  ['#bfd92c',[[1235,0],[1480,0],[1390,135],[1340,136]]],
  ['#29aca6',[[1480,0],[1700,0],[1788,123],[1390,135]]],
  ['#e94083',[[1700,0],[1880,0],[2010,125],[1788,123]]],
  ['#f6bc23',[[1880,0],[2048,0],[2048,104],[2010,125]]],
  ['#ef4d69',[[0,78],[125,128],[240,228],[0,228]]],
  ['#ffc02b',[[125,128],[535,134],[440,228],[240,228]]],
  ['#1aa4af',[[535,134],[730,145],[875,228],[440,228]]],
  ['#f84267',[[730,145],[1045,138],[1150,228],[875,228]]],
  ['#f4b62f',[[1045,138],[1340,136],[1500,228],[1150,228]]],
  ['#db3c80',[[1340,136],[1390,135],[1788,123],[1785,228],[1500,228]]],
  ['#6fc64a',[[1788,123],[2010,125],[2048,104],[2048,228],[1785,228]]]
 ];
 for(const [col,pts] of panels)path(g,col,p=>{p.moveTo(...pts[0]);for(const q of pts.slice(1))p.lineTo(...q)});
 function flag(x,y,rot,scale){
  g.save();g.translate(x,y);g.rotate(rot);g.scale(scale,scale);
  const width=234,height=104,cols=7,rows=3;
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   const x0=col*width/cols,x1=(col+1)*width/cols,y0=row*height/rows,y1=(row+1)*height/rows;
   const wave=x=>18*Math.sin(x/width*Math.PI*1.3)-x*.16;
   path(g,(col+row)%2?'#242334':'#fff2ca',p=>{p.moveTo(x0,y0+wave(x0));p.lineTo(x1,y0+wave(x1));p.lineTo(x1,y1+wave(x1));p.lineTo(x0,y1+wave(x0))},false);
  }
  g.strokeStyle=outline;g.lineWidth=4;g.beginPath();g.moveTo(0,0);for(let x=0;x<=width;x+=8)g.lineTo(x,18*Math.sin(x/width*Math.PI*1.3)-x*.16);g.lineTo(width,height+18*Math.sin(Math.PI*1.3)-width*.16);for(let x=width;x>=0;x-=8)g.lineTo(x,height+18*Math.sin(x/width*Math.PI*1.3)-x*.16);g.closePath();g.stroke();g.restore();
 }
 flag(340,95,-.20,1.55);flag(1224,115,.15,1.50);
 function ball(x,y,r,col,highlight){
  g.save();g.translate(x,y);g.rotate(-.18);
  const f=g.createRadialGradient(-r*.24,-r*.4,r*.04,0,0,r);
  f.addColorStop(0,highlight);f.addColorStop(.30,col);f.addColorStop(1,col);
  g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fillStyle=f;g.fill();g.strokeStyle=outline;g.lineWidth=5;g.stroke();
  g.fillStyle='#ffffff52';g.beginPath();g.ellipse(-r*.32,-r*.52,r*.37,r*.10,-.35,0,Math.PI*2);g.fill();
  for(const [u,v] of [[.15,-.48],[.40,-.24],[.04,-.11]]){g.beginPath();g.ellipse(r*u,r*v,r*.105,r*.085,.2,0,Math.PI*2);g.fillStyle='#302337';g.fill();g.strokeStyle=outline;g.lineWidth=2;g.stroke()}
  g.restore();
 }
 ball(185,144,102,'#ee3b8f','#ff9ac7');ball(1800,119,105,'#237cca','#57c3f0');ball(1620,190,61,'#ffd236','#fff2a2');
 // Long layered speed ribbons visually connect all four lanes.
 path(g,'#ffe043',p=>{p.moveTo(-20,224);p.bezierCurveTo(360,112,575,164,940,75);p.bezierCurveTo(1370,-24,1590,25,2068,-4);p.lineTo(2068,28);p.bezierCurveTo(1490,40,1360,46,970,102);p.bezierCurveTo(600,211,350,158,-20,260)});
 path(g,'#f88731',p=>{p.moveTo(-10,240);p.bezierCurveTo(440,165,640,205,1030,135);p.bezierCurveTo(1420,63,1730,110,2068,55);p.lineTo(2068,91);p.bezierCurveTo(1610,144,1440,101,1030,166);p.bezierCurveTo(650,240,400,201,-10,266)});
 path(g,'#e62370',p=>{p.moveTo(710,228);p.bezierCurveTo(1070,160,1550,181,2068,112);p.lineTo(2068,148);p.bezierCurveTo(1630,210,1230,190,945,228)});
 // Large circular original brand in the centre, matching the concept.
 const cx=w/2,cy=h/2,r=106;
 g.beginPath();g.arc(cx,cy,r+3,0,Math.PI*2);g.fillStyle='#2b2635';g.fill();g.strokeStyle='#141522';g.lineWidth=5;g.stroke();
 g.save();g.beginPath();g.arc(cx,cy,r,0,Math.PI*2);g.clip();
 if(logo?.complete&&logo.naturalWidth){
  const crop=logo.naturalWidth*.865,off=(logo.naturalWidth-crop)/2;
  g.drawImage(logo,off,off,crop,crop,cx-r,cy-r,r*2,r*2);
 }else{g.fillStyle='#c8242e';g.fillRect(cx-r,cy-r,r*2,r*2);g.textAlign='center';g.fillStyle='#fff2cb';g.font='900 27px Arial';g.fillText('HANCOCK',cx,cy-12);g.fillText('RACING CO.',cx,cy+22)}
 g.restore();
 g.strokeStyle=outline;g.lineWidth=4;g.strokeRect(2,2,w-4,h-4);
}
export function paintRetroFascia(g,w,h){
 g.fillStyle='#52245d';g.fillRect(0,0,w,h);g.fillStyle='#8b3c8d';g.fillRect(0,0,w,6);g.fillStyle='#2e2039';g.fillRect(0,h-5,w,5);
 for(let i=0;i<4;i++){
  const x=(i+.5)*w/4;g.fillStyle='#f9e5b1';g.font='italic 900 '+Math.floor(h*.71)+'px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(String(i+1),x,h*.52);
  for(const offset of [-w*.092,w*.092]){g.fillStyle='#291b31';g.fillRect(x+offset-15,h*.34,30,h*.34);g.fillStyle='#ffe5a0';g.fillRect(x+offset-12,h*.39,9,h*.23);g.fillStyle='#e99f4a';g.fillRect(x+offset+2,h*.39,9,h*.23)}
 }
}
// One flat, alpha-faded material simulates the colourful reflection on
// each polished lane. No realtime reflection/shadow render passes.
export function paintRetroReflection(g,mural,w,h){
 g.clearRect(0,0,w,h);g.drawImage(mural,0,0,w,h);
 const fade=g.createLinearGradient(0,0,0,h);fade.addColorStop(0,'#ffffff00');fade.addColorStop(.38,'#ffffff55');fade.addColorStop(1,'#ffffffff');
 g.globalCompositeOperation='destination-in';g.fillStyle=fade;g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over';
}

// Blend the baked mural reflection into the original wood material, using
// world-space coordinates so each lane receives its own matching portion.
// This removes the coincident transparent floor plane and all its depth
// fighting. The existing clearcoat/specular lighting remains unchanged.
export function attachRetroLaneReflection(material,texture,bounds){
 material.onBeforeCompile=shader=>{
  shader.uniforms.retroMuralMap={value:texture};
  shader.uniforms.retroMuralBounds={value:bounds};
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRetroMuralWorld;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvRetroMuralWorld = (modelMatrix * vec4(transformed,1.0)).xyz;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRetroMuralWorld;\nuniform sampler2D retroMuralMap;\nuniform vec4 retroMuralBounds;').replace('#include <map_fragment>',`#include <map_fragment>
   vec4 retroMuralSample=vec4(0.0);
   float muralU=1.0-(vRetroMuralWorld.x-retroMuralBounds.x)/retroMuralBounds.y;
   float muralV=(retroMuralBounds.w-vRetroMuralWorld.z)/(retroMuralBounds.w-retroMuralBounds.z);
   if(muralU>=0.0 && muralU<=1.0 && muralV>=0.0 && muralV<=1.0){
    retroMuralSample=texture2D(retroMuralMap,vec2(muralU,muralV));
    retroMuralSample.a*=smoothstep(0.0,0.045,muralV);
   }`).replace('#include <colorspace_fragment>',`#include <colorspace_fragment>
   // A coloured reflected light layer, composited after the wood's lighting
   // and colour conversion so bright overhead highlights cannot wash it out.
   gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(retroMuralSample.rgb,1.0)).rgb,retroMuralSample.a*0.34);`);
 };
 material.customProgramCacheKey=()=> 'hancock-retro-lane-reflection-v1';
 material.needsUpdate=true;
}
