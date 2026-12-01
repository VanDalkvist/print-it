import {useLayoutEffect,useRef,useState,useSyncExternalStore,type PointerEvent,type KeyboardEvent} from 'react';
import {ActionButton} from '@vanya/ui';
import {ImagePlus,Printer,Minus,Plus,Trash2,Undo2,Clock,Check,CircleAlert,X} from 'lucide-react';
import type {EditorSession} from '../app/session';
import {printActive,type PrintState} from '../app/contracts';
import {move as movePlacement,resize as resizePlacement,type Placement,type Sheet} from '../sheet/model';
import {PreviewImage} from './PreviewImage';
const printLabels:Record<PrintState,string>={idle:'Распечатать',preparing:'Готовлю…',dialog:'Выбор принтера',checking:'Жду принтер',created:'Жду принтер',queued:'Жду принтер',started:'Печатаю…',blocked:'Проверь принтер',completed:'Готово!',failed:'Не получилось',canceled:'Отменено',unknown:'Проверь лист'};
const cm=(mm:number)=>String(Math.round(mm)/10).replace('.',',');
const messages:Record<string,string>={share_link:'Сохрани картинку и добавь её с устройства.',share_busy:'Поделись картинкой ещё раз.',import_failed:'Не получилось открыть картинку. Выбери другую.',invalid_image:'Выбери другую картинку.',image_budget:'Картинки слишком большие. Выбери поменьше.',NO_SPACE:'Освободи место на листе.',LIMIT:'На листе уже два рисунка.',print_failed:'Не получилось распечатать. Попробуй ещё раз.'};
type Gesture={id:string;pointer:number;mode:'move'|'resize';x:number;y:number;w:number;ratio:number;px:number;py:number;matrix:DOMMatrix;sheet:Sheet;frame:number|null;next:Placement|null};
export function Editor({session,retrySave}:{session:EditorSession;retrySave:()=>void}){
 const state=useSyncExternalStore(session.subscribe,session.getSnapshot);
 const svg=useRef<SVGSVGElement>(null);
 const drag=useRef<Gesture|null>(null);
 const [scale,setScale]=useState(1);
 const [preview,setPreview]=useState<Placement|null>(null);
 const [dragging,setDragging]=useState(false);
 const [confirmId,setConfirmId]=useState<string|null>(null);
 const confirmDialog=useRef<HTMLDialogElement>(null);
 useLayoutEffect(()=>{const dialog=confirmDialog.current;if(confirmId&&dialog&&!dialog.open)dialog.showModal();else if(!confirmId&&dialog?.open)dialog.close();},[confirmId]);
 useLayoutEffect(()=>()=>{const d=drag.current;if(d?.frame!=null)cancelAnimationFrame(d.frame);},[]);
 useLayoutEffect(()=>{
  const node=svg.current;if(!node)return;
  const update=()=>{const width=node.getBoundingClientRect().width;if(width>0)setScale(width/210);};
  update();const observer=new ResizeObserver(update);observer.observe(node);return()=>observer.disconnect();
 },[]);
 const placements=preview?state.sheet.map(p=>p.id===preview.id?preview:p):state.sheet;
 const selected=placements.find(p=>p.id===state.selected);
 const confirming=!!selected&&confirmId===selected.id;
 function start(e:PointerEvent<SVGGElement>,p:Placement){
  if(state.busy||confirming||e.button!==0||drag.current)return;
  const matrix=svg.current?.getScreenCTM()?.inverse();if(!matrix)return;
  const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix);e.preventDefault();
  const mode=(e.target as Element).closest('[data-resize]')?'resize':'move';
  session.select(p.id);e.currentTarget.setPointerCapture(e.pointerId);
  drag.current={id:p.id,pointer:e.pointerId,mode,x:p.x,y:p.y,w:p.w,ratio:p.h/p.w,px:q.x,py:q.y,matrix,sheet:state.sheet,frame:null,next:null};
  setDragging(true);setConfirmId(null);
 }
 function project(e:PointerEvent<SVGGElement>,d:Gesture){
  const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(d.matrix),dx=q.x-d.px,dy=q.y-d.py;
  const result=d.mode==='move'?movePlacement(d.sheet,d.id,d.x+dx,d.y+dy):resizePlacement(d.sheet,d.id,Math.max(10,d.w+(dx+dy*d.ratio)/(1+d.ratio*d.ratio)));
  return result.ok?result.value.find(p=>p.id===d.id)??null:null;
 }
 function move(e:PointerEvent<SVGGElement>){
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  d.next=project(e,d);
  if(d.frame===null)d.frame=requestAnimationFrame(()=>{d.frame=null;if(drag.current===d)setPreview(d.next);});
 }
 function stop(e:PointerEvent<SVGGElement>,commit=false){
  const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
  if(d.frame!==null)cancelAnimationFrame(d.frame);
  drag.current=null;
  const p=commit?project(e,d):null;
  if(p){if(d.mode==='move')session.move(d.id,p.x,p.y);else session.resize(d.id,p.w);}
  setPreview(null);setDragging(false);
 }
 function key(e:KeyboardEvent<SVGGElement>,p:Placement){
  if(state.busy||dragging||confirming)return;
  const delta:Record<string,readonly [number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(e.key==='Enter'||e.key===' '){e.preventDefault();session.select(p.id);return;}
  const d=delta[e.key];if(d){e.preventDefault();session.move(p.id,p.x+d[0],p.y+d[1]);}
 }
 const maxWidth=selected?Math.max(10,Math.min(205-selected.x,(292-selected.y)*selected.w/selected.h)):10;
 const busy=!!state.busy||dragging;
 const printing=printActive(state.printState),printLabel=printLabels[state.printState];
 const PrintIcon=state.printState==='completed'?Check:state.printState==='failed'||state.printState==='blocked'||state.printState==='unknown'?CircleAlert:state.printState==='canceled'?X:['checking','queued','created'].includes(state.printState)?Clock:Printer;
 return <main aria-label="Лист для печати" data-draft-state={state.draftStatus} data-gesture={dragging?'active':'idle'} data-print-state={state.printState} className="print-shell bg-ground text-ink font-sans p-scene">
  <div className="print-workspace">
   <div className="print-toolbar" aria-label="Действия с картинками">
    <ActionButton size="md" className="print-touch ui-feedback-icon" aria-label="Отменить действие" disabled={busy||!state.canUndo} onClick={()=>session.undo()}><Undo2 aria-hidden="true"/></ActionButton>
    {selected&&<ActionButton size="md" className="print-touch ui-feedback-icon" aria-label="Удалить картинку" disabled={busy} onClick={()=>setConfirmId(selected.id)}><Trash2 aria-hidden="true"/></ActionButton>}
   </div>
   <div className="print-sheet-area">
    <svg ref={svg} viewBox="0 0 210 297" className="print-sheet" aria-label="Лист" data-testid="sheet">
     <rect width="210" height="297" fill="var(--print-paper)" onPointerDown={()=>{if(!busy&&!confirming)session.deselect();}}/>
     {placements.map((p,i)=>{
      const a=state.assets.find(a=>a.id===p.id);if(!a)return null;
      return <g key={p.id} role="button" tabIndex={0} aria-label={'Рисунок '+(i+1)} aria-pressed={state.selected===p.id} className="print-placement"
       data-testid={'placement-'+i} data-x={p.x} data-y={p.y} data-w={p.w} data-h={p.h}
       onPointerDown={e=>start(e,p)} onPointerMove={move} onPointerUp={e=>stop(e,true)} onPointerCancel={e=>stop(e)} onLostPointerCapture={e=>stop(e)} onKeyDown={e=>key(e,p)} onFocus={()=>session.select(p.id)}>
       <PreviewImage asset={a} p={p}/>
      </g>;
     })}
     {selected&&<g aria-hidden="true">
      <rect x={selected.x} y={selected.y} width={selected.w} height={selected.h} fill="none" stroke="var(--print-paper-ink)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
      {selected.w*scale>=48&&selected.h*scale>=48&&<g data-resize="" data-testid="resize-handle" className="print-resize" onPointerDown={e=>start(e,selected)} onPointerMove={move} onPointerUp={e=>stop(e,true)} onPointerCancel={e=>stop(e)} onLostPointerCapture={e=>stop(e)}>
       <rect data-testid="resize-hit" x={Math.max(0,Math.min(210-48/scale,selected.x+selected.w-24/scale))} y={Math.max(0,Math.min(297-48/scale,selected.y+selected.h-24/scale))} width={48/scale} height={48/scale} fill="transparent"/>
       <circle cx={selected.x+selected.w} cy={selected.y+selected.h} r={4/scale} fill="var(--print-paper)" stroke="var(--print-paper-ink)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
      </g>}
     </g>}
    </svg>
   </div>
   <div className="print-controls">
   <section className="print-inspector" data-empty={!selected} aria-label="Размер рисунка">
    {selected&&<>
     <div className="print-size-row">
      <ActionButton size="md" className="print-touch" aria-label="Уменьшить на 1 см" disabled={busy||confirming||selected.w<=10.000001} onClick={()=>session.resize(selected.id,Math.max(10,selected.w-10))}><Minus aria-hidden="true"/></ActionButton>
      <span className="ui-type-subheading print-dimensions" data-testid="dimensions">{cm(selected.w)} × {cm(selected.h)} см</span>
      <ActionButton size="md" className="print-touch" aria-label="Увеличить на 1 см" disabled={busy||confirming||selected.w>=maxWidth-0.000001} onClick={()=>session.resize(selected.id,selected.w+10)}><Plus aria-hidden="true"/></ActionButton>
     </div>
    </>}
   </section>
   <section className="print-actions" aria-label="Действия с листом">
    <div className="print-action-row" data-empty={!state.sheet.length&&state.printState==='idle'}>
     {state.sheet.length<2&&<ActionButton size="md" className="print-touch print-add" aria-label="Добавить картинку" variant={state.sheet.length||state.printState!=='idle'?'text':'prominent'} disabled={state.busy==='print'||dragging||confirming} actionState={state.busy==='import'?'pending':'idle'} onClick={()=>void session.pick()}><ImagePlus aria-hidden="true"/>{!state.sheet.length&&state.printState==='idle'?'Добавить картинку':null}</ActionButton>}
     {(!!state.sheet.length||state.printState!=='idle')&&<ActionButton size="md" className="print-touch print-submit" aria-label={state.printState==='idle'?'Распечатать':printing?printLabel:printLabel+' — закрыть сообщение'} variant="prominent" disabled={state.busy==='import'||dragging||confirming} actionState={state.printState==='preparing'||state.printState==='dialog'?'pending':'idle'} aria-disabled={printing||undefined} statusLabel={printLabel} onClick={()=>{if(state.printState==='idle')void session.print();else session.dismissPrintStatus();}}><PrintIcon aria-hidden="true"/>{printLabel}</ActionButton>}
    </div>
    <span className="sr-only" role="status">{state.printState==='idle'?'':printLabel}</span>
    <p role="status" className="ui-type-caption print-status">{state.draftStatus==='save_failed'?'Не удалось сохранить лист.':state.draftStatus==='restore_failed'?'Не удалось открыть сохранённый лист.':state.error?(messages[state.error]??'Попробуй ещё раз.') :''}</p>
    {state.draftStatus==='save_failed'&&<ActionButton size="md" className="print-touch" onClick={retrySave}>Попробовать ещё раз</ActionButton>}
   </section>
   </div>
  </div>
  <dialog ref={confirmDialog} className="print-confirm bg-ground text-ink" aria-label="Удалить картинку?" onCancel={()=>setConfirmId(null)}>
   <p className="ui-type-subheading">Удалить картинку?</p>
   <div className="print-confirm-actions">
    <ActionButton size="md" className="print-touch" variant="prominent" autoFocus onClick={()=>setConfirmId(null)}>Оставить</ActionButton>
    <ActionButton size="md" className="print-touch" aria-label="Подтвердить удаление" onClick={()=>{if(confirmId)session.remove(confirmId);setConfirmId(null);}}>Удалить</ActionButton>
   </div>
  </dialog>
 </main>;
}
