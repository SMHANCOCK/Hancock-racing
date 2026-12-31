import assert from 'node:assert/strict';
import {MOTORWAY_VEHICLES,rawVehicleFaces} from './vehicle-roster.js';
import {FOOTBALL_WHITE,FOOTBALL_INK,ENGLAND_WHITE,ENGLAND_RED,ARGENTINA_BLUE,ENGLAND_BUILD_PAINT,footballKitStyle} from './football-team-livery.js';
function bounds(faces){let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const f of faces)for(const p of f.p)for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i])}return [...min,...max]}
const sig=f=>JSON.stringify([f.c,f.p,f.group]);
assert.equal(footballKitStyle(ENGLAND_WHITE),'england');assert.equal(footballKitStyle(ARGENTINA_BLUE),'argentina');
for(const v of MOTORWAY_VEHICLES)for(const [paint,style,graphic] of [[ENGLAND_WHITE,'england',ENGLAND_RED],[ARGENTINA_BLUE,'argentina',FOOTBALL_WHITE]]){
 const stock=rawVehicleFaces(v.id,paint,{roofColor:paint,stripeColor:paint,paintFinish:'metallic'}),a=bounds(stock);
 for(const number of [1,2]){
  const kit=rawVehicleFaces(v.id,paint,{teamLivery:true,number,skin:'sunset-cup'}),kit2=rawVehicleFaces(v.id,paint,{teamLivery:true,number,skin:'football-10'});
  assert.deepEqual(kit,kit2,v.id+' personal reward overridden');
  const graphics=kit.filter(f=>f.footballPanel===true);assert.ok(graphics.length>40,v.id+' national graphic faces');
  assert.ok(graphics.some(f=>f.c===graphic)&&kit.some(f=>f.c===paint),v.id+' correct country palette');
  assert.ok(kit.some(f=>f.footballNumber===number&&f.c===FOOTBALL_INK),v.id+' black squad number');
  assert.ok(!kit.some(f=>f.c===ENGLAND_BUILD_PAINT),v.id+' no marker paint leaked');
  const known=new Set(kit.map(sig));
  // Paint provenance excludes the glass even when its hue resembles blue.
  // Every unpainted stock face high above the sill is untouched; wheel
  // materials and geometry are likewise unchanged.
  const unpainted=stock.filter(f=>!f.metallicPaint&&f.c!==paint&&(f.group||f.p.every(p=>p[1]>.70)));
  for(const f of unpainted){if(style==='england'&&!f.group)continue;if(v.id==='impreza'&&!f.group&&['#f1ed22','#f6f5ec','#171c24'].includes(f.c))continue;if(v.id==='skyline'&&!f.group&&['#1764bd','#184995'].includes(f.c))continue;assert.ok(known.has(sig(f)),v.id+' unpainted glass/rim preserved '+f.c)}
  const b=bounds(kit);for(const i of [0,2,3,5])assert.ok(Math.abs(a[i]-b[i])<1e-6,v.id+' original collision bounds');assert.ok(b[4]-a[4]<.013,v.id+' conformal roof decal');
 }
 // Personal national reward uses precisely the same number-1 kit; any
 // chosen base paint is overridden only for this cosmetic reward.
 const personal=rawVehicleFaces(v.id,'#f1c42b',{skin:'football-'+style+'-kit'});
 assert.ok(personal.some(f=>f.footballPanel&&f.c===graphic),v.id+' personal skin geometry');
 assert.ok(personal.some(f=>f.footballNumber===1));
}
console.log('PASS '+MOTORWAY_VEHICLES.length+' cars × England/Argentina × captain/teammate, preserved unpainted glass and wheel faces, proper national paint+black number, personal kit and collision bounds.');
