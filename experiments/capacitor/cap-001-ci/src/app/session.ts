import {add,move,resize,remove,type Sheet,type Result} from '../sheet/model';
import type {DraftSnapshot,EditorPorts,ImageAsset,PrintOutcome} from './contracts';
import {validAsset} from './draft';
export type DraftStatus='idle'|'saving'|'saved'|'save_failed'|'restore_failed';
export type EditorState=Readonly<{sheet:Sheet;assets:readonly ImageAsset[];selected:string|null;busy:'import'|'print'|null;error:string;status:PrintOutcome|'';draftStatus:DraftStatus}>;
export function createEditor(ports:EditorPorts,draft?:DraftSnapshot){
 let state:EditorState=Object.freeze({sheet:draft?.sheet??Object.freeze([]),assets:draft?.assets??Object.freeze([]),selected:draft?.selected??null,busy:null,error:'',status:'',draftStatus:draft?'saved':'idle'});
 const listeners=new Set<()=>void>();
 function update(patch:Partial<EditorState>){state=Object.freeze({...state,...patch});for(const listener of listeners)listener();}
 function change(result:Result,selected=state.selected){if(result.ok)update({sheet:result.value,selected,error:'',status:''});else update({error:result.code});}
 async function pick(){
  if(state.busy||state.sheet.length>=2)return;
  update({busy:'import',error:'',status:''});
  try{
   const result=await ports.pick();if(result.status==='cancelled')return;
   if(result.status!=='asset'||!validAsset(result.asset)){update({error:'invalid_image'});return;}
   const asset=Object.freeze({...result.asset});
   if(state.assets.reduce((sum,a)=>sum+a.w*a.h,0)+asset.w*asset.h>16_000_000){update({error:'image_budget'});return;}
   const placed=add(state.sheet,asset);if(!placed.ok){update({error:placed.code});return;}
   update({sheet:placed.value,assets:Object.freeze([...state.assets,asset]),selected:asset.id});
  }catch{update({error:'import_failed'});}finally{update({busy:null});}
 }
 async function print(){
  if(state.busy||!state.sheet.length)return;
  const {sheet,assets}=state;update({busy:'print',error:'',status:''});
  try{const doc=await ports.render(sheet,id=>assets.find(a=>a.id===id));const status=await ports.print(doc);if(status!=='dialog_closed'&&status!=='downloaded')throw Error('invalid outcome');update({status});}
  catch{update({error:'print_failed'});}finally{update({busy:null});}
 }
 return {getSnapshot:()=>state,subscribe:(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};},pick,print,
 setDraftStatus:(draftStatus:DraftStatus)=>{if(state.draftStatus!==draftStatus)update({draftStatus});},
 select:(id:string)=>{if(!state.busy&&state.sheet.some(p=>p.id===id))update({selected:id});},
 move:(id:string,x:number,y:number)=>{if(!state.busy)change(move(state.sheet,id,x,y),id);},
 resize:(id:string,w:number)=>{if(!state.busy)change(resize(state.sheet,id,w),id);},
 remove:(id:string)=>{if(state.busy)return;const result=remove(state.sheet,id);if(!result.ok){update({error:result.code});return;}update({sheet:result.value,assets:Object.freeze(state.assets.filter(a=>a.id!==id)),selected:state.selected===id?(result.value[0]?.id??null):state.selected,error:'',status:''});}
 };
}
export type EditorSession=ReturnType<typeof createEditor>;
