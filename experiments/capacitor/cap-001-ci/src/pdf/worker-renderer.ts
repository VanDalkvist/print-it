import type {EditorPorts,ImageAsset,PrintDocument} from '../app/contracts';
import type {RenderRequest,RenderResponse} from './render.worker';
/** One render job per frozen document; terminate on completion/error/deadline. */
export const renderInWorker:EditorPorts['render']=(sheet,read)=>{
 const assets:ImageAsset[]=[];
 for(const p of sheet){const asset=read(p.id);if(!asset)return Promise.reject(Error('missing_asset'));assets.push(asset);}
 return new Promise<PrintDocument>((resolve,reject)=>{
  const worker=new Worker(new URL('./render.worker.ts',import.meta.url),{type:'module'});
  let done=false;
  const timer=setTimeout(()=>finish(()=>reject(Error('print_prepare_timeout'))),90_000);
  function finish(callback:()=>void){if(done)return;done=true;clearTimeout(timer);worker.terminate();callback();}
  worker.onmessage=(e:MessageEvent<RenderResponse>)=>finish(()=>e.data.ok?resolve(e.data.document):reject(Error('render_failed')));
  worker.onerror=()=>finish(()=>reject(Error('render_worker_failed')));
  worker.onmessageerror=()=>finish(()=>reject(Error('render_message_failed')));
  try{worker.postMessage({sheet,assets} satisfies RenderRequest);}catch(error){finish(()=>reject(error));}
 });
};
