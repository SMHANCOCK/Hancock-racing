import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('mobile-layout.js','utf8');
function harness({w,h,safe=[0,0,0,0],mobile=true,ua='iPhone Safari',page='motorway',parent=null}) {
  const props=new Map(), classes=new Set(), events={}, msgs=[];
  let pending=[];
  const root={dataset:{hrcPage:page},classList:{toggle(k,v){v?classes.add(k):classes.delete(k)}},style:{setProperty(k,v){props.set(k,v)}}};
  const vv={width:w,height:h,scale:1,addEventListener(k,fn){events['vv:'+k]=fn}};
  const win={innerWidth:w,innerHeight:h,visualViewport:vv,matchMedia(){return {matches:mobile,addEventListener(){}}},addEventListener(k,fn){events[k]=fn}};
  win.parent=parent||win;
  const doc={documentElement:root,body:{appendChild(){}},createElement(){return {setAttribute(){},style:{}}},addEventListener(k,fn){events[k]=fn},getElementById(){return {contentWindow:{postMessage(m){msgs.push(m)}}}}};
  const ctx={window:win,document:doc,navigator:{userAgent:mobile?ua:'desktop',platform:'',maxTouchPoints:mobile?5:0},location:{origin:'https://test.example'},getComputedStyle(){return Object.fromEntries(['Top','Right','Bottom','Left'].map((s,i)=>['padding'+s,safe[i]+'px']))},requestAnimationFrame(fn){pending.push(fn);return pending.length}};
  vm.runInNewContext(source,ctx);
  return {win,vv,props,classes,events,msgs,flush(){const tasks=pending;pending=[];tasks.forEach(f=>f())},pending:()=>pending.length};
}
const devices=[
 ['iPhone SE',320,568,[20,0,0,0]],['iPhone SE 2',375,667,[20,0,0,0]],['iPhone 13 mini',375,812,[50,0,34,0]],
 ['iPhone 14/15',390,844,[47,0,34,0]],['iPhone 16 Pro',402,874,[62,0,34,0]],['iPhone Pro Max',430,932,[59,0,34,0]],
 ['Samsung Galaxy',360,800,[0,0,24,0]],['Google Pixel',412,915,[0,0,24,0]]
];
for(const [name,w,h,safe] of devices){
  const ua=/Samsung|Pixel/.test(name)?'Mozilla/5.0 (Linux; Android 16) Chrome Mobile':'iPhone Safari';
  const p=harness({w,h,safe,ua,page:'shell'});
  assert.ok(p.classes.has('hrc-mobile'),name);
  assert.equal(p.props.get('--hrc-vh'),h+'px',name);
  assert.equal(p.props.get('--hrc-safe-b'),safe[2]+'px',name);
  const c=harness({w,h,ua,parent:p.win,page:'circuit'});
  assert.equal(c.props.get('--hrc-safe-t'),safe[0]+'px',name+' child safe area');
  p.vv.height=h-150; p.events['vv:resize'](); p.events.resize(); assert.equal(p.pending(),1);
  p.flush(); assert.equal(p.props.get('--hrc-vh'),(h-150)+'px',name+' toolbar/keyboard resize');
  c.vv.height=h-150; c.events.message({origin:'https://test.example',source:p.win,data:{hancockViewportChanged:true}}); c.flush();
  assert.equal(c.props.get('--hrc-vh'),(h-150)+'px',name+' child resize');
  const l=harness({w:h,h:w,safe:[0,safe[0],0,safe[0]],ua,page:'circuit'});
  assert.equal(l.props.get('--hrc-safe-l'),safe[0]+'px',name+' landscape notch');
  assert.equal(l.props.get('--hrc-vw'),h+'px',name+' landscape');
}
// Reproduce the asymmetric Pixel cutout from the screenshot and flip it.
for(const [name,ua,expected] of [
  ['Pixel','Mozilla/5.0 (Linux; Android 17; Pixel 10 Pro XL) Chrome Mobile',0],
  ['Galaxy','Mozilla/5.0 (Linux; Android 16; Samsung) Chrome Mobile',0],
  ['iPhone','iPhone Safari',52]
]) {
  for(const safe of [[0,0,0,52],[0,52,0,0]]) {
    const shell=harness({w:915,h:392,safe,ua,page:'shell'});
    for(const page of ['shell','circuit','motorway']) {
      const d=page==='shell'?shell:harness({w:915,h:392,ua,safe,page,parent:shell.win});
      assert.equal(d.props.get('--hrc-safe-l'),expected+'px',name+' cutout left '+page);
      assert.equal(d.props.get('--hrc-safe-r'),expected+'px',name+' cutout right '+page);
      const left=parseFloat(d.props.get('--hrc-safe-l')),right=parseFloat(d.props.get('--hrc-safe-r'));
      assert.equal(left+(915-left-right)/2,915/2,name+' exact screen centre '+page);
    }
  }
}
// Safari can expose an expanded child iframe despite the shell being smaller.
const iphoneShell=harness({w:852,h:285,safe:[0,0,21,59],page:'shell'});
const expanded=harness({w:978,h:340,safe:[0,0,0,0],parent:iphoneShell.win,page:'circuit'});
assert.equal(expanded.props.get('--hrc-vw'),'852px');
assert.equal(expanded.props.get('--hrc-vh'),'285px');
assert.equal(expanded.props.get('--hrc-safe-l'),'59px');
assert.equal(expanded.props.get('--hrc-safe-r'),'59px');
iphoneShell.vv.width=844; iphoneShell.vv.height=270; iphoneShell.events['vv:resize'](); iphoneShell.flush();
expanded.events.message({origin:'https://test.example',source:iphoneShell.win,data:{hancockViewportChanged:true}}); expanded.flush();
assert.equal(expanded.props.get('--hrc-vw'),'844px');
assert.equal(expanded.props.get('--hrc-vh'),'270px');
const desktop=harness({w:1920,h:1080,mobile:false,page:'circuit'});
assert.equal(desktop.classes.has('hrc-mobile'),false);
assert.equal(desktop.props.size,0);
const zoom=harness({w:390,h:844});zoom.vv.scale=1.5;zoom.vv.height=560;zoom.events['vv:resize']();zoom.flush();assert.equal(zoom.props.get('--hrc-vh'),'844px');
for (const file of ['index.html','motorway-mayhem.html','play.html']) {
 const content=fs.readFileSync(file,'utf8');
 assert.match(content,/mobile-layout\.css\?v=4/); assert.match(content,/mobile-layout\.js\?v=4/);
}
console.log('PASS asymmetric Pixel, Galaxy and iPhone cutouts; 8 mobile viewport sizes in portrait/landscape, mobile keyboard and toolbar resizing, iframe safe-area transfer, coalesced events, desktop isolation, zoom protection and page integration.');
