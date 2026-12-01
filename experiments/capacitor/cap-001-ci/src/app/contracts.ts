import type {Sheet} from '../sheet/model';
export type ImageAsset=Readonly<{id:string;w:number;h:number;mime:'image/png'|'image/jpeg';base64:string}>;
export type ImportOutcome={status:'cancelled'}|{status:'asset';asset:ImageAsset};
export type SharedOutcome=ImportOutcome|{status:'none'|'link'|'full'|'overflow'};
export type Bounds=Readonly<{left:number;top:number;right:number;bottom:number}>;
export type PrintDocument=Readonly<{bytes:Uint8Array;bounds:Bounds}>;
export type PrintJobState='created'|'queued'|'started'|'blocked'|'completed'|'failed'|'canceled'|'unknown';
export type PrintState='idle'|'preparing'|'dialog'|'checking'|PrintJobState;
export type PrintOutcome='dialog_closed'|'downloaded'|{status:'dialog_closed';jobId:string};
export const printActive=(state:PrintState)=>['preparing','dialog','checking','created','queued','started','blocked'].includes(state);
export interface EditorPorts {
 pick():Promise<ImportOutcome>;
 render(sheet:Sheet,read:(id:string)=>ImageAsset|undefined):Promise<PrintDocument>;
 print(document:PrintDocument):Promise<PrintOutcome>;
 watchPrintJob?(jobId:string,report:(state:PrintJobState)=>void):Promise<PrintJobState>;
}

export type DraftSnapshot=Readonly<{version:1;sheet:Sheet;assets:readonly ImageAsset[];selected:string|null}>;
export interface DraftStore {
 load():Promise<unknown>;
 save(draft:DraftSnapshot):Promise<void>;
}
