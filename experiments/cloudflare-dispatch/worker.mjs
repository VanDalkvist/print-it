import {WorkflowEntrypoint} from 'cloudflare:workers';
import {target,secretName,probe,dispatch} from './dispatch.mjs';
export class GitHubDispatch extends WorkflowEntrypoint {
 async run(event,step){
  let payload=event.payload;
  if(typeof payload==='string'){try{payload=JSON.parse(payload);}catch{return {status:'rejected',reason:'invalid_payload'};}}
  if(!payload||!['probe','dispatch'].includes(payload.mode)||!/^gh-[a-zA-Z0-9_-]{1,96}$/.test(event.instanceId))return {status:'rejected',reason:'invalid_request'};
  let t;try{t=target(payload);}catch(e){return {status:'rejected',reason:e.message};}
  const token=this.env[secretName(t.owner)];
  return step.do('github-dispatch-v2',{retries:{limit:0,delay:'1 second'},timeout:'45 seconds'},()=>payload.mode==='probe'?probe(token,t,fetch):dispatch(token,t,event.instanceId,fetch));
 }
}
export default {fetch(){return new Response(null,{status:404});}};
