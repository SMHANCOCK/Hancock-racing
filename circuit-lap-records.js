// One session per circuit race. Times are in integer milliseconds, matching
// the account-season leaderboard. An unavailable board is not an empty board.
export const LAP_CATEGORY='circuit_best_lap';
export function lapMilliseconds(seconds){
 const ms=Math.round(seconds*1000);
 return Number.isSafeInteger(ms)&&ms>5000&&ms<=3600000?ms:null;
}
export function createCircuitLapRecords({personal=Infinity,username='',ranked=false}={}){
 let best=Infinity,personalBest=Number.isFinite(personal)&&personal>0?personal:Infinity;
 let baseline,record=Infinity,earnedPersonal=false;
 return {
  get personal(){return personalBest},get best(){return best},
  get award(){return Number.isFinite(record)?'TRACK RECORD':earnedPersonal?'PERSONAL BEST':''},
  get awardTime(){return Number.isFinite(record)?record:best},
  get candidate(){return ranked&&baseline!==undefined&&best<baseline?best:null},
  setPersonal(value){if(Number.isFinite(value)&&value>0)personalBest=Math.min(personalBest,value)},
  setBoard(entries){if(baseline!==undefined||!Array.isArray(entries))return;
   if(!entries.length)baseline=Infinity;
   else if(Number.isFinite(entries[0]?.value)&&entries[0].value>0)baseline=entries[0].value;
  },
  lap(seconds){
   const ms=lapMilliseconds(seconds);if(ms===null)return null;
   const runBest=ms<best,personalBested=ms<personalBest;
   best=Math.min(best,ms);personalBest=Math.min(personalBest,ms);
   earnedPersonal ||= personalBested;
   return {ms,runBest,personalBest:personalBested,recordPace:ranked&&baseline!==undefined&&ms<baseline&&runBest};
  },
  confirm(entries,ms){
   // Strict improvement over the pre-run board, then confirmation that the
   // actual saved leader is this account at the exact completed lap time.
   if(!ranked||baseline===undefined||!Number.isFinite(ms)||ms>=baseline||ms>=record)return false;
   const first=entries?.[0];
   if(first?.value!==ms||String(first.username).toLowerCase()!==username.toLowerCase())return false;
   record=ms;return true;
  }
 };
}

// Race-only fastest lap is separate from the shared account leaderboard.
// A tie is not an exclusive fastest lap; unfinished laps never count.
export function fastestRaceLap(own,rivals=[]){
 if(!Number.isFinite(own)||own<=5000)return null;
 return rivals.some(v=>Number.isFinite(v)&&v>5000&&v<=own)?null:own;
}
// Bots run the same race clock as the player. Only a new completed lap
// counts, not a backwards/forwards collision across the finish line.
export function updateBotLapTime(bot,seconds,target){
 if(!Number.isFinite(seconds)||!(bot.lap>bot.timedLap)||bot.timedLap>=target+1)return false;
 const ms=lapMilliseconds(seconds-bot.timedLapStart);
 bot.timedLap=Math.min(bot.lap,target+1);bot.timedLapStart=seconds;
 if(ms===null||ms>=bot.bestLapMs)return false;
 bot.bestLapMs=ms;return true;
}
