// Same compact dark name plate as the circuit mode. Textures are created
// once per rival, never rebuilt while the camera or vehicle moves.
export function makePartyNameTag(THREE,name,{height=2.5,scale=.82}={}){
 const text=String(name??'').trim().slice(0,24)||'Racer',canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 ctx.font='bold 40px Arial, sans-serif';canvas.width=Math.min(660,Math.max(90,Math.ceil(ctx.measureText(text).width)+34));canvas.height=66;
 ctx.font='bold 40px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle='rgba(12,17,23,.84)';ctx.beginPath();if(ctx.roundRect)ctx.roundRect(2,3,canvas.width-4,60,15);else ctx.rect(2,3,canvas.width-4,60);ctx.fill();
 ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#fff';ctx.fillText(text,canvas.width/2,34,canvas.width-16);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
 const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:true,depthWrite:false}));
 tag.position.set(0,height,0);tag.scale.set(Math.min(7,canvas.width/66*scale),scale,1);return tag;
}
export const createPartyNameTag=makePartyNameTag;
export function disposePartyNameTag(tag){if(!tag)return;tag.removeFromParent?.();tag.material?.map?.dispose();tag.material?.dispose()}
