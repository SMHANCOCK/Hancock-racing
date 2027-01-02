// Event Cup draws exactly three distinct party events. A host supplies only the
// cup type, never the actual random draw; the authoritative room stores it.
export const EVENT_CUP_TRACKS=Object.freeze(['football','shuffleboard','bowling','bombtag']);
export const EVENT_CUP_BADGE='menu-assets/event-cup-logo.webp?v=2';
export const EVENT_CUP_ART='hancock-track-art/event-cup.webp?v=2';
export const isEventCup=t=>t?.cupType==='event'||t?.definition==='event'||t?.tournamentType==='event';
export function drawEventCupEvents(rng=Math.random){
 const tracks=[...EVENT_CUP_TRACKS];
 for(let i=tracks.length-1;i>0;i--){const j=Math.min(i,Math.max(0,Math.floor(rng()*(i+1))));[tracks[i],tracks[j]]=[tracks[j],tracks[i]]}
 return tracks.slice(0,3).map(track=>({track,laps:1}));
}
export function cupName(t){return isEventCup(t)?'Event Cup':'Sunset Cup'}
export function cupBadge(t){return isEventCup(t)?EVENT_CUP_BADGE:'menu-assets/sunset-cup-logo.svg?v=2'}
export function cupArt(t){return isEventCup(t)?EVENT_CUP_ART:'hancock-track-art/sunset-cup.webp'}
