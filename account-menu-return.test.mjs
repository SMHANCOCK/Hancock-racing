import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const ui=readFileSync('account-ui.js','utf8'),html=readFileSync('index.html','utf8');
const slice=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
test('account controls survive replacement of the home menu snapshot',()=>{
 const nodes=new Map(),documentEvents=new Map(),windowEvents=new Map(),opened=[],calls=[];
 const makeButton=id=>{
  const label={textContent:'GUEST ACCOUNT'},sub={textContent:'SIGN IN / REGISTER'},attrs={},classes=new Set();
  return {id,label,sub,attrs,classes,querySelector:s=>s==='strong'?label:sub,setAttribute:(k,v)=>attrs[k]=v,
   classList:{toggle:(k,on)=>on?classes.add(k):classes.delete(k)},closest:s=>s.includes('#'+id)?nodes.get(id):null};
 };
 let account=null,kind='guest';
 const on=(map,event,fn)=>{assert.ok(!map.has(event),'duplicate handler '+event);map.set(event,fn)};
 const refresh=()=>{calls.push('refresh');return Promise.resolve(account)};
 const context={
  $:id=>nodes.get(id),currentAccount:()=>account,accountStatus:()=>kind,accountToken:()=>account?'fixture-token':null,refreshAccount:refresh,
  document:{querySelector:()=>null,addEventListener:(e,f)=>on(documentEvents,e,f)},
  window:{addEventListener:(e,f)=>on(windowEvents,e,f)},
  openDialog:e=>opened.push(e.currentTarget),dialog:null
 };
 vm.createContext(context);
 nodes.set('menuAccountButton',makeButton('menuAccountButton'));
 vm.runInContext(slice(ui,'function headerButton(){','function ensureDialog(){')+'\n'+slice(ui,'function init(){',"if(document.readyState")+'\ninit();',context);
 const original=nodes.get('menuAccountButton');
 assert.equal(original.label.textContent,'GUEST ACCOUNT');
 account={id:'test',username:'DesktopRacer'};kind='online';
 windowEvents.get('hancock-account-changed')();
 assert.equal(original.label.textContent,'DesktopRacer');
 assert.ok(original.classes.has('isSignedIn'));
 // Simulate the literal pre-login HTML snapshot being restored repeatedly.
 for(let n=0;n<3;n++){
  const restored=makeButton('menuAccountButton');nodes.set(restored.id,restored);
  windowEvents.get('hancock-home-restored')();
  assert.equal(restored.label.textContent,'DesktopRacer');
  assert.equal(restored.sub.textContent,'ACCOUNT / SIGN OUT');
  assert.ok(restored.classes.has('isSignedIn'));
  documentEvents.get('click')({target:{closest:s=>restored.closest(s)}});
  assert.equal(opened.at(-1),restored);
 }
 assert.equal(opened.length,3);
 assert.equal(calls.length,0,'menu restoration does not re-authenticate or replace tokens');
 account=null;kind='guest';windowEvents.get('hancock-account-changed')();
 const restored=nodes.get('menuAccountButton');
 assert.equal(restored.label.textContent,'GUEST ACCOUNT');
 assert.equal(restored.sub.textContent,'SIGN IN / REGISTER');
 assert.ok(!restored.classes.has('isSignedIn'));
 documentEvents.get('click')({target:restored});assert.equal(opened.at(-1),restored);
 // Portrait is handled by the same delegated click handler, not a duplicate.
 const rotate=makeButton('rotateAccountButton');nodes.set(rotate.id,rotate);
 account={id:'new-user',username:'MobileRacer'};kind='offline';windowEvents.get('pageshow')();
 assert.equal(rotate.label.textContent,'MobileRacer');assert.equal(rotate.sub.textContent,'OFFLINE PROFILE');
 documentEvents.get('click')({target:rotate});assert.equal(opened.at(-1),rotate);
});
test('both circuit restoration paths rebind home controls and signal the account UI',()=>{
 const restore=slice(html,'function restoreHomePanel(){','function returnToHome(onlineLobby=false){');
 assert.match(restore,/\$\('panel'\)\.innerHTML=originalHomePanel/);
 assert.match(restore,/boardSyncName\(\);[\s\S]*dispatchEvent\(new Event\('hancock-home-restored'\)\)/);
 assert.match(slice(html,'function returnToHome(onlineLobby=false){','// Re-enter fullscreen'),/restoreHomePanel\(\)/);
 assert.match(slice(html,'Circuit autostart failed','function restoreHomePanel(){'),/restoreHomePanel\(\)/);
 assert.equal((html.match(/innerHTML=originalHomePanel/g)||[]).length,1);
});

test('a queued native close event does not clear an already reopened profile',()=>{
 const source=ui.match(/dialog\.addEventListener\('close',\(\)=>\{[\s\S]*?\n \}\);/)[0];
 let cleared=0,focused=0,close;
 const dialog={open:true,addEventListener:(name,fn)=>{assert.equal(name,'close');close=fn},querySelector:()=>({replaceChildren:()=>cleared++})};
 const context={dialog,recoveryCode:null,busy:false,opener:{isConnected:false},$:()=>({focus:()=>focused++})};
 vm.runInNewContext(source,context);close();assert.equal(cleared,0);
 dialog.open=false;close();assert.equal(cleared,1);assert.equal(focused,1);
});
