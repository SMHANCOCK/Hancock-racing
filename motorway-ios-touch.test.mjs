import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync('motorway-mayhem.html','utf8');
const code=html.slice(html.indexOf('// iOS Safari loupe prevention'),html.indexOf('for(const k in touch){const el=$(k);'));
const handlers=new Map(); let cleared=0;
const document={activeElement:null,addEventListener:(name,fn,options)=>handlers.set(name,{fn,options})};
const window={getSelection:()=>({rangeCount:1,removeAllRanges:()=>cleared++})};
runInNewContext(code,{document,window});
function element(...selectors){return {closest:q=>q.split(',').some(v=>selectors.includes(v))?{}:null}}
const throttle=element('.touch','button','#hud'),svg=element('.touch','button','#hud'),speed=element('#hud'),road=element('#view'),pause=element('button','#hud'),watch=element('button','#hud'),garage=element('button'),driver=element('input'),menu=element(),name=element('[contenteditable="true"]');
function fire(event,target,cancelable=true){let prevented=false;handlers.get(event).fn({target,cancelable,preventDefault:()=>prevented=true});return prevented}
for(const event of ['selectstart','contextmenu','dragstart']){
 for(const target of [throttle,svg,speed,road,pause,watch,garage,menu])assert.ok(fire(event,target),event);
 for(const target of [driver,name])assert.equal(fire(event,target),false,event+' must allow editing');
}
for(const event of ['touchstart','touchmove','touchend','gesturestart','gesturechange']){
 assert.equal(handlers.get(event).options.passive,false);
 assert.equal(handlers.get(event).options.capture,true);
 for(const target of [throttle,svg,speed,road])assert.ok(fire(event,target),event+' racing gesture');
 for(const target of [pause,watch,garage,driver,menu,name])assert.equal(fire(event,target),false,event+' keep taps/scroll/input');
 assert.equal(fire(event,throttle,false),false);
}
document.activeElement=driver;handlers.get('selectionchange').fn();assert.equal(cleared,0);
document.activeElement=menu;handlers.get('selectionchange').fn();assert.equal(cleared,1);
assert.match(html,/-webkit-user-select:none!important;user-select:none!important/);
assert.match(html,/-webkit-touch-callout:none!important/);
assert.match(html,/-webkit-user-select:text!important;user-select:text!important/);
assert.match(html,/#view,\.touch,\.touch \*\{touch-action:none!important\}/);
console.log('PASS iOS event protection: driving, HUD, SVG children, context menu, selection cleanup, preserved button clicks and text entry');
