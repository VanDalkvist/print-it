import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ActionButton,ActionLink,type ActionButtonState} from '@vanya/ui';
import {Capacitor,registerPlugin} from '@capacitor/core';
import {calibrationPdf} from './pdf';
import {createEditor} from './app/session';
import {decodeDraft} from './app/draft';
import {attachAutosave} from './app/autosave';
import {createDraftStore} from './storage/draft-store';
import type {EditorPorts} from './app/contracts';
import {Editor} from './editor/Editor';
import {renderInWorker} from './pdf/worker-renderer';
import {createNativeImageSource,attachNativeShares,type NativeImagePort} from './import/native';
import {createBrowserImageSource} from './import/browser';
import {createNativePrintGateway,createBrowserPrintGateway,createPrintJobWatcher,printCalibration,type NativePrintPort} from './print/gateway';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/600.css';
import './style.css';

function Calibration({native,savePdf}:{native:boolean;savePdf:()=>Promise<string>}){
 const [state,setState]=useState<ActionButtonState>('idle');
 const [message,setMessage]=useState('');
 async function save(){
  if(state==='pending')return;
  setState('pending');
  try{setMessage(await savePdf());setState('success');}
  catch{setState('error');setMessage('Ошибка создания PDF.');}
 }
 return <main className="min-h-screen bg-ground text-ink font-sans p-scene">
  <h1>Распечатай-ка · проверка печати</h1>
  <p>Проверка печати тестового листа.</p>
  <ActionButton variant="prominent" size="md" actionState={state} onClick={()=>void save()}>{native?'Печать тестового PDF':'Сохранить тестовый PDF'}</ActionButton>
  <p role="status">{message}</p>
  <ActionLink href="?editor=1" size="md">Редактор листа</ActionLink>
 </main>;
}
// Composition root: select platform adapters once. No native plugin in domain or editor.
const native=Capacitor.isNativePlatform();
const printPort=native&&Capacitor.isPluginAvailable('CalibrationPrint')?registerPlugin<NativePrintPort>('CalibrationPrint'):null;
const imagePort=native&&Capacitor.isPluginAvailable('ImageImport')?registerPlugin<NativeImagePort>('ImageImport'):null;
const browserCalibration=createBrowserPrintGateway('calibration.pdf');
const ports:EditorPorts={
 pick:native?(imagePort?createNativeImageSource(imagePort):async()=>{throw Error('image_import_unavailable');}):createBrowserImageSource(()=>crypto.randomUUID()),
 render:renderInWorker,
 watchPrintJob:printPort?createPrintJobWatcher(printPort):undefined,
 print:native?(printPort?createNativePrintGateway(printPort):async()=>{throw Error('print_unavailable');}):createBrowserPrintGateway('print-it-editor.pdf')
};
async function saveCalibration(){
 const bytes=await calibrationPdf();
 if(native){
  if(!printPort)throw Error('calibration_print_unavailable');
  await printCalibration(printPort,bytes);return 'Диалог печати закрыт.';
 }
 await browserCalibration({bytes,bounds:{left:20,top:30,right:170,bottom:190}});return 'PDF сформирован.';
}
const editor=!new URLSearchParams(location.search).has('calibration');
const root=createRoot(document.getElementById('root')!);
async function mountEditor(){
 const store=createDraftStore(window.indexedDB);
 let draft;let restoreFailed=false;
 try{draft=decodeDraft(await store.load());}catch{restoreFailed=true;}
 const session=createEditor(ports,draft);
 if(restoreFailed)session.setDraftStatus('restore_failed');
 const autosave=attachAutosave(session,store);
 root.render(<Editor session={session} retrySave={autosave.retry}/>);
 if(imagePort){const detach=await attachNativeShares(imagePort,session);window.addEventListener('pagehide',detach,{once:true});}
}
if(editor)void mountEditor();else root.render(<Calibration native={native} savePdf={saveCalibration}/>);
