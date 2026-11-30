import {useRef,useSyncExternalStore,type PointerEvent,type KeyboardEvent} from 'react';
import {ActionButton,ActionLink,RangeSlider,WorkspaceEmptyState} from '@vanya/ui';
import type {EditorSession} from '../app/session';
import type {Placement} from '../sheet/model';
const cm=(mm:number)=>String(Math.round(mm)/10).replace('.',',');
const messages:Record<string,string>={import_failed:'Не удалось открыть изображение.',invalid_image:'Формат изображения не поддерживается.',image_budget:'Изображения слишком большие для одного листа.',NO_SPACE:'На листе недостаточно места.',LIMIT:'На листе уже два изображения.',print_failed:'Не удалось подготовить или открыть печать.'};
export function Editor({session,native}:{session:EditorSession;native:boolean}){
 const state=useSyncExternalStore(session.subscribe,session.getSnapshot);
 const svg=useRef<SVGSVGElement>(null);
 const drag=useRef<{id:string;pointer:number;x:number;y:number;px:number;py:number}|null>(null);
 const selected=state.sheet.find(p=>p.id===state.selected);
 const point=(e:PointerEvent<SVGGElement>)=>{
  const r=svg.current?.getBoundingClientRect();return r&&r.width>0&&r.height>0?{x:(e.clientX-r.left)*210/r.width,y:(e.clientY-r.top)*297/r.height}:null;
 };
 function start(e:PointerEvent<SVGGElement>,p:Placement){
  if(state.busy||e.button!==0)return;
  const q=point(e);if(!q)return;e.preventDefault();
  session.select(p.id);e.currentTarget.setPointerCapture(e.pointerId);
  drag.current={id:p.id,pointer:e.pointerId,x:p.x,y:p.y,px:q.x,py:q.y};
 }
 function move(e:PointerEvent<SVGGElement>){
  const d=drag.current,q=point(e);if(!d||d.pointer!==e.pointerId||!q)return;
  session.move(d.id,d.x+q.x-d.px,d.y+q.y-d.py);
 }
 function stop(e:PointerEvent<SVGGElement>){if(drag.current?.pointer===e.pointerId)drag.current=null;}
 function key(e:KeyboardEvent<SVGGElement>,p:Placement){
  if(state.busy)return;
  const delta:Record<string,readonly [number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(e.key==='Enter'||e.key===' '){e.preventDefault();session.select(p.id);return;}
  const d=delta[e.key];if(d){e.preventDefault();session.move(p.id,p.x+d[0],p.y+d[1]);}
 }
 const maxWidth=selected?Math.max(10,Math.min(205-selected.x,(292-selected.y)*selected.w/selected.h)):10;
 return <main className="min-h-screen bg-ground text-ink font-sans p-scene">
  <header className="flex items-center justify-between gap-4">
   <div><h1 className="ui-type-heading">Print It</h1><p className="ui-type-caption">A4 · 21 × 29,7 см</p></div>
   <ActionLink href="?calibration=1" size="md">Калибровка</ActionLink>
  </header>
  <div className="print-workspace">
   <section className="print-actions flex flex-col gap-2" aria-label="Действия с листом">
    <p className="ui-type-caption">Изображений: {state.sheet.length} / 2</p>
    <div className="flex flex-wrap gap-2 items-center">
     <ActionButton size="md" variant="text" disabled={state.sheet.length>=2||state.busy==='print'} actionState={state.busy==='import'?'pending':'idle'} onClick={()=>void session.pick()}>Выбрать изображение</ActionButton>
     <ActionButton size="md" variant="prominent" disabled={!state.sheet.length||state.busy==='import'} actionState={state.busy==='print'?'pending':'idle'} onClick={()=>void session.print()}>{native?'Печать листа':'Сохранить лист PDF'}</ActionButton>
    </div>
    <p role="status" className="ui-type-caption">{state.error?(messages[state.error]??'Действие не выполнено.'):state.status==='dialog_closed'?'Диалог печати закрыт.':state.status==='downloaded'?'PDF сформирован.':''}</p>
   </section>
   <div className="print-sheet-area">
    <svg ref={svg} viewBox="0 0 210 297" className="print-sheet" aria-label="Лист A4" data-testid="sheet">
     <rect width="210" height="297" fill="var(--color-surface-raised)"/>
     {state.sheet.map((p,i)=>{
      const a=state.assets.find(a=>a.id===p.id);if(!a)return null;
      return <g key={p.id} role="button" tabIndex={0} aria-label={'Изображение '+(i+1)} aria-pressed={state.selected===p.id} className="print-placement"
       data-testid={'placement-'+i} data-x={p.x} data-y={p.y} data-w={p.w} data-h={p.h}
       onPointerDown={e=>start(e,p)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} onKeyDown={e=>key(e,p)} onFocus={()=>session.select(p.id)}>
       <image href={'data:'+a.mime+';base64,'+a.base64} x={p.x} y={p.y} width={p.w} height={p.h} preserveAspectRatio="none"/>
       {state.selected===p.id&&<rect x={p.x} y={p.y} width={p.w} height={p.h} fill="none" stroke="currentColor" strokeWidth=".7" pointerEvents="none"/>}
      </g>;
     })}
    </svg>
   </div>
   <section className="print-inspector flex flex-col gap-4" aria-label="Управление листом">
    {!state.sheet.length&&<WorkspaceEmptyState title="Пустой лист" description="Добавьте рисунок или фотографию."/>}
    {selected&&<section className="flex flex-col gap-3" aria-label="Размер и положение">
     <h2 className="ui-type-subheading">{cm(selected.w)} × {cm(selected.h)} см</h2>
     <RangeSlider aria-label="Ширина изображения, мм" min={10} max={maxWidth} step={.5} value={selected.w} disabled={!!state.busy} onChange={e=>session.resize(selected.id,Number(e.currentTarget.value))}/>
     <div className="flex flex-wrap gap-3">
      <ActionButton size="md" disabled={!!state.busy} onClick={()=>session.resize(selected.id,selected.w-10)}>Уменьшить на 1 см</ActionButton>
      <ActionButton size="md" disabled={!!state.busy} onClick={()=>session.resize(selected.id,selected.w+10)}>Увеличить на 1 см</ActionButton>
     </div>
     <p className="ui-type-caption">От края: {cm(selected.x)} × {cm(selected.y)} см</p>
     <ActionButton size="md" disabled={!!state.busy} onClick={()=>session.remove(selected.id)}>Удалить изображение</ActionButton>
    </section>}
   </section>
  </div>
 </main>;
}
