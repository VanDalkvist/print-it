import {renderSheet} from './render';
import type {ImageAsset,PrintDocument} from '../app/contracts';
import type {Sheet} from '../sheet/model';
export type RenderRequest={sheet:Sheet;assets:readonly ImageAsset[]};
export type RenderResponse={ok:true;document:PrintDocument}|{ok:false};
// Dedicated worker entry. Keep PDF generation independent from DOM, bridge and editor.
self.addEventListener('message',async (event:MessageEvent<RenderRequest>)=>{
 try{
  const {sheet,assets}=event.data;
  const document=await renderSheet(sheet,id=>assets.find(a=>a.id===id));
  const reply:RenderResponse={ok:true,document};
  self.postMessage(reply,{transfer:[document.bytes.buffer as ArrayBuffer]});
 }catch{self.postMessage({ok:false} satisfies RenderResponse);}
});
