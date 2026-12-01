import type {PluginListenerHandle} from '@capacitor/core';
import type {ImportOutcome,SharedOutcome} from '../app/contracts';
import type {EditorSession} from '../app/session';
export interface NativeImagePort {
 pick():Promise<ImportOutcome>;
 takeShared(options:{accept:boolean}):Promise<SharedOutcome>;
 addListener(event:'shareAvailable',listener:()=>void):Promise<PluginListenerHandle>;
}
export function createNativeImageSource(port:NativeImagePort){
 return async ():Promise<ImportOutcome>=>port.pick();
}
// A notification only wakes the consumer. The native one-slot inbox is drained
// after draft restore and after an active editor operation releases its guard.
export async function attachNativeShares(port:NativeImagePort,session:EditorSession){
 let pending=true,draining=false,closed=false;
 async function drain(){
  if(closed||draining||session.getSnapshot().busy)return;
  draining=true;
  try{
   while(pending&&!closed&&!session.getSnapshot().busy){
    pending=false;
    await session.receiveShared(accept=>port.takeShared({accept}));
   }
  }finally{draining=false;}
 }
 const wake=()=>{pending=true;void drain();};
 const unsubscribe=session.subscribe(()=>{if(pending)void drain();});
 try{
  const listener=await port.addListener('shareAvailable',wake);
  void drain();
  return ()=>{closed=true;unsubscribe();void listener.remove();};
 }catch{
  // Keep initial pending intake reachable even when event registration fails.
  void drain();
  return ()=>{closed=true;unsubscribe();};
 }
}
