import {Capacitor,registerPlugin} from '@capacitor/core';

type DialogOutcome={status:'dialog_closed'};
interface CalibrationPrintPort {open(input:{pdfBase64:string}):Promise<DialogOutcome>}
const plugin=registerPlugin<CalibrationPrintPort>('CalibrationPrint');
const limit=64*1024;
export function canPrintCalibration():boolean{
 return Capacitor.isNativePlatform()&&Capacitor.isPluginAvailable('CalibrationPrint');
}
export async function printCalibration(pdf:Uint8Array):Promise<DialogOutcome>{
 if(!canPrintCalibration()||pdf.length===0||pdf.length>limit)throw Error('calibration_print_unavailable');
 // The calibration slice has a deliberately small input budget.
 const pdfBase64=btoa(String.fromCharCode(...pdf));
 const outcome=await plugin.open({pdfBase64});
 if(outcome?.status!=='dialog_closed')throw Error('invalid_dialog_outcome');
 return outcome;
}
