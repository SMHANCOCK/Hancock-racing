// Game-scale, hand-traced interpretation of the supplied marked road loop.
// World coordinates are local and fictional: no private addresses or map imagery.
// Start on the wide A265 approach, turn at the eastern junction, run down the
// residential lane, go through the wooded cut-through and rejoin the main road.
const SKETCH=[
 [500,1145,'main'],[498,1070,'main'],[502,978,'main'],[505,900,'main'],[516,820,'main'],[525,743,'main'],[531,687,'main'],[550,639,'main'],[571,583,'main'],[590,528,'main'],[596,494,'main'],[577,476,'junction'],[555,474,'lane'],[527,504,'lane'],[490,540,'lane'],[450,587,'lane'],[419,636,'lane'],[404,690,'lane'],[389,739,'lane'],[370,803,'lane'],[350,870,'lane'],[334,945,'lane'],[318,1016,'alley-entry'],[307,1039,'alley'],[295,1069,'alley'],[281,1109,'alley-exit'],[253,1173,'lane'],[229,1218,'lane'],[199,1251,'lane'],[170,1280,'junction'],[207,1304,'lane'],[247,1332,'lane'],[284,1347,'lane'],[328,1337,'lane'],[371,1326,'lane'],[418,1329,'lane'],[469,1326,'junction'],[501,1313,'junction'],[509,1283,'main'],[503,1250,'main'],[493,1206,'main']
];
const norm=t=>((t%1)+1)%1,lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=t=>t*t*(3-2*t);
const scale=.56;
const raw=SKETCH.map(([x,z,tag])=>({x:(x-383)*scale,z:(z-914)*scale,tag}));
const d=[0];for(let i=0;i<raw.length;i++){const a=raw[i],b=raw[(i+1)%raw.length];d.push(d[i]+Math.hypot(b.x-a.x,b.z-a.z))}
const total=d.at(-1);
export const HEATHFIELD_LENGTH=total;
// Equal-distance control points give more useful checkpoints and start-grid spacing.
const count=Math.round(total/12);
export const HEATHFIELD_POINTS=Object.freeze(Array.from({length:count},(_,i)=>{
 const dist=total*i/count;let j=0;while(j<raw.length-1&&d[j+1]<dist)j++;const a=raw[j],b=raw[(j+1)%raw.length],q=(dist-d[j])/(d[j+1]-d[j]);return Object.freeze([lerp(a.x,b.x,q),lerp(a.z,b.z,q)])
}));
const tAt=i=>d[i]/total;
export const HEATHFIELD_ALLEY=Object.freeze({approach:tAt(20),entry:tAt(23),exit:tAt(25),clear:tAt(27)});
export function heathfieldAlleyWeight(t){
 t=norm(t);const a=HEATHFIELD_ALLEY;
 if(t<a.approach||t>a.clear)return 0;
 if(t<a.entry)return smooth(clamp((t-a.approach)/(a.entry-a.approach),0,1));
 if(t<=a.exit)return 1;
 return 1-smooth(clamp((t-a.exit)/(a.clear-a.exit),0,1));
}
const firstJ=tAt(11),secondJ=tAt(37);
export const HEATHFIELD_WIDTH=14;
export function heathfieldMainRoad(t){t=norm(t);return t<firstJ-.012||t>secondJ+.013}
export function heathfieldWidth(t){
 t=norm(t);const mainOut=smooth(clamp((t-firstJ+.023)/.040,0,1)),mainIn=smooth(clamp((t-secondJ+.018)/.040,0,1));
 const base=lerp(HEATHFIELD_WIDTH,10.5,mainOut*(1-mainIn));
 return lerp(base,3.65,heathfieldAlleyWeight(t));
}
// The wooded path is deliberately single-file even for two small cars.
// The 3.65m visible corridor gives the widest road car room to negotiate bends.
export function heathfieldCenterLimit(t,halfVehicle=1.23){
 return Math.max(.24,Math.min(heathfieldWidth(t)*.5-halfVehicle,lerp(100,.37,heathfieldAlleyWeight(t))));
}
export function heathfieldSingleFile(t){return heathfieldAlleyWeight(t)>.65}
export const HEATHFIELD_SECTORS=Object.freeze([.14,.28,.41,.54,.68,.81,.93]);
export const HEATHFIELD_GUIDE_TURNS=Object.freeze([
 {name:'Fiveways Junction',t:tAt(11),direction:1},
 {name:'Wooded Alley',t:tAt(23),direction:-1},
 {name:'Firwood Bend',t:tAt(29),direction:1},
 {name:'High Street Junction',t:tAt(37),direction:1}
]);
// Approximate local hill: high eastern junction, low western junction, and a
// softer dip/crest along the residential lane. Not a surveyed terrain model.
// Smooth ground/road share this exact equation; slopes remain under 12%.
export function heathfieldElevation(x,z){
 const q=clamp((246-z)/490,0,1),crest=27*smooth(q),small=1.6*Math.sin(q*Math.PI*2)*Math.exp(-Math.pow((x+45)/130,2));
 return crest+small;
}
// Same reference used in test fixtures and for scenery placement.
export function heathfieldFrame(t){
 const pts=HEATHFIELD_POINTS,n=pts.length;
 function sample(v){const f=norm(v)*n,i=Math.floor(f),u=f-i,a=pts[(i-1+n)%n],b=pts[i],c=pts[(i+1)%n],d=pts[(i+2)%n];const coord=k=>.5*(2*b[k]+(-a[k]+c[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(-a[k]+3*b[k]-3*c[k]+d[k])*u*u*u);const x=coord(0),z=coord(1);return {x,z,y:heathfieldElevation(x,z)}}
 const p=sample(t),a=sample(t-.0002),b=sample(t+.0002),l=Math.hypot(b.x-a.x,b.z-a.z)||1,tan={x:(b.x-a.x)/l,y:0,z:(b.z-a.z)/l};return {p,tan,normal:{x:-tan.z,y:0,z:tan.x},grade:(b.y-a.y)/l};
}
// Body tilt uses its actual world heading, including a reversing car or a
// remote car between network samples. No nearest-point scan in render tick.
export function heathfieldPitch(x,z,yaw){
 const dx=Math.sin(yaw),dz=Math.cos(yaw);
 return -Math.atan2(heathfieldElevation(x+dx,z+dz)-heathfieldElevation(x-dx,z-dz),2);
}
