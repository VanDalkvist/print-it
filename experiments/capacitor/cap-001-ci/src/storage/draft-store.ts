import type {DraftSnapshot,DraftStore} from '../app/contracts';
const NAME='print-it-draft',STORE='drafts',KEY='current';
/** Local origin-private storage. Transaction completion is the commit receipt. */
export function createDraftStore(factory:IDBFactory):DraftStore{
 let connection:Promise<IDBDatabase>|undefined;
 function open(){
  if(!connection)connection=new Promise<IDBDatabase>((resolve,reject)=>{
   const req=factory.open(NAME,1);let rejected=false;
   req.onupgradeneeded=()=>{req.result.createObjectStore(STORE);};
   req.onerror=()=>{rejected=true;reject(req.error);};
   req.onblocked=()=>{rejected=true;reject(Error('draft_blocked'));};
   req.onsuccess=()=>{const db=req.result;if(rejected){db.close();return;}db.onversionchange=()=>{db.close();connection=undefined;};resolve(db);};
  }).catch(error=>{connection=undefined;throw error;});
  return connection;
 }
 return {
  async load(){
   const db=await open();
   return new Promise<unknown>((resolve,reject)=>{
    const tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).get(KEY);
    tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error??Error('draft_read_failed'));
   });
  },
  async save(draft:DraftSnapshot){
   const db=await open();
   await new Promise<void>((resolve,reject)=>{
    const tx=db.transaction(STORE,'readwrite',{durability:'strict'});
    tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??Error('draft_write_failed'));
    tx.objectStore(STORE).put(draft,KEY);
   });
  }
 };
}
