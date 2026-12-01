import { WorkflowEntrypoint } from 'cloudflare:workers';
import { dispatch, probe } from './dispatch.mjs';

export class GitHubDispatch extends WorkflowEntrypoint {
  async run(event, step) {
    const request = event.instanceId;
    let payload=event.payload;
    if(typeof payload==='string'){
      try{payload=JSON.parse(payload);}catch{return {status:'rejected',reason:'invalid_payload'};}
    }
    const mode = payload?.mode;
    if (!/^print-it-[a-zA-Z0-9_-]{1,80}$/.test(request) || !['probe','dispatch'].includes(mode))
      return {status:'rejected',reason:'invalid_request'};
    return await step.do('github-dispatch-v1', {
      retries: {limit:0,delay:'1 second'},
      timeout:'45 seconds'
    }, async () => mode === 'probe'
      ? probe(this.env.GITHUB_DISPATCH_TOKEN, fetch)
      : dispatch(this.env.GITHUB_DISPATCH_TOKEN, request, fetch));
  }
}
// No HTTP invocation surface, including preview deployments.
export default { fetch() { return new Response(null,{status:404}); } };
