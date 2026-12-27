import {createTransport} from './garage-transport.js?v=1';
export function installLAN(game){
 const $=id=>document.getElementById(id);
 const state={session:null,room:null,round:0,clockOffset:0,connected:false,active:false,finished:false,pending:false,timer:0,failures:0,epoch:0,editing:false};
 const remote=new Map();
 const transport=createTransport();let wakeLock=null;let wakePending=false;
 async function keepAwake(){if(!state.connected||document.hidden||wakePending||wakeLock&&!wakeLock.released)return;wakePending=true;try{const lock=await navigator.wakeLock?.request('screen');if(!state.connected){await lock?.release();return}wakeLock=lock}catch{}finally{wakePending=false}}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)keepAwake()});
 const dialog=document.createElement('section');dialog.id='lanDialog';dialog.hidden=true;dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.innerHTML='<div class="lanPanel"><div class="lanTop"><button id="lanBack" class="lanSecondary">← BACK</button><div class="lanHeading"><img id="lanSelectionLogo" class="lanSelectionLogo" alt="Hancock Racing Co."><small class="lanKicker">LAN RACE</small><strong id="lanTitle">LAN MODE</strong></div><span id="lanBadge"><span class="lanBadgeText">LOCAL NETWORK</span><svg class="lanNetworkIcon" viewBox="0 0 72 64" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="26" y="5" width="20" height="16" rx="1"/><path d="M36 21v10M30 25h12M36 31H13v9M36 31h23v9"/><rect x="3" y="40" width="20" height="16" rx="1"/><rect x="49" y="40" width="20" height="16" rx="1"/><path d="M13 56v5M7 61h12M59 56v5M53 61h12"/></svg></span></div><div id="lanBody"></div><p id="lanMessage" role="status"></p></div>';document.body.append(dialog);
 const body=$('lanBody'),message=$('lanMessage');
 const logoSrc=document.querySelector('#menu .hancockLogo')?.getAttribute('src');if(logoSrc)$('lanSelectionLogo').src=logoSrc;
 function say(s=''){message.textContent=s}
 function page(title,html){const selecting=title==='LAN MODE';dialog.classList.toggle('lanSelection',selecting);dialog.classList.toggle('lanJoinScreen',title==='JOIN GAME');dialog.hidden=false;$('lanTitle').textContent=selecting?'SELECT HOST OR JOIN':title;body.innerHTML=html;say()}
 function button(id,fn){$(id).onclick=fn}
 async function request(action,extra={}){
   const start=Date.now(),data=await transport.request(action,extra);
   if(data.serverTime)state.clockOffset=data.serverTime-(start+Date.now())/2;
   return data;
 }
 function profile(){return game.profile()}
 const carRow='<div class="lanCarRow"><div><i class="carPaintDot" id="lanCarPaint"></i><strong id="lanCarName"></strong></div><button id="lanChangeCar" class="lanSecondary" type="button">CHANGE CAR / COLOUR →</button></div>';
 function refreshCarRow(){const p=profile(),name=$('lanCarName'),paint=$('lanCarPaint');if(name)name.textContent=p.carName;if(paint)paint.style.background=p.color;
  const badge=$('lanJoinCarBadge'),preview=$('lanJoinCarPreview');if(!badge||!preview)return;
  const card=game.carCard?.(p.car,p.color,preview);if(!card)return;
  if(badge.getAttribute('src')!==card.logo)badge.src=card.logo;badge.alt=card.manufacturer;badge.dataset.brand=card.brand;
  $('lanJoinManufacturer').textContent=card.manufacturer;$('lanJoinModel').textContent=card.model;
 }
 function wireCarRow(){refreshCarRow();button('lanChangeCar',editCar)}
 async function editCar(){
  if(state.editing||state.active)return;const lobby=state.connected,epoch=state.epoch;
  state.editing=true;if(lobby)updateLobby(state.room);
  try{
   if(lobby&&state.room?.players.find(p=>p.id===state.room.you)?.ready){if(!await command('ready',{ready:false}))return;if(epoch!==state.epoch||state.active)return;}
   const pick=await game.chooseCar();if(!pick)return;
   if(lobby){if(epoch!==state.epoch||!state.connected||state.room.phase!=='lobby')return;await command('loadout',{car:pick.id,color:pick.color})}
   else if(!state.connected)game.setCar(pick.id,pick.color);
  }finally{state.editing=false;if(state.connected&&state.room?.phase==='lobby')updateLobby(state.room);else refreshCarRow()}
 }

 async function open(){
   page('LAN MODE','<div class="lanChoices"><button id="lanHost" class="lanChoice" type="button"><svg class="lanCheckMotif" viewBox="0 0 480 300" aria-hidden="true"><g fill="currentColor"><path d="M0 152Q80 38 180 46Q218 48 245 65Q156 52 95 116Z"/><path d="M0 199Q48 143 95 116Q135 132 157 151Q65 191 0 285Z"/><path d="M95 116Q139 85 187 82L217 106Q183 122 157 151Z"/><path d="M157 151Q183 122 217 106L251 131Q218 156 193 185Z"/><path d="M187 82Q216 74 245 65L280 87Q242 94 217 106Z"/><path d="M0 299Q34 235 83 206L110 236Q78 263 57 299Z"/><path d="M83 206Q122 173 157 151L193 185Q154 208 110 236Z"/></g></svg><div class="lanChoiceContent"><svg class="lanChoiceIcon" viewBox="0 0 92 84" aria-hidden="true"><path d="M15 76 32 8" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M31 10C48 3 61 27 84 15L75 60C54 70 42 45 20 52Z" fill="currentColor"/><g fill="#bd050a"><path d="M32 12C38 10 44 12 50 15L46 27C40 24 35 22 29 24Z"/><path d="M64 20C71 22 77 20 83 17L80 30C73 33 67 33 61 30Z"/><path d="M46 27C51 30 56 32 61 32L58 45C53 44 47 41 42 38Z"/><path d="M26 37C32 35 37 36 42 38L38 49C32 47 27 47 22 50Z"/><path d="M58 45C63 48 70 48 76 45L74 58C67 61 61 61 55 57Z"/></g></svg><strong>HOST GAME</strong><small>CREATE A MATCH FOR YOUR FRIENDS</small><b>SELECT →</b></div></button><button id="lanJoin" class="lanChoice" type="button"><svg class="lanCheckMotif" viewBox="0 0 480 300" aria-hidden="true"><g fill="currentColor"><path d="M0 152Q80 38 180 46Q218 48 245 65Q156 52 95 116Z"/><path d="M0 199Q48 143 95 116Q135 132 157 151Q65 191 0 285Z"/><path d="M95 116Q139 85 187 82L217 106Q183 122 157 151Z"/><path d="M157 151Q183 122 217 106L251 131Q218 156 193 185Z"/><path d="M187 82Q216 74 245 65L280 87Q242 94 217 106Z"/><path d="M0 299Q34 235 83 206L110 236Q78 263 57 299Z"/><path d="M83 206Q122 173 157 151L193 185Q154 208 110 236Z"/></g></svg><div class="lanChoiceContent"><svg class="lanChoiceIcon" viewBox="0 0 96 84" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="48" cy="23" r="17"/><path d="M21 72v-5c2-18 14-26 27-26s25 8 27 26v5M25 15a12 12 0 1 0-8 22M71 15a12 12 0 1 1 8 22M20 43C8 45 3 55 3 66M76 43c12 2 17 12 17 23"/></svg><strong>JOIN GAME</strong><small>FIND HOSTED MATCHES ON YOUR WI-FI</small><b>SELECT →</b></div></button></div>');
   button('lanHost',()=>path('host'));button('lanJoin',()=>path('join'));
 }
 async function path(kind){
   if(typeof RTCPeerConnection==='undefined'){say('This browser does not support peer-to-peer racing. Try Chrome or Safari.');return}
   if(!game.isSunset()){game.reloadSunset(kind);return}
   if(kind==='host')showHost();else showJoin();
 }
 function showHost(){
   page('HOST GAME','<div class="lanIntro"><h2>SUNSET RACEWAY</h2><p>3 laps · Up to 4 racers · No AI</p><p class="lanHint">Keep this phone and game open while hosting.</p><label for="lanName">RACER NAME</label><input id="lanName" maxlength="24" autocomplete="nickname">'+carRow+'<button id="lanCreate">CREATE MATCH →</button></div>');
   $('lanName').value=profile().name;wireCarRow();
   button('lanCreate',()=>enter('host',{...profile(),name:$('lanName').value.trim()}));
 }
 function showJoin(){
   page('JOIN GAME',"<div class=\"lanJoinContent\"><div class=\"lanJoinRacer\"><label for=\"lanName\">RACER NAME</label><input id=\"lanName\" maxlength=\"24\" autocomplete=\"nickname\" placeholder=\"Enter your racing name\"></div><div class=\"lanJoinCar\"><div class=\"lanJoinCarLabel\">SELECTED CAR</div><img id=\"lanJoinCarBadge\" class=\"lanJoinCarBadge\" alt=\"\"><div class=\"lanJoinCarIdentity\"><small id=\"lanJoinManufacturer\"></small><strong id=\"lanJoinModel\"></strong></div><canvas id=\"lanJoinCarPreview\" width=\"360\" height=\"170\" aria-label=\"Selected vehicle in your chosen colour\"></canvas><div class=\"lanJoinChange\"><button id=\"lanChangeCar\" class=\"lanSecondary\" type=\"button\">✎ CHANGE CAR / COLOUR →</button></div></div><section class=\"lanJoinMatches\"><div class=\"lanListHead\"><strong>AVAILABLE MATCHES</strong><button id=\"lanRefresh\" class=\"lanSecondary\" type=\"button\">↻ REFRESH</button></div><div id=\"lanRooms\" aria-live=\"polite\"></div></section><p class=\"lanJoinWifi\"><svg aria-hidden=\"true\" viewBox=\"0 0 32 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"3\" stroke-linecap=\"round\"><path d=\"M2 6a22 22 0 0 1 28 0M7 12a14 14 0 0 1 18 0M12 18a6 6 0 0 1 8 0\"/><circle cx=\"16\" cy=\"22\" r=\"1\" fill=\"currentColor\" stroke=\"none\"/></svg>CONNECT TO THE SAME WI-FI AS THE HOST.</p></div>");
   $('lanName').value=profile().name;wireCarRow();
   button('lanRefresh',refreshRooms);refreshRooms();
 }
 function roomNotice(list,title,detail=''){
  list.replaceChildren();const notice=document.createElement('div');notice.className='lanRoomNotice';
  const icon=$('lanBadge').querySelector('svg')?.cloneNode(true);if(icon){icon.removeAttribute('class');notice.append(icon)}
  const titleEl=document.createElement('strong');titleEl.textContent=title;notice.append(titleEl);
  if(detail){const hint=document.createElement('p');hint.textContent=detail;notice.append(hint)}list.append(notice);
 }
 async function refreshRooms(){
   const list=$('lanRooms'),refresh=$('lanRefresh');if(!list||state.pending)return;
   const epoch=++state.epoch;state.pending=true;refresh.disabled=true;roomNotice(list,'SEARCHING FOR MATCHES…');say();
   try{
    const {rooms}=await request('rooms');if(epoch!==state.epoch||!list.isConnected)return;
    list.replaceChildren();
    if(!rooms.length){roomNotice(list,'NO AVAILABLE MATCHES','Ask a friend to host a game, then refresh.');return}
    for(const r of rooms){
     const b=document.createElement('button');b.className='lanRoom';const info=document.createElement('span'),label=document.createElement('strong'),desc=document.createElement('small');label.textContent=r.host+'’s match';desc.textContent='SUNSET RACEWAY · 3 LAPS';info.append(label,desc);
     const count=document.createElement('span');count.textContent=r.count+' / 4  JOIN →';b.append(info,count);
     b.onclick=()=>enter('join',{...profile(),name:$('lanName').value.trim(),slot:r.slot,match:r.match});list.append(b);
    }
   }catch(e){if(epoch===state.epoch&&list.isConnected)roomNotice(list,'COULD NOT FIND MATCHES',e.message)}
   finally{if(epoch===state.epoch){state.pending=false;refresh.disabled=false}}
 }
 async function enter(action,data){
   if(state.pending||state.editing)return;if(!data.name){say('Enter your racer name.');return}
   const epoch=++state.epoch;state.pending=true;say(action==='host'?'Creating match…':'Connecting to the host…');
   try{const r=await request(action,data);if(epoch!==state.epoch)return;state.session={code:r.code};state.connected=true;state.failures=0;state.room=r;state.finished=false;showLobby(r);keepAwake();schedule()}catch(e){if(epoch===state.epoch)say(e.message)}finally{if(epoch===state.epoch)state.pending=false}
 }
 function renderPlayers(r,results=false){
   const list=$('lanPlayers');if(!list)return;const me=r.you;const items=results?[...r.players].sort((a,b)=>(a.finish??Infinity)-(b.finish??Infinity)||(b.state?.progress??0)-(a.state?.progress??0)):r.players;
   list.replaceChildren();for(const [i,p] of items.entries()){const row=document.createElement('div');row.className='lanPlayer';const color=document.createElement('i');color.style.background=p.color;const name=document.createElement('strong');name.textContent=(results?(i+1)+'. ':'')+p.name+(p.id===me?' (YOU)':'');const car=document.createElement('small');car.textContent=game.carName(p.car);const status=document.createElement('b');status.className=p.ready?'ready':'';status.textContent=results?(p.finish!==null?game.format(p.finish/1000):'RACING'):(p.host?'HOST · ':'')+(p.ready?'READY':'NOT READY');row.append(color,name,car,status);list.append(row)}
 }
 function showLobby(r){
   page('RACE LOBBY','<div class="lanLobbyHead"><div><small>HOST</small><h2 id="lanMatchHost"></h2></div><div><small>CIRCUIT</small><h3>SUNSET RACEWAY</h3></div><div><small>PLAYERS</small><h3 id="lanCount"></h3></div></div><div id="lanPlayers"></div>'+carRow+'<div class="lanActions"><button id="lanReady" class="lanSecondary">READY</button><button id="lanStart">START RACE →</button></div>');
   wireCarRow();button('lanReady',()=>{const p=state.room.players.find(p=>p.id===state.room.you);if(!p.ready&&!game.sceneryReady()){say('Wait for scenery to finish loading.');return}command('ready',{ready:!p.ready})});
   button('lanStart',()=>command('start'));updateLobby(r);
 }
 function updateLobby(r){
   if(!$('lanPlayers')||!$('lanReady'))return;
   $('lanMatchHost').textContent=r.players.find(p=>p.host)?.name||'HOST';$('lanCount').textContent=r.players.length+' / 4';renderPlayers(r);
   const mine=r.players.find(p=>p.id===r.you);game.setCar(mine.car,mine.color);refreshCarRow();$('lanReady').textContent=mine.ready?'✓ READY — CANCEL':'READY';$('lanReady').disabled=state.editing;$('lanChangeCar').disabled=state.editing;$('lanChangeCar').textContent='CHANGE CAR / COLOUR →';
   $('lanStart').hidden=!r.host;$('lanStart').disabled=state.editing||r.players.length<2||!r.players.every(p=>p.ready);
 }
 async function command(action,data={}){
   const epoch=state.epoch;
   while(state.pending&&epoch===state.epoch&&state.connected)await new Promise(resolve=>setTimeout(resolve,60));
   if(epoch!==state.epoch||!state.connected)return false;
   state.pending=true;
   try{const r=await request(action,data);if(epoch===state.epoch){consume(r);return true}}catch(e){if(epoch===state.epoch)say(e.message)}finally{if(epoch===state.epoch)state.pending=false}return false
 }
 function grid(slot){return {t:.018-Math.floor(slot/2)*.008,offset:slot%2===0?-3:3}}
 function removeRemote(){for(const v of remote.values())game.remove(v);remote.clear()}
 function syncRemote(r){
   for(const [id,v] of remote)if(!r.players.some(p=>p.id===id)){game.remove(v);remote.delete(id)}
   for(const p of r.players){if(p.id===r.you)continue;let v=remote.get(p.id);if(!v){v=game.spawn(p,grid(p.slot));remote.set(p.id,v)}if(p.state)v.target=p.state}
 }
 function consume(r){
   state.room=r;
   if(r.phase==='race'&&r.round!==state.round){state.round=r.round;state.active=true;state.finished=false;dialog.hidden=true;removeRemote();const mine=r.players.find(p=>p.id===r.you);game.setCar(mine.car,mine.color);game.begin(grid(mine.slot));syncRemote(r)}
   else if(r.phase==='lobby'&&state.active){state.active=false;state.finished=false;removeRemote();game.home();showLobby(r)}
   else if(r.phase==='lobby')updateLobby(r);
   if(r.phase==='race'){syncRemote(r);if(state.finished)renderResults(r)}
 }
 function schedule(){clearTimeout(state.timer);if(!state.connected)return;state.timer=setTimeout(poll,state.active&&!state.finished?100:state.active&&state.finished&&state.room?.players.find(p=>p.id===state.room.you)?.finish==null?25:650)}
 async function poll(){
   if(!state.connected)return;const epoch=state.epoch;
   if(state.pending){schedule();return}
   state.pending=true;
   try{const r=await request('poll',{round:state.round,state:state.active?game.pose(state.finished):null});if(epoch!==state.epoch)return;state.failures=0;consume(r)}
   catch(e){if(epoch!==state.epoch)return;if(++state.failures>=3){transport.close();endLocal('Connection lost: '+e.message);return}say('Reconnecting…')}
   finally{if(epoch===state.epoch){state.pending=false;schedule()}}
 }
 function renderResults(r){
   if(!$('lanResults')){page('RACE RESULTS','<div id="lanResults"><div id="lanPlayers"></div><div class="lanActions"><button id="lanReset">RETURN TO LOBBY →</button><button id="lanExit" class="lanSecondary">LEAVE MATCH</button></div></div>');button('lanReset',()=>command('reset'));button('lanExit',leave)}
   $('lanReset').hidden=!r.host;const done=r.players.every(p=>p.finish!==null);$('lanReset').disabled=!done;renderPlayers(r,true);say(done?'All racers finished.':(r.host?'Waiting for remaining racers.':'Waiting for the host and remaining racers.'));
 }
 function finish(){state.finished=true;game.stop();renderResults(state.room);schedule()}
 function endLocal(error=''){
   try{wakeLock?.release()}catch{}wakeLock=null;
   clearTimeout(state.timer);state.epoch++;state.pending=false;state.editing=false;state.connected=false;state.active=false;state.finished=false;state.session=null;state.room=null;state.round=0;removeRemote();game.home();open();say(error)
 }
 async function leave(){
   const hadSession=state.connected;endLocal();if(hadSession)try{await transport.request('leave')}catch{transport.close()}else transport.close()
 }
 $('lanBack').onclick=()=>{if(state.session){leave();return}state.epoch++;state.pending=false;transport.close();dialog.hidden=true};
 document.addEventListener('click',e=>{if(e.target.closest?.('#lanMode'))open()});
 addEventListener('pagehide',()=>transport.close());
 return {open,path,finish,leave,get active(){return state.active},get connected(){return state.connected},countdown(){return Math.max(0,(state.room.startAt-Date.now()-state.clockOffset)/1000)},tick(dt){if(!state.active)return;for(const v of remote.values())if(v.target)game.interpolate(v,dt)},position(){if(!state.room)return 'LAN';const mine=game.pose(state.finished);let rank=1;const me=state.room.players.find(p=>p.id===state.room.you);for(const p of state.room.players){if(p.id===state.room.you)continue;if(p.finish!==null&&(me.finish===null||p.finish<me.finish)||p.finish===null&&me.finish===null&&(p.state?.progress??0)>mine.progress)rank++}return rank+' / '+state.room.players.length}};
}
