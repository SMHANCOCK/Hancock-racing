import {accountToken,currentAccount,accountStatus,refreshAccount,registerAccount,loginAccount,recoverAccount,logoutAccount} from './account-client.js';
import {VEHICLE_ROSTER,vehicleInfo,validPaint,miniLivery} from './vehicle-roster.js?v=23';

// Standalone Heritage account modal; opening is always optional for guests.
const $=id=>document.getElementById(id);
let dialog=null,view='login',busy=false,recoveryCode=null,opener=null;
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
 opener=event?.currentTarget||$('menuAccountButton');ensureDialog();view=currentAccount()?'profile':'login';render();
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
 const garage=$('garageOpen'),rotate=$('rotateNotice');
 const shown=e=>!!e&&!e.closest('[hidden]')&&e.getClientRects().length>0&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden';
 return shown(garage)&&!shown(rotate)&&!garage.disabled;
}
function editFavourite(){
 if(busy||!canEditFavourite()){setNotice('Rotate your phone sideways to edit your favourite car.');return}
 // Close the native modal first, then use the exact same garage button and
 // save path as the main menu. Its existing Confirm persists all selections.
 dialog.addEventListener('close',()=>$('garageOpen')?.click(),{once:true});
 closeDialog();
}
function paintSwatch(label,value){
 const item=make('div','accountPaintSwatch'),chip=make('i','');chip.style.backgroundColor=value;chip.setAttribute('aria-hidden','true');
 const text=make('span','');text.append(make('small','',label),make('strong','',value.toUpperCase()));item.append(chip,text);return item;
}
function favouriteView(p){
 const saved=p.garage||{},id=VEHICLE_ROSTER.some(v=>v.id===saved.car)?saved.car:'mx5',car=vehicleInfo(id);
 const body=validPaint(saved.color,car.color),livery=miniLivery(id,saved),champion=saved.skin==='sunset-cup'&&p.unlocks?.includes('sunset-cup'),numberTen=saved.skin==='football-10'&&p.unlocks?.includes('football-10');
 const card=make('section','accountFavourite');card.setAttribute('aria-label','Favourite car');
 const head=make('div','accountFavouriteHeading'),name=make('div','accountFavouriteName');name.append(make('small','','FAVOURITE CAR'),make('strong','',car.name));head.append(name);
 const skin=make('span','accountFavouriteSkin'+(champion||numberTen?' equipped':''),champion?'SUNSET EQUIPPED':numberTen?'NUMBER 10 EQUIPPED':'STANDARD LIVERY');head.append(skin);card.append(head);
 const paint=make('div','accountFavouritePaint');paint.append(paintSwatch('BODY COLOUR',body));
 if(id==='mini')paint.append(paintSwatch('ROOF',livery.roofColor),paintSwatch('BONNET STRIPES',livery.stripeColor));
 card.append(paint);
 const edit=button('EDIT FAVOURITE CAR →','accountSecondary accountFavouriteEdit',editFavourite);edit.id='accountEditFavourite';edit.disabled=!canEditFavourite();card.append(edit);
 if(edit.disabled)card.append(note('Rotate your phone sideways to edit your car, colour and livery.','accountHint'));
 else card.append(note('Confirm in the garage to save your favourite as the default for your next sign-in.','accountHint'));
 return card;
}
function profileView(host){
 const p=currentAccount();if(!p){view='login';render();return}
 title('YOUR RACING ACCOUNT');
 const summary=make('div','accountProfileSummary'),identity=make('div','accountIdentity');
 identity.append(make('small','','SIGNED IN AS'),make('strong','',p.username));
 const status=make('span','accountStatusPill'+(accountStatus()==='online'?'':' isOffline'),accountStatus()==='online'?'ONLINE PROFILE':'OFFLINE · CACHED');summary.append(identity,status);host.append(summary);
 const stats=make('div','accountStats'),wins=make('div','accountStat'),unlocks=make('div','accountStat');
 wins.append(make('small','','SUNSET CUP WINS'),make('strong','',String(p.cupWins??0)));
 unlocks.append(make('small','','LIVERIES UNLOCKED'),make('strong','',String(p.unlocks?.length||0)));
 stats.append(wins,unlocks);host.append(stats,note('Sunset: '+(p.unlocks?.includes('sunset-cup')?'UNLOCKED':'Win the Sunset Cup')+' · Number 10: '+(p.unlocks?.includes('football-10')?'UNLOCKED':'Score 10 online football goals'),'accountHint'),favouriteView(p));
 host.append(note(accountStatus()==='offline'?'Your last saved profile is available. Reconnect to sync account progress.':'Your saved garage and cup rewards are linked to this account.'));
 const actions=make('div','accountActions');
 actions.append(button('SIGN OUT','accountSecondary',async()=>{if(busy)return;busy=true;setNotice('Signing out…');const task=logoutAccount();busy=false;view='login';render();setNotice('Signed out. Guest racing is still available.');await task}),button('BACK TO RACING →','accountPrimary',closeDialog));host.append(actions);
}
function render(){
 const host=$('accountContent');if(!host)return;host.replaceChildren();$('accountClose').hidden=!!recoveryCode;setNotice('');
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
