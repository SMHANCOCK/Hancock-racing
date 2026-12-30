// Secret models remain in the shared mesh roster for authorised remote
// competitors. Only a local chooser / favourite is gated by account awards.
import {currentAccount} from './account-client.js?v=3';
export const SECRET_VEHICLES=Object.freeze({aygo:'football-wins-5',impreza:'circuit-wins-10'});
export function canSelectVehicle(id,account=currentAccount()){
 return !Object.hasOwn(SECRET_VEHICLES,id)||account?.unlocks?.includes(SECRET_VEHICLES[id])===true;
}
export function selectableVehicleId(id,roster,fallback='fiesta',account=currentAccount()){
 const list=roster.map(v=>typeof v==='string'?v:v.id);
 if(list.includes(id)&&canSelectVehicle(id,account))return id;
 if(list.includes(fallback)&&canSelectVehicle(fallback,account))return fallback;
 return list.find(v=>canSelectVehicle(v,account))||fallback;
}
export function revealVehicleTile(tile,blocked=false,account=currentAccount()){
 const id=tile.dataset.vehicle,allowed=!blocked&&canSelectVehicle(id,account);
 tile.hidden=!allowed;tile.disabled=!allowed;
 if(!allowed)tile.style.display='none';else tile.style.removeProperty('display');
 return allowed;
}
