import {createSocketTransport,relayOrigin,ONLINE_SOCKET_ENDPOINT} from './online-socket.js?v=2';
import {createRaceStream} from './online-motion.js?v=1';
import {normalizeOnlineCode} from './garage-transport.js?v=11';

const $=id=>document.getElementById(id);
const transport=createSocketTransport({endpoint:()=>relayOrigin($('relay').value.trim())});
try{const preset=new URLSearchParams(location.search).get('relay');$('relay').value=preset?relayOrigin(preset):(localStorage.getItem('hancockRelayTest')||ONLINE_SOCKET_ENDPOINT)}catch{}
const circuitPoints={london:[[0,-105],[46,-108],[91,-93],[132,-65],[146,-30],[126,2],[93,12],[75,39],[91,70],[129,84],[147,111],[130,145],[90,160],[49,145],[24,112],[-13,108],[-41,135],[-78,153],[-120,136],[-146,102],[-139,68],[-108,50],[-89,17],[-111,-13],[-148,-33],[-156,-70],[-125,-105],[-80,-121],[-39,-108]],cliff:[[0,-89],[27,-100],[57,-99],[91,-82],[115,-56],[132,-25],[126,10],[111,38],[86,63],[58,70],[31,87],[-2,92],[-37,75],[-68,87],[-99,76],[-127,53],[-137,20],[-130,-14],[-109,-39],[-91,-70],[-63,-91],[-32,-101]],sunset:[[0,-65],[44,-70],[91,-46],[105,-7],[96,25],[70,48],[47,65],[7,73],[-35,59],[-72,72],[-102,55],[-112,34],[-105,-10],[-79,-53],[-39,-74]]};
const trackNames={sunset:'SUNSET RACEWAY',london:'METRO GRAND PRIX',cliff:'CLIFFHANGER'};
const DRIVER_SPEED=25; // Same circuit units as the game; intentional test-only driver.
const routes=new Map();
let room=null,epoch=0,timer=0,busy=false,queued=null,stressUntil=0,consecutiveFailures=0,clockOffset=0,bestRtt=Infinity;
let samples=[],attempts=0,succeeded=0,timeouts=0,failed=0,playerSignature='',remotePoseTimes=new Map(),remoteGaps=[],nextMetrics=0,metricRole='guest';
function flag(id,key,value){const el=$(id);if(el[key]!==value)el[key]=value}
function setText(id,value){const el=$(id),v=String(value);if(el.textContent!==v)el.textContent=v}
function status(message,type=''){setText('status',message);$('status').className='state'+(type?' '+type:'')}
function event(message){const line=document.createElement('div');line.className='event';line.textContent=new Date().toLocaleTimeString('en-GB',{hour12:false})+'  '+message;$('events').prepend(line);while($('events').children.length>20)$('events').lastChild.remove()}
function resetMetrics(){samples=[];attempts=succeeded=timeouts=failed=0;remoteGaps=[];remotePoseTimes.clear();nextMetrics=0;renderMetrics(true)}
function codeLabel(code){return code.slice(0,4)+'-'+code.slice(4)}
function percentile(list,f){if(!list.length)return 0;const sorted=[...list].sort((a,b)=>a-b);return sorted[Math.min(sorted.length-1,Math.ceil(sorted.length*f)-1)]}
function metricsData(list){return {median:percentile(list,.5),p95:percentile(list,.95),variation:list.length<2?0:list.slice(1).reduce((sum,v,i)=>sum+Math.abs(v-list[i]),0)/(list.length-1)}}
function renderMetrics(force=false){
 if(!force&&performance.now()<nextMetrics)return;nextMetrics=performance.now()+500;
 const data=metricsData(samples),show=samples.length>0;
 setText('median',show?Math.round(data.median):'—');setText('p95',show?Math.round(data.p95):'—');setText('jitter',show?Math.round(data.variation):'—');setText('timeouts',timeouts);
 setText('sampleCount',succeeded+' / '+(succeeded+failed)+' successful');
 setText('metricMode',(metricRole==='host'?'HOST':'GUEST')+' · live server RTT');setText('quality',!show?'Metrics will appear after you connect.':data.p95<100&&timeouts===0?'Good response times in this sample.':'Some delay or timeouts detected. Test for at least 30 seconds.');
 $('remoteMetric').hidden=!remoteGaps.length;if(remoteGaps.length)setText('remoteMetric','Remote car update interval: median '+Math.round(percentile(remoteGaps,.5))+' ms · 95th '+Math.round(percentile(remoteGaps,.95))+' ms');
}
function renderRoom(){
 if(!room)return;
 const me=room.players.find(p=>p.id===room.you);
 $('setup').hidden=true;$('roomPanel').hidden=false;
 setText('roomCode',codeLabel(room.code));setText('routeInfo',(trackNames[room.track]||room.track)+' · '+room.laps+(room.laps===1?' LAP':' LAPS')+' · '+room.players.length+' / '+room.maxPlayers+' RACERS');
 const phase=room.phase==='lobby'?'LOBBY':room.returnAt?'RESULTS':Date.now()+clockOffset<room.startAt?'COUNTDOWN':'RACING';setText('phase',phase);
 const sig=JSON.stringify(room.players.map(p=>[p.id,p.name,p.host,p.ready,p.finish,p.disconnected]));
 if(sig!==playerSignature){
  playerSignature=sig;$('players').replaceChildren();
  for(const p of room.players){const row=document.createElement('div');row.className='player';const name=document.createElement('strong');name.textContent=p.name+(p.id===room.you?' (TEST CLIENT)':p.host?' (HOST)':'');
   const info=document.createElement('span');info.textContent=p.disconnected?'DISCONNECTED':room.phase==='race'?(p.finish!==null?'FINISHED':'RACING'):p.ready?'READY':'NOT READY';if(p.ready)info.className='ready';row.append(name,info);$('players').append(row)}
 }
 flag('ready','hidden',room.phase!=='lobby');flag('ready','disabled',!!queued||!me);setText('ready',me?.ready?'CANCEL READY':'READY UP');
 flag('start','hidden',room.phase==='lobby'?!room.host:!room.returnAt);flag('start','disabled',!!queued||(room.phase==='lobby'&&(room.players.length<2||!room.players.every(p=>p.ready))));setText('start',room.phase==='lobby'?'START RACE':'CONTINUE');
 flag('stress','hidden',room.phase!=='lobby');flag('stress','disabled',!!queued||stressUntil>performance.now());
 flag('leave','disabled',!!queued);
 if(room.phase==='race'){
  const ms=Math.max(0,Date.now()+clockOffset-room.startAt),route=getRoute(room.track),progress=Math.min(1,ms/(route.total/DRIVER_SPEED*1000*room.laps));$('testProgress').hidden=false;setText('progressLabel',phase==='COUNTDOWN'?'SYNCHRONISING START':'TEST DRIVER PROGRESS');setText('progressTime',phase==='COUNTDOWN'?Math.ceil((room.startAt-Date.now()-clockOffset)/1000)+' s':Math.round(progress*100)+'%');$('progressBar').style.width=(progress*100)+'%';
 }else if(stressUntil>performance.now()){
  const remain=Math.max(0,stressUntil-performance.now());$('testProgress').hidden=false;setText('progressLabel','RACING-RATE REQUEST TEST');setText('progressTime',Math.ceil(remain/1000)+' s remaining');$('progressBar').style.width=(100-remain/300)+'%';
 }else $('testProgress').hidden=true;
 renderMetrics();
}
function spline(points,t){
 const N=points.length,f=((t%1)+1)%1*N,i=Math.floor(f),u=f-i,a=points[(i-1+N)%N],b=points[i],c=points[(i+1)%N],d=points[(i+2)%N];
 return [0,1].map(k=>.5*(2*b[k]+(-a[k]+c[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(-a[k]+3*b[k]-3*c[k]+d[k])*u*u*u));
}
function getRoute(track){
 if(routes.has(track))return routes.get(track);
 const points=circuitPoints[track];if(!points)throw Error('Unknown circuit');
 const table=[],steps=800;let total=0,last=null;
 for(let i=0;i<=steps;i++){const p=spline(points,i/steps);if(last)total+=Math.hypot(p[0]-last[0],p[1]-last[1]);table.push({t:i/steps,s:total});last=p}
 const route={points,table,total,steps};routes.set(track,route);return route;
}
function atDistance(route,dist){
 dist=((dist%route.total)+route.total)%route.total;let lo=0,hi=route.table.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(route.table[mid].s<=dist)lo=mid;else hi=mid}
 const a=route.table[lo],b=route.table[hi];const t=a.t+(b.t-a.t)*(dist-a.s)/Math.max(.0001,b.s-a.s);
 const p=spline(route.points,t),a1=spline(route.points,t-.0002),b1=spline(route.points,t+.0002),dx=b1[0]-a1[0],dz=b1[1]-a1[1],len=Math.hypot(dx,dz)||1;return {x:p[0],z:p[1],tx:dx/len,tz:dz/len};
}
function driverPose(r,serverNow=Date.now()+clockOffset){
 const me=r.players.find(p=>p.id===r.you);if(!me)return null;
 const route=getRoute(r.track),startT=.018-Math.floor(me.slot/2)*.008,base=route.table[Math.round(startT*route.steps)].s,side=me.slot%2===0?-3:3;
 const elapsed=Math.max(0,serverNow-r.startAt),distance=elapsed/1000*DRIVER_SPEED,laps=Math.min(r.laps,distance/route.total),finished=laps>=r.laps,p=atDistance(route,base+Math.min(distance,route.total*r.laps));
 return {x:p.x-p.tz*side,y:0,z:p.z+p.tx*side,yaw:Math.atan2(p.tx,p.tz),roll:0,progress:laps,boost:false,finished,bestLap:laps>=1?Math.round(route.total/DRIVER_SPEED*1000):null};
}
function consume(r,kind='poll'){
 const old=room;
 if(r?.mode!=='online'||!r.players)throw Error('Not an online family room.');
 room=r;if(old&&old.phase!==r.phase){event(r.phase==='race'?'Race countdown started':'Returned to lobby');status(r.phase==='race'?'Race started. Test driver is sending live car updates.':'Back in the lobby.','good')}
 for(const p of r.players){if(p.id===r.you||!p.state||!Number.isFinite(p.state.sampleAt))continue;const previous=remotePoseTimes.get(p.id);if(previous&&p.state.sampleAt>previous){remoteGaps.push(p.state.sampleAt-previous);if(remoteGaps.length>600)remoteGaps.shift()}remotePoseTimes.set(p.id,p.state.sampleAt)}
 if(r.phase==='lobby'&&old?.phase==='race')remotePoseTimes.clear();
 if(old&&old.players.length!==r.players.length){event(r.players.length+' racers connected');if(r.phase==='lobby')status(r.players.length+' racers connected. Ready up for a race, or run the connection test.','good')}
 renderRoom();
}
async function request(action,data={},measure=false){
 const current=epoch,before=performance.now(),wall=Date.now();
 if(measure)attempts++;
 try{
  const res=await transport.request(action,data);const rtt=performance.now()-before;if(current!==epoch)return res;
  if(res?.serverTime){const off=res.serverTime-(wall+rtt/2);if(rtt<bestRtt+10){clockOffset=off;bestRtt=Math.min(bestRtt,rtt)}else if(rtt<bestRtt+100){clockOffset+=Math.max(-4,Math.min(4,(off-clockOffset)*.1))}}
  if(measure){succeeded++;samples.push(rtt);if(samples.length>800)samples.shift()}
  return res
 }catch(e){if(measure&&current===epoch){failed++;if(/did not respond|timeout|timed out/i.test(e?.message||''))timeouts++}throw e}
}
async function connect(host){
 if(busy||room)return;
 try{const relay=relayOrigin($('relay').value.trim());try{localStorage.setItem('hancockRelayTest',relay)}catch{}}catch(e){status(e.message,'bad');$('relay').focus();return}
 const name=$('name').value.trim().slice(0,24)||'NETWORK TEST',code=normalizeOnlineCode($('code').value);
 if(!host&&!code){status('Enter the 8-character invitation code from the host.','bad');$('code').focus();return}
 const current=++epoch;metricRole=host?'host':'guest';busy=true;$('join').disabled=$('host').disabled=true;resetMetrics();clockOffset=0;bestRtt=Infinity;consecutiveFailures=0;playerSignature='';event(host?'Creating a private test room':'Connecting to '+codeLabel(code));status(host?'Creating a private online test room…':'Connecting to the online host…');
 try{const profile={name,mode:'online',car:'fiesta',color:'#ffcf20'};const r=await request(host?'host':'join',host?{...profile,track:'sunset',laps:1,maxPlayers:4}:{...profile,code});if(epoch!==current)return;consume(r);event('Connected to '+codeLabel(r.code));status(host?'Room created. Share the code with the other racer.':'Connected! Ready up or run the 30-second test.','good')}
 catch(e){if(current===epoch){status(e.message||'Connection failed.','bad');event('Connection failed: '+(e.message||'Unknown error'));transport.close()}}
 finally{if(current===epoch){busy=false;$('join').disabled=$('host').disabled=false;if(room)schedule(0)}}
}
const raceStream=createRaceStream({
 send:()=>request('poll',{round:room.round,state:room.phase==='race'?driverPose(room):null},true),
 onSnapshot:r=>{consume(r);consecutiveFailures=0;if(stressUntil&&performance.now()>=stressUntil){stressUntil=0;event('30-second connection test complete.');status('Connection test complete. Review the network metrics.','good')}if(!room||queued||room.phase!=='race'&&!stressUntil)schedule(0)},
 onError:e=>{consecutiveFailures++;event('Request failed: '+e.message);if(consecutiveFailures>=3)disconnect('Connection lost after three failed requests.')}
});
function schedule(ms){clearTimeout(timer);if(room&&!queued&&(room.phase==='race'||stressUntil)){raceStream.start();return}raceStream.stop();if(room)timer=setTimeout(loop,ms)}
async function loop(){
 if(!room||busy)return;const current=epoch,start=performance.now(),task=queued;busy=true;
 try{
  if(task){
   const r=await request(task.action,task.data);if(epoch!==current)return;queued=null;
   if(task.action==='leave'){disconnect('Left the test room.');return}
   consume(r,task.action);event(task.action==='ready'?'Ready status confirmed':task.action==='start'?'Race started':task.action==='continue'?'Continue confirmed':task.action+' confirmed');status('Command confirmed by the host.','good');
  }else{
   const r=await request('poll',{round:room.round,state:room.phase==='race'?driverPose(room):null},true);if(epoch!==current)return;consume(r);
  }
  if(consecutiveFailures)status('Connection recovered.','good');consecutiveFailures=0;
 }catch(e){if(epoch!==current)return;if(task){queued=null;status(e.message,'bad');event('Command failed: '+e.message)}else{consecutiveFailures++;event('Request failed: '+e.message);status('Connection interrupted. Retrying…','bad');if(consecutiveFailures>=3){disconnect('Connection lost after three failed requests.');return}}}
 finally{
  if(epoch===current){busy=false;if(room){
   if(stressUntil&&performance.now()>=stressUntil){stressUntil=0;event('30-second connection test complete.');status('Connection test complete. Review the network metrics.','good')}
   renderRoom();const interval=room.phase==='race'||stressUntil?40:650;const delay=queued?0:consecutiveFailures?Math.max(350,interval):Math.max(10,interval-(performance.now()-start));schedule(delay);
  }}
 }
}
function enqueue(action,data={}){if(!room||queued)return;queued={action,data};renderRoom();status(action==='leave'?'Leaving room…':'Sending '+action+' command…');if(!busy)schedule(0)}
function disconnect(message){epoch++;clearTimeout(timer);raceStream.stop();transport.close();room=null;queued=null;busy=false;stressUntil=0;$('setup').hidden=false;$('roomPanel').hidden=true;$('join').disabled=$('host').disabled=false;status(message,/lost/i.test(message)?'bad':'');event(message);renderMetrics(true)}
$('join').addEventListener('click',()=>connect(false));$('host').addEventListener('click',()=>connect(true));$('code').addEventListener('keydown',e=>{if(e.key==='Enter')connect(false)});
$('ready').addEventListener('click',()=>{const p=room?.players.find(p=>p.id===room.you);if(p)enqueue('ready',{ready:!p.ready,track:room.track,laps:room.laps})});
$('start').addEventListener('click',()=>{if(room)enqueue(room.phase==='lobby'?'start':'continue')});
$('stress').addEventListener('click',()=>{if(!room||room.phase!=='lobby'||stressUntil)return;resetMetrics();stressUntil=performance.now()+30000;status('Running 30-second connection test at racing update rate.','good');event('Stress test started');renderRoom();if(!busy)schedule(0)});
$('leave').addEventListener('click',()=>enqueue('leave'));
$('copy').addEventListener('click',async()=>{if(!room)return;try{await navigator.clipboard.writeText(codeLabel(room.code));status('Room code copied.','good')}catch{status('Share this room code: '+codeLabel(room.code),'good')}});
window.addEventListener('pagehide',()=>{clearTimeout(timer);raceStream.stop();transport.close()});
setText('networkInfo','WebSocket relay · no WebRTC or VPN required. Both players use the same relay address.');
if(typeof WebSocket==='undefined'){$('join').disabled=$('host').disabled=true;status('This browser does not support WebSockets.','bad')}
renderMetrics(true);

