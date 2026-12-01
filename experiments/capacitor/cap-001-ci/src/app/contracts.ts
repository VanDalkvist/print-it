import type {Sheet} from '../sheet/model';
export type ImageAsset=Readonly<{id:string;w:number;h:number;mime:'image/png'|'image/jpeg';base64:string}>;
export type ImportOutcome={status:'cancelled'}|{status:'asset';asset:ImageAsset};
export type Bounds=Readonly<{left:number;top:number;right:number;bottom:number}>;
export type PrintDocument=Readonly<{bytes:Uint8Array;bounds:Bounds}>;
export type PrintOutcome='dialog_closed'|'downloaded';
export interface EditorPorts {
 pick():Promise<ImportOutcome>;
 render(sheet:Sheet,read:(id:string)=>ImageAsset|undefined):Promise<PrintDocument>;
 print(document:PrintDocument):Promise<PrintOutcome>;
}

export type DraftSnapshot=Readonly<{version:1;sheet:Sheet;assets:readonly ImageAsset[];selected:string|null}>;
export interface DraftStore {
 load():Promise<unknown>;
 save(draft:DraftSnapshot):Promise<void>;
}
