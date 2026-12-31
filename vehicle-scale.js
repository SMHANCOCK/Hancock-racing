// Real-world road-car size calibration. Shared by the browser and relay.
// [nominal length, body width (without mirrors), height, stock blueprint
// length, height, full width] in metres. The reference is the stock model;
// liveries, roof racks, team numbers and optional wings cannot rescale cars.
// Uniform per-car calibration preserves body shape, wheel roundness and
// registered proportions. The existing .89 world scale and circuit
// enlargement are common to the whole roster, never per-car zoom factors.
export const ROAD_WORLD_SCALE=.89;
export const ROAD_VEHICLE_SPECS=Object.freeze(Object.fromEntries(Object.entries({
 mx5:[3.98,1.68,1.23,4.04367681,1.218,1.872],
 mini:[3.05,1.41,1.35,3.20997009,1.42321311,1.565],
 clio:[3.712,1.641,1.365,3.80761644,1.48389789,1.795],
 zx:[4.07,1.7,1.4,4.17132122,1.421,1.832],
 sport:[4.78,1.89,1.48,4.89882153,1.59428571,2.14],
 mr2:[4.17,1.695,1.24,4.24488,1.249,1.905],
 estate:[4.84,1.89,1.5,4.94908742,1.60886957,2.14],
 fiesta:[3.97,1.72,1.46,4.08395985,1.53566667,1.916],
 focus:[4.34,1.84,1.454,4.43898767,1.51433333,2.068],
 p406:[4.615,1.78,1.354,4.72798967,1.358,1.968],
 synergy:[4.45,1.83,1.72,4.55018304,1.745,1.982],
 galaxy:[4.82,1.885,1.77,4.91199998,1.82932558,2.14],
 tiguan:[4.426,1.809,1.703,4.52478891,1.75892424,2.076],
 midget:[3.6,1.39,1.13,3.523,1.169,1.504],
 aygo:[3.405,1.615,1.465,3.50969126,1.54789238,1.844],
 impreza:[4.34,1.77,1.405,4.449,1.405,1.918],
 a1:[3.973,1.746,1.422,4.086098,1.42028535,1.924],
 f40:[4.358,1.97,1.13,4.436,1.13,2.042],
 modely:[4.79,1.92,1.624,4.88152458,1.626,2.104],
 skyline:[4.6,1.785,1.368,4.72912063,1.365,1.943],
 mclarenf1:[4.287,1.82,1.14,4.37961159,1.14,1.936],
 etype:[4.463,1.664,1.232,4.54739158,1.227,1.656],
 countach:[4.14,2,1.07,4.181,1.071,2.03390968],
 porsche911:[4.147,1.652,1.32,4.206,1.32,1.722],
 veyron:[4.462,1.998,1.204,4.56786376,1.20205527,2.036],
 db9:[4.697,1.875,1.282,4.7581227,1.282,2.05],
 shelbygt500:[4.74,1.801,1.311,4.81388002,1.311,1.81875241],
 gt40:[4.1783,1.778,1.0287,4.27277686,1.03825955,1.846],
 enzo:[4.702,2.035,1.147,4.805,1.147,2.034],
 chiron:[4.544,2.038,1.212,4.64914017,1.23041546,2.224],
}).map(([id,row])=>[id,Object.freeze(row)])));
export function vehicleWorldScale(id){
 const v=ROAD_VEHICLE_SPECS[id];return v?ROAD_WORLD_SCALE*v[0]/v[3]:ROAD_WORLD_SCALE;
}
export const ROAD_COLLISION_DIMS=Object.freeze(Object.fromEntries(Object.entries(ROAD_VEHICLE_SPECS).map(([id,v])=>[id,Object.freeze([v[5]*vehicleWorldScale(id),v[0]*ROAD_WORLD_SCALE])])));
// For comparisons in the same scene. Per-car detail/garage views may zoom
// to fit, but a lineup must use a shared camera scale.
export const ROAD_MAX_LENGTH=Math.max(...Object.values(ROAD_VEHICLE_SPECS).map(v=>v[0]));
export function roadCollisionDims(id){return ROAD_COLLISION_DIMS[id]||ROAD_COLLISION_DIMS.fiesta}
