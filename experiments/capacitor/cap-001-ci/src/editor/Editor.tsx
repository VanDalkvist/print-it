import {useLayoutEffect,useRef,useState,useSyncExternalStore,type PointerEvent,type KeyboardEvent} from 'react';
import {ActionButton} from '@vanya/ui';
import {ImagePlus,Printer,Minus,Plus,Trash2} from 'lucide-react';
import type {EditorSession} from '../app/session';
import type {Placement} from '../sheet/model';
const cm=(mm:number)=>String(Math.round(mm)/10).replace('.',',');
const messages:Record<string,string>={import_failed:'Не получилось открыть картинку.',invalid_image:'Выбери другую картинку.',image_budget:'Картинки слишком большие.',NO_SPACE:'Освободите место на листе.',LIMIT:'На листе уже два рисунка.',print_failed:'Не получилось распечатать. Попробуй ещё раз.'};
type Gesture={id:string;pointer:number;mode:'move'|'resize';x:number;y:number;w:number;ratio:number;px:number;py:number};
export function Editor({session,retrySave}:{session:EditorSession;retrySave:()=>void}){
 const state=useSyncExternalStore(session.subscribe,session.getSnapshot);
 const svg=useRef<SVGSVGElement>(null);
 const drag=useRef<Gesture|null>(null);
 const [scale,setScale]=useState(1);
 useLayoutEffect(()=>{
  const node=svg.current;if(!node)return;
  const update=()=>{const width=node.getBoundingClientRect().width;if(width>0)setScale(width/210);};
  update();const observer=new ResizeObserver(update);observer.observe(node);return()=>observer.disconnect();
 },[]);
 const selected=state.sheet.find(p=>p.id===state.selected);
 function point(e:PointerEvent<SVGGElement>){
  const matrix=svg.current?.getScreenCTM();if(!matrix)return null;
  return new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
 }
 function start(e:PointerEvent<SVGGElement>,p:Placement){
  if(state.busy||e.button!==0||drag.current)return;
  const q=point(e);if(!q)return;e.preventDefault();
  const mode=(e.target as Element).closest('[data-resize]')?'resize':'move';
  session.select(p.id);e.currentTarget.setPointerCapture(e.pointerId);
  drag.current={id:p.id,pointer:e.pointerId,mode,x:p.x,y:p.y,w:p.w,ratio:p.h/p.w,px:q.x,py:q.y};
 }
 function move(e:PointerEvent<SVGGElement>){
  const d=drag.current,q=point(e);if(!d||d.pointer!==e.pointerId||!q)return;
  const dx=q.x-d.px,dy=q.y-d.py;
  if(d.mode==='move')session.move(d.id,d.x+dx,d.y+dy);
  else session.resize(d.id,Math.max(10,d.w+(dx+dy*d.ratio)/(1+d.ratio*d.ratio)));
 }
 function stop(e:PointerEvent<SVGGElement>){if(drag.current?.pointer===e.pointerId)drag.current=null;}
 function key(e:KeyboardEvent<SVGGElement>,p:Placement){
  if(state.busy)return;
  const delta:Record<string,readonly [number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(e.key==='Enter'||e.key===' '){e.preventDefault();session.select(p.id);return;}
  const d=delta[e.key];if(d){e.preventDefault();session.move(p.id,p.x+d[0],p.y+d[1]);}
 }
 const maxWidth=selected?Math.max(10,Math.min(205-selected.x,(292-selected.y)*selected.w/selected.h)):10;
 const busy=!!state.busy;
 return <main aria-label="Лист для печати" data-draft-state={state.draftStatus} className="print-shell bg-ground text-ink font-sans p-scene">
  <div className="print-workspace">
   <div className="print-sheet-area">
    <svg ref={svg} viewBox="0 0 210 297" className="print-sheet" aria-label="Лист" data-testid="sheet">
     <rect width="210" height="297" fill="var(--print-paper)"/>
     {state.sheet.map((p,i)=>{
      const a=state.assets.find(a=>a.id===p.id);if(!a)return null;
      return <g key={p.id} role="button" tabIndex={0} aria-label={'Рисунок '+(i+1)} aria-pressed={state.selected===p.id} className="print-placement"
       data-testid={'placement-'+i} data-x={p.x} data-y={p.y} data-w={p.w} data-h={p.h}
       onPointerDown={e=>start(e,p)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} onKeyDown={e=>key(e,p)} onFocus={()=>session.select(p.id)}>
       <image href={'data:'+a.mime+';base64,'+a.base64} x={p.x} y={p.y} width={p.w} height={p.h} preserveAspectRatio="none"/>
      </g>;
     })}
     {selected&&<g aria-hidden="true">
      <rect x={selected.x} y={selected.y} width={selected.w} height={selected.h} fill="none" stroke="var(--print-paper-ink)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
      {selected.w*scale>=48&&selected.h*scale>=48&&<g data-resize="" data-testid="resize-handle" className="print-resize" onPointerDown={e=>start(e,selected)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
       <rect data-testid="resize-hit" x={Math.max(0,Math.min(210-48/scale,selected.x+selected.w-24/scale))} y={Math.max(0,Math.min(297-48/scale,selected.y+selected.h-24/scale))} width={48/scale} height={48/scale} fill="transparent"/>
       <circle cx={selected.x+selected.w} cy={selected.y+selected.h} r={4/scale} fill="var(--print-paper)" stroke="var(--print-paper-ink)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
      </g>}
     </g>}
    </svg>
   </div>
   <div className="print-controls">
   <section className="print-inspector" data-empty={!selected} aria-label="Размер рисунка">
    {selected&&<>
     {state.sheet.length===2&&<div className="print-selection" aria-label="Выбор рисунка">
      {state.sheet.map((p,i)=><ActionButton key={p.id} size="md" className="print-touch" aria-label={'Выбрать рисунок '+(i+1)} aria-pressed={selected.id===p.id} disabled={busy} onClick={()=>session.select(p.id)}>{i+1}</ActionButton>)}
     </div>}
     <div className="print-size-row">
      <ActionButton size="md" className="print-touch" aria-label="Уменьшить на 1 см" disabled={busy||selected.w<=10.000001} onClick={()=>session.resize(selected.id,Math.max(10,selected.w-10))}><Minus aria-hidden="true"/></ActionButton>
      <span className="ui-type-subheading print-dimensions" data-testid="dimensions">{cm(selected.w)} × {cm(selected.h)} см</span>
      <ActionButton size="md" className="print-touch" aria-label="Увеличить на 1 см" disabled={busy||selected.w>=maxWidth-0.000001} onClick={()=>session.resize(selected.id,selected.w+10)}><Plus aria-hidden="true"/></ActionButton>
      <ActionButton size="md" className="print-touch" aria-label="Удалить картинку" disabled={busy} onClick={()=>session.remove(selected.id)}><Trash2 aria-hidden="true"/></ActionButton>
     </div>
    </>}
   </section>
   <section className="print-actions" aria-label="Действия с листом">
    <div className="print-action-row" data-empty={!state.sheet.length}>
     {state.sheet.length<2&&<ActionButton size="md" className="print-touch print-add" aria-label="Добавить картинку" variant={state.sheet.length?'text':'prominent'} disabled={state.busy==='print'} actionState={state.busy==='import'?'pending':'idle'} onClick={()=>void session.pick()}><ImagePlus aria-hidden="true"/>{state.sheet.length?"Добавить":"Добавить картинку"}</ActionButton>}
     {!!state.sheet.length&&<ActionButton size="md" className="print-touch print-submit" aria-label="Распечатать" variant="prominent" disabled={state.busy==='import'} actionState={state.busy==='print'?'pending':'idle'} onClick={()=>void session.print()}><Printer aria-hidden="true"/>Распечатать</ActionButton>}
    </div>
    <p role="status" className="ui-type-caption print-status">{state.draftStatus==='save_failed'?'Не удалось сохранить лист.':state.draftStatus==='restore_failed'?'Не удалось открыть сохранённый лист.':state.error?(messages[state.error]??'Попробуй ещё раз.') :''}</p>
    {state.draftStatus==='save_failed'&&<ActionButton size="md" className="print-touch" onClick={retrySave}>Попробовать ещё раз</ActionButton>}
   </section>
   </div>
  </div>
 </main>;
}
