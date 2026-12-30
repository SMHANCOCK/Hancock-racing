// Keep a moving rival in reach without teleporting cars or boosting leaders.
// Engage well beyond slipstream range; stay active until reaching the wake.
export const CATCHUP_START=64,CATCHUP_END=34,CATCHUP_MAX_SPEED=83.5,CATCHUP_MAX_BOOST=32;
export function motorwayCatchupStep(previous,{racers=[],driverId,baseTarget,braking=false,draftStrength=0,dt,enabled=true}){
 const off={engaged:false,boost:0,acceleration:0,gap:null};
 if(!enabled||braking||draftStrength>.055||!Number.isFinite(baseTarget))return off;
 const me=racers.find(r=>r.id===driverId&&!r.out);
 if(!me||!Number.isFinite(me.s))return off;
 const ahead=racers.filter(r=>r.id!==driverId&&!r.out&&Number.isFinite(r.s)&&Number.isFinite(r.speed)&&r.s>me.s).sort((a,b)=>a.s-b.s)[0];
 if(!ahead||ahead.speed<20)return off;
 const gap=ahead.s-me.s;
 if(gap<=CATCHUP_END||(!previous?.engaged&&gap<CATCHUP_START))return off;
 // Match the closest rival, adding a controlled closing speed. The closing
 // margin fades near the wake, so the assist cannot propel a pass.
 const closure=2+Math.min(10,Math.max(0,(gap-CATCHUP_END)/7));
 const desired=Math.max(0,Math.min(CATCHUP_MAX_BOOST,CATCHUP_MAX_SPEED-baseTarget,ahead.speed+closure-baseTarget));
 const prior=Math.min(Math.max(0,Number(previous?.boost)||0),CATCHUP_MAX_BOOST);
 const ease=1-Math.exp(-Math.max(0,Math.min(.1,Number(dt)||0))*(desired>prior?1.8:3.5));
 const boost=Math.max(0,Math.min(CATCHUP_MAX_SPEED-baseTarget,prior+(desired-prior)*ease));
 return {engaged:true,boost,acceleration:Math.min(5,boost*.23),gap};
}
