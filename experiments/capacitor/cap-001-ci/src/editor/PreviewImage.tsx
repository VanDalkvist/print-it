import {memo,useEffect,useState} from 'react';
import type {ImageAsset} from '../app/contracts';
import type {Placement} from '../sheet/model';
const LIMIT=1024;
async function previewBlob(asset:ImageAsset):Promise<Blob>{
 const original=await (await fetch('data:'+asset.mime+';base64,'+asset.base64)).blob();
 const scale=Math.min(1,LIMIT/Math.max(asset.w,asset.h));
 if(scale===1)return original;
 try{
  const width=Math.max(1,Math.round(asset.w*scale)),height=Math.max(1,Math.round(asset.h*scale));
  const bitmap=await createImageBitmap(original,{resizeWidth:width,resizeHeight:height,resizeQuality:'medium'});
  try{
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
   const ctx=canvas.getContext('2d');if(!ctx)return original;
   ctx.drawImage(bitmap,0,0,width,height);
   return await new Promise<Blob>(resolve=>canvas.toBlob(blob=>resolve(blob??original),'image/png'));
  }finally{bitmap.close();}
 }catch{return original;}
}
/** Original bytes never enter SVG or change during geometry updates. */
export const PreviewImage=memo(function PreviewImage({asset,p}:{asset:ImageAsset;p:Placement}){
 const [src,setSrc]=useState<{asset:ImageAsset;url:string}|null>(null);
 useEffect(()=>{
  let disposed=false,url:string|undefined;
  void previewBlob(asset).then(blob=>{
   if(disposed)return;
   url=URL.createObjectURL(blob);setSrc({asset,url});
  }).catch(()=>{if(!disposed)setSrc(null);});
  return ()=>{disposed=true;if(url)URL.revokeObjectURL(url);};
 },[asset]);
 return <image href={src?.asset===asset?src.url:undefined} x={p.x} y={p.y} width={p.w} height={p.h} preserveAspectRatio="none"/>;
});
