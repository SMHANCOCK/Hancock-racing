import test from 'node:test';import assert from 'node:assert/strict';
import {observeCircuitLaunch} from './circuit-launch-evidence.js';
const baseline={launchEvidence:{pressed:false,pressOffsetMs:null}},press=x=>({launchEvidence:{pressed:true,pressOffsetMs:x}}),attempt=x=>({launchAttempt:{pressOffsetMs:x,heldAtGreen:true}});
const trace=(events)=>{let state,success=0;for(const [offset,pose] of events){const out=observeCircuitLaunch(state,10000,10000+offset,pose);state=out.state;success+=+out.success}return success};
test('valid 600ms launch; jitter; duplicate proof; release, early, late and fabricated inputs',()=>{
 assert.equal(trace([[-1000,baseline],[-350,press(-500)],[100,attempt(-500)],[200,attempt(-500)]]),1);
 assert.equal(trace([[-1000,baseline],[-600,press(-600)],[1,attempt(-600)]]),1);
 assert.equal(trace([[-1000,baseline],[20,press(-200)],[70,attempt(-200)]]),1);
 for(const events of [
  [[-350,press(-500)],[100,attempt(-500)]],
  [[-1000,baseline],[-700,press(-700)],[100,attempt(-700)]],
  [[-1000,baseline],[-600,press(-200)],[100,attempt(-200)]],
  [[-1000,baseline],[400,press(-200)],[500,attempt(-200)]],
  [[-1000,baseline],[-350,press(-500)],[-20,baseline],[100,attempt(-500)]],
  [[-1000,baseline],[-350,press(-500)],[100,attempt(-300)]],
  [[-1000,baseline],[100,{...press(-100),...attempt(-100)}]],
  [[-1000,baseline],[1,press(0)],[100,attempt(0)]],
  [[-1000,baseline],[-350,press(-500)],[3100,attempt(-500)]]
 ])assert.equal(trace(events),0,JSON.stringify(events));
});
