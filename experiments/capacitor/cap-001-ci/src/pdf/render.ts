import {PDFDocument} from 'pdf-lib';
import type {Sheet} from '../sheet/model';
import type {ImageAsset,PrintDocument} from '../app/contracts';
const pt=72/25.4;
const LIMIT=32*1024*1024;
/** The sheet owns millimetres; PDF is an output adapter. */
export async function renderSheet(sheet:Sheet,read:(id:string)=>ImageAsset|undefined):Promise<PrintDocument>{
 if(!sheet.length||sheet.length>2||new Set(sheet.map(p=>p.id)).size!==sheet.length)throw Error('invalid_sheet');
 const doc=await PDFDocument.create();
 const page=doc.addPage([210*pt,297*pt]);
 for(const p of sheet){
  if(![p.x,p.y,p.w,p.h].every(Number.isFinite)||p.x<0||p.y<0||p.w<=0||p.h<=0||p.x+p.w>210.000001||p.y+p.h>297.000001)throw Error('invalid_placement');
  const asset=read(p.id);
  if(!asset||asset.id!==p.id||!(asset.mime==='image/png'||asset.mime==='image/jpeg'))throw Error('missing_asset');
  if(asset.base64.length>4*Math.ceil(20*1024*1024/3))throw Error('asset_size');
  const image=asset.mime==='image/png'?await doc.embedPng(asset.base64):await doc.embedJpg(asset.base64);
  if(image.width!==asset.w||image.height!==asset.h||Math.abs(p.h/p.w-asset.h/asset.w)>0.000001)throw Error('image_geometry');
  page.drawImage(image,{x:p.x*pt,y:(297-p.y-p.h)*pt,width:p.w*pt,height:p.h*pt});
 }
 const bytes=await doc.save();
 if(!bytes.length||bytes.length>LIMIT)throw Error('pdf_size');
 return {bytes,bounds:Object.freeze({left:Math.min(...sheet.map(p=>p.x)),top:Math.min(...sheet.map(p=>p.y)),right:Math.max(...sheet.map(p=>p.x+p.w)),bottom:Math.max(...sheet.map(p=>p.y+p.h))})};
}
