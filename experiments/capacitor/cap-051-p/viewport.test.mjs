import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viewport, toScreen, toPaper, drag, resize } from './viewport.js';
const p={x:20,y:30,w:80,h:60};
test('same sheet at wide and narrow sizes',()=>{for(const v of [viewport(700,680),viewport(736,650),viewport(280,420)]){const q=toScreen(v,p.x,p.y); const back=toPaper(v,q.x,q.y); assert.ok(Math.abs(back.x-20)<1e-9);assert.ok(Math.abs(back.y-30)<1e-9);assert.ok(v.left>=0&&v.top>=0);}});
test('drag uses physical delta regardless of zoom',()=>{for(const v of [viewport(700,680),viewport(280,420)]){const r=drag(v,p,25*v.scale,10*v.scale);assert.deepEqual(r,{x:45,y:40});}});
test('resize preserves width intent across orientations',()=>{for(const v of [viewport(700,680),viewport(280,420)])assert.ok(Math.abs(resize(v,80,20*v.scale)-100)<1e-9);});
test('invalid viewport rejected',()=>{assert.throws(()=>viewport(0,400));assert.throws(()=>viewport(NaN,400));});
