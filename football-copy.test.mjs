import {readFileSync} from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const s=readFileSync('car-football.js','utf8'),html=readFileSync('car-football.html','utf8');
const main=readFileSync('garage-client.js','utf8');assert.match(main,/'COPIED!'[\s\S]+?1500/);
const code=s.slice(s.indexOf('let copyReset=0;'),s.indexOf('function closeConnection'));
assert.match(html,/id="roomCodeCopyLabel" aria-live="polite">COPY ROOM CODE/);
const nodes=new Map(),timers=new Map(),writes=[],messages=[];let count=0;
function node(id){if(!nodes.has(id)){const classes=new Set();nodes.set(id,{textContent:'',classes,attrs:{},classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)},setAttribute(k,v){this.attrs[k]=v}})}return nodes.get(id)}
const c=vm.createContext({$:node,room:{code:'ABCD2345'},formatCode:v=>v?v.slice(0,4)+'-'+v.slice(4):'',navigator:{clipboard:{async writeText(v){writes.push(v)}}},status:(k,v)=>messages.push([k,v]),clearTimeout:id=>timers.delete(id),setTimeout:(fn,ms)=>{timers.set(++count,{fn,ms});return count}});
vm.runInContext(code,c);await node('copyCode').onclick();
assert.deepEqual(writes,['ABCD-2345']);assert.equal(node('roomCodeCopyLabel').textContent,'COPIED!');assert.equal(node('roomCodeCopyIcon').textContent,'✓');assert.ok(node('copyCode').classes.has('copied'));assert.equal(timers.size,1);
await node('copyCode').onclick();assert.equal(timers.size,1);const [{fn,ms}]=timers.values();assert.equal(ms,1500);fn();assert.equal(node('roomCodeCopyLabel').textContent,'COPY ROOM CODE');assert.equal(node('roomCodeCopyIcon').textContent,'▢');assert.equal(node('copyCode').classes.has('copied'),false);
c.navigator.clipboard.writeText=async()=>{throw Error('permission')};await node('copyCode').onclick();assert.deepEqual(messages,[['lobbyStatus','Share this code with family: ABCD-2345']]);
assert.match(s,/roomReceivedAt=performance\.now\(\)/);assert.match(s,/room\.returnAt-room\.serverTime-Math\.max\(0,now-roomReceivedAt\)/);
console.log('PASS copy exactly formatted room code, 1.5s confirmation, repeated click, clipboard failure and snapshot-based countdown.');
