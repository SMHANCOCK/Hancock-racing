// Race distances are metres internally; the lobby's existing laps field is
// the mile setting only for the distance-race event, preserving older rooms.
export const MOTORWAY_RACE_TRACK='motorway-race', METRES_PER_MILE=1609.344;
// 200 mph exactly, in the metres/second used by the simulation and relay.
export const MOTORWAY_MAX_SPEED=200*METRES_PER_MILE/3600;
export const capMotorwaySpeed=speed=>Math.max(0,Math.min(MOTORWAY_MAX_SPEED,speed));
export const motorwayThrottleTarget=(cruise,difficulty)=>capMotorwaySpeed(cruise+7+difficulty*(MOTORWAY_MAX_SPEED-63.6));
export const MOTORWAY_IMPACT_COOLDOWN=.8, MOTORWAY_IMPACT_STUN=.45;
export const MOTORWAY_RACE_MILES=Object.freeze([1,3,5]);
export const isMotorwayTrack=id=>id==='motorway'||id===MOTORWAY_RACE_TRACK;
export const raceMiles=value=>MOTORWAY_RACE_MILES.includes(Number(value))?Number(value):3;
export const raceTarget=value=>raceMiles(value)*METRES_PER_MILE;
export const milesText=metres=>(Math.max(0,metres)/METRES_PER_MILE).toFixed(2)+' mi';
export const laneTargetScrub=steer=>Math.min(1.25,Math.max(0,Math.abs(steer)-.85)*.26);
export const laneSpeedScrub=(speed,steer,dt)=>Math.max(0,speed-Math.max(0,Math.abs(steer)-.85)*.18*dt);
export const trafficImpactSpeed=speed=>Math.max(0,Math.min(30,speed*.42));
export const rankDistanceRace=(racers)=>[...racers].sort((a,b)=>Number(a.finish==null)-Number(b.finish==null)||(a.finish!=null&&b.finish!=null?a.finish-b.finish:0)||(b.s??0)-(a.s??0)||String(a.id).localeCompare(String(b.id)));
