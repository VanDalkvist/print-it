import type {DraftSnapshot,ImageAsset} from './contracts';
import type {Placement} from '../sheet/model';
const limit=20*1024*1024;
export function validAsset(value:unknown):value is ImageAsset{
 if(!value||typeof value!=='object')return false;
 const a=value as ImageAsset;
 return typeof a.id==='string'&&a.id.length>0&&Number.isInteger(a.w)&&Number.isInteger(a.h)&&a.w>0&&a.h>0&&Math.max(a.w,a.h)<=3500&&(a.mime==='image/png'||a.mime==='image/jpeg')&&typeof a.base64==='string'&&a.base64.length>0&&a.base64.length<=4*Math.ceil(limit/3)&&a.base64.length%4===0;
}

const EPS=.00001;
export function decodeDraft(value:unknown):DraftSnapshot|undefined{
 if(value===undefined)return undefined;
 if(!value||typeof value!=='object')throw Error('invalid_draft');
 const d=value as DraftSnapshot;
 if(d.version!==1||!Array.isArray(d.assets)||!Array.isArray(d.sheet)||d.assets.length>2||d.assets.length!==d.sheet.length)throw Error('invalid_draft');
 if(!d.assets.every(validAsset)||d.assets.reduce((sum,a)=>sum+a.w*a.h,0)>16_000_000)throw Error('invalid_assets');
 const assets=Object.freeze(d.assets.map(a=>Object.freeze({id:a.id,w:a.w,h:a.h,mime:a.mime,base64:a.base64})));
 const ids=new Set(assets.map(a=>a.id));
 if(ids.size!==assets.length)throw Error('duplicate_asset');
 const used=new Set<string>();
 const sheet=Object.freeze(d.sheet.map((p:Placement)=>{
  if(!p||typeof p!=='object'||typeof p.id!=='string'||used.has(p.id))throw Error('invalid_placement');
  const a=assets.find(a=>a.id===p.id);
  if(!a||![p.x,p.y,p.w,p.h].every(Number.isFinite)||p.x<5-EPS||p.y<5-EPS||p.w<10-EPS||p.h<=0||p.x+p.w>205+EPS||p.y+p.h>292+EPS||Math.abs(p.h-p.w*a.h/a.w)>EPS)throw Error('invalid_geometry');
  used.add(p.id);return Object.freeze({id:p.id,x:p.x,y:p.y,w:p.w,h:p.h});
 }));
 if(d.selected!==null&&(typeof d.selected!=='string'||!used.has(d.selected)))throw Error('invalid_selection');
 if(sheet.length&&d.selected===null)throw Error('missing_selection');
 return Object.freeze({version:1,sheet,assets,selected:d.selected});
}
