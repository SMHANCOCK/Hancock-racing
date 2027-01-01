// Same persistent-shell approach as circuit racing. Browser fullscreen and
// orientation locks require a user gesture; offer one clear entry action
// where an online handoff has no gesture, and a rotation fallback on iOS.
export function installPartyFullscreen({win=window,doc=document,notice,button,hint,setupOpen=()=>false,onChange=()=>{}}={}){
 const root=()=>{try{return win.parent!==win?win.parent.document.documentElement:doc.documentElement}catch{return doc.documentElement}};
 const isMobile=()=>!!(win.matchMedia?.('(pointer:coarse)').matches||win.navigator?.maxTouchPoints>0);
 const standalone=()=>!!(win.navigator?.standalone||win.matchMedia?.('(display-mode: standalone)').matches||win.matchMedia?.('(display-mode: fullscreen)').matches);
 const portrait=()=>win.innerHeight>win.innerWidth;
 const full=()=>{const d=root().ownerDocument;return !!(d.fullscreenElement||d.webkitFullscreenElement||standalone())};
 const capable=()=>typeof (root().requestFullscreen||root().webkitRequestFullscreen)==='function';
 let fallback=false,pending=false,lastBlocked=false;
 function blocked(){return lastBlocked}
 function sync(){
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
   const r=root(),enter=r.requestFullscreen||r.webkitRequestFullscreen;
   if(!full()&&enter){try{await enter.call(r)}catch{fallback=true}}
   if(win.screen?.orientation?.lock)try{await win.screen.orientation.lock('landscape')}catch{}
   if(!full())fallback=true;
  }finally{pending=false;sync()}
 }
 button.addEventListener('click',request);
 for(const e of ['resize','orientationchange'])win.addEventListener(e,sync);
 const parentDoc=root().ownerDocument;
 for(const e of ['fullscreenchange','webkitfullscreenchange']){doc.addEventListener(e,sync);if(parentDoc!==doc)parentDoc.addEventListener(e,sync)}
 sync();
 return {blocked,sync,request};
}
