// Single-use celebration controller. No timers advance a race or modify results.
export function createFinishCelebration(root,{now=()=>performance.now(),random=Math.random}={}){
 const confetti=root.querySelector('.finish-confetti'),button=root.querySelector('button'),position=root.querySelector('.finish-position');
 let current=null;
 function hide(){current=null;root.hidden=true;root.ownerDocument.body.classList.remove('circuit-celebrating');confetti.replaceChildren();button.disabled=true}
 function reveal(){if(!current||now()-current.started<500)return false;const done=current.onContinue;hide();done();return true}
 button.addEventListener('click',reveal);
 function show({onContinue,label='',pose}){
  hide();current={started:now(),onContinue,pose,elapsed:0};position.textContent=label;
  const fragment=root.ownerDocument.createDocumentFragment(),palette=['#ffd85b','#fff0a4','#e8ae26','#ffca34','#f9e17d','#cd8d16'];
  for(let i=0;i<42;i++){
   const el=root.ownerDocument.createElement('i'),r=()=>random();
   for(const [key,value] of Object.entries({x:(r()*100)+'%',y:(r()*100)+'%',w:(4+r()*6)+'px',h:(6+r()*9)+'px',color:palette[i%palette.length],duration:(3.4+r()*3.4)+'s',delay:(-r()*6.8)+'s',drift:((r()-.5)*150)+'px',spin:((r()-.5)*900)+'deg'}))el.style.setProperty('--'+key,value);
   fragment.append(el);
  }
  confetti.append(fragment);root.hidden=false;root.ownerDocument.body.classList.add('circuit-celebrating');button.disabled=true;
 }
 function tick(dt){if(!current)return null;current.elapsed+=Math.max(0,dt);if(button.disabled&&now()-current.started>=500)button.disabled=false;return current}
 return {show,hide,reveal,tick,get active(){return !!current},get elapsed(){return current?.elapsed??0},setLabel(label){if(current&&position.textContent!==label)position.textContent=label}};
}
