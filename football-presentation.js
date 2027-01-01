// Open team lineups for the shared results and champion screens. The roster
// canvases are rendered only on a result/lobby change, never in gameplay RAF.
import {worldCupFlag} from './world-cup-ui.js?v=6';
import {WORLD_CUP_COLOURS,nationName} from './online-relay/world-cup.js';
const element=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
export function teamInk(hex){
 const v=/^#([0-9a-f]{6})$/i.exec(hex||'');if(!v)return '#fffaf0';
 const channels=v[1].match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 const l=.2126*channels[0]+.7152*channels[1]+.0722*channels[2];
 return l>.28?'#132b3d':'#fffaf0';
}
function kitFlag(kit){
 if(!Object.hasOwn(WORLD_CUP_COLOURS,kit))return null;
 const flag=worldCupFlag(kit);flag.classList.add('fpFlag');return flag;
}
function button(label,action,cls='fpSecondary'){const b=element('button',cls,label);b.type='button';b.onclick=action;return b}
function driver(p,kit,side,opts,stats=true){
 const el=element('div','fpDriver'),canvas=element('canvas','fpCar');
 canvas.width=500;canvas.height=255;canvas.setAttribute('aria-label',(p.name||'Driver')+' car');
 const paint=p.color||opts.teamPaint(side),number=p.number??(p.captain?1:2);
 opts.drawCar(canvas,p.car,side,paint,opts.mirror??(side==='red'?-.99:.99),1,{teamLivery:true,color:paint,number,teamKitId:kit,relativeScale:true});
 const who=(p.name||'Driver')+(p.id===opts.you?' (YOU)':'');
 el.append(canvas,element('b','fpNumber','#'+number),element('strong','fpDriverName',who),element('small','fpVehicle',opts.vehicleName(p.car)));
 if(stats){
  const details=element('div','fpStats');
  for(const [n,label] of [[p.goals??0,'Goals'],[p.touches??0,'Touches']]){const stat=element('span','');stat.append(element('b','',String(n)),element('small','',label));details.append(stat)}
  el.append(details);
 }
 return el;
}
export function resultOutcome(team,winner,{worldCup=false}={}){
 if(!winner)return {title:'DRAW',description:worldCup?'Replay this round':'Level at full time'};
 return {title:winner===team?'WINNERS':'OPPOSITION',description:worldCup?(winner===team?'Round winner':'Eliminated'):winner===team?'Full-time winners':'Full time'};
}
export function renderFootballResults(root,match,{choices,you,teamPaint,drawCar,vehicleName,worldCup=false}){
 if(!root)return;
 const panel=element('div','fpResultPitch'),opts={you,teamPaint,drawCar,vehicleName};
 for(const side of ['red','blue']){
  const group=element('section','fpResultTeam '+side),kit=choices[side],paint=teamPaint(side);
  group.style.setProperty('--fp-team',paint);
  const heading=element('header','fpResultTeamHead'),outcome=resultOutcome(side,match.winner,{worldCup});
  const label=element('h2','',outcome.title);if(match.winner===side)label.classList.add('fpGold');
  heading.append(label,element('small','',outcome.description));
  const drivers=element('div','fpResultDrivers');
  const team=(match.cars||[]).filter(p=>p.team===side).sort((a,b)=>(a.number??99)-(b.number??99));
  drivers.style.setProperty('--fp-count',Math.max(1,team.length));
  for(const p of team)drivers.append(driver(p,kit,side,opts));
  group.append(heading,drivers);panel.append(group);
 }
 root.replaceChildren(panel);
}
export function renderResultScore(card,kit,paint,won){
 if(!card)return;card.style.setProperty('--team-ink',teamInk(paint));card.classList.toggle('fpScoreWinner',!!won);
 const old=card.querySelector('.fpFlag');if(old)old.remove();
 const flag=kitFlag(kit);if(flag){card.append(flag);card.classList.add('fpHasFlag')}else card.classList.remove('fpHasFlag');
}
export function renderFootballChampions(root,{nation,players,you,drawCar,vehicleName,teamPaint,online=false,host=false,mainLobby=false,roomCode='',onBack,onBracket,onNew,onCopy,ownsElite=false}){
 if(!root)return;root.replaceChildren();
 const stage=element('div','fpChampStage'),header=element('header','fpChampHeader');
 const badge=element('img','fpChampBadge');badge.src='menu-assets/world-cup-logo.webp?v=1';badge.alt='World Cup';
 const title=element('div','');title.append(element('small','','HANCOCK RACING CO. · CAR FOOTBALL'),element('h1','','WORLD CHAMPIONS!'));
 const meta=element('div','fpChampMeta');meta.append(element('strong','',nationName(nation).toUpperCase()),element('small','','WORLD CUP COMPLETE'));
 if(online&&roomCode&&onCopy){const label='CODE '+roomCode+' · COPY',copy=button(label,async()=>{if(await onCopy()){copy.textContent='✓ COPIED!';setTimeout(()=>{copy.textContent=label},1500)}},'fpCopy');meta.append(copy)}
 header.append(badge,title,meta);stage.append(header);
 const pitch=element('div','fpChampPitch');
 const roster=players.filter(p=>p.team==='red').sort((a,b)=>(a.number??99)-(b.number??99)).slice(0,2);
 // Gold confetti is a fixed decorative strip; no extra animation loop.
 const confetti=element('div','fpConfetti');confetti.setAttribute('aria-hidden','true');
 for(let i=0;i<44;i++){const bit=element('i','');bit.style.cssText='left:'+((i*37.2)%100)+'%;top:'+((i*13.42)%88)+'%;background:'+['#eec559','#ffedaa','#c98d2a'][i%3]+';transform:rotate('+i*51+'deg)';confetti.append(bit)}
 pitch.append(confetti);
 if(roster[0])pitch.append(driver(roster[0],nation,'red',{you,drawCar,teamPaint,vehicleName,mirror:-.99},false));else pitch.append(element('div',''));
 const hero=element('div','fpChampHero'),heroBadge=element('img','');heroBadge.src=badge.src;heroBadge.alt='';
 hero.append(heroBadge,element('h2','fpGold',nationName(nation).toUpperCase()+' WIN!'),kitFlag(nation)||element('span',''),element('small','','THREE ROUNDS · ONE CHAMPION'));pitch.append(hero);
 if(roster[1])pitch.append(driver(roster[1],nation,'red',{you,drawCar,teamPaint,vehicleName,mirror:.99},false));else pitch.append(element('div',''));
 stage.append(pitch);
 const awards=element('div','fpAwards');
 function award(icon,kicker,label){const tile=element('div','fpAward'),text=element('div','');text.append(element('small','fpGold',kicker),element('strong','',label));tile.append(icon,text);awards.append(tile)}
 award(element('span','fpGoldSample'),'CHAMPION FINISH','WC Champ · Gold paint');
 award(kitFlag(nation)||element('span',''),'CHAMPION LIVERY',nationName(nation)+' National Kit');
 if(online&&ownsElite){const img=element('img','fpElite');img.src='menu-assets/world-cup-online-champion.svg';img.alt='';award(img,'ONLINE EXCLUSIVE','World Cup Elite')}
 stage.append(awards);
 const footer=element('footer','fpChampFooter');
 footer.append(button(online?(host&&mainLobby?'‹ Main lobby':'‹ Leave room'):'‹ Football modes',onBack),button('View bracket',onBracket),host?button('New Cup ›',onNew,'fpPrimary'):element('span','fpWaiting','Waiting for host'));
 stage.append(footer);root.append(stage);
}
