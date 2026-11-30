import type {ImportOutcome,ImageAsset} from '../app/contracts';
const LIMIT=20*1024*1024;
function chooseFile():Promise<File|null>{
 return new Promise((resolve,reject)=>{
  const input=document.createElement('input');
  input.type='file';input.accept='image/png,image/jpeg';input.hidden=true;
  const finish=(file:File|null)=>{input.remove();resolve(file);};
  input.addEventListener('change',()=>finish(input.files?.[0]??null),{once:true});
  input.addEventListener('cancel',()=>finish(null),{once:true});
  document.body.append(input);
  try{input.click();}catch(e){input.remove();reject(e);}
 });
}
async function normalize(file:File,id:string):Promise<ImageAsset>{
 if(file.size===0||file.size>LIMIT)throw Error('image_size');
 const header=new Uint8Array(await file.slice(0,24).arrayBuffer());
 const png=header.length>=24&&[137,80,78,71,13,10,26,10].every((b,i)=>header[i]===b);
 const jpeg=header.length>=3&&header[0]===255&&header[1]===216&&header[2]===255;
 if(!png&&!jpeg)throw Error('unsupported_image');
 if(png){
  const view=new DataView(header.buffer);const w=view.getUint32(16),h=view.getUint32(20);
  if(!w||!h||w*h>64_000_000)throw Error('image_dimensions');
 }
 const bitmap=await createImageBitmap(file);
 try{
  if(bitmap.width*bitmap.height>64_000_000)throw Error('image_dimensions');
  const scale=Math.min(1,3500/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.floor(bitmap.width*scale));canvas.height=Math.max(1,Math.floor(bitmap.height*scale));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('canvas_unavailable');
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const encoded=canvas.toDataURL('image/png');
  if(!encoded.startsWith('data:image/png;base64,'))throw Error('image_encoding');
  const base64=encoded.slice('data:image/png;base64,'.length);
  if(base64.length>4*Math.ceil(LIMIT/3))throw Error('image_size');
  return {id,w:canvas.width,h:canvas.height,mime:'image/png',base64};
 }finally{bitmap.close();}
}
export function createBrowserImageSource(makeId:()=>string){
 return async ():Promise<ImportOutcome>=>{
  const file=await chooseFile();return file?{status:'asset',asset:await normalize(file,makeId())}:{status:'cancelled'};
 };
}
