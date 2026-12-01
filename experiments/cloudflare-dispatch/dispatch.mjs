const REPOSITORY = 'VanDalkvist/print-it';
const WORKFLOW = 'experiment-batch.yml';
const REF = 'main';
const BASE = 'https://api.github.com/repos/'+REPOSITORY;
const WORKFLOW_URL = BASE+'/actions/workflows/'+WORKFLOW;
const TITLE = 'Print It experiment batch ';
const apiHeaders = token => ({
  'Authorization':'Bearer '+token,
  'Accept':'application/vnd.github+json',
  'X-GitHub-Api-Version':'2026-03-10',
  'User-Agent':'print-it-cloudflare-dispatch'
});
const configured = token => typeof token === 'string' && token.length > 0;
const receipt = (id,request,status) => ({
  status, request, repository:REPOSITORY, workflow:WORKFLOW, ref:REF,
  runId:id, runUrl:'https://github.com/'+REPOSITORY+'/actions/runs/'+id
});
async function call(fetcher, token, path, options={}) {
  return fetcher(path,{...options,redirect:'error',headers:{...apiHeaders(token),...(options.headers||{})},signal:AbortSignal.timeout(12000)});
}
export async function probe(token, fetcher) {
  if (!configured(token)) return {status:'secret_missing'};
  try {
    const res=await call(fetcher,token,WORKFLOW_URL);
    if(!res.ok) return {status:'github_read_rejected',httpStatus:res.status};
    const workflow=await res.json();
    if(workflow.state!=='active'||workflow.path!=='.github/workflows/'+WORKFLOW)
      return {status:'workflow_unavailable'};
    return {status:'ready',repository:REPOSITORY,workflow:WORKFLOW,ref:REF};
  } catch {return {status:'probe_unavailable'};}
}
export async function dispatch(token, request, fetcher) {
  if (!configured(token)) return {status:'secret_missing',request};
  if(!/^print-it-[a-zA-Z0-9_-]{1,80}$/.test(request)) return {status:'rejected',reason:'invalid_request'};
  // A request ID is the workflow instance ID and GitHub's declared run-name input.
  // Reconcile an existing recent receipt before the only POST attempt.
  try{
    const res=await call(fetcher,token,WORKFLOW_URL+'/runs?branch=main&event=workflow_dispatch&per_page=100');
    if(!res.ok)return {status:'preflight_rejected',request,httpStatus:res.status};
    const body=await res.json();
    if(!Array.isArray(body.workflow_runs))return {status:'preflight_unavailable',request};
    const matches=body.workflow_runs.filter(run=>run.display_title===TITLE+request);
    if(matches.length===1&&Number.isSafeInteger(matches[0].id)&&matches[0].id>0)
      return receipt(matches[0].id,request,'already_dispatched');
    if(matches.length)return {status:'ambiguous_existing_receipt',request};
  }catch{return {status:'preflight_unavailable',request};}
  try{
    const res=await call(fetcher,token,WORKFLOW_URL+'/dispatches',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({ref:REF,inputs:{request}})
    });
    if(res.status===200){
      const body=await res.json();
      if(Number.isSafeInteger(body.workflow_run_id)&&body.workflow_run_id>0)
        return receipt(body.workflow_run_id,request,'dispatched');
      return {status:'unknown',request,httpStatus:200};
    }
    // Do not echo response bodies or retry ambiguous outcomes.
    return {status:[400,401,403,404,422].includes(res.status)?'dispatch_rejected':'unknown',request,httpStatus:res.status};
  }catch{return {status:'unknown',request};}
}
