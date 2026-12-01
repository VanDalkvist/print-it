import type {Bounds,PrintDocument,PrintOutcome,PrintJobState} from '../app/contracts';
export interface NativePrintPort {
 open(input:{pdfBase64:string}):Promise<{status:'dialog_closed'}>;
 openDocument(input:{pdfBase64:string;bounds:Bounds}):Promise<{status:'dialog_closed';jobId:string}>;
 jobStatus(input:{jobId:string}):Promise<{state:PrintJobState}>;
}
const LIMIT=32*1024*1024;
function encode(bytes:Uint8Array):string{
 if(!bytes.length||bytes.length>LIMIT)throw Error('pdf_size');
 let binary='';
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(binary);
}
async function encodeYielding(bytes:Uint8Array):Promise<string>{
 if(!bytes.length||bytes.length>LIMIT)throw Error('pdf_size');
 const parts:string[]=[];const chunk=3*16384;
 for(let i=0;i<bytes.length;i+=chunk){
  parts.push(btoa(String.fromCharCode(...bytes.subarray(i,i+chunk))));
  if(i>0&&i%(chunk*16)===0)await new Promise<void>(resolve=>setTimeout(resolve,0));
 }
 return parts.join('');
}
function validate(outcome:{status:'dialog_closed'}):'dialog_closed'{
 if(outcome?.status!=='dialog_closed')throw Error('invalid_dialog_outcome');return outcome.status;
}
export function createNativePrintGateway(port:NativePrintPort){
 return async (document:PrintDocument):Promise<PrintOutcome>=>{
  const result=await port.openDocument({pdfBase64:await encodeYielding(document.bytes),bounds:document.bounds});
  validate(result);if(typeof result.jobId!=='string'||!result.jobId)throw Error('missing_job_receipt');
  return result;
 };
}
export async function printCalibration(port:NativePrintPort,pdf:Uint8Array):Promise<'dialog_closed'>{
 if(pdf.length>64*1024)throw Error('calibration_size');
 return validate(await port.open({pdfBase64:encode(pdf)}));
}
export function createBrowserPrintGateway(filename:string){
 return async (document:PrintDocument):Promise<PrintOutcome>=>{
  if(!document.bytes.length||document.bytes.length>LIMIT)throw Error('pdf_size');
  const url=URL.createObjectURL(new Blob([Uint8Array.from(document.bytes).buffer],{type:'application/pdf'}));
  const link=window.document.createElement('a');link.href=url;link.download=filename;link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  return 'downloaded';
 };
}

const jobStates:readonly PrintJobState[]=['created','queued','started','blocked','completed','failed','canceled','unknown'];
export function createPrintJobWatcher(port:NativePrintPort){
 return async (jobId:string,report:(state:PrintJobState)=>void):Promise<PrintJobState>=>{
  let remaining=10*60_000;let previous:PrintJobState|undefined;let missing=0;
  while(remaining>0){
   if(document.visibilityState==='visible'){
    remaining-=1000;
    let state:PrintJobState;
    try{const result=await port.jobStatus({jobId});state=jobStates.includes(result.state)?result.state:'unknown';}catch{state='unknown';}
    if(state==='unknown'){if(++missing>=3)return 'unknown';}
    else{
     missing=0;
     if(['completed','failed','canceled'].includes(state))return state;
     if(previous!==state){previous=state;report(state);}
    }
   }
   await new Promise<void>(resolve=>setTimeout(resolve,1000));
  }
  return 'unknown';
 };
}
