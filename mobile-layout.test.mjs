import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('mobile-layout.js','utf8');
function harness({w,h,safe=[0,0,0,0],mobile=true,page='motorway',parent=null}) {
  const props=new Map(), classes=new Set(), events={}, msgs=[];
  let pending=[];
  const root={dataset:{hrcPage:page},classList:{toggle(k,v){v?classes.add(k):classes.delete(k)}},style:{setProperty(k,v){props.set(k,v)}}};
  const vv={width:w,height:h,scale:1,addEventListener(k,fn){events['vv:'+k]=fn}};
  const win={innerWidth:w,innerHeight:h,visualViewport:vv,matchMedia(){return {matches:mobile,addEventListener(){}}},addEventListener(k,fn){events[k]=fn}};
  win.parent=parent||win;
  const doc={documentElement:root,body:{appendChild(){}},createElement(){return {setAttribute(){},style:{}}},addEventListener(k,fn){events[k]=fn},getElementById(){return {contentWindow:{postMessage(m){msgs.push(m)}}}}};
  const ctx={window:win,document:doc,navigator:{userAgent:mobile?'iPhone Safari':'desktop',platform:'',maxTouchPoints:mobile?5:0},location:{origin:'https://test.example'},getComputedStyle(){return Object.fromEntries(['Top','Right','Bottom','Left'].map((s,i)=>['padding'+s,safe[i]+'px']))},requestAnimationFrame(fn){pending.push(fn);return pending.length}};
  vm.runInNewContext(source,ctx);
  return {win,vv,props,classes,events,msgs,flush(){const tasks=pending;pending=[];tasks.forEach(f=>f())},pending:()=>pending.length};
}
const devices=[
 ['iPhone SE',320,568,[20,0,0,0]],['iPhone SE 2',375,667,[20,0,0,0]],['iPhone 13 mini',375,812,[50,0,34,0]],
 ['iPhone 14/15',390,844,[47,0,34,0]],['iPhone 16 Pro',402,874,[62,0,34,0]],['iPhone Pro Max',430,932,[59,0,34,0]],
 ['Samsung Galaxy',360,800,[0,0,24,0]],['Google Pixel',412,915,[0,0,24,0]]
];
for(const [name,w,h,safe] of devices){
  const p=harness({w,h,safe,page:'shell'});
  assert.ok(p.classes.has('hrc-mobile'),name);
  assert.equal(p.props.get('--hrc-vh'),h+'px',name);
  assert.equal(p.props.get('--hrc-safe-b'),safe[2]+'px',name);
  const c=harness({w,h,parent:p.win,page:'circuit'});
  assert.equal(c.props.get('--hrc-safe-t'),safe[0]+'px',name+' child safe area');
  p.vv.height=h-150; p.events['vv:resize'](); p.events.resize(); assert.equal(p.pending(),1);
  p.flush(); assert.equal(p.props.get('--hrc-vh'),(h-150)+'px',name+' toolbar/keyboard resize');
  c.vv.height=h-150; c.events.message({origin:'https://test.example',source:p.win,data:{hancockViewportChanged:true}}); c.flush();
  assert.equal(c.props.get('--hrc-vh'),(h-150)+'px',name+' child resize');
  const l=harness({w:h,h:w,safe:[0,safe[0],0,safe[0]],page:'circuit'});
  assert.equal(l.props.get('--hrc-safe-l'),safe[0]+'px',name+' landscape notch');
  assert.equal(l.props.get('--hrc-vw'),h+'px',name+' landscape');
}
const desktop=harness({w:1920,h:1080,mobile:false,page:'circuit'});
assert.equal(desktop.classes.has('hrc-mobile'),false);
assert.equal(desktop.props.size,0);
const zoom=harness({w:390,h:844});zoom.vv.scale=1.5;zoom.vv.height=560;zoom.events['vv:resize']();zoom.flush();assert.equal(zoom.props.get('--hrc-vh'),'844px');
for (const file of ['index.html','motorway-mayhem.html','play.html']) {
 const content=fs.readFileSync(file,'utf8');
 assert.match(content,/mobile-layout\.css\?v=1/); assert.match(content,/mobile-layout\.js\?v=1/);
}
console.log('PASS 8 mobile viewport sizes in portrait/landscape, mobile keyboard and toolbar resizing, iframe safe-area transfer, coalesced events, desktop isolation, zoom protection and page integration.');
