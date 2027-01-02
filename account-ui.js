import {freeVehicleSkinAllowed} from './vehicle-exclusive-livery.js?v=2';
import {hasCosmeticUnlock,localWorldCupGarage} from './world-cup-local.js?v=8';
import {accountToken,currentAccount,accountStatus,refreshAccount,registerAccount,loginAccount,recoverAccount,logoutAccount} from './account-client.js?v=9';
import {VEHICLE_ROSTER,vehicleInfo,validPaint,miniLivery,rawVehicleFaces,vehicleLiveryKey,factorySilverFinish} from './vehicle-roster.js?v=43';
import {canSelectVehicle,selectableVehicleId} from './secret-vehicle.js?v=18';
import {skinUnlockFor} from './champion-livery.js?v=6';

import {CAREER_LAPS,CAREER_COUNTERS,CUP_CABINET,CAREER_ACHIEVEMENTS,careerRecord,formatCareerLap,fetchCareerRecords} from './account-career.js?v=14';

// Standalone Heritage account modal; opening is always optional for guests.
const $=id=>document.getElementById(id);
let dialog=null,view='login',busy=false,recoveryCode=null,opener=null,careerRefresh=false;
const careerCache=new Map(),careerPending=new Map(),previewCache=new Map();
function make(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function button(text,cls,fn){const b=make('button',cls,text);b.type='button';b.addEventListener('click',fn);return b}
function note(text,cls='accountNote'){return make('p',cls,text)}
function headerButton(){
 const p=currentAccount(),status=accountStatus();
 for(const b of [$('menuAccountButton'),$('rotateAccountButton')].filter(Boolean)){
  const label=b.querySelector('strong'),sub=b.querySelector('small');
  label.textContent=p?p.username:'GUEST ACCOUNT';sub.textContent=p?(status==='offline'?'OFFLINE PROFILE':'ACCOUNT / SIGN OUT'):'SIGN IN / REGISTER';
  b.setAttribute('aria-label',p?'Account for '+p.username:'Sign in or create a Hancock Racing account');
  b.classList.toggle('isSignedIn',!!p);
 }
}
function ensureDialog(){
 if(dialog)return dialog;
 dialog=document.createElement('dialog');dialog.id='hancockAccountDialog';dialog.setAttribute('aria-labelledby','accountDialogTitle');
 dialog.innerHTML='<div class="accountPanel"><header class="accountModalHeader"><img src="menu-assets/hancock-logo.webp" alt="Hancock Racing Co."><div><small>HANCOCK RACING CO. / PLAYER ACCOUNT</small><h2 id="accountDialogTitle"></h2></div><button id="accountClose" type="button" aria-label="Close account window">×</button></header><div id="accountContent"></div><p id="accountNotice" role="status" aria-live="polite"></p></div>';
 document.body.append(dialog);
 $('accountClose').onclick=()=>closeDialog();
 dialog.addEventListener('cancel',event=>{if(recoveryCode||busy){event.preventDefault();setNotice(recoveryCode?'Save your recovery code before leaving. It will not be displayed again.':'Please wait while your account connects.')}});
 dialog.addEventListener('close',()=>{
  // Native close events are queued; a quick reopen must not erase the new view.
  if(dialog.open)return;
  recoveryCode=null;busy=false;dialog.querySelector('#accountContent').replaceChildren();
  (opener?.isConnected?opener:$('menuAccountButton'))?.focus({preventScroll:true});
 });
 // Keep game shortcuts from hijacking typing or native keyboard navigation.
 dialog.addEventListener('keydown',e=>e.stopPropagation());
 return dialog;
}
function setNotice(message,error=false){const n=$('accountNotice');n.textContent=message||'';n.classList.toggle('isError',error)}
function closeDialog(){if(busy){setNotice('Please wait while your account connects.');return}if(!recoveryCode&&dialog?.open)dialog.close()}
function openDialog(event){
 opener=event?.currentTarget||$('menuAccountButton');ensureDialog();view=currentAccount()?'profile':'login';careerRefresh=true;render();
 if(!dialog.open)dialog.showModal();
 if(view==='login')$('accountUsername')?.focus({preventScroll:true});
 if(accountToken())void refreshAccount().then(()=>{if(dialog.open&&view==='profile'&&!busy){view=currentAccount()?'profile':'login';render()}});
}
function title(text){$('accountDialogTitle').textContent=text}
function show(next){if(busy)return;view=next;setNotice('');render()}
function field(label,id,type,opts={}){
 const wrap=make('label','accountField');wrap.htmlFor=id;wrap.append(make('span','',label));
 const input=document.createElement('input');input.id=id;input.name=opts.name||id;input.type=type;input.required=true;
 for(const [k,v] of Object.entries(opts))if(k!=='name')input.setAttribute(k,String(v));
 wrap.append(input);return {wrap,input};
}
function formView(host){
 const register=view==='register',recover=view==='recover';
 title(register?'CREATE YOUR ACCOUNT':recover?'RESET PASSWORD':'SIGN IN');
 const authTabs=make('div','accountTabs');
 const login=button('SIGN IN','accountTab',()=>show('login')),signup=button('REGISTER','accountTab',()=>show('register'));
 login.setAttribute('aria-pressed',String(!register&&!recover));signup.setAttribute('aria-pressed',String(register));authTabs.append(login,signup);
 if(!recover)host.append(authTabs);
 const form=make('form','accountForm');form.id='accountAuthForm';form.dataset.mode=view;form.autocomplete='on';
 const intro=register?'Create a free, private account to save your garage and Cup progress. No email address needed.':recover?'Enter your username and the recovery code you saved when creating your account.':'Sign in to restore your garage and Cup progress. You can race without signing in.';
 host.append(note(intro));
 const username=field('USERNAME','accountUsername','text',{name:'username',autocomplete:'username',minlength:3,maxlength:24,pattern:'[A-Za-z0-9_\\-]{3,24}',title:'3–24 letters, numbers, underscores or hyphens',autocapitalize:'none',spellcheck:'false',placeholder:'Your racing username'});
 if(register)username.wrap.append(note('3–24 letters, numbers, underscores or hyphens.','accountHint'));form.append(username.wrap);
 let codeInput=null;
 if(recover){const f=field('RECOVERY CODE','accountRecoveryInput','text',{name:'recoveryCode',autocomplete:'off',maxlength:128,autocapitalize:'characters',spellcheck:'false',placeholder:'Saved recovery code'});codeInput=f.input;form.append(f.wrap)}
 const password=field(recover?'NEW PASSWORD':'PASSWORD','accountPassword','password',{name:'password',autocomplete:register||recover?'new-password':'current-password',maxlength:128,...(register||recover?{minlength:10}:{}),placeholder:register||recover?'At least 10 characters':'Your password'});
 if(register||recover)password.wrap.append(note('At least 10 characters. Use a unique password. Your recovery code replaces email recovery.','accountHint'));form.append(password.wrap);
 const remember=make('label','accountRemember'),checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.id='accountRemember';checkbox.name='remember';remember.append(checkbox,make('span','','Keep me signed in on this device (45 days)'));form.append(remember);
 const submit=make('button','accountPrimary',register?'CREATE ACCOUNT →':recover?'RESET PASSWORD →':'SIGN IN →');submit.type='submit';submit.id='accountSubmit';form.append(submit);
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;
  const user=username.input.value.trim(),secret=password.input.value,code=codeInput?.value||'',keep=checkbox.checked;
  if(!user||!secret||recover&&!code.trim()){setNotice('Please complete every field.',true);return}
  busy=true;submit.disabled=true;form.setAttribute('aria-busy','true');for(const el of form.querySelectorAll('input'))el.disabled=true;login.disabled=signup.disabled=true;
  password.input.value='';if(codeInput)codeInput.value='';setNotice('Connecting to your account…');
  try{
   const result=register?await registerAccount(user,secret,keep):recover?await recoverAccount(user,code,secret,keep):await loginAccount(user,secret,keep);
   busy=false;if(!dialog.open)return;
   recoveryCode=result.recoveryCode||null;view=recoveryCode?'recovery':'profile';render();setNotice(recoveryCode?'':'Signed in successfully.');
  }catch(e){
   busy=false;if(!dialog.open)return;
   for(const el of form.querySelectorAll('input'))el.disabled=false;submit.disabled=login.disabled=signup.disabled=false;form.removeAttribute('aria-busy');
   setNotice(e?.message||'Unable to reach the account service.',true);password.input.focus({preventScroll:true});
  }
 });
 host.append(form);
 const actions=make('div','accountActions');
 actions.append(button(recover?'BACK TO SIGN IN':'FORGOT PASSWORD?','accountLink',()=>show(recover?'login':'recover')),button('PLAY AS GUEST','accountSecondary',closeDialog));host.append(actions);
}
function recoveryView(host){
 title('SAVE YOUR RECOVERY CODE');
 host.append(note('This is your only way to regain access if you forget your password. Save it somewhere private. You will not see it again.'));
 const code=make('code','accountRecoveryCode',recoveryCode);code.id='accountRecoveryCode';host.append(code);
 host.append(button('COPY RECOVERY CODE','accountSecondary accountCopy',async()=>{
  try{await navigator.clipboard.writeText(recoveryCode);setNotice('Recovery code copied. Store it somewhere safe.')}
  catch{const selection=window.getSelection(),range=document.createRange();range.selectNodeContents(code);selection.removeAllRanges();selection.addRange(range);setNotice('Code selected. Copy it manually and store it somewhere safe.')}
 }));
 host.append(button('I’VE SAVED IT →','accountPrimary',()=>{recoveryCode=null;view='profile';setNotice('');render()}));
}
function canEditFavourite(){
 return typeof window.hancockCanOpenFavouriteGarage==='function'?window.hancockCanOpenFavouriteGarage():true;
}
function editFavourite(){
 if(busy)return;
 if(!canEditFavourite()){setNotice('The garage is unavailable during a race. Return to the menu first.',true);return}
 // Native dialog closure and focus restoration vary between phone browsers.
 // Directly open the real gallery after closing the modal; it is portrait-safe
 // and works even when the rotate-to-race card is the underlying menu.
 let launched=false,retries=0;
 const launch=()=>{
  if(launched)return;
  const openGarage=window.hancockOpenFavouriteGarage;
  if(!openGarage&&retries++<20){setTimeout(launch,100);return}
  launched=true;
  const selection=openGarage?.();
  if(!selection){openDialog();setNotice('The garage is still loading. Please tap your car again shortly.',true);return}
  Promise.resolve(selection).then(()=>{if(currentAccount())openDialog()});
 };
 dialog.addEventListener('close',launch,{once:true});
 closeDialog();
 if(!dialog.open)requestAnimationFrame(launch);
}
function paintSwatch(label,value){
 const item=make('div','accountPaintSwatch'),chip=make('i','');chip.style.backgroundColor=value;chip.setAttribute('aria-hidden','true');
 const text=make('span','');text.append(make('small','',label),make('strong','',value.toUpperCase()));item.append(chip,text);return item;
}
// A compact render of the exact roster faces, including paint, roof and
// earned livery geometry. Canvas avoids allocating another WebGL context.
function favouritePreview(id,body,livery){
 const canvas=make('canvas','accountCarPreview');canvas.width=600;canvas.height=340;canvas.setAttribute('aria-label',vehicleInfo(id).name+' preview');
 const ctx=canvas.getContext('2d');if(!ctx)return canvas;
 const key=id+'|'+body+'|'+vehicleLiveryKey(id,livery),cached=previewCache.get(key);
 if(cached){ctx.drawImage(cached,0,0);return canvas}
 let drawn=false;
 if(typeof window.hancockProfileCarPreview==='function'){
  drawn=window.hancockProfileCarPreview(id,body,canvas,livery);canvas.hidden=false;
 }if(!drawn){
  const faces=rawVehicleFaces(id,body,livery),yaw=-1.02,sy=Math.sin(yaw),cy=Math.cos(yaw),se=.36,ce=Math.sqrt(1-se*se),rows=[];
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const f of faces){if(!f.p||f.p.length<3||typeof f.c!=='string')continue;
   const pts=f.p.map(p=>{const x=-p[2],y=p[1],z=p[0],r=x*sy+z*cy,u=x*cy-z*sy,v=y*ce-r*se,d=y*se+r*ce;minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v);return [u,v,d]});
   rows.push({pts,depth:pts.reduce((sum,p)=>sum+p[2],0)/pts.length,color:f.c});
  }
  if(rows.length){const w=canvas.width,h=canvas.height,scale=Math.min(w*.86/(maxX-minX),h*.88/(maxY-minY)),mx=(minX+maxX)/2,my=(minY+maxY)/2;rows.sort((a,b)=>a.depth-b.depth);
   for(const r of rows){ctx.beginPath();r.pts.forEach((p,i)=>{const x=w/2+(p[0]-mx)*scale,y=h/2-(p[1]-my)*scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.fillStyle=r.color;ctx.fill();ctx.strokeStyle=r.color;ctx.lineWidth=.45;ctx.stroke()}
   drawn=true;
  }
 }
 if(drawn){
  // The garage renderer includes padding for a small tile. Tighten the occupied
  // bounds for the new larger profile card without stretching the real model.
  try{const w=canvas.width,h=canvas.height,pixels=ctx.getImageData(0,0,w,h).data;let l=w,t=h,r=-1,b=-1;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]>28){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y)}
   if(r>=l&&b>=t){const sw=r-l+1,sh=b-t+1,scale=Math.min(w*.92/sw,h*.92/sh),crop=make('canvas','');crop.width=sw;crop.height=sh;crop.getContext('2d').drawImage(canvas,l,t,sw,sh,0,0,sw,sh);ctx.clearRect(0,0,w,h);ctx.drawImage(crop,(w-sw*scale)/2,(h-sh*scale)/2,sw*scale,sh*scale)}
  }catch{}
  const copy=canvas.cloneNode();copy.getContext('2d').drawImage(canvas,0,0);if(previewCache.size>=8)previewCache.delete(previewCache.keys().next().value);previewCache.set(key,copy)}
 else{ctx.fillStyle='#d6cabc';ctx.font='600 20px system-ui';ctx.textAlign='center';ctx.fillText(vehicleInfo(id).name,canvas.width/2,canvas.height/2)}
 return canvas;
}
function favouriteDetails(p){
 const saved={...(p.garage||{}),...localWorldCupGarage(p)},id=selectableVehicleId(saved.car,VEHICLE_ROSTER,'mx5',p),car=vehicleInfo(id),allowed=id===saved.car;
 const body=validPaint(allowed?saved.color:null,car.color),livery=miniLivery(id,allowed?saved:{});
 if(!freeVehicleSkinAllowed(livery.skin,id)&&(!hasCosmeticUnlock(skinUnlockFor(livery.skin),true,p)||livery.skin==='mr-bean-mini'&&id!=='mini'))delete livery.skin;
 if(livery.paintFinish==='gold'?!hasCosmeticUnlock('world-cup-gold',true,p):!p.unlocks?.includes('metallic-paint'))delete livery.paintFinish;
 return {id,car,body,livery};
}
function favouriteAvatar(p){
 const {id,car,body,livery}=favouriteDetails(p),avatar=button('','accountFavouriteAvatar',editFavourite);
 avatar.id='accountEditFavourite';avatar.setAttribute('aria-label','Edit favourite car: '+car.name);
 avatar.title=car.name+' · Tap to choose car, paint and livery';
 avatar.append(favouritePreview(id,body,livery));return avatar;
}
function profileDriverView(p){
 const panel=make('section','accountProfileSummary accountDriverCard'),top=make('div','accountDriverTop'),identity=make('div','accountIdentity');
 identity.append(make('small','','SIGNED IN AS'),make('strong','',p.username));
 const status=make('span','accountStatusPill'+(accountStatus()==='online'?'':' isOffline'),accountStatus()==='online'?'ONLINE PROFILE':'OFFLINE · CACHED');top.append(identity,status);
 const {id,car,body,livery}=favouriteDetails(p),details=make('div','accountFavouriteName');
 details.append(make('small','','FAVOURITE CAR'),make('strong','',car.name));
 const paint=make('div','accountDriverPaint'),chips=make('span','accountDriverSwatches');
 const colours=[['Body',livery.paintFinish==='gold'?'#d6a72e':body]];if(id==='mini'){colours.push(['Roof',livery.roofColor]);if(livery.stripeColor!==livery.roofColor)colours.push(['Stripes',livery.stripeColor])}
 for(const [name,colour] of colours){const swatch=make('i','');swatch.style.backgroundColor=colour;swatch.title=name+' '+colour.toUpperCase();swatch.setAttribute('aria-label',swatch.title);chips.append(swatch)}
 paint.append(chips,make('span','',livery.paintFinish==='gold'?'WC Champ':id==='mini'?'Body · Roof & stripes':livery.paintFinish==='metallic'?'Metallic paint':factorySilverFinish(id,body,livery)?'Factory metallic silver':'Standard paint'));
 const edit=button('EDIT FAVOURITE CAR','accountFavouriteEdit',editFavourite);edit.append(make('span','accountDriverArrow','›'));
 panel.append(top,favouriteAvatar(p),details,paint);
 if(livery.skin){const match=CAREER_ACHIEVEMENTS.find(a=>a.id===skinUnlockFor(livery.skin));if(match)panel.append(make('small','accountDriverSkin',match.name+' livery'))}
 panel.append(edit);return panel;
}
const PROFILE_TRACK_ART={sunset:'sunset-circuit.jpg',london:'metro-grand-prix.jpg',cliff:'cliffhanger.jpg',topgear:'topgear-test-track.jpg',heathfield:'heathfield-street.jpg'};
function careerHeading(title){return make('h3','accountSectionHeading',title)}
function careerStatsView(p){
 const card=make('section','accountCareerPanel accountProfileCareer');card.id='accountCareerStats';card.dataset.accountId=p.id;
 const head=make('div','accountSectionTitle');head.append(careerHeading('CIRCUIT RECORDS'),make('small','accountSubheading','BEST LAP'));card.append(head);
 const laps=make('div','accountLapRecords');
 for(const track of CAREER_LAPS){const row=make('div','accountLapRow'),art=make('img','accountLapArt'),label=make('span','',track.name),value=make('b','accountCareerValue','…');art.src='hancock-track-art/'+PROFILE_TRACK_ART[track.key];art.alt='';value.dataset.stat='lap:'+track.key;row.append(art,label,value);laps.append(row)}
 card.append(laps,careerHeading('CAREER STATS'));
 const labels={football_online_goals:['Football goals','ONLINE'],football_online_wins:['Football wins','ONLINE'],motorway_solo:['Most overtakes','MOTORWAY · SOLO'],motorway_online:['Best points','MOTORWAY · ONLINE'],shuffleboard_online_wins:['Shuffleboard wins','ONLINE'],bowling_online_high_score:['Bowling high score','ONLINE'],bombtag_online_wins:['Bomb Tag wins','ONLINE']};
 const counters=make('div','accountCareerCounters');
 const add=(value,name,detail)=>{const box=make('div','accountCareerCounter'),label=make('div','accountCareerCounterLabel');label.append(make('span','',name),make('small','',detail));box.append(value,label);counters.append(box)};
 add(make('strong','accountCareerValue',String(p.onlineCircuitWins||0)),'Circuit wins','ONLINE');
 for(const item of CAREER_COUNTERS){const value=make('strong','accountCareerValue','…');value.dataset.stat=item.key;const [name,detail]=labels[item.key]||[item.name,item.detail||''];add(value,name,detail)}
 card.append(counters);
 const status=make('p','accountCareerStatus','Loading career records…');status.dataset.careerStatus='1';status.setAttribute('role','status');card.append(status);return card;
}
function fillCareerRecords(id,entry){
 const card=$('accountCareerStats');if(!card||card.dataset.accountId!==id)return;
 for(const track of CAREER_LAPS){const v=card.querySelector('[data-stat="lap:'+track.key+'"]');v.textContent=entry?.records?formatCareerLap(careerRecord(entry.records,'circuit_best_lap',track.key)):entry?.error?'—':'…'}
 for(const item of CAREER_COUNTERS){const v=card.querySelector('[data-stat="'+item.key+'"]');v.textContent=entry?.records?String(careerRecord(entry.records,item.key)??0):entry?.error?'—':'…'}
 const status=card.querySelector('[data-career-status]');status.textContent=entry?.error?'Career records currently unavailable.':entry?.records?'Account season · personal records':'Loading career records…';
}
function loadCareer(p){
 const old=careerCache.get(p.id);fillCareerRecords(p.id,old);
 const force=careerRefresh;careerRefresh=false;
 if(careerPending.has(p.id)||!force&&old&&Date.now()-old.at<30000)return;
 const task=fetchCareerRecords().then(records=>({records,at:Date.now()}),()=>({records:old?.records,error:true,at:Date.now()})).then(entry=>{
  if(currentAccount()?.id!==p.id)return;
  if(careerCache.size>=4&&!careerCache.has(p.id))careerCache.delete(careerCache.keys().next().value);
  careerCache.set(p.id,entry);fillCareerRecords(p.id,entry);
 }).finally(()=>careerPending.delete(p.id));
 careerPending.set(p.id,task);
}
function cupCabinetView(p){
 const card=make('section','accountCupCabinet'),heading=make('div','accountSectionTitle'),cups=CUP_CABINET.map(c=>({...c,count:c.wins(p)}));
 heading.append(careerHeading('TROPHY CABINET'),make('b','accountAchievementCount',String(cups.reduce((n,c)=>n+c.count,0))));card.append(heading);
 const shelf=make('div','accountCupShelf');for(const c of cups){const item=make('div','accountCupItem'+(c.count?'':' isLocked')),icon=make('img','');icon.src=c.icon;icon.alt=c.name;
  const details=make('div','');details.append(make('strong','',c.name),make('small','',c.count?'Cup champion':'Win the Cup to start your cabinet.'));
  const count=make('span','accountCupCount',c.count+' '+(c.count===1?'WIN':'WINS'));item.append(icon,details,count);shelf.append(item)}card.append(shelf);return card;
}
function achievementsView(p){
 const card=make('section','accountAchievements'),heading=make('div','accountSectionTitle');heading.append(careerHeading('ACHIEVEMENTS'));
 const earned=CAREER_ACHIEVEMENTS.filter(a=>hasCosmeticUnlock(a.id,true,p));heading.append(make('b','accountAchievementCount',String(earned.length)));card.append(heading);
 if(!earned.length){const empty=make('div','accountAchievementEmpty');empty.append(make('strong','','None unlocked yet'),note('Complete challenges online to earn new cars, liveries and finishes.','accountCareerEmpty'));card.append(empty)}
 const list=make('div','accountAchievementList');for(const a of earned){const item=make('div','accountAchievementItem'),icon=make('div','accountAchievementIcon '+a.preview);
  if(a.colour)icon.style.background='linear-gradient(145deg,#fff5,transparent),'+a.colour;
  if(a.icon){const img=make('img','');img.src=a.icon;img.alt='';icon.append(img)}else if(a.preview==='number')icon.append(make('span','','10'));
  const details=make('div','');details.append(make('strong','',a.name),make('small','',a.description+(p.unlocks?.includes(a.id)?'':' · Offline only')));item.append(icon,details);list.append(item)}if(earned.length)card.append(list);
 return card;
}
function nextRewardView(p){
 if(p.unlocks?.includes('metallic-paint'))return null;
 const count=Math.max(0,Math.min(5,p.onlineRacesCompleted||0)),reward=make('section','accountNextReward');
 const row=make('div','accountRewardRow'),icon=make('div','accountRewardSwatch'),info=make('div','accountRewardInfo');
 info.append(make('strong','','Metallic Paint'),make('small','','Complete 5 online races'));row.append(icon,info,make('b','accountRewardCount',count+'/5'));
 const bar=make('progress','');bar.max=5;bar.value=count;bar.setAttribute('aria-label','Metallic paint progress');
 const remaining=5-count;reward.append(make('h4','accountRewardHeading','NEXT REWARD'),row,bar,make('small','accountRewardRemaining',remaining?remaining+' MORE ONLINE '+(remaining===1?'RACE':'RACES')+' TO UNLOCK':'REWARD READY · SYNCING PROFILE'));
 return reward;
}
function profileView(host){
 const p=currentAccount();if(!p){view='login';render();return}
 title('YOUR RACING PROFILE');
 const dashboard=make('div','accountCareerDashboard accountHeritageDashboard'),awards=make('section','accountCareerPanel accountProfileAwards'),content=make('div','accountAwardsContent');
 content.append(cupCabinetView(p),achievementsView(p));awards.append(content);const next=nextRewardView(p);if(next)awards.append(next);
 dashboard.append(profileDriverView(p),careerStatsView(p),awards);host.append(dashboard);loadCareer(p);
 const actions=make('div','accountActions accountProfileActions');
 actions.append(button('SIGN OUT','accountSecondary',async()=>{if(busy)return;busy=true;setNotice('Signing out…');const task=logoutAccount();busy=false;view='login';render();setNotice('Signed out. Guest racing is still available.');await task}),button('BACK TO RACING →','accountPrimary',closeDialog));host.append(actions);
}
function render(){
 const host=$('accountContent');if(!host)return;dialog.dataset.view=view;host.replaceChildren();$('accountClose').hidden=!!recoveryCode;setNotice('');
 if(view==='recovery')recoveryView(host);else if(view==='profile')profileView(host);else formView(host);
}
function init(){
 if(!$('menuAccountButton'))return;
 // Race/pause/results reuse the panel with newly created DOM nodes. Bind once
 // on the stable document, passing the live button for modal focus restoration.
 document.addEventListener('click',event=>{
  const action=event.target.closest?.('#menuAccountButton,#rotateAccountButton');
  if(action)openDialog({currentTarget:action});
 });
 // Portrait invitation preserves the rotate-to-race guard, but accounts can
 // be managed without rotating the phone. This is a secondary text action.
 const rotate=document.querySelector('#rotateNotice .heritageRotateCard');if(rotate&&!$('rotateAccountButton')){const action=make('button','rotateAccountButton');action.type='button';action.id='rotateAccountButton';action.append(make('strong','','GUEST ACCOUNT'),make('small','','SIGN IN / REGISTER'));rotate.append(action)}
 // A restored home panel may contain guest (or a previous player's) markup.
 // Repaint from the current in-memory account without forcing another login.
 window.addEventListener('hancock-home-restored',headerButton);
 window.addEventListener('pageshow',headerButton);
 headerButton();window.addEventListener('hancock-account-changed',()=>{headerButton();if(dialog?.open&&view==='profile'&&!busy){view=currentAccount()?'profile':'login';render()}});
 window.addEventListener('resize',()=>{if(dialog?.open&&view==='profile'&&!busy)render()});
 if(accountToken())void refreshAccount();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
