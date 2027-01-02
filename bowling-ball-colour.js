// Match the selected road-car body paint, even if a livery overrides the
// saved base colour. The shared resin texture still supplies its marbling.
import {CHAMPION_GOLD,CHAMPION_SKIN,ONLINE_CHAMPION_GOLD,ONLINE_CHAMPION_SKIN,MR_BEAN_SKIN,MR_BEAN_YELLOW,footballKitPaint} from './champion-livery.js?v=6';
import {GOLD_PAINT_COLOUR} from './world-cup-rewards.js?v=2';
export function bowlingBallColour(p){
 const skin=p?.skin;
 if(p?.car==='porsche911'&&skin==='porsche-carrera-green')return '#f6f3eb';
 if(p?.car==='mini'&&skin==='mini-rally-26')return '#c7212b';
 if(skin===ONLINE_CHAMPION_SKIN)return ONLINE_CHAMPION_GOLD;
 if(skin===MR_BEAN_SKIN&&p?.car==='mini')return MR_BEAN_YELLOW;
 const kit=footballKitPaint(skin);if(kit)return kit;
 if(skin===CHAMPION_SKIN)return CHAMPION_GOLD;
 if(p?.paintFinish==='gold')return GOLD_PAINT_COLOUR;
 return typeof p?.color==='string'&&/^#[0-9a-f]{6}$/i.test(p.color)?p.color:'#c9ad16';
}
