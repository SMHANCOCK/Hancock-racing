import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
test('control buttons are inside arena and no static footer or card behind them',()=>{
 const html=fs.readFileSync(new URL('./car-bowling.html',import.meta.url),'utf8'),css=fs.readFileSync(new URL('./car-bowling.css',import.meta.url),'utf8'),src=fs.readFileSync(new URL('./car-bowling.js',import.meta.url),'utf8');
 assert.doesNotMatch(html+src,/Bowl at your own pace/);assert.match(html,/<div id="status" role="status" hidden><\/div><\/section>/);
 assert.match(html,/<section id="arena">[\s\S]*?<section class="controls driveControls"/);
 assert.match(css,/#arena \.driveControls\{position:absolute[^}]*background:transparent;border:0;box-shadow:none/);
 assert.match(css,/#arena \.driveButton\{[^}]*pointer-events:auto/);
 assert.match(css,/#arena #left\{grid-column:1\}#arena #right\{grid-column:2\}#arena #brake\{grid-column:4\}#arena #gas\{grid-column:5\}/);
 assert.match(src,/status.hidden=!statusMessage/);assert.match(src,/is-cinematic',settling\|\|!!tv/);
 assert.match(css,/#arena.is-cinematic \.driveControls\{visibility:hidden/);
});

test('power guide is separate from the throttle and occupies the central gap',()=>{
 const html=fs.readFileSync(new URL('./car-bowling.html',import.meta.url),'utf8'),css=fs.readFileSync(new URL('./car-bowling.css',import.meta.url),'utf8');
 assert.match(html,/<button type="button" id="gas"[^>]*><b>THROTTLE<\/b><\/button><div id="powerTrack"/);
 assert.match(css,/#arena \.powerTrack\{grid-column:3;grid-row:1;[^}]*pointer-events:none/);
 assert.match(css,/\.powerRail\{[^}]*height:22px/);
});

test('modern power guide uses shared timings and retains the colour on impact',()=>{
 const css=fs.readFileSync(new URL('./car-bowling.css',import.meta.url),'utf8'),src=fs.readFileSync(new URL('./car-bowling.js',import.meta.url),'utf8');
 assert.match(src,/bowlingPowerQuality\(power\)/);assert.match(src,/showPowerResult\(localDrive\)/);assert.match(src,/powerFill.style.transform='translateX/);assert.match(css,/background:linear-gradient\(90deg,[^}]*var\(--sweet-min,81%\)[^}]*var\(--sweet-max,84%\)/);
 assert.match(css,/data-quality="sweet"[^}]*#[0-9a-f]+/);assert.match(css,/data-quality="overhit"[^}]*#[0-9a-f]+/);assert.match(css,/data-quality="near"[^}]*#[0-9a-f]+/);assert.match(css,/data-quality="underhit"/);
 assert.match(css,/powerTrack.is-result\{visibility:visible\}/);
});
