import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ActionButton,type ActionButtonState} from '@vanya/ui';
import {Capacitor} from '@capacitor/core';
import {calibrationPdf} from './pdf';
import './style.css';
function App(){
 const [state,setState]=useState<ActionButtonState>('idle');
 const [message,setMessage]=useState('');
 const native=Capacitor.isNativePlatform();
 async function save(){
  setState('pending');
  try{
   const bytes=await calibrationPdf();
   if(native){setMessage('PDF сформирован. Нативная печать проверяется отдельно.');}
   else{
    const url=URL.createObjectURL(new Blob([Uint8Array.from(bytes).buffer],{type:'application/pdf'}));
    const link=document.createElement('a');link.href=url;link.download='calibration.pdf';link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    setMessage('PDF сформирован.');
   }
   setState('success');
  }catch{setState('error');setMessage('Ошибка создания PDF.');}
 }
 return <main className="min-h-screen bg-ground text-ink font-sans p-scene">
  <h1>Print It · проверка runtime</h1>
  <p>Эксперимент с синтетическим A4.</p>
  <ActionButton variant="prominent" size="md" actionState={state} onClick={()=>void save()}>{native?'Сформировать PDF':'Сохранить тестовый PDF'}</ActionButton>
  <p role="status">{message}</p>
 </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
