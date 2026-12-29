import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync('car-football-render.js','utf8');
const code=source.slice(source.indexOf('function nameTagText('),source.indexOf('export function createArena(')).replace('export function ','function ');
const disposed=[],labels=[];
class Texture{constructor(canvas){this.canvas=canvas}dispose(){disposed.push('map')}}
class Material{constructor(options){Object.assign(this,options)}dispose(){disposed.push('material')}}
class Sprite{constructor(material){this.material=material;this.position={set:(...a)=>this.xyz=a};this.scale={set:(...a)=>this.size=a}}}
const canvas=()=>{const c={measureText:t=>({width:t.length*24}),beginPath(){},roundRect(){},fill(){},stroke(){},fillText(t){labels.push(t)}};return {getContext:()=>c,width:0,height:0}};
const ctx={THREE:{CanvasTexture:Texture,SpriteMaterial:Material,Sprite,SRGBColorSpace:'srgb'},document:{createElement:canvas}};
vm.createContext(ctx);vm.runInContext(code,ctx);
assert.equal(ctx.nameTagText('  Josie '),'Josie');assert.equal(ctx.nameTagText(''), 'Racer');assert.equal(ctx.nameTagText('x'.repeat(40)).length,24);
for(const phase of ['countdown','play'])for(const camera of ['ball','free'])assert.equal(ctx.footballNameTagsVisible({phase},camera),true);
for(const phase of ['goal','finished','lobby'])assert.equal(ctx.footballNameTagsVisible({phase},'ball'),false);
assert.equal(ctx.footballNameTagsVisible({phase:'play'},'replay'),false);assert.equal(!!ctx.footballNameTagsVisible(null,'ball'),false);
const s=ctx.createNameTag('Steve');assert.deepEqual(labels,['Steve']);assert.equal(s.material.map.colorSpace,'srgb');assert.equal(s.material.depthTest,true);assert.equal(s.material.depthWrite,false);assert.deepEqual(s.xyz,[0,2.5,0]);assert.equal(s.size[1],.82);
s.parent={remove:x=>{assert.equal(x,s);disposed.push('parent')}};ctx.disposeNameTag(s);assert.deepEqual(disposed,['parent','map','material']);
assert.match(source,/group.add\(nameTag\)/);assert.match(source,/disposeNameTag\(old.nameTag\)/);assert.match(source,/v.nameTag.visible=showNames&&c.id!==you;v.group.position.set\(c.x,.05,c.z\)/);assert.match(source,/ctx.drawImage\(label.canvas,x-rw\/2,y,rw,labelH\)/);
assert.match(source,/for\(const c of s.cars\)\{\s*if\(c.id===you\)continue;\s*const name=nameTagText/);
console.log('PASS local car suppressed in both renderers; circuit-style canvas label, camera/phase visibility, position and depth, safe disposal and overhead fallback wiring.');
