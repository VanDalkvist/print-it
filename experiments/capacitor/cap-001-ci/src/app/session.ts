import {add,move,resize,remove,type Sheet,type Result} from '../sheet/model';
import {printActive,type DraftSnapshot,type EditorPorts,type ImageAsset,type PrintState,type SharedOutcome} from './contracts';
import {validAsset} from './draft';
export type DraftStatus='idle'|'saving'|'saved'|'save_failed'|'restore_failed';
export type EditorState=Readonly<{sheet:Sheet;assets:readonly ImageAsset[];selected:string|null;busy:'import'|'print'|null;error:string;status:'dialog_closed'|'downloaded'|'';printState:PrintState;draftStatus:DraftStatus;canUndo:boolean}>;
export function createEditor(ports:EditorPorts,draft?:DraftSnapshot){
 let state:EditorState=Object.freeze({sheet:draft?.sheet??Object.freeze([]),assets:draft?.assets??Object.freeze([]),selected:draft?.selected??null,busy:null,error:'',status:'',printState:'idle',draftStatus:draft?'saved':'idle',canUndo:false});
 const getSnapshot=():EditorState=>state;
 const listeners=new Set<()=>void>();
 function update(patch:Partial<EditorState>){state=Object.freeze({...state,...patch});for(const listener of listeners)listener();}
 const history:DraftSnapshot[]=[];
 function remember(){
  history.push({version:1,sheet:state.sheet,assets:state.assets,selected:state.selected});
  // Bound retention of distinct encoded assets; geometry snapshots share immutable assets.
  const retained=()=>[...new Set(history.flatMap(d=>d.assets))].reduce((n,a)=>n+a.base64.length,0);
  while(history.length>12||(history.length>1&&retained()>64*1024*1024))history.shift();
 }
 function edit(patch:Partial<EditorState>){remember();update({...patch,canUndo:history.length>0,error:'',status:'',printState:state.printState==='completed'?'idle':state.printState});}
 function change(result:Result,selected=state.selected){
  if(!result.ok){update({error:result.code});return;}
  const changed=result.value.some((p,i)=>{const q=state.sheet[i];return !q||p.id!==q.id||p.x!==q.x||p.y!==q.y||p.w!==q.w||p.h!==q.h;});
  if(changed)edit({sheet:result.value,selected});
 }
 function undo(){
  if(state.busy)return;
  const previous=history.pop();if(!previous)return;
  update({sheet:previous.sheet,assets:previous.assets,selected:previous.selected,canUndo:history.length>0,error:'',status:'',printState:state.printState==='completed'?'idle':state.printState});
 }
 // One intake command for picker and incoming Android shares; shared source is consumed only once.
 async function importImage(source:(accept:boolean)=>Promise<SharedOutcome>,shared=false){
  if(state.busy||(!shared&&state.sheet.length>=2))return;
  const accept=state.sheet.length<2;
  update({busy:'import',...(shared?{}:{error:'',status:''})});
  try{
   const result=await source(accept);
   if(result.status==='cancelled'||result.status==='none')return;
   if(result.status==='link'){update({error:'share_link'});return;}
   if(result.status==='full'){update({error:'LIMIT'});return;}
   if(result.status==='overflow'){update({error:'share_busy'});return;}
   if(result.status!=='asset'||!validAsset(result.asset)){update({error:'invalid_image'});return;}
   if(!accept){update({error:'LIMIT'});return;}
   const asset=Object.freeze({...result.asset});
   if(state.assets.reduce((sum,a)=>sum+a.w*a.h,0)+asset.w*asset.h>16_000_000){update({error:'image_budget'});return;}
   const placed=add(state.sheet,asset);if(!placed.ok){update({error:placed.code});return;}
   edit({sheet:placed.value,assets:Object.freeze([...state.assets,asset]),selected:asset.id});
  }catch{update({error:'import_failed'});}finally{update({busy:null});}
 }
 const pick=()=>importImage(()=>ports.pick());
 const receiveShared=(source:(accept:boolean)=>Promise<SharedOutcome>)=>importImage(source,true);
 async function print(){
  if(state.busy||!state.sheet.length||state.printState!=='idle')return;
  const {sheet,assets}=state;update({busy:'print',error:'',status:'',printState:'preparing'});
  let receipt:Awaited<ReturnType<EditorPorts['print']>>|undefined;
  try{
   const doc=await ports.render(sheet,id=>assets.find(a=>a.id===id));
   update({printState:'dialog'});
   receipt=await ports.print(doc);
   if(receipt==='downloaded')update({status:'downloaded',printState:'idle'});
   else if(receipt==='dialog_closed')update({status:'dialog_closed',printState:'unknown'});
   else if(receipt?.status==='dialog_closed'&&typeof receipt.jobId==='string'&&receipt.jobId){
    update({status:'dialog_closed',printState:ports.watchPrintJob?'checking':'unknown'});
   }else throw Error('invalid outcome');
  }catch{update({printState:'failed'});}finally{update({busy:null});}
  if(receipt&&typeof receipt==='object'&&receipt.jobId&&ports.watchPrintJob&&getSnapshot().printState==='checking'){
   try{
    const terminal=await ports.watchPrintJob(receipt.jobId,printState=>{if(printActive(state.printState))update({printState});});
    update({printState:terminal});
   }catch{update({printState:'unknown'});}
  }
 }
 return {getSnapshot,subscribe:(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};},pick,receiveShared,print,undo,
 dismissPrintStatus:()=>{if(!printActive(state.printState))update({printState:'idle'});},
 deselect:()=>{if(!state.busy&&state.selected!==null)update({selected:null});},
 setDraftStatus:(draftStatus:DraftStatus)=>{if(state.draftStatus!==draftStatus)update({draftStatus});},
 select:(id:string)=>{if(!state.busy&&state.selected!==id&&state.sheet.some(p=>p.id===id))update({selected:id});},
 move:(id:string,x:number,y:number)=>{if(!state.busy)change(move(state.sheet,id,x,y),id);},
 resize:(id:string,w:number)=>{if(!state.busy)change(resize(state.sheet,id,w),id);},
 remove:(id:string)=>{if(state.busy)return;const result=remove(state.sheet,id);if(!result.ok){update({error:result.code});return;}edit({sheet:result.value,assets:Object.freeze(state.assets.filter(a=>a.id!==id)),selected:state.selected===id?(result.value[0]?.id??null):state.selected});}
 };
}
export type EditorSession=ReturnType<typeof createEditor>;
