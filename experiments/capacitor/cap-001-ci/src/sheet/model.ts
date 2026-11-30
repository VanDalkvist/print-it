export type Placement=Readonly<{id:string;x:number;y:number;w:number;h:number}>;
export type Sheet=readonly Placement[];
export type SheetError='INVALID'|'UNKNOWN'|'DUPLICATE'|'LIMIT'|'NO_SPACE';
export type Result={ok:true;value:Sheet}|{ok:false;code:SheetError};
export type AssetGeometry=Readonly<{id:string;w:number;h:number}>;
const fail=(code:SheetError):Result=>({ok:false,code});
const success=(s:Sheet):Result=>({ok:true,value:Object.freeze(s.map(p=>Object.freeze({...p})))});
const finite=(...ns:number[])=>ns.every(Number.isFinite);
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
export function add(s:Sheet,a:AssetGeometry):Result{
 if(s.length>=2)return fail('LIMIT');
 if(!a.id||!finite(a.w,a.h)||a.w<=0||a.h<=0)return fail('INVALID');
 if(s.some(p=>p.id===a.id))return fail('DUPLICATE');
 // Fit one of two half-sheet slots; round down to a whole centimetre.
 const ratio=a.h/a.w,w=Math.min(200,287/ratio,Math.max(10,Math.floor(Math.min(200,140/ratio)/10)*10)),h=w*ratio;
 if(!finite(w,h)||w<10||h<=0)return fail('NO_SPACE');
 for(let y=5;y+h<=292+0.000001;y+=5)for(let x=5;x+w<=205+0.000001;x+=5){
  if(s.every(p=>x+w+5<=p.x+0.000001||p.x+p.w+5<=x+0.000001||y+h+5<=p.y+0.000001||p.y+p.h+5<=y+0.000001))return success([...s,{id:a.id,x,y,w,h}]);
 }
 return fail('NO_SPACE');
}
export function move(s:Sheet,id:string,x:number,y:number):Result{
 if(!finite(x,y))return fail('INVALID');
 if(!s.some(p=>p.id===id))return fail('UNKNOWN');
 return success(s.map(p=>p.id===id?{...p,x:clamp(x,5,205-p.w),y:clamp(y,5,292-p.h)}:p));
}
export function resize(s:Sheet,id:string,w:number):Result{
 if(!finite(w)||w<=0)return fail('INVALID');
 const p=s.find(p=>p.id===id);if(!p)return fail('UNKNOWN');
 const ratio=p.h/p.w,max=Math.min(205-p.x,(292-p.y)/ratio);
 if(max<10-0.000001)return fail('NO_SPACE');
 const width=clamp(w,10,Math.max(10,max));
 return success(s.map(q=>q.id===id?{...q,w:width,h:width*ratio}:q));
}
export function remove(s:Sheet,id:string):Result{
 if(!s.some(p=>p.id===id))return fail('UNKNOWN');
 return success(s.filter(p=>p.id!==id));
}
