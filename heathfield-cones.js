import {heathfieldElevation} from './heathfield-route.js?v=11';
import {HEATHFIELD_CLOSURE_CONES} from './heathfield-cone-sites.js?v=1';
import {createCircuitConeField} from './topgear-track.js?v=8';
export function createHeathfieldConeField(THREE,scene){
 return createCircuitConeField(THREE,scene,HEATHFIELD_CLOSURE_CONES,{ground:(x,z)=>heathfieldElevation(x,z)-.13,street:true});
}
