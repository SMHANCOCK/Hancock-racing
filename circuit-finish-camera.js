// A repeating single-player camera director. All values are local to the
// finished car: this never alters simulation, network state or the score.
const TAU=Math.PI*2;
const shots=[
 {at:0,angle:Math.PI,radius:10.5,height:5.8,lookAhead:3.4},
 {at:4.3,angle:Math.PI,radius:10.5,height:5.8,lookAhead:3.4},
 {at:6.2,angle:TAU,radius:8.8,height:3.5,lookAhead:.2},
 {at:10.6,angle:TAU,radius:8.8,height:3.5,lookAhead:.2},
 {at:12.4,angle:TAU+Math.PI*.29,radius:10.4,height:4.1,lookAhead:.1},
 {at:16.8,angle:TAU+Math.PI*.65,radius:11.7,height:5.1,lookAhead:1},
 {at:19,angle:Math.PI*3,radius:10.5,height:5.8,lookAhead:3.4}
];
export const FINISH_CAMERA_PERIOD=shots.at(-1).at;
export function finishCameraShot(seconds,{reducedMotion=false}={}){
 const t=reducedMotion?0:((Math.max(0,Number(seconds)||0)%FINISH_CAMERA_PERIOD)+FINISH_CAMERA_PERIOD)%FINISH_CAMERA_PERIOD;
 const end=shots.findIndex(p=>p.at>t),b=shots[end>0?end:1],a=shots[end>0?end-1:0];
 const f=Math.max(0,Math.min(1,(t-a.at)/(b.at-a.at))),ease=f*f*(3-2*f);
 const blend=k=>a[k]+(b[k]-a[k])*ease;
 const angle=blend('angle'),radius=blend('radius');
 // An orbit arc, never a linear slide through the body of the vehicle.
 return {forward:Math.cos(angle)*radius,side:Math.sin(angle)*radius,height:blend('height'),lookAhead:blend('lookAhead'),lookHeight:1.2};
}
