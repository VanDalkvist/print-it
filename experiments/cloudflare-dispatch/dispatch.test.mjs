import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatch,probe} from './dispatch.mjs';
const id='print-it-test-001';
const json=(v,status=200)=>new Response(JSON.stringify(v),{status});
test('missing secret and invalid request produce no network access',async()=>{
 const forbidden=()=>{throw Error('network')};
 assert.equal((await dispatch(undefined,id,forbidden)).status,'secret_missing');
 assert.equal((await dispatch('mock','evil/path',forbidden)).status,'rejected');
});
test('fixed route, exact request, one POST, run receipt',async()=>{
 const calls=[];
 const result=await dispatch('mock',id,async(url,opts)=>{
  calls.push([url,opts]);return calls.length===1?json({workflow_runs:[]}):json({workflow_run_id:123});
 });
 assert.equal(result.status,'dispatched');assert.equal(result.runId,123);assert.equal(calls.length,2);
 assert.equal(calls[1][0],'https://api.github.com/repos/VanDalkvist/print-it/actions/workflows/experiment-batch.yml/dispatches');
 assert.deepEqual(JSON.parse(calls[1][1].body),{ref:'main',inputs:{request:id}});
 assert.equal(calls[1][1].redirect,'error');
});
test('existing matching run returns receipt without POST',async()=>{
 const result=await dispatch('mock',id,async(url,opts)=>{
  assert.equal(opts.method,undefined);
  return json({workflow_runs:[{display_title:'Print It experiment batch '+id,id:42}]});
 });
 assert.equal(result.status,'already_dispatched');assert.equal(result.runId,42);
});
test('failed preflight stops POST and uncertain POST never retries',async()=>{
 let calls=0;
 assert.equal((await dispatch('mock',id,async()=>{calls++;return json({},403)})).status,'preflight_rejected');
 assert.equal(calls,1);calls=0;
 const r=await dispatch('mock',id,async()=>{if(++calls===1)return json({workflow_runs:[]});throw Error('timeout')});
 assert.equal(r.status,'unknown');assert.equal(calls,2);
});
test('probe checks workflow state and never dispatches',async()=>{
 const r=await probe('mock',async(url,opts)=>{assert.equal(opts.method,undefined);return json({state:'active',path:'.github/workflows/experiment-batch.yml'})});
 assert.equal(r.status,'ready');
});
