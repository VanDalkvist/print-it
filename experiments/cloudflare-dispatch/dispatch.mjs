const VERSION='github-dispatch/v2';
const configured=t=>typeof t==='string'&&t.length>0;
const headers=t=>({Authorization:'Bearer '+t,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2026-03-10','User-Agent':'vanya-github-dispatch'});
export function target(payload){
 if(!payload||typeof payload!=='object'||Array.isArray(payload))throw Error('invalid_payload');
 const repository=payload.repository;
 if(typeof repository!=='string'||! /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9_.-]{1,100}$/.test(repository))throw Error('invalid_repository');
 const [owner,name]=repository.split('/');
 if(name==='.'||name==='..')throw Error('invalid_repository');
 const workflow=typeof payload.workflow==='number'&&Number.isSafeInteger(payload.workflow)?String(payload.workflow):payload.workflow;
 if(typeof workflow!=='string'||! /^(?:[1-9][0-9]*|[A-Za-z0-9_.-]+\.ya?ml)$/.test(workflow))throw Error('invalid_workflow');
 const ref=payload.ref??'main';
 if(typeof ref!=='string'||!ref||ref.length>255||/[\x00-\x20\x7f]/.test(ref))throw Error('invalid_ref');
 const inputs=payload.inputs??{};
 if(!inputs||typeof inputs!=='object'||Array.isArray(inputs)||Object.keys(inputs).length>25||JSON.stringify(inputs).length>65536||Object.values(inputs).some(v=>typeof v!=='string'&&typeof v!=='boolean'&&!(typeof v==='number'&&Number.isFinite(v))))throw Error('invalid_inputs');
 return {repository:owner+'/'+name,owner:owner.toLowerCase(),workflow,ref,inputs};
}
export function secretName(owner){
 return owner==='vandalkvist'?'GITHUB_DISPATCH_TOKEN':'GITHUB_DISPATCH_TOKEN_'+owner.toUpperCase().replaceAll('-','_');
}
function url(t){return 'https://api.github.com/repos/'+t.repository+'/actions/workflows/'+encodeURIComponent(t.workflow);}
async function call(fetcher,token,path,options={}){
 return fetcher(path,{...options,redirect:'manual',headers:{...headers(token),...(options.headers||{})},signal:AbortSignal.timeout(12000)});
}
const errorKind=e=>['TypeError','AbortError','TimeoutError','SyntaxError','RangeError'].includes(e?.name)?e.name:'other';
const details=t=>({repository:t.repository,workflow:t.workflow,ref:t.ref});
export async function probe(token,t,fetcher){
 if(!configured(token))return {contract:VERSION,status:'secret_missing',...details(t),requiredSecret:secretName(t.owner)};
 let stage='fetch';
 try{
  const res=await call(fetcher,token,url(t));
  if(!res.ok)return {contract:VERSION,status:'github_read_rejected',httpStatus:res.status,...details(t)};
  stage='decode';
  const w=await res.json();
  return {contract:VERSION,status:w.state==='active'?'ready':'workflow_unavailable',...details(t),workflowId:w.id};
 }catch(e){return {contract:VERSION,status:'probe_unavailable',stage,errorKind:errorKind(e),...details(t)};}
}
export async function dispatch(token,t,request,fetcher){
 const out={contract:VERSION,request,...details(t)};
 if(!configured(token))return {...out,status:'secret_missing',requiredSecret:secretName(t.owner)};
 try{
  const res=await call(fetcher,token,url(t)+'/dispatches',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ref:t.ref,inputs:t.inputs})});
  if(res.status===200){
   const b=await res.json(),id=b.workflow_run_id;
   if(Number.isSafeInteger(id)&&id>0)return {...out,status:'dispatched',runId:id,runUrl:'https://github.com/'+t.repository+'/actions/runs/'+id};
   return {...out,status:'unknown',httpStatus:200};
  }
  if(res.status===204)return {...out,status:'accepted_without_receipt',httpStatus:204};
  return {...out,status:[400,401,403,404,422].includes(res.status)?'dispatch_rejected':'unknown',httpStatus:res.status};
 }catch(e){return {...out,status:'unknown',errorKind:errorKind(e)};}
}
