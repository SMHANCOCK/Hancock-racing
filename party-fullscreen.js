// Same persistent-shell approach as circuit racing. Browser fullscreen and
// orientation locks require a user gesture; offer one clear entry action
// where an online handoff has no gesture, and a rotation fallback on iOS.
export function installPartyFullscreen({win=window,doc=document,notice,button,hint,setupOpen=()=>false,onChange=()=>{}}={}){
 const root=()=>{try{return win.parent!==win?win.parent.document.documentElement:doc.documentElement}catch{return doc.documentElement}};
 const isMobile=()=>!!(win.matchMedia?.('(pointer:coarse)').matches||win.navigator?.maxTouchPoints>0);
 const immersive=()=>!!win.matchMedia?.('(display-mode: fullscreen)').matches;
 const portrait=()=>win.innerHeight>win.innerWidth;
 // Android installed apps in standalone mode still show system bars.
 // Only real fullscreen (or fullscreen display mode) is immersive.
 const full=()=>{const d=root().ownerDocument;return !!(d.fullscreenElement||d.webkitFullscreenElement||doc.fullscreenElement||doc.webkitFullscreenElement||immersive())};
 const enterFor=r=>r.requestFullscreen||r.webkitRequestFullscreen;
 const capable=()=>typeof (enterFor(root())||enterFor(doc.documentElement))==='function';
 let fallback=false,pending=false,lastBlocked=false,denied=0;
 const heightOf=w=>{const a=Number(w?.innerHeight),b=Number(w?.visualViewport?.height);return a>0?Math.floor(b>0?Math.min(a,b):a):0};
 function fitViewport(){
  // A PWA can keep its layout viewport taller than Android's visible area
  // after rotation or immersive-mode changes. Use the currently visible
  // height for bottom controls, not a stale 100dvh value.
  let h=heightOf(win);
  try{const frame=win.frameElement,parentWin=root().ownerDocument.defaultView;
   if(frame&&parentWin){const ph=heightOf(parentWin);if(ph>0){frame.style.height=ph+'px';h=h>0?Math.min(h,ph):ph}}
  }catch{}
  if(h>0)doc.documentElement.style?.setProperty('--party-height',h+'px');
 }

 function blocked(){return lastBlocked}
 function sync(){
  fitViewport();
  const stop=isMobile()&&(portrait()||(!full()&&capable()&&!fallback)),show=stop&&!setupOpen();
  notice.hidden=!show;
  button.hidden=!capable()||full()||fallback;
  hint.textContent=portrait()?'Rotate your phone sideways to play.':'Enter fullscreen to play.';
  if(portrait()&&!button.hidden)hint.textContent='Rotate your phone sideways and enter fullscreen.';
  if(stop!==lastBlocked){lastBlocked=stop;onChange(stop)}
  return stop;
 }
 async function request(){
  if(pending)return;
  if(!isMobile()){sync();return}
  pending=true;
  try{
   const r=root(),enter=enterFor(r);
   if(!full()&&enter)try{await enter.call(r)}catch{}
   if(!full()&&r!==doc.documentElement){const localEnter=enterFor(doc.documentElement);if(localEnter)try{await localEnter.call(doc.documentElement)}catch{}}
   const screen=r.ownerDocument.defaultView?.screen||win.screen;
   if(screen?.orientation?.lock)try{await screen.orientation.lock('landscape')}catch{}
   if(full()){denied=0;fallback=false}else if(++denied>=2||!capable())fallback=true;
  }finally{pending=false;sync()}
 }
 button.addEventListener('click',request);
 for(const e of ['resize','orientationchange'])win.addEventListener(e,sync);
 win.visualViewport?.addEventListener?.('resize',sync);
 try{const parentWin=root().ownerDocument.defaultView; if(parentWin&&parentWin!==win)parentWin.visualViewport?.addEventListener?.('resize',sync);win.addEventListener('pagehide',()=>{if(win.frameElement)win.frameElement.style.removeProperty('height');parentWin?.visualViewport?.removeEventListener?.('resize',sync)})}catch{}
 const parentDoc=root().ownerDocument;
 for(const e of ['fullscreenchange','webkitfullscreenchange']){doc.addEventListener(e,sync);if(parentDoc!==doc)parentDoc.addEventListener(e,sync)}
 win.addEventListener('pagehide',()=>{if(parentDoc!==doc)for(const e of ['fullscreenchange','webkitfullscreenchange'])parentDoc.removeEventListener?.(e,sync)});
 sync();
 return {blocked,sync,request};
}
