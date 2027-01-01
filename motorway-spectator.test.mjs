import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMotorwayBots,stepMotorwayBots} from './motorway-bots.js';
import {raceTarget,rankDistanceRace} from './motorway-distance-race.js';
test('remaining distance-race bots finish independently of fixed out player and preserve player finish time',()=>{
 const target=raceTarget(1),player=Object.freeze({id:'you',s:target,x:0,speed:75,out:true,finish:25,points:0,width:1.8,length:4.2});
 const bots=createMotorwayBots();for(let i=0;i<bots.length;i++){bots[i].s=target-25-i*10;bots[i].speed=60;}
 let time=25;while(bots.some(b=>!b.out)&&time<32){time+=1/60;stepMotorwayBots(bots,player,1,time,1/60,{distanceRace:true,targetDistance:target,sample:()=>[]})}
 assert.ok(bots.every(b=>b.out&&b.s===target));assert.equal(player.finish,25);assert.equal(rankDistanceRace([player,...bots])[0].id,'you');
});
test('offline spectating uses immutable finish snapshot, allows skip, and never displays driving pedals',()=>{
 const html=readFileSync('motorway-mayhem.html','utf8'),css=readFileSync('heritage-motorway-hud-refresh.css','utf8');
 assert.match(html,/offlineFinalPlayer=\{\.\.\.botPlayer\(\)\}/);
 assert.match(html,/stepMotorwayBots\(bots,offlineFinalPlayer/);
 assert.match(html,/if\(!online\)\{offlineSpectateFrame\(dt\);return\}/);
 assert.match(html,/if\(offlineSpectatorsDone\(\)\)completeOfflineFinish\(\);else setTimeout\(batch,0\)/);
 assert.match(css,/body\.spectating #hud \.hudbottom > :is\(\.touch,\.touch-area,\.speed\)\{display:none!important\}/);
 assert.match(html,/offlineFinalPlayer\?\.finish\?\?runTime/);
});
test('cross-track auto start guard executes in the head, before home markup and module imports',()=>{
 const html=readFileSync('index.html','utf8'),motorway=readFileSync('motorway-mayhem.html','utf8');
 assert.ok(html.indexOf("document.documentElement.classList.add('race-autoload')")<html.indexOf('</head>'));
 assert.ok(motorway.indexOf("document.documentElement.classList.add('motorway-autoload')")<motorway.indexOf('</head>'));
 assert.ok(html.includes('LOADING CIRCUIT'));assert.ok(motorway.includes('LOADING MOTORWAY'));
});
