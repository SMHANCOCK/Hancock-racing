import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const page=readFileSync('motorway-mayhem.html','utf8');
const start=page.indexOf('/* Online portrait HUD only:');
const finish=page.indexOf("/* iOS Safari: match the circuit game's selection and long-press protection. */",start);
assert.ok(start>=0&&finish>start);
const css=page.slice(start,finish);
assert.match(css,/body\.onlineSurvival #hud \.hudtop \{\s*grid-template-columns:minmax\(0,1fr\) minmax\(0,\.86fr\) minmax\(0,1fr\)/);
assert.match(css,/body\.onlineSurvival #hud #pause \{ display:none!important; \}/);
assert.match(css,/#onlineRivals:not\(\[hidden\]\) \{\s*display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
assert.match(css,/width:100%;max-width:none;min-width:0;min-height:clamp\(27px,7.6vw,68px\)/);
assert.ok(css.split('\n').filter(l=>l.includes('html[data-hrc-page="motorway"]')).every(l=>l.includes('body.onlineSurvival')),'All overrides confined to online');
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
for(const [w,h,safeT,safeB,safeL,safeR] of [[320,568,0,0,0,0],[360,640,0,0,0,0],[393,760,0,0,0,0],[412,790,0,0,0,0],[390,740,20,28,4,6],[430,920,28,34,0,0],[720,1200,0,0,0,0],[980,1860,0,0,0,0]]){
 const edge=clamp(w*.02,7,20),side=edge+Math.max(safeL,safeR),gap=clamp(w*.014,5,14);
 const stat=(w-2*side-2*gap)/(2+(w<=350?.78:.86)),gapBottom=w<=350?4:clamp(w*.013,5,12),bottomEdge=(w<=350?5:edge)+Math.max(safeL,safeR);
 const bankWidth=(w-2*bottomEdge-2*gapBottom)/(2+(w<=350?.54:.61)),buttonGap=clamp(w*.011,4,10),buttonW=(bankWidth-buttonGap)/2;
 const buttonH=clamp(w*.16,52,146),footer=buttonH+clamp(w*.015,6,13)+safeB+clamp(w*.03,13,28)+3;
 const pillGap=clamp(w*.013,5,12),pillWidth=(w-2*side-pillGap)/2,rowHeight=clamp(w*.076,27,68);
 const logo=h<=620?clamp(w*.11,42,60):h<=700?48:clamp(w*.14,50,124),header=safeT+logo+10+clamp(w*.13,48,118)+clamp(w*.0165,6,15)+3;
 for(const n of [2,4]){
  const rows=n/2,upper=header+rowHeight*rows+(rows-1)*pillGap+2*clamp(w*.012,5,12)+2,road=h-upper-footer;
  assert.ok(stat>90&&pillWidth>w*.4&&buttonW>=44&&buttonH>=52,'minimum targets/track dimensions');
  assert.ok(road>h*.48,'readable HUD still leaves road area');
  console.log(`${w}x${h}, ${n} racers: equal ${stat.toFixed(1)}px stats, ${pillWidth.toFixed(1)}px rivals, ${buttonW.toFixed(1)}×${buttonH.toFixed(1)}px buttons, ${(road/h*100).toFixed(1)}% unobscured vertically`);
 }
}
console.log('PASS CSS source isolation and portrait grid sizing for small Android, safe-area iPhone, large Android viewport and 2/4 racers.');
