import {PDFDocument} from 'pdf-lib';
const pt=72/25.4;
const fixtures=[
 {x:20,y:30,w:80,h:60,png:'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAEklEQVR4nGP8z4AdMOEQp4sEAJiFAQtsMIKbAAAAAElFTkSuQmCC'},
 {x:110,y:110,w:60,h:80,png:'iVBORw0KGgoAAAANSUhEUgAAAAYAAAAICAIAAABVpBlvAAAAFElEQVR4nGNkYPjPgAqYGDAA/YUAmcMBDx1HuYQAAAAASUVORK5CYII='}
] as const;
export async function calibrationPdf():Promise<Uint8Array>{
 const doc=await PDFDocument.create();
 const page=doc.addPage([210*pt,297*pt]);
 for(const f of fixtures){
  const image=await doc.embedPng(f.png);
  page.drawImage(image,{x:f.x*pt,y:(297-f.y-f.h)*pt,width:f.w*pt,height:f.h*pt});
 }
 return doc.save();
}
