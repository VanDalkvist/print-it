import type {ImportOutcome} from '../app/contracts';
export interface NativeImagePort {pick():Promise<ImportOutcome>;}
export function createNativeImageSource(port:NativeImagePort){
 return async ():Promise<ImportOutcome>=>port.pick();
}
