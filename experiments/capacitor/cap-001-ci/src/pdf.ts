import {renderSheet} from './pdf/render';
import type {ImageAsset} from './app/contracts';
const fixtures=[
 {x:20,y:30,w:80,h:60,png:'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAEklEQVR4nGP8z4AdMOEQp4sEAJiFAQtsMIKbAAAAAElFTkSuQmCC'},
 {x:110,y:110,w:60,h:80,png:'iVBORw0KGgoAAAANSUhEUgAAAAYAAAAICAIAAABVpBlvAAAAFElEQVR4nGNkYPjPgAqYGDAA/YUAmcMBDx1HuYQAAAAASUVORK5CYII='}
] as const;
export async function calibrationPdf():Promise<Uint8Array>{
 const sheet=fixtures.map((f,i)=>({id:String(i),x:f.x,y:f.y,w:f.w,h:f.h}));
 const assets:ImageAsset[]=fixtures.map((f,i)=>({id:String(i),w:f.w/10,h:f.h/10,mime:'image/png',base64:f.png}));
 return (await renderSheet(sheet,id=>assets.find(a=>a.id===id))).bytes;
}
