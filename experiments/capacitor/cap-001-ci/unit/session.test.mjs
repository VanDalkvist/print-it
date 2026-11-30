import test from 'node:test';
import assert from 'node:assert/strict';
import {createEditor} from '../dist/app/session.js';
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
