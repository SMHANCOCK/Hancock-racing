// Free original period paint schemes, only available on their intended model.
// One shared allowlist for local garage, saved accounts and the online relay.
export const FREE_VEHICLE_LIVERIES=Object.freeze({
 'gt40-gulf':'gt40',
 'mini-rally-26':'mini',
 'porsche-carrera-green':'porsche911',
 'veyron-black-orange':'veyron',
 'veyron-blue-black':'veyron',
});
export const isFreeVehicleSkin=skin=>Object.hasOwn(FREE_VEHICLE_LIVERIES,skin);
export const freeVehicleSkinAllowed=(skin,car)=>isFreeVehicleSkin(skin)&&FREE_VEHICLE_LIVERIES[skin]===car;
export const FREE_VEHICLE_LIVERY_IDS=Object.freeze(Object.keys(FREE_VEHICLE_LIVERIES));
