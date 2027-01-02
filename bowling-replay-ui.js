// The shot result must never obscure the actual replay. On a replay-worthy
// roll, announce it after the replay, over the peripheral pinsetter view.
export function bowlingFeedbackAt(shot,rollMs,replayMs,revealMs){
 return shot?.replay?rollMs+replayMs:revealMs;
}
