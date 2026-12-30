import {accountToken,currentAccount,accountStatus,refreshAccount,registerAccount,loginAccount,recoverAccount,logoutAccount} from './account-client.js?v=3';
import {VEHICLE_ROSTER,vehicleInfo,validPaint,miniLivery,rawVehicleFaces,vehicleLiveryKey} from './vehicle-roster.js?v=26';
import {canSelectVehicle,selectableVehicleId} from './secret-vehicle.js?v=3';
import {skinUnlockFor} from './champion-livery.js?v=3';

import {CAREER_LAPS,CAREER_COUNTERS,CUP_CABINET,CAREER_ACHIEVEMENTS,careerRecord,formatCareerLap,fetchCareerRecords} from './account-career.js?v=3';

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
 dialog.addEventListener('close',()=>{recoveryCode=null;busy=false;dialog.querySelector('#accountContent').replaceChildren();(opener||$('menuAccountButton'))?.focus({preventScroll:true})});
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
 const canvas=make('canvas','accountCarPreview');canvas.width=360;canvas.height=160;canvas.setAttribute('aria-label',vehicleInfo(id).name+' preview');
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
 if(drawn){const copy=canvas.cloneNode();copy.getContext('2d').drawImage(canvas,0,0);if(previewCache.size>=8)previewCache.delete(previewCache.keys().next().value);previewCache.set(key,copy)}
 else{ctx.fillStyle='#d6cabc';ctx.font='600 20px system-ui';ctx.textAlign='center';ctx.fillText(vehicleInfo(id).name,canvas.width/2,canvas.height/2)}
 return canvas;
}
function favouriteAvatar(p){
 const saved=p.garage||{},id=selectableVehicleId(saved.car,VEHICLE_ROSTER,'mx5',p),car=vehicleInfo(id),allowed=id===saved.car;
 const body=validPaint(allowed?saved.color:null,car.color),livery=miniLivery(id,allowed?saved:{});
 if(!p.unlocks?.includes(skinUnlockFor(livery.skin))||livery.skin==='mr-bean-mini'&&id!=='mini')delete livery.skin;if(!p.unlocks?.includes('metallic-paint'))delete livery.paintFinish;
 const avatar=button('','accountFavouriteAvatar',editFavourite);avatar.id='accountEditFavourite';
 avatar.setAttribute('aria-label','Edit favourite car: '+car.name);
 avatar.title=car.name+' · Tap to choose car, paint and livery';
 avatar.append(favouritePreview(id,body,livery));return avatar;
}
function careerHeading(title){return make('h3','accountSectionHeading',title)}
function careerStatsView(p){
 const card=make('section','accountCareerPanel');card.id='accountCareerStats';card.dataset.accountId=p.id;card.append(careerHeading('CAREER STATISTICS'));
 const laps=make('div','accountLapRecords');
 for(const track of CAREER_LAPS){const row=make('div','accountLapRow'),label=make('span','',track.name),value=make('b','accountCareerValue','…');value.dataset.stat='lap:'+track.key;row.append(label,value);laps.append(row)}
 card.append(make('small','accountSubheading','CIRCUIT BEST LAPS'),laps);
 const counters=make('div','accountCareerCounters');for(const item of CAREER_COUNTERS){const box=make('div','accountCareerCounter'),value=make('strong','accountCareerValue','…');value.dataset.stat=item.key;const label=make('span','',item.name+(item.detail?' · '+item.detail:''));box.append(value,label);counters.append(box)}const circuitWins=make('div','accountCareerCounter');circuitWins.append(make('strong','accountCareerValue',String(p.onlineCircuitWins||0)),make('span','','Online circuit wins'));counters.prepend(circuitWins);card.append(counters);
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
 const card=make('section','accountCareerPanel accountCupCabinet');card.append(careerHeading('CUP WINS'));
 const earned=CUP_CABINET.map(c=>({...c,count:c.wins(p)})).filter(c=>c.count>0);
 if(!earned.length){card.append(note('Win a Cup to start your trophy cabinet.','accountCareerEmpty'));return card}
 const shelf=make('div','accountCupShelf');for(const c of earned){const item=make('div','accountCupItem'),icon=make('img','');icon.src=c.icon;icon.alt=c.name;
  const details=make('div','');details.append(make('strong','',c.name),make('small','',c.count+' '+(c.count===1?'win':'wins')));item.append(icon,details);shelf.append(item)}card.append(shelf);return card;
}
function achievementsView(p){
 const card=make('section','accountCareerPanel accountAchievements');const heading=make('div','accountSectionTitle');heading.append(careerHeading('ACHIEVEMENTS UNLOCKED'));
 const earned=CAREER_ACHIEVEMENTS.filter(a=>p.unlocks?.includes(a.id));heading.append(make('b','accountAchievementCount',String(earned.length)));card.append(heading);
 if(!earned.length)card.append(note('Your earned achievements will appear here.','accountCareerEmpty'));
 const list=make('div','accountAchievementList');for(const a of earned){const item=make('div','accountAchievementItem'),icon=make('div','accountAchievementIcon '+a.preview);
  if(a.icon){const img=make('img','');img.src=a.icon;img.alt='';icon.append(img)}else if(a.preview==='number')icon.append(make('span','','10'));
  const details=make('div','');details.append(make('strong','',a.name),make('small','',a.description));item.append(icon,details);list.append(item)}if(earned.length)card.append(list);
 if(!p.unlocks?.includes('metallic-paint')){
  const count=Math.min(5,p.onlineRacesCompleted||0),progress=make('div','accountNextReward'),info=make('div','');info.append(make('strong','','NEXT REWARD · METALLIC PAINT'),make('span','',count+' / 5 online races completed'));
  const bar=make('progress','');bar.max=5;bar.value=count;bar.setAttribute('aria-label','Metallic paint progress');progress.append(info,bar);card.append(progress);
 }
 return card;
}
function profileView(host){
 const p=currentAccount();if(!p){view='login';render();return}
 title('YOUR RACING PROFILE');
 const summary=make('div','accountProfileSummary'),identity=make('div','accountIdentity'),driver=make('div','accountDriverIdentity');
 identity.append(make('small','','SIGNED IN AS'),make('strong','',p.username));driver.append(favouriteAvatar(p),identity);
 const status=make('span','accountStatusPill'+(accountStatus()==='online'?'':' isOffline'),accountStatus()==='online'?'ONLINE PROFILE':'OFFLINE · CACHED');summary.append(driver,status);host.append(summary);
 const dashboard=make('div','accountCareerDashboard'),left=make('div','accountCareerColumn'),right=make('div','accountCareerColumn');
 left.append(careerStatsView(p));right.append(cupCabinetView(p),achievementsView(p));dashboard.append(left,right);host.append(dashboard);loadCareer(p);
 const actions=make('div','accountActions');
 actions.append(button('SIGN OUT','accountSecondary',async()=>{if(busy)return;busy=true;setNotice('Signing out…');const task=logoutAccount();busy=false;view='login';render();setNotice('Signed out. Guest racing is still available.');await task}),button('BACK TO RACING →','accountPrimary',closeDialog));host.append(actions);
}
function render(){
 const host=$('accountContent');if(!host)return;dialog.dataset.view=view;host.replaceChildren();$('accountClose').hidden=!!recoveryCode;setNotice('');
 if(view==='recovery')recoveryView(host);else if(view==='profile')profileView(host);else formView(host);
}
function init(){
 const b=$('menuAccountButton');if(!b)return;
 b.addEventListener('click',openDialog);
 // Portrait invitation preserves the rotate-to-race guard, but accounts can
 // be managed without rotating the phone. This is a secondary text action.
 const rotate=document.querySelector('#rotateNotice .heritageRotateCard');if(rotate&&!$('rotateAccountButton')){const action=button('','rotateAccountButton',openDialog);action.id='rotateAccountButton';action.append(make('strong','','GUEST ACCOUNT'),make('small','','SIGN IN / REGISTER'));rotate.append(action)}
 headerButton();window.addEventListener('hancock-account-changed',()=>{headerButton();if(dialog?.open&&view==='profile'&&!busy){view=currentAccount()?'profile':'login';render()}});
 window.addEventListener('resize',()=>{if(dialog?.open&&view==='profile'&&!busy)render()});
 if(accountToken())void refreshAccount();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
