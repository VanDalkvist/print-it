import assert from 'node:assert/strict';
import {test} from 'node:test';
import {add,move,resize,remove} from './model.js';
const asset=(id,w=4,h=3)=>({id,w,h});
const take=r=>{assert.equal(r.ok,true);return r.value};
const first=()=>take(add([],asset('a')));
test('first fits half-sheet with 5 mm margins',()=>assert.deepEqual(first(),[{id:'a',x:5,y:5,w:180,h:135}]));
test('resize preserves ratio and move clamps',()=>{let s=take(resize(first(),'a',100));assert.equal(s[0].h,75);s=take(move(s,'a',200,300));assert.deepEqual(s[0],{id:'a',x:105,y:217,w:100,h:75})});
test('second has 5 mm gap and preserves first',()=>{const s=first();const t=take(add(s,asset('b')));assert.deepEqual(t[0],s[0]);assert.equal(t[1].x,5);assert.equal(t[1].y,145);assert.equal(add(t,asset('c')).code,'LIMIT')});
test('no space preserves sheet',()=>{const s=[{id:'a',x:5,y:5,w:200,h:287}];assert.equal(add(s,asset('b')).code,'NO_SPACE');assert.deepEqual(s,[{id:'a',x:5,y:5,w:200,h:287}])});
test('manual overlap and remove are independent',()=>{const t=take(add(first(),asset('b')));const moved=take(move(t,'b',5,5));assert.equal(moved[1].x,5);assert.deepEqual(take(remove(moved,'b')),first())});
test('invalid and unknown inputs rejected',()=>{assert.equal(add([],asset('bad',0,3)).code,'INVALID');assert.equal(add(first(),asset('a')).code,'DUPLICATE');assert.equal(move(first(),'a',NaN,0).code,'INVALID');assert.equal(resize(first(),'missing',80).code,'UNKNOWN');assert.equal(resize(first(),'a',0).code,'INVALID')});
test('result snapshots frozen, input not modified',()=>{const s=first();const t=take(move(s,'a',30,30));assert.equal(s[0].x,5);assert.throws(()=>{t[0].x=99},TypeError);assert.throws(()=>t.push(t[0]),TypeError)});

test('portrait, square and wide originals fit half-sheet without distortion',()=>{for(const [w,h] of [[3,4],[1,1],[10,1]]){const a=take(add([],asset('a',w,h)))[0];assert.ok(a.w<=200&&a.h<=140);assert.ok(Math.abs(a.h/a.w-h/w)<1e-9);assert.ok(a.w>=10)}});
test('second fits after +1 cm and a 1 mm movement of first',()=>{let s=take(resize(first(),'a',190));s=take(move(s,'a',5,6));const t=take(add(s,asset('b')));assert.deepEqual(t[0],{id:'a',x:5,y:6,w:190,h:142.5});assert.deepEqual(t[1],{id:'b',x:5,y:155,w:180,h:135})});
