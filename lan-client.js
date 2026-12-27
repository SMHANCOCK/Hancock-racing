export function installLAN(game){
 const $=id=>document.getElementById(id);
 const state={session:null,room:null,round:0,clockOffset:0,connected:false,active:false,finished:false,pending:false,timer:0,failures:0,epoch:0};
 const remote=new Map();
 const dialog=document.createElement('section');dialog.id='lanDialog';dialog.hidden=true;dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.innerHTML='<div class="lanPanel"><div class="lanTop"><button id="lanBack" class="lanSecondary">← BACK</button><strong id="lanTitle">LAN MODE</strong><span id="lanBadge">LOCAL NETWORK</span></div><div id="lanBody"></div><p id="lanMessage" role="status"></p></div>';document.body.append(dialog);
 const body=$('lanBody'),message=$('lanMessage');
 function say(s=''){message.textContent=s}
 function page(title,html){dialog.hidden=false;$('lanTitle').textContent=title;body.innerHTML=html;say()}
 function button(id,fn){$(id).onclick=fn}
 async function request(action,extra={},auth=true){
   const s=state.session;const start=Date.now();
   const res=await fetch('lan-api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...((auth&&s)?s:{}),...extra}),signal:AbortSignal.timeout(6000),cache:'no-store'});
   const data=await res.json();if(!res.ok||data.error)throw Error(data.error||'LAN server unavailable.');
   if(data.serverTime)state.clockOffset=data.serverTime-(start+Date.now())/2;
   return data;
 }
 async function available(){try{const r=await fetch('lan-api/status',{cache:'no-store',signal:AbortSignal.timeout(2000)});return r.ok&&(await r.json()).lan===true}catch{return false}}
 function profile(){return game.profile()}
 function showSetup(){
   page('CONNECT TO LAN','<div class="lanIntro"><h2>Start a local game server</h2><p>Run the LAN server on one computer connected to your Wi-Fi. All racers then open its local address.</p><a class="lanSecondary lanLink" href="https://github.com/SMHANCOCK/Hancock-racing/blob/main/LAN-README.md" target="_blank" rel="noopener">SETUP INSTRUCTIONS ↗</a><label for="lanAddress">HOST ADDRESS</label><div class="lanJoinRow"><input id="lanAddress" placeholder="192.168.1.20:8765" autocomplete="off"><button id="lanConnect">CONNECT</button></div></div>');
   button('lanConnect',()=>{try{let value=$('lanAddress').value.trim();if(!/^https?:\/\//i.test(value))value='http://'+value;const u=new URL(value);if(u.protocol!=='http:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||!(/^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[a-z0-9-]+\.local)$/i.test(u.hostname)))throw Error();if(!u.port)u.port='8765';window.top.location.href=u.href}catch{say('Enter a local IP address, e.g. 192.168.1.20:8765.')}});
 }
 async function open(){
   page('LAN MODE','<div class="lanChoices"><button id="lanHost" class="lanChoice"><span>＋</span><strong>HOST GAME</strong><small>Create a match for your friends</small><b>SELECT →</b></button><button id="lanJoin" class="lanChoice"><span>⌁</span><strong>JOIN GAME</strong><small>Find matches on your local network</small><b>SELECT →</b></button></div><p class="lanHint">2–4 players · Sunset Raceway · 3 laps</p>');
   button('lanHost',()=>path('host'));button('lanJoin',()=>path('join'));
 }
 async function path(kind){
   if(!await available()){showSetup();return}
   if(!game.isSunset()){game.reloadSunset(kind);return}
   if(kind==='host')showHost();else showJoin();
 }
 function showHost(){
   page('HOST GAME','<div class="lanIntro"><h2>SUNSET RACEWAY</h2><p>3 laps · Up to 4 racers · No AI</p><label for="lanName">RACER NAME</label><input id="lanName" maxlength="24" autocomplete="nickname"><div class="lanCarRow"><span>Selected car</span><strong id="lanCarName"></strong></div><button id="lanCreate">CREATE MATCH →</button></div>');
   $('lanName').value=profile().name;$('lanCarName').textContent=profile().carName;
   button('lanCreate',()=>enter('host',{...profile(),name:$('lanName').value.trim()}));
 }
 async function showJoin(){
   page('JOIN GAME','<label for="lanName">RACER NAME</label><input id="lanName" maxlength="24" autocomplete="nickname"><div class="lanCarRow"><span>Selected car</span><strong id="lanCarName"></strong></div><div class="lanJoinRow"><input id="lanCode" maxlength="6" placeholder="Match code" autocomplete="off"><button id="lanJoinCode">JOIN →</button></div><div class="lanListHead"><strong>AVAILABLE MATCHES</strong><button id="lanRefresh" class="lanSecondary">↻ REFRESH</button></div><div id="lanRooms"></div>');
   $('lanName').value=profile().name;$('lanCarName').textContent=profile().carName;
   button('lanJoinCode',()=>enter('join',{...profile(),name:$('lanName').value.trim(),code:$('lanCode').value.trim().toUpperCase()}));
   button('lanRefresh',refreshRooms);await refreshRooms();
 }
 async function refreshRooms(){
   const list=$('lanRooms');if(!list)return;list.textContent='Searching…';
   try{const {rooms}=await request('rooms',{},false);if(!list.isConnected)return;list.replaceChildren();if(!rooms.length){list.textContent='No open matches. Ask a friend to host.';return}
    for(const r of rooms){const b=document.createElement('button');b.className='lanRoom';b.textContent=r.host+' • '+r.count+'/4 players • '+r.code;b.onclick=()=>enter('join',{...profile(),name:$('lanName').value.trim(),code:r.code});list.append(b)}
   }catch(e){list.textContent=e.message}
 }
 async function enter(action,data){
   if(state.pending)return;if(!data.name){say('Enter your racer name.');return}
   state.pending=true;try{const r=await request(action,data,false);state.session={code:r.code,token:r.token};state.connected=true;state.failures=0;state.epoch++;state.room=r;state.finished=false;showLobby(r);schedule()}catch(e){say(e.message)}finally{state.pending=false}
 }
 function renderPlayers(r,results=false){
   const list=$('lanPlayers');if(!list)return;const me=r.you;const items=results?[...r.players].sort((a,b)=>(a.finish??Infinity)-(b.finish??Infinity)||(b.state?.progress??0)-(a.state?.progress??0)):r.players;
   list.replaceChildren();for(const [i,p] of items.entries()){const row=document.createElement('div');row.className='lanPlayer';const color=document.createElement('i');color.style.background=p.color;const name=document.createElement('strong');name.textContent=(results?(i+1)+'. ':'')+p.name+(p.id===me?' (YOU)':'');const car=document.createElement('small');car.textContent=game.carName(p.car);const status=document.createElement('b');status.className=p.ready?'ready':'';status.textContent=results?(p.finish!==null?game.format(p.finish/1000):'RACING'):(p.host?'HOST · ':'')+(p.ready?'READY':'NOT READY');row.append(color,name,car,status);list.append(row)}
 }
 function showLobby(r){
   page('RACE LOBBY','<div class="lanLobbyHead"><div><small>MATCH CODE</small><h2 id="lanMatchCode"></h2></div><div><small>CIRCUIT</small><h3>SUNSET RACEWAY</h3></div><div><small>PLAYERS</small><h3 id="lanCount"></h3></div></div><div id="lanPlayers"></div><div class="lanActions"><button id="lanReady" class="lanSecondary">READY</button><button id="lanStart">START RACE →</button></div>');
   button('lanReady',()=>{const p=state.room.players.find(p=>p.id===state.room.you);if(!p.ready&&!game.sceneryReady()){say('Wait for scenery to finish loading.');return}command('ready',{ready:!p.ready})});
   button('lanStart',()=>command('start'));updateLobby(r);
 }
 function updateLobby(r){
   if(!$('lanPlayers')||!$('lanReady'))return;
   $('lanMatchCode').textContent=r.code;$('lanCount').textContent=r.players.length+' / 4';renderPlayers(r);
   const mine=r.players.find(p=>p.id===r.you);$('lanReady').textContent=mine.ready?'✓ READY — CANCEL':'READY';
   $('lanStart').hidden=!r.host;$('lanStart').disabled=r.players.length<2||!r.players.every(p=>p.ready);
 }
 async function command(action,data={}){
   if(state.pending)return;state.pending=true;const epoch=state.epoch;
   try{const r=await request(action,data);if(epoch===state.epoch)consume(r)}catch(e){say(e.message)}finally{state.pending=false}
 }
 function grid(slot){return {t:.018-Math.floor(slot/2)*.008,offset:slot%2===0?-3:3}}
 function removeRemote(){for(const v of remote.values())game.remove(v);remote.clear()}
 function syncRemote(r){
   for(const [id,v] of remote)if(!r.players.some(p=>p.id===id)){game.remove(v);remote.delete(id)}
   for(const p of r.players){if(p.id===r.you)continue;let v=remote.get(p.id);if(!v){v=game.spawn(p,grid(p.slot));remote.set(p.id,v)}if(p.state)v.target=p.state}
 }
 function consume(r){
   state.room=r;
   if(r.phase==='race'&&r.round!==state.round){state.round=r.round;state.active=true;state.finished=false;dialog.hidden=true;removeRemote();game.begin(grid(r.players.find(p=>p.id===r.you).slot));syncRemote(r)}
   else if(r.phase==='lobby'&&state.active){state.active=false;state.finished=false;removeRemote();game.home();showLobby(r)}
   else if(r.phase==='lobby')updateLobby(r);
   if(r.phase==='race'){syncRemote(r);if(state.finished)renderResults(r)}
 }
 function schedule(){clearTimeout(state.timer);if(!state.connected)return;state.timer=setTimeout(poll,state.active&&!state.finished?100:650)}
 async function poll(){
   if(!state.connected)return;const epoch=state.epoch;
   if(state.pending){schedule();return}
   state.pending=true;
   try{const r=await request('poll',{round:state.round,state:state.active?game.pose(state.finished):null});if(epoch!==state.epoch)return;state.failures=0;consume(r)}
   catch(e){if(epoch!==state.epoch)return;if(++state.failures>=3){endLocal('Connection lost: '+e.message);return}say('Reconnecting…')}
   finally{if(epoch===state.epoch){state.pending=false;schedule()}}
 }
 function renderResults(r){
   if(!$('lanResults')){page('RACE RESULTS','<div id="lanResults"><div id="lanPlayers"></div><div class="lanActions"><button id="lanReset">RETURN TO LOBBY →</button><button id="lanExit" class="lanSecondary">LEAVE MATCH</button></div></div>');button('lanReset',()=>command('reset'));button('lanExit',leave)}
   $('lanReset').hidden=!r.host;const done=r.players.every(p=>p.finish!==null);$('lanReset').disabled=!done;renderPlayers(r,true);say(done?'All racers finished.':(r.host?'Waiting for remaining racers.':'Waiting for the host and remaining racers.'));
 }
 function finish(){state.finished=true;game.stop();renderResults(state.room);schedule()}
 function endLocal(error=''){
   clearTimeout(state.timer);state.epoch++;state.pending=false;state.connected=false;state.active=false;state.finished=false;state.session=null;state.room=null;state.round=0;removeRemote();game.home();open();say(error)
 }
 async function leave(){
   const session=state.session;endLocal();if(session)try{await request('leave',session,false)}catch{}
 }
 $('lanBack').onclick=()=>{if(state.session){leave();return}dialog.hidden=true};
 document.addEventListener('click',e=>{if(e.target.closest?.('#lanMode'))open()});
 addEventListener('pagehide',()=>{if(state.session)navigator.sendBeacon?.('lan-api/leave',JSON.stringify(state.session))});
 return {open,path,finish,leave,get active(){return state.active},get connected(){return state.connected},countdown(){return Math.max(0,(state.room.startAt-Date.now()-state.clockOffset)/1000)},tick(dt){if(!state.active)return;for(const v of remote.values())if(v.target)game.interpolate(v,dt)},position(){if(!state.room)return 'LAN';const mine=game.pose(state.finished);let rank=1;const me=state.room.players.find(p=>p.id===state.room.you);for(const p of state.room.players){if(p.id===state.room.you)continue;if(p.finish!==null&&(me.finish===null||p.finish<me.finish)||p.finish===null&&me.finish===null&&(p.state?.progress??0)>mine.progress)rank++}return rank+' / '+state.room.players.length}};
}
