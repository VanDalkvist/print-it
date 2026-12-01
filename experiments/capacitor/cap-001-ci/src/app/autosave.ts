import type {DraftSnapshot,DraftStore} from './contracts';
import type {EditorSession} from './session';
function snapshot(session:EditorSession):DraftSnapshot{
 const {sheet,assets,selected}=session.getSnapshot();
 return {version:1,sheet,assets,selected};
}
function same(a:DraftSnapshot,b:DraftSnapshot){return a.sheet===b.sheet&&a.assets===b.assets&&a.selected===b.selected;}
/** One writer, at most one in-flight transaction and one latest pending snapshot. */
export function attachAutosave(session:EditorSession,store:DraftStore){
 let latest=snapshot(session),committed=latest,writing=false,failed=false;
 async function flush(){
  if(writing||(!failed&&same(latest,committed)))return;
  writing=true;failed=false;session.setDraftStatus('saving');
  try{
   do{const next=latest;await store.save(next);committed=next;}while(!same(latest,committed));
   session.setDraftStatus('saved');
  }catch{failed=true;session.setDraftStatus('save_failed');}
  finally{writing=false;}
 }
 const unsubscribe=session.subscribe(()=>{
  const next=snapshot(session);if(same(latest,next))return;
  latest=next;void flush();
 });
 return {retry:()=>void flush(),unsubscribe};
}
