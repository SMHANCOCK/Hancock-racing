// Shared input router for keyboard, pointer/touch and Web Gamepad API.
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export const neutralDrive=()=>({steer:0,gas:false,brake:false,drift:false});
export function readPad(pad,fallbackDpad=false){
 const b=i=>{const x=pad?.buttons?.[i];return typeof x==='number'?x:(x?.pressed?Math.max(1,x.value||0):x?.value||0)};
 const a=i=>Number.isFinite(pad?.axes?.[i])?clamp(pad.axes[i],-1,1):0;
 if(!pad)return {...neutralDrive(),x:0,y:0,accept:false,back:false,start:false,camera:false};
 const dx=Number(b(15)>.5)-Number(b(14)>.5),dy=Number(b(13)>.5)-Number(b(12)>.5);
 const hatX=fallbackDpad?a(6):0,hatY=fallbackDpad?a(7):0,x=dx||hatX||a(0),y=dy||hatY||a(1);
 const steer=Math.abs(x)>.17?Math.sign(x)*(Math.abs(x)-.17)/.83:0;
 return {steer,gas:b(7)>.2||b(0)>.5,brake:b(6)>.2||b(1)>.5,drift:b(5)>.5||b(4)>.5,x,y,accept:b(0)>.5,back:b(1)>.5,start:b(9)>.5,camera:b(3)>.5};
}
export function directionOf(x,y){return Math.max(Math.abs(x),Math.abs(y))<.55?'':Math.abs(x)>=Math.abs(y)?(x>0?'right':'left'):(y>0?'down':'up')}
export function spatialNext(rects,current,dir){
 if(!rects.length)return -1;if(current<0||!rects[current])return 0;
 const base=rects[current],horizontal=dir==='left'||dir==='right',sign=dir==='right'||dir==='down'?1:-1;
 const center=r=>({x:r.left+r.width/2,y:r.top+r.height/2}),p=center(base);let best=-1,score=Infinity;
 rects.forEach((r,i)=>{if(i===current)return;const q=center(r),forward=sign*(horizontal?q.x-p.x:q.y-p.y),cross=Math.abs(horizontal?q.y-p.y:q.x-p.x);if(forward<2)return;
 const overlap=horizontal?Math.min(base.bottom,r.bottom)-Math.max(base.top,r.top):Math.min(base.right,r.right)-Math.max(base.left,r.left);
 const rank=forward+cross*2.3+(overlap>0?0:90);if(rank<score){score=rank;best=i}});
 return best<0?current:best;
}
const MENU_KEYS={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down'};
const DRIVE_KEYS=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS','Space']);
const ACTIONS='button, [role="button"][tabindex], a[href], input:not([type=hidden]), select, textarea, [tabindex="0"]';
export function createGameInput({keys,isDriving,getScope,onBack,onPause,onRestart,onCamera,onMethod,onStatus,window:win=window,document:doc=document}){
 let method='pointer',selected=null,lastScope=null,padIndex=null,previous=null,drive=neutralDrive(),repeatDir='',repeatAt=0,fallbackDpad=false,editor=null;
 const visible=e=>!!e?.isConnected&&!e.closest('[hidden], [inert]')&&!!e.getClientRects().length&&win.getComputedStyle(e).visibility!=='hidden'&&win.getComputedStyle(e).display!=='none';
 const eligible=e=>visible(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&e.tabIndex!==-1;
 const scope=()=>editor?.panel||getScope();
 const items=()=>Array.from(scope()?.querySelectorAll(ACTIONS)||[]).filter(eligible);
 function setMethod(m){if(method===m)return;method=m;onMethod?.(m);if(m==='pointer'){selected?.classList.remove('game-input-focus');selected=null}}
 function clearKeys(){for(const k in keys)keys[k]=false}
 function pick(el,scroll=false){if(!el)return;selected?.classList.remove('game-input-focus');selected=el;el.classList.add('game-input-focus');if(scroll)el.scrollIntoView?.({block:'nearest',inline:'nearest'});}
 function defaultItem(list){const preferred=['race','chooseSunset','lanHost','lanCreate','lanRefresh','lanReady','garageDone','resume','lanContinue','lanApplyConfig','controllerEditorDone','controllerExitCancel'];return list.find(e=>e.matches('.carTile[aria-pressed=true]'))||preferred.map(id=>list.find(e=>e.id===id)).find(Boolean)||list.find(e=>e.tagName==='BUTTON'&&!/Back|Close|Cancel|Exit/.test(e.id))||list[0]}
 function ensure(){const root=scope();if(!root){selected?.classList.remove('game-input-focus');selected=null;lastScope=null;return []}const list=items();if(root!==lastScope||!list.includes(selected)){lastScope=root;pick(defaultItem(list))}return list}
 function move(dir){const list=ensure();if(!list.length)return;const current=list.indexOf(selected);const next=spatialNext(list.map(e=>e.getBoundingClientRect()),current,dir);pick(list[next],true);if(method==='keyboard'&&list[next]?.tagName==='BUTTON')list[next].focus({preventScroll:true})}
 function finishEditor(save){if(!editor)return;const {panel,target,value}=editor;editor=null;panel.remove();if(save){target.value=value();target.dispatchEvent(new Event('input',{bubbles:true}));target.dispatchEvent(new Event('change',{bubbles:true}))}lastScope=null;if(eligible(target))pick(target)}
 function openEditor(target){
  const panel=doc.createElement('section');panel.id='controllerEditor';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.innerHTML='<div class="controllerEditorCard"><header><strong></strong><button id="controllerEditorCancel" type="button">← BACK</button></header><div id="controllerEditorBody"></div><button id="controllerEditorDone" type="button">CONFIRM →</button></div>';doc.body.append(panel);const body=panel.querySelector('#controllerEditorBody'),title=panel.querySelector('strong');let value=target.value;
  editor={panel,target,value:()=>value};panel.querySelector('#controllerEditorCancel').onclick=()=>finishEditor(false);panel.querySelector('#controllerEditorDone').onclick=()=>finishEditor(true);
  function btn(text,fn){const b=doc.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b}
  if(target.tagName==='SELECT'){title.textContent='SELECT OPTION';body.className='controllerOptions';for(const option of target.options){if(option.disabled)continue;const b=btn(option.text,()=>{value=option.value;finishEditor(true)});b.setAttribute('aria-pressed',String(option.value===value));body.append(b)}}
  else if(target.type==='color'){title.textContent='CUSTOM COLOUR';body.className='controllerColor';const colors=[...Array.from({length:12},(_,i)=>'hsl('+i*30+' 80% 48%)'),'#ffffff','#b8b8b8','#555555','#111111','#ffaaaa','#aaccff','#ffe087','#87dfb4'];const canvas=doc.createElement('canvas'),ctx=canvas.getContext('2d');for(const col of colors){ctx.fillStyle=col;ctx.fillRect(0,0,1,1);const d=ctx.getImageData(0,0,1,1).data,hex='#'+Array.from(d.slice(0,3),n=>n.toString(16).padStart(2,'0')).join('');const b=btn(hex,()=>{value=hex;for(const x of body.children)x.setAttribute('aria-pressed',String(x===b))});b.style.background=hex;b.setAttribute('aria-label',hex);b.setAttribute('aria-pressed',String(hex===value));body.append(b)}}
  else{title.textContent='RACER NAME';const preview=doc.createElement('output');preview.className='controllerTextPreview';const grid=doc.createElement('div');grid.className='controllerKeyboard';body.append(preview,grid);const show=()=>preview.textContent=value||'ENTER NAME';for(const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')grid.append(btn(ch,()=>{if(value.length<(target.maxLength>0?target.maxLength:24)){value+=ch;show()}}));grid.append(btn('SPACE',()=>{if(value.length<(target.maxLength>0?target.maxLength:24))value+=' ';show()}),btn('DELETE',()=>{value=value.slice(0,-1);show()}),btn('CLEAR',()=>{value='';show()}));show()}
  lastScope=null;ensure();
 }
 function activate(source){const list=ensure();if(!list.includes(selected))return;const el=selected;if(el.matches('input,textarea,select')){if(source==='gamepad'){openEditor(el);return}el.focus();if(el.type==='color')el.click();return}el.click()}
 function back(){if(editor){finishEditor(false);return}if(onBack?.(scope())!==false)return}
 function keyDown(code,{repeat=false,target=null}={}){
  if(target?.matches?.('input,textarea,select,[contenteditable]')){if(code==='Escape'){target.blur();setMethod('keyboard');return true}return false}
  setMethod('keyboard');
  if(isDriving()){if(DRIVE_KEYS.has(code)){keys[code]=true;return true}if(!repeat&&code==='Escape'){onPause();return true}if(!repeat&&code==='KeyR'){onRestart?.();return true}if(!repeat&&code==='KeyC'&&onCamera){onCamera();return true}return false}
  if(code==='Tab')return false;
  if(MENU_KEYS[code]){move(MENU_KEYS[code]);return true}
  if(code==='Enter'||code==='Space'){if(!repeat){if(!selected&&target&&eligible(target)&&scope()?.contains(target))pick(target);activate('keyboard')}return true}
  if(code==='Escape'||code==='Backspace'){if(!repeat)back();return true}return false
 }
 function keyUp(code){keys[code]=false}
 function tick(now){
  if(editor&&!visible(editor.target))finishEditor(false);
  if(doc.hidden){drive=neutralDrive();previous=null;repeatDir='';clearKeys();return}
  let pad=null;try{const pads=Array.from(win.navigator.getGamepads?.()||[]).filter(p=>p?.connected!==false&&p);pad=pads.find(p=>p.index===padIndex)||pads[0]||null}catch{}
  if(!pad){if(padIndex!==null){padIndex=null;previous=null;drive=neutralDrive();repeatDir='';if(method==='gamepad')setMethod('pointer');onStatus?.('CONTROLLER DISCONNECTED')}if(method!=='pointer'&&!isDriving())ensure();return}
  const fresh=padIndex!==pad.index;if(fresh){padIndex=pad.index;fallbackDpad=pad.mapping!=='standard'&&pad.axes?.length>=8&&Math.abs(pad.axes[6]||0)<.2&&Math.abs(pad.axes[7]||0)<.2;previous=null;repeatDir='';onStatus?.('CONTROLLER CONNECTED')}
  const p=readPad(pad,fallbackDpad);drive=p;
  const active=Math.abs(p.x)>.25||Math.abs(p.y)>.25||p.gas||p.brake||p.drift||p.accept||p.back||p.start||p.camera;
  if(active){setMethod('gamepad');if(doc.activeElement?.matches?.('input,textarea,select'))doc.activeElement.blur()}
  const prev=previous||p;previous=p;
  if(isDriving()){repeatDir='';if(p.start&&!prev.start)onPause();if(p.camera&&!prev.camera)onCamera?.();return}
  if(method!=='pointer')ensure();
  const dir=directionOf(p.x,p.y);if(dir){if(dir!==repeatDir||now>=repeatAt){move(dir);repeatAt=now+(dir!==repeatDir?330:115);repeatDir=dir}}else repeatDir='';
  if(!fresh&&p.back&&!prev.back){back();return}if(!fresh&&((p.accept&&!prev.accept)||(p.start&&!prev.start)))activate('gamepad');
 }
 doc.addEventListener('pointerdown',()=>{setMethod('pointer')},true);
 doc.addEventListener('focusin',e=>{if(method==='keyboard'&&selected!==e.target&&eligible(e.target)&&scope()?.contains(e.target))pick(e.target)},true);
 return {tick,keyDown,keyUp,clearKeys,get drive(){return isDriving()?drive:neutralDrive()},get method(){return method}};
}
