export type Media=Readonly<{width:number;height:number;left:number;top:number;right:number;bottom:number}>;
export type Rect=Readonly<{x:number;y:number;w:number;h:number}>;
export type PrintDecision='OK'|'PAPER'|'OUTSIDE'|'INVALID';
export function validatePrint(m:Media,items:readonly Rect[]):PrintDecision{
 const e=0.01;
 if(![m.width,m.height,m.left,m.top,m.right,m.bottom].every(Number.isFinite)||m.width<=0||m.height<=0||Math.min(m.left,m.top,m.right,m.bottom)<0||m.left+m.right>=m.width||m.top+m.bottom>=m.height||!items.length)return 'INVALID';
 if(Math.abs(m.width-210)>e||Math.abs(m.height-297)>e)return 'PAPER';
 for(const r of items){
  if(![r.x,r.y,r.w,r.h].every(Number.isFinite)||r.w<=0||r.h<=0)return 'INVALID';
  if(r.x<m.left-e||r.y<m.top-e||r.x+r.w>m.width-m.right+e||r.y+r.h>m.height-m.bottom+e)return 'OUTSIDE';
 }
 return 'OK';
}
