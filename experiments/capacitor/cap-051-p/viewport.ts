export type Viewport=Readonly<{scale:number;left:number;top:number}>;
export function viewport(w:number,h:number):Viewport {
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)throw new RangeError('invalid viewport');
 const scale=Math.min(w/210,h/297);
 return {scale,left:(w-210*scale)/2,top:(h-297*scale)/2};
}
export function toScreen(v:Viewport,x:number,y:number){return {x:v.left+x*v.scale,y:v.top+y*v.scale}}
export function toPaper(v:Viewport,x:number,y:number){return {x:(x-v.left)/v.scale,y:(y-v.top)/v.scale}}
export function drag(v:Viewport,p:{x:number,y:number},dx:number,dy:number){return {x:p.x+dx/v.scale,y:p.y+dy/v.scale}}
export function resize(v:Viewport,w:number,dx:number){return w+dx/v.scale}
