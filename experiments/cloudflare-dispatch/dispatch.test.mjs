import test from 'node:test';
import assert from 'node:assert/strict';
import {target,secretName,probe,dispatch} from './dispatch.mjs';
const json=(value,status=200)=>new Response(JSON.stringify(value),{status});
const t=target({repository:'VanDalkvist/print-it',workflow:'experiment-batch.yml',ref:'main',inputs:{request:'gh-test'}});
test('arbitrary repo and org, numeric workflow and tag',()=>{
 const org=target({repository:'ai-meatbags/another-repo',workflow:123,ref:'v1.2',inputs:{publish:false,count:2}});
 assert.equal(org.owner,'ai-meatbags');assert.equal(org.workflow,'123');
 assert.equal(secretName(org.owner),'GITHUB_DISPATCH_TOKEN_AI_MEATBAGS');
 assert.equal(secretName(t.owner),'GITHUB_DISPATCH_TOKEN');
});
test('reject path injection',()=>{
 for(const repository of ['VanDalkvist/..','VanDalkvist/x/y','VanDalkvist/a?b','evil.com/x'])assert.throws(()=>target({repository,workflow:1}));
 for(const workflow of ['../foo.yml','a/b.yml','x?y.yml'])assert.throws(()=>target({repository:t.repository,workflow}));
});
test('exact payload, fixed host, one POST, receipt',async()=>{
 let calls=0;
 const r=await dispatch('mock',t,'gh-test',async(url,opts)=>{calls++;assert.equal(url,'https://api.github.com/repos/VanDalkvist/print-it/actions/workflows/experiment-batch.yml/dispatches');assert.equal(opts.method,'POST');assert.equal(opts.redirect,'manual');assert.deepEqual(JSON.parse(opts.body),{ref:'main',inputs:{request:'gh-test'}});return json({workflow_run_id:42});});
 assert.equal(calls,1);assert.equal(r.runId,42);
});
test('no owner secret and uncertainty never retry',async()=>{
 let calls=0;const failing=async()=>{calls++;throw Error('network');};
 assert.equal((await dispatch(undefined,t,'gh-test',failing)).status,'secret_missing');assert.equal(calls,0);
 assert.equal((await dispatch('mock',t,'gh-test',failing)).status,'unknown');assert.equal(calls,1);
});
test('probe read only, rejection and legacy receipt',async()=>{
 assert.equal((await probe('mock',t,async(url,opts)=>{assert.equal(opts.method,undefined);return json({state:'active',id:123})})).status,'ready');
 assert.equal((await dispatch('mock',t,'gh-test',async()=>json({},403))).status,'dispatch_rejected');
 assert.equal((await dispatch('mock',t,'gh-test',async()=>new Response(null,{status:204}))).status,'accepted_without_receipt');
});

test('redirect never followed and no credential in diagnostic',async()=>{
 let calls=0;
 const result=await probe('mock',t,async(url,opts)=>{calls++;assert.equal(opts.redirect,'manual');return new Response(null,{status:302,headers:{Location:'https://other.invalid/'}});});
 assert.equal(calls,1);assert.equal(result.httpStatus,302);
 const error=await probe('mock',t,async()=>{throw new TypeError('mock credential');});
 assert.equal(error.stage,'fetch');assert.equal(error.errorKind,'TypeError');assert.equal(JSON.stringify(error).includes('mock credential'),false);
});
