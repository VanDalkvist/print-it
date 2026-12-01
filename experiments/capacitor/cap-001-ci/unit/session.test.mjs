import test from 'node:test';
import assert from 'node:assert/strict';
import {createEditor} from '../dist/app/session.js';
import {decodeDraft} from '../dist/app/draft.js';
import {attachAutosave} from '../dist/app/autosave.js';
const fixture=(id,w=8,h=6)=>({id,w,h,mime:'image/png',base64:'aGVsbG8='});
function harness(outcomes){
 const calls=[];
 const editor=createEditor({pick:async()=>{const x=outcomes.shift();if(x instanceof Error)throw x;return x;},render:async(sheet,read)=>{calls.push({sheet,asset:read(sheet[0].id)});return {bytes:new Uint8Array([1,2]),bounds:{left:5,top:5,right:85,bottom:65}};},print:async doc=>{calls.push(doc);return 'dialog_closed';}});
 return {editor,calls};
}
test('import places actual asset, movement and resize preserve ratio, then print snapshot',async()=>{
 const {editor,calls}=harness([{status:'asset',asset:fixture('a')}]);
 await editor.pick();assert.equal(editor.getSnapshot().sheet.length,1);
 editor.move('a',20,30);editor.resize('a',100);
 assert.deepEqual(editor.getSnapshot().sheet[0],{id:'a',x:20,y:30,w:100,h:75});
 await editor.print();assert.equal(calls.length,2);assert.equal(calls[0].asset.id,'a');assert.equal(calls[0].sheet[0].w,100);assert.deepEqual([...calls[1].bytes],[1,2]);assert.equal(editor.getSnapshot().status,'dialog_closed');
});
test('cancel and failure preserve draft; removal releases asset',async()=>{
 const {editor}=harness([{status:'asset',asset:fixture('a')},{status:'cancelled'},Error('broken')]);
 await editor.pick();const before=editor.getSnapshot().sheet;
 await editor.pick();assert.equal(editor.getSnapshot().sheet,before);
 await editor.pick();assert.equal(editor.getSnapshot().sheet,before);assert.equal(editor.getSnapshot().error,'import_failed');
 editor.remove('a');assert.equal(editor.getSnapshot().sheet.length,0);assert.equal(editor.getSnapshot().assets.length,0);
});
test('one in-flight import and two-asset limit; repeated print blocked',async()=>{
 let picks=0,resolve;let prints=0,release;
 const editor=createEditor({pick:()=>{picks++;return new Promise(r=>resolve=r);},render:async()=>({bytes:new Uint8Array([1]),bounds:{left:5,top:5,right:85,bottom:65}}),print:()=>{prints++;return new Promise(r=>release=r);}});
 const a=editor.pick();await editor.pick();assert.equal(picks,1);resolve({status:'asset',asset:fixture('a')});await a;
 const b=editor.pick();resolve({status:'asset',asset:fixture('b')});await b;await editor.pick();assert.equal(picks,2);
 const first=editor.print();await Promise.resolve();await editor.print();assert.equal(prints,1);release('dialog_closed');await first;
});
test('aggregate pixel budget rejects additional image without changing draft',async()=>{
 const {editor}=harness([{status:'asset',asset:fixture('a',3500,3500)},{status:'asset',asset:fixture('b',3500,3500)}]);
 await editor.pick();await editor.pick();assert.equal(editor.getSnapshot().sheet.length,1);assert.equal(editor.getSnapshot().error,'image_budget');
});

const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('autosave serializes edits and restores latest committed draft, never transient status',async()=>{
 const {editor}=harness([{status:'asset',asset:fixture('a')}]);
 const writes=[],pending=[];
 attachAutosave(editor,{load:async()=>undefined,save:d=>{writes.push(d);return new Promise(resolve=>pending.push(resolve));}});
 await editor.pick();assert.equal(writes.length,1);
 editor.move('a',20,30);editor.resize('a',100);
 assert.equal(writes.length,1);pending.shift()();await tick();
 assert.equal(writes.length,2);assert.deepEqual(writes[1].sheet[0],{id:'a',x:20,y:30,w:100,h:75});
 pending.shift()();await tick();assert.equal(editor.getSnapshot().draftStatus,'saved');
 const saved=decodeDraft(structuredClone(writes[1]));
 const restored=createEditor({pick:async()=>({status:'cancelled'}),render:async()=>{throw Error('unused')},print:async()=>{throw Error('unused')}},saved);
 assert.deepEqual(restored.getSnapshot().sheet,editor.getSnapshot().sheet);assert.equal(restored.getSnapshot().selected,'a');
 assert.equal(restored.getSnapshot().busy,null);assert.equal(restored.getSnapshot().status,'');
 await editor.print();assert.equal(writes.length,2);
 editor.remove('a');assert.equal(writes.length,3);assert.deepEqual(writes[2].assets,[]);assert.deepEqual(writes[2].sheet,[]);
 pending.shift()();await tick();assert.equal(editor.getSnapshot().draftStatus,'saved');
});
test('save failure is explicit, retry saves the current snapshot',async()=>{
 const {editor}=harness([{status:'asset',asset:fixture('a')}]);let failures=1,committed;
 const autosave=attachAutosave(editor,{load:async()=>undefined,save:async d=>{if(failures-- >0)throw Error('quota');committed=d;}});
 await editor.pick();await tick();assert.equal(editor.getSnapshot().draftStatus,'save_failed');
 autosave.retry();await tick();assert.equal(editor.getSnapshot().draftStatus,'saved');assert.equal(committed.sheet[0].id,'a');
});
test('restore rejects invalid coordinates, selection, orphaned and duplicate assets',()=>{
 const valid={version:1,sheet:[{id:'a',x:5,y:5,w:180,h:135}],assets:[fixture('a')],selected:'a'};
 assert.deepEqual(decodeDraft(valid),valid);
 for(const draft of [{...valid,version:2},{...valid,selected:'b'},{...valid,assets:[]},{...valid,sheet:[{...valid.sheet[0],x:NaN}]},{...valid,sheet:[{...valid.sheet[0],h:100}]},{...valid,assets:[fixture('a'),fixture('a')],sheet:[valid.sheet[0],valid.sheet[0]]}])assert.throws(()=>decodeDraft(draft));
 assert.equal(decodeDraft(undefined),undefined);
});

test('undo restores original asset and exact geometry, no-op and selection do not consume history',async()=>{
 const {editor}=harness([{status:'asset',asset:fixture('a')}]);
 await editor.pick();const original=editor.getSnapshot();
 assert.equal(original.canUndo,true);
 editor.select('a');editor.move('a',5,5);
 editor.move('a',20,30);editor.resize('a',100);editor.remove('a');
 assert.equal(editor.getSnapshot().assets.length,0);
 editor.undo();assert.deepEqual(editor.getSnapshot().sheet[0],{id:'a',x:20,y:30,w:100,h:75});assert.equal(editor.getSnapshot().assets[0],original.assets[0]);
 editor.undo();assert.equal(editor.getSnapshot().sheet[0].w,180);
 editor.undo();assert.deepEqual(editor.getSnapshot().sheet,original.sheet);
 editor.undo();assert.equal(editor.getSnapshot().sheet.length,0);assert.equal(editor.getSnapshot().canUndo,false);
});
test('undo produces an autosaved snapshot and ignores in-flight print',async()=>{
 const {editor}=harness([{status:'asset',asset:fixture('a')}]);const writes=[];
 attachAutosave(editor,{load:async()=>undefined,save:async d=>{writes.push(d);}});
 await editor.pick();await tick();editor.remove('a');await tick();editor.undo();await tick();
 assert.equal(writes.at(-1).assets[0].id,'a');assert.equal(writes.at(-1).sheet[0].w,180);
 const printing=editor.print();editor.undo();await printing;assert.equal(editor.getSnapshot().sheet.length,1);
});

test('job tracking outlives system dialog, blocks duplicate submission, allows edits, terminal acknowledgment does not print',async()=>{
 let calls=0,report,finish;
 const editor=createEditor({pick:async()=>({status:'asset',asset:fixture('a')}),render:async()=>({bytes:new Uint8Array([1]),bounds:{left:5,top:5,right:185,bottom:140}}),print:async()=>{calls++;return {status:'dialog_closed',jobId:'job-a'}},watchPrintJob:(id,cb)=>{assert.equal(id,'job-a');report=cb;return new Promise(resolve=>finish=resolve);}});
 await editor.pick();const job=editor.print();assert.equal(editor.getSnapshot().printState,'preparing');await tick();
 assert.equal(editor.getSnapshot().busy,null);assert.equal(editor.getSnapshot().printState,'checking');report('queued');
 await editor.print();assert.equal(calls,1);editor.resize('a',100);assert.equal(editor.getSnapshot().printState,'queued');
 report('blocked');assert.equal(editor.getSnapshot().printState,'blocked');editor.dismissPrintStatus();assert.equal(editor.getSnapshot().printState,'blocked');
 report('started');finish('completed');await job;assert.equal(editor.getSnapshot().printState,'completed');
 await editor.print();assert.equal(calls,1);editor.dismissPrintStatus();assert.equal(editor.getSnapshot().printState,'idle');
});
test('closed dialog without receipt remains unknown, deselection survives draft decode',async()=>{
 const {editor}=harness([{status:'asset',asset:fixture('a')}]);await editor.pick();editor.deselect();const {sheet,assets,selected}=editor.getSnapshot();
 assert.equal(decodeDraft({version:1,sheet,assets,selected}).selected,null);
 await editor.print();assert.equal(editor.getSnapshot().printState,'unknown');
 editor.dismissPrintStatus();assert.equal(editor.getSnapshot().printState,'idle');
});

test('failed print job watch releases active status without resubmitting',async()=>{
 let submitted=0,watched=0;
 const editor=createEditor({pick:async()=>({status:'asset',asset:fixture('a')}),render:async()=>({bytes:new Uint8Array([1]),bounds:{left:5,top:5,right:185,bottom:140}}),print:async()=>{submitted++;return {status:'dialog_closed',jobId:'job-b'};},watchPrintJob:async(id)=>{assert.equal(id,'job-b');watched++;throw Error('unavailable');}});
 await editor.pick();await editor.print();assert.equal(watched,1);assert.equal(editor.getSnapshot().printState,'unknown');assert.equal(editor.getSnapshot().busy,null);
 await editor.print();assert.equal(submitted,1);editor.dismissPrintStatus();assert.equal(editor.getSnapshot().printState,'idle');
});

test('shared images use the same bounded draft and undo path; full, link and empty intake preserve it',async()=>{
 const {editor}=harness([{status:'asset',asset:fixture('a')}]);
 await editor.pick();
 await editor.receiveShared(async accept=>{assert.equal(accept,true);return {status:'asset',asset:fixture('b')};});
 assert.equal(editor.getSnapshot().sheet.length,2);assert.equal(editor.getSnapshot().selected,'b');
 const before=editor.getSnapshot().sheet;
 await editor.receiveShared(async accept=>{assert.equal(accept,false);return {status:'full'};});
 assert.equal(editor.getSnapshot().sheet,before);assert.equal(editor.getSnapshot().error,'LIMIT');
 await editor.receiveShared(async()=>({status:'link'}));assert.equal(editor.getSnapshot().error,'share_link');
 await editor.receiveShared(async()=>({status:'none'}));assert.equal(editor.getSnapshot().sheet,before);assert.equal(editor.getSnapshot().error,'share_link');
 editor.undo();assert.deepEqual(editor.getSnapshot().assets.map(a=>a.id),['a']);
});
test('incoming source is not consumed during a busy picker and can be drained after release',async()=>{
 let resolve,calls=0;
 const editor=createEditor({pick:()=>new Promise(r=>resolve=r),render:async()=>{throw Error('unused')},print:async()=>{throw Error('unused')}});
 const picking=editor.pick();
 const incoming=async()=>{calls++;return {status:'asset',asset:fixture('shared')};};
 await editor.receiveShared(incoming);assert.equal(calls,0);
 resolve({status:'cancelled'});await picking;
 await editor.receiveShared(incoming);assert.equal(calls,1);assert.equal(editor.getSnapshot().assets[0].id,'shared');
});
