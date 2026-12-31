import test from 'node:test';import assert from 'node:assert/strict';
import vm from 'node:vm';import {readFileSync} from 'node:fs';
test('road centreline cache preserves each vertex/color exactly at a fraction of the repeated curve evaluations',()=>{
 const source=readFileSync(new URL('./motorway-mayhem.html',import.meta.url),'utf8');
 const body=source.slice(source.indexOf('let roadGrid='),source.indexOf('function tree(){'));
 const SEG=96,STEP=5,center=s=>Math.sin(s*.0007)*44*Math.sin(s*.002);
 let calls=0;
 const specs=Array.from({length:20},(_,i)=>({l:s=>-6+i*Math.cos(s*.002)*.4,r:s=>-3+i*Math.cos(s*.003)*.2,y:i*.01,...(i%2?{on:s=>Math.floor(s/STEP)%3===0}:{})}));
 const strips=specs.map((spec,i)=>({spec,a:new Float32Array(SEG*18),colors:new Float32Array(SEG*18),c1:{r:.15+i*.01,g:.7,b:.3},c2:{r:.12+i*.01,g:.6,b:.31},mesh:{position:{set(...v){this.values=v}}},geo:{attributes:{position:{},color:{}}}}));
 const ctx={SEG,STEP,distance:0,roadParts:strips,runSeed:7,center:s=>{calls++;return center(s)}};
 vm.createContext(ctx);vm.runInContext(body,ctx);
 function reference(p,d){
  const start=Math.floor((d-45)/STEP)*STEP,origin=center(d),a=new Float32Array(SEG*18),colors=new Float32Array(SEG*18);let i=0;
  for(let j=0;j<SEG;j++){
   const s=start+j*STEP,t=s+STEP,z=s-d,zz=t-d,l=p.spec.l(s),ll=p.spec.l(t);let r=p.spec.r(s),rr=p.spec.r(t);
   if(p.spec.on&&!p.spec.on(s)){r=l;rr=ll}
   const cs=center(s)-origin,ct=center(t)-origin,ax=-cs-l,bx=-cs-r,cx=-ct-ll,dx=-ct-rr,y=p.spec.y,c=Math.floor(s/20)%2===0?p.c1:p.c2;
   a.set([ax,y,z,bx,y,z,cx,y,zz,bx,y,z,dx,y,zz,cx,y,zz],i);
   for(let k=i;k<i+18;k+=3){colors[k]=c.r;colors[k+1]=c.g;colors[k+2]=c.b}
   i+=18;
  }
  return {a,colors};
 }
 for(const d of [0,512.33,842.4,1599.99,1900.2,9986.88]){
  ctx.distance=d;calls=0;ctx.road();assert.equal(calls,SEG+2);
  for(const p of strips){const expected=reference(p,d);assert.deepEqual(p.a,expected.a);assert.deepEqual(p.colors,expected.colors)}
  ctx.distance=d+.001;calls=0;ctx.road();assert.equal(calls,2); // scroll cached grid without rebuild
 }
});
